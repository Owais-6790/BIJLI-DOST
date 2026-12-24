"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  ensureAnonymousAuth,
  getFirestoreDb,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  CONFIRMATION_THRESHOLD,
  computeIncidentStatus,
  formatTimeAgo,
  getDemoIncidents,
  ISSUE_TYPE_LABELS,
  ISSUE_TYPES,
  KARACHI_AREAS,
  MAX_DESCRIPTION_CHARS,
} from "@/lib/gridwatch";

export default function GridWatchModule() {
  const [uid, setUid] = useState(null);
  const [authState, setAuthState] = useState("loading"); // "loading" | "ready" | "fallback"
  const [authRetryCount, setAuthRetryCount] = useState(0);
  const [connectionNote, setConnectionNote] = useState("");

  const [incidents, setIncidents] = useState([]);
  const [countsMap, setCountsMap] = useState({}); // { [id]: { confirmationCount, restorationCount, hasConfirmed, hasRestored, latestRestorationAt } }
  const [isLoadingList, setIsLoadingList] = useState(true);

  // Filters
  const [filterArea, setFilterArea] = useState("all");
  const [filterType, setFilterType] = useState("all");

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [area, setArea] = useState(KARACHI_AREAS[0]);
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0].value);
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionBusyId, setActionBusyId] = useState("");
  const [actionFeedback, setActionFeedback] = useState("");

  // Sign in anonymously on mount
  useEffect(() => {
    let active = true;
    async function init() {
      if (!isFirebaseConfigured()) {
        if (!active) return;
        setAuthState("fallback");
        setConnectionNote(
          "Firebase is not configured. Showing offline demo reports."
        );
        setIncidents(getDemoIncidents());
        setIsLoadingList(false);
        return;
      }

      try {
        const user = await ensureAnonymousAuth();
        if (!active) return;
        setUid(user.uid);
        setAuthState("ready");
      } catch (err) {
        if (!active) return;
        console.error("Anonymous auth failed:", err?.message || "Unknown error");
        setAuthState("fallback");
        setConnectionNote(
          "Could not connect to live reports (check internet or Firebase Anonymous Auth). Showing offline demo reports."
        );
        setIncidents(getDemoIncidents());
        setIsLoadingList(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [authRetryCount]);

  function handleRetryAuth() {
    setFormError("");
    setConnectionNote("");
    setIsLoadingList(true);
    setAuthState("loading");
    setAuthRetryCount((c) => c + 1);
  }

  // Subscribe to live incidents from the last 24 hours
  useEffect(() => {
    if (authState !== "ready") return;

    const db = getFirestoreDb();
    const twentyFourHoursAgo = Timestamp.fromMillis(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(db, "incidents"),
      where("createdAt", ">=", twentyFourHoursAgo),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            area: data.area || "Unknown area",
            issueType: data.issueType || "other",
            description: data.description || "",
            createdAt:
              data.createdAt && typeof data.createdAt.toDate === "function"
                ? data.createdAt.toDate()
                : new Date(),
            createdByUid: data.createdByUid || "",
            isDemo: false,
          };
        });
        setIncidents(rows);
        setIsLoadingList(false);
        setConnectionNote("");
      },
      (err) => {
        console.error("Incident subscription error:", err?.message || "Unknown error");
        setConnectionNote(
          "Live updates unavailable (check Firestore rules or connection). Showing offline demo reports."
        );
        setIncidents(getDemoIncidents());
        setIsLoadingList(false);
      }
    );

    return () => unsubscribe();
  }, [authState]);

  // Subscribe to distinct confirmations & restorationUpdates subcollections for visible incidents
  useEffect(() => {
    if (authState !== "ready" || !uid || incidents.length === 0) return;

    const db = getFirestoreDb();
    const unsubscribes = [];

    for (const item of incidents) {
      if (item.isDemo) continue;

      const confUnsub = onSnapshot(
        collection(db, "incidents", item.id, "confirmations"),
        (snap) => {
          const confirmationEvents = snap.docs.map((d) => {
            const ts = d.data()?.createdAt;
            const date = ts && typeof ts.toDate === "function" ? ts.toDate() : null;
            return {
              id: `c-${d.id}`,
              type: "confirm",
              label:
                d.id === item.createdByUid
                  ? "Report created (confirmation #1)"
                  : "Resident confirmed same problem",
              at: date,
            };
          });
          setCountsMap((prev) => ({
            ...prev,
            [item.id]: {
              ...(prev[item.id] || {}),
              confirmationCount: snap.size,
              hasConfirmed: snap.docs.some((d) => d.id === uid),
              confirmationEvents,
            },
          }));
        },
        () => {}
      );

      const restUnsub = onSnapshot(
        collection(db, "incidents", item.id, "restorationUpdates"),
        (snap) => {
          let latest = null;
          const restorationEvents = snap.docs.map((d) => {
            const ts = d.data()?.createdAt;
            const date = ts && typeof ts.toDate === "function" ? ts.toDate() : null;
            if (date && (!latest || date > latest)) {
              latest = date;
            }
            return {
              id: `r-${d.id}`,
              type: "restore",
              label: "Resident reported electricity restored",
              at: date,
            };
          });
          setCountsMap((prev) => ({
            ...prev,
            [item.id]: {
              ...(prev[item.id] || {}),
              restorationCount: snap.size,
              hasRestored: snap.docs.some((d) => d.id === uid),
              latestRestorationAt: latest,
              restorationEvents,
            },
          }));
        },
        () => {}
      );

      unsubscribes.push(confUnsub, restUnsub);
    }

    return () => {
      for (const unsub of unsubscribes) {
        unsub();
      }
    };
  }, [authState, uid, incidents]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((item) => {
      if (filterArea !== "all" && item.area !== filterArea) return false;
      if (filterType !== "all" && item.issueType !== filterType) return false;
      return true;
    });
  }, [incidents, filterArea, filterType]);

  async function handleSubmitReport(event) {
    event.preventDefault();
    setFormError("");
    setActionFeedback("");

    if (authState !== "ready" || !uid) {
      setFormError("Cannot submit while offline. Please reconnect and try again.");
      return;
    }

    const trimmedDesc = description.trim().slice(0, MAX_DESCRIPTION_CHARS);

    setIsSubmitting(true);
    try {
      const db = getFirestoreDb();
      const incidentRef = doc(collection(db, "incidents"));
      const confirmationRef = doc(
        db,
        "incidents",
        incidentRef.id,
        "confirmations",
        uid
      );

      // Atomic batch: incident (no stored status) + reporter's first confirmation
      const batch = writeBatch(db);
      batch.set(incidentRef, {
        area,
        issueType,
        description: trimmedDesc,
        createdAt: serverTimestamp(),
        createdByUid: uid,
      });
      batch.set(confirmationRef, {
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      setDescription("");
      setShowForm(false);
      setActionFeedback("Report submitted! You are counted as confirmation #1.");
    } catch (err) {
      console.error("Submit report failed:", err?.message || "Unknown error");
      setFormError("Could not submit your report. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmSame(incidentId) {
    if (authState !== "ready" || !uid) return;
    setActionBusyId(`confirm:${incidentId}`);
    setActionFeedback("");
    try {
      const db = getFirestoreDb();
      await setDoc(doc(db, "incidents", incidentId, "confirmations", uid), {
        createdAt: serverTimestamp(),
      });
      setActionFeedback("Confirmation recorded.");
    } catch (err) {
      console.error("Confirm failed:", err?.message || "Unknown error");
      setActionFeedback("You may have already confirmed this report.");
    } finally {
      setActionBusyId("");
    }
  }

  async function handleRestored(incidentId) {
    if (authState !== "ready" || !uid) return;
    if (!countsMap[incidentId]?.hasConfirmed) {
      setActionFeedback("Please tap 'Same problem here' before reporting restoration.");
      return;
    }
    setActionBusyId(`restore:${incidentId}`);
    setActionFeedback("");
    try {
      const db = getFirestoreDb();
      await setDoc(doc(db, "incidents", incidentId, "restorationUpdates", uid), {
        createdAt: serverTimestamp(),
      });
      setActionFeedback("Resident restoration update recorded.");
    } catch (err) {
      console.error("Restoration update failed:", err?.message || "Unknown error");
      setActionFeedback("You may have already submitted a restoration update for this report.");
    } finally {
      setActionBusyId("");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Mandatory honest notice & safety warning */}
      <section className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 leading-relaxed">
        <p className="font-semibold">
          Community reports are not official K-Electric complaints. Report to
          K-Electric on <strong>118</strong>. Stay away from sparks or fallen
          wires.
        </p>
      </section>

      {connectionNote && (
        <div
          role="status"
          className="rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-700 flex items-center justify-between gap-3"
        >
          <span>{connectionNote}</span>
          {authState === "fallback" && (
            <button
              type="button"
              onClick={handleRetryAuth}
              className="shrink-0 min-h-[36px] rounded-lg bg-[#0f2147] px-3 text-xs font-semibold text-white hover:bg-[#173066]"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
        >
          {actionFeedback}
        </div>
      )}

      {/* Report a Problem toggle & form */}
      <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setShowForm((prev) => !prev);
            setFormError("");
          }}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] shadow-sm transition active:scale-[0.99] hover:bg-[#e59819]"
        >
          <span>{showForm ? "Hide Report Form" : "Report a Problem"}</span>
        </button>

        {showForm && (
          <form
            onSubmit={handleSubmitReport}
            className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4"
          >
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              <strong>Privacy warning:</strong> Do not enter house addresses,
              names, phone numbers, or account/meter numbers.
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1">
                Area (Karachi)
              </span>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              >
                {KARACHI_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1">
                Problem type
              </span>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              >
                {ISSUE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-slate-700">
                  Short description (optional)
                </span>
                <span className="text-[11px] text-slate-400">
                  {description.length}/{MAX_DESCRIPTION_CHARS}
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={MAX_DESCRIPTION_CHARS}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Lights went out around 2 PM (no address or name)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              />
            </label>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || authState !== "ready"}
              className="min-h-[50px] w-full rounded-xl bg-[#0f2147] text-sm font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-[#173066] disabled:opacity-60"
            >
              {authState === "loading"
                ? "Connecting..."
                : isSubmitting
                ? "Submitting..."
                : "Submit Report"}
            </button>

            {authState === "fallback" && (
              <button
                type="button"
                onClick={handleRetryAuth}
                className="min-h-[44px] w-full rounded-xl border border-[#0f2147] bg-white text-sm font-semibold text-[#0f2147] hover:bg-slate-50"
              >
                Retry Connection
              </button>
            )}
          </form>
        )}
      </section>

      {/* Filters */}
      <section className="rounded-2xl bg-white p-3.5 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold text-[#0f2147]">
            Reports (Last 24 Hours)
          </h2>
          <span className="text-xs text-slate-500">
            {filteredIncidents.length} shown
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by area"
            value={filterArea}
            onChange={(e) => setFilterArea(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
          >
            <option value="all">All areas</option>
            {KARACHI_AREAS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by problem type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
          >
            <option value="all">All types</option>
            {ISSUE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Incident List */}
      <section className="flex flex-col gap-3">
        {isLoadingList ? (
          <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 border border-slate-200">
            Loading community reports...
          </div>
        ) : filteredIncidents.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center border border-slate-200">
            <p className="text-sm font-medium text-slate-700">
              No reports found for this filter in the last 24 hours.
            </p>
            <p dir="rtl" lang="ur" className="mt-1 text-sm text-slate-500">
              پچھلے 24 گھنٹوں میں اس علاقے یا مسئلے کی کوئی رپورٹ نہیں ہے۔
            </p>
          </div>
        ) : (
          filteredIncidents.map((item) => {
            const counts = item.isDemo
              ? {
                  confirmationCount: item.confirmationCount,
                  restorationCount: item.restorationCount,
                  hasConfirmed: item.hasConfirmed,
                  hasRestored: item.hasRestored,
                  latestRestorationAt: null,
                  confirmationEvents: [
                    {
                      id: `demo-c-${item.id}`,
                      type: "confirm",
                      label: `${item.confirmationCount} confirmation(s) (demo)`,
                      at: item.createdAt,
                    },
                  ],
                  restorationEvents:
                    item.restorationCount > 0
                      ? [
                          {
                            id: `demo-r-${item.id}`,
                            type: "restore",
                            label: `${item.restorationCount} restoration update(s) (demo)`,
                            at: item.createdAt,
                          },
                        ]
                      : [],
                }
              : countsMap[item.id] || {
                  confirmationCount: 1,
                  restorationCount: 0,
                  hasConfirmed: false,
                  hasRestored: false,
                  latestRestorationAt: null,
                  confirmationEvents: [],
                  restorationEvents: [],
                };

            const statusInfo = computeIncidentStatus(
              counts.confirmationCount,
              counts.restorationCount
            );

            const historyEvents = [
              ...(counts.confirmationEvents || []),
              ...(counts.restorationEvents || []),
            ]
              .filter((ev) => ev && ev.label)
              .sort((a, b) => {
                const ta = a.at ? a.at.getTime() : 0;
                const tb = b.at ? b.at.getTime() : 0;
                return tb - ta;
              });

            const latestUpdateAt =
              historyEvents.find((ev) => ev.at)?.at || item.createdAt;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#0f2147] truncate">
                      {item.area}
                    </h3>
                    <p className="text-xs font-medium text-slate-600">
                      {ISSUE_TYPE_LABELS[item.issueType] || "Other"} •{" "}
                      {formatTimeAgo(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                    >
                      {statusInfo.label}
                    </span>
                    {item.isDemo && (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                        Demo data (offline)
                      </span>
                    )}
                  </div>
                </div>

                {item.description && (
                  <p className="text-sm text-slate-700 leading-relaxed break-words">
                    {item.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span>
                    <strong>{counts.confirmationCount}</strong> /{" "}
                    {CONFIRMATION_THRESHOLD} confirmations
                  </span>
                  <span>
                    <strong>{counts.restorationCount}</strong> restored
                  </span>
                  <span className="text-slate-500">
                    Latest update: {formatTimeAgo(latestUpdateAt)}
                  </span>
                </div>

                {item.isDemo && (
                  <p className="text-[11px] text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Offline demo sample — connect Firebase to submit or confirm
                    live reports.
                  </p>
                )}

                {!item.isDemo && authState === "ready" && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={
                          counts.hasConfirmed || actionBusyId === `confirm:${item.id}`
                        }
                        onClick={() => handleConfirmSame(item.id)}
                        className="min-h-[44px] rounded-xl border border-[#0f2147] px-2 text-xs font-semibold text-[#0f2147] transition hover:bg-slate-50 disabled:border-emerald-300 disabled:bg-emerald-50 disabled:text-emerald-800"
                      >
                        {counts.hasConfirmed
                          ? "Confirmed ✓"
                          : "Same problem here"}
                      </button>

                      <button
                        type="button"
                        disabled={
                          !counts.hasConfirmed ||
                          counts.hasRestored ||
                          actionBusyId === `restore:${item.id}`
                        }
                        onClick={() => handleRestored(item.id)}
                        className="min-h-[44px] rounded-xl bg-slate-100 px-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 disabled:bg-sky-50 disabled:text-sky-800 disabled:opacity-75"
                      >
                        {counts.hasRestored
                          ? "Restored noted ✓"
                          : "Electricity restored for me"}
                      </button>
                    </div>
                    {!counts.hasConfirmed && (
                      <p className="text-[11px] text-slate-500">
                        Tap &ldquo;Same problem here&rdquo; first to report restoration.
                      </p>
                    )}
                  </div>
                )}

                {historyEvents.length > 0 && (
                  <details className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <summary className="cursor-pointer font-semibold text-[#0f2147]">
                      Update history ({historyEvents.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                      {historyEvents.map((ev) => (
                        <li
                          key={ev.id}
                          className="flex items-start justify-between gap-2 text-[11px] text-slate-600"
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                ev.type === "restore"
                                  ? "bg-emerald-500"
                                  : "bg-[#f5a623]"
                              }`}
                            />
                            <span>{ev.label}</span>
                          </span>
                          <span className="shrink-0 text-slate-400">
                            {ev.at ? formatTimeAgo(ev.at) : "Pending"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
