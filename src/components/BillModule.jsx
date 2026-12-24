"use client";

import { useRef, useState } from "react";
import { resizeImageForUpload } from "@/lib/resizeImage";
import {
  createEmptyBill,
  getMissingCoreFields,
  hasAnyBillData,
  sanitizeExtractedBill,
} from "@/lib/billValidation";
import {
  buildUrduBillSummaryTemplate,
  compareWithPreviousMonth,
} from "@/lib/calc";
import BillHistoryChart from "@/components/BillHistoryChart";
import BillQuestionBox from "@/components/BillQuestionBox";
import ListenButton from "@/components/ListenButton";

function billToFormValues(bill) {
  return {
    billingMonth: bill.billingMonth ?? "",
    unitsConsumed: bill.unitsConsumed ?? "",
    amountDue: bill.amountDue ?? "",
    dueDate: bill.dueDate ?? "",
    history: Array.isArray(bill.history)
      ? bill.history.map((item) => ({
          month: item.month ?? "",
          units: item.units ?? "",
        }))
      : [],
  };
}

function formValuesToBill(form) {
  return sanitizeExtractedBill({
    billingMonth: form.billingMonth,
    unitsConsumed: form.unitsConsumed,
    amountDue: form.amountDue,
    dueDate: form.dueDate,
    history: form.history,
  });
}

const CORE_FIELDS = [
  { key: "billingMonth", label: "Billing month", placeholder: "e.g. Jul 2026", type: "text" },
  { key: "unitsConsumed", label: "Units consumed (kWh)", placeholder: "e.g. 320", type: "number" },
  { key: "amountDue", label: "Amount payable (PKR)", placeholder: "e.g. 14250", type: "number" },
  { key: "dueDate", label: "Due date", placeholder: "e.g. 25 Jul 2026", type: "text" },
];

const DEMO_BILL = {
  billingMonth: "2025-03",
  unitsConsumed: 125,
  amountDue: 4850,
  dueDate: "28 Mar 2025",
  history: [
    { month: "2024-10", units: 165 },
    { month: "2024-11", units: 118 },
    { month: "2024-12", units: 95 },
    { month: "2025-01", units: 92 },
    { month: "2025-02", units: 89 },
    { month: "2025-03", units: 125 },
  ],
};

export default function BillModule() {
  const fileInputRef = useRef(null);
  const [mode, setMode] = useState("upload"); // "upload" | "manual"
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { tone: "warn" | "info", text: string }
  const [hasResult, setHasResult] = useState(false);
  const [missingKeys, setMissingKeys] = useState([]);
  const [form, setForm] = useState(() => billToFormValues(createEmptyBill()));
  const [confirmedBill, setConfirmedBill] = useState(null);
  const [lastResizeInfo, setLastResizeInfo] = useState(null);
  const [isDemoBill, setIsDemoBill] = useState(false);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    // Reset input immediately so the same file can be re-selected if needed
    event.target.value = "";
    if (!file) return;

    setError("");
    setNotice(null);
    setConfirmedBill(null);
    setLastResizeInfo(null);
    setIsDemoBill(false);
    setIsExtracting(true);

    try {
      const resized = await resizeImageForUpload(file);
      const sizeKb = Math.round(resized.sizeBytes / 1024);
      setLastResizeInfo(`${sizeKb} KB (${resized.width}×${resized.height})`);

      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: resized.base64,
          mimeType: resized.mimeType,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error || "Could not read this image. Please enter your bill details manually."
        );
      }

      const sanitized = sanitizeExtractedBill(data);
      const missing = getMissingCoreFields(sanitized);

      setForm(billToFormValues(sanitized));
      setMissingKeys(missing.map((m) => m.key));
      setHasResult(true);

      if (!hasAnyBillData(sanitized)) {
        setNotice({
          tone: "warn",
          text: "No electricity bill details were found in this image. Try a clearer photo of your bill or enter the values manually below.",
        });
      } else if (missing.length > 0) {
        setNotice({
          tone: "warn",
          text: `Some fields could not be read clearly and were left blank (${missing
            .map((m) => m.label)
            .join(", ")}). Please check and fill in any visible values.`,
        });
      } else {
        setNotice({
          tone: "info",
          text: "Fields extracted! Please review every number carefully against your paper bill before confirming.",
        });
      }
    } catch (err) {
      setError(
        err?.message || "Something went wrong while reading the bill. You can enter values manually."
      );
      setMode("manual");
      setHasResult(true);
    } finally {
      setIsExtracting(false);
    }
  }

  function startManualEntry() {
    setError("");
    setNotice(null);
    setConfirmedBill(null);
    setMissingKeys([]);
    setIsDemoBill(false);
    setMode("manual");
    setHasResult(true);
  }

  function loadDemoBill() {
    const sanitizedDemo = sanitizeExtractedBill(DEMO_BILL);
    setError("");
    setLastResizeInfo(null);
    setMissingKeys([]);
    setForm(billToFormValues(sanitizedDemo));
    setConfirmedBill(sanitizedDemo);
    setIsDemoBill(true);
    setHasResult(true);
    setNotice({
      tone: "info",
      text: "Loaded offline demo bill data (not a real household bill).",
    });
  }

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setMissingKeys((prev) => prev.filter((k) => k !== key));
  }

  function updateHistoryRow(index, key, value) {
    setForm((prev) => {
      const next = [...prev.history];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, history: next };
    });
  }

  function addHistoryRow() {
    setForm((prev) => ({
      ...prev,
      history: [...prev.history, { month: "", units: "" }],
    }));
  }

  function removeHistoryRow(index) {
    setForm((prev) => ({
      ...prev,
      history: prev.history.filter((_, idx) => idx !== index),
    }));
  }

  function handleConfirm(event) {
    event.preventDefault();
    setError("");
    const cleaned = formValuesToBill(form);
    if (!hasAnyBillData(cleaned)) {
      setError("Please enter at least one bill value before confirming.");
      return;
    }
    setConfirmedBill(cleaned);
    setNotice(null);
  }

  function resetAll() {
    setForm(billToFormValues(createEmptyBill()));
    setConfirmedBill(null);
    setHasResult(false);
    setMissingKeys([]);
    setNotice(null);
    setError("");
    setLastResizeInfo(null);
    setIsDemoBill(false);
    setMode("upload");
  }

  const comparison = confirmedBill ? compareWithPreviousMonth(confirmedBill) : null;
  const urduExplanation = confirmedBill
    ? buildUrduBillSummaryTemplate(confirmedBill, comparison)
    : "";

  return (
    <div className="flex flex-col gap-4">
      {/* Mode switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setMode("upload");
            setConfirmedBill(null);
            setError("");
          }}
          className={`min-h-[48px] rounded-xl text-sm font-semibold transition ${
            mode === "upload"
              ? "bg-[#0f2147] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Scan Photo
        </button>
        <button
          type="button"
          onClick={startManualEntry}
          className={`min-h-[48px] rounded-xl text-sm font-semibold transition ${
            mode === "manual"
              ? "bg-[#0f2147] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Manual Entry
        </button>
      </div>

      {/* Upload box */}
      {mode === "upload" && !confirmedBill && (
        <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
          <h2 className="text-base font-bold text-[#0f2147]">
            Upload Bill Photo (JPG / PNG)
          </h2>
          <p dir="rtl" lang="ur" className="mt-1 text-sm text-slate-700">
            اپنے بجلی کے بل کی صاف تصویر اپ لوڈ کریں۔ تصویر محفوظ نہیں کی جاتی۔
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Your photo is resized on your phone (well under 4 MB) and discarded
            immediately after reading. No names, addresses, or account numbers
            are kept.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleFileChange}
            disabled={isExtracting}
            className="sr-only"
            id="bill-photo-input"
          />

          <button
            type="button"
            disabled={isExtracting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] shadow-sm transition active:scale-[0.99] hover:bg-[#e59819] disabled:opacity-60"
          >
            {isExtracting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0f2147] border-t-transparent" />
                <span>Reading bill safely...</span>
              </>
            ) : (
              <span>Choose / Take Bill Photo</span>
            )}
          </button>

          {lastResizeInfo && !isExtracting && (
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Processed image sent once: {lastResizeInfo} (not saved)
            </p>
          )}

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Offline or testing without a bill?
            </span>
            <button
              type="button"
              onClick={loadDemoBill}
              className="min-h-[36px] shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-[#0f2147] hover:bg-slate-100"
            >
              Load Demo Bill
            </button>
          </div>
        </section>
      )}

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 flex flex-col gap-2"
        >
          <span>{error}</span>
          {!confirmedBill && (
            <button
              type="button"
              onClick={loadDemoBill}
              className="self-start min-h-[36px] rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              Load Demo Bill (Offline Sample)
            </button>
          )}
        </div>
      )}

      {notice && !confirmedBill && (
        <div
          role="status"
          className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
            notice.tone === "warn"
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Editable Confirmation Form */}
      {hasResult && !confirmedBill && (
        <form
          onSubmit={handleConfirm}
          className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-3.5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0f2147]">
                Verify Bill Details
              </h2>
              {isDemoBill && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                  Demo Data
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit any value below. Unreadable fields stay blank rather than
              being guessed.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {CORE_FIELDS.map((field) => {
              const isMissing = missingKeys.includes(field.key);
              return (
                <label key={field.key} className="block">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-medium text-slate-700">
                      {field.label}
                    </span>
                    {isMissing && (
                      <span className="text-[11px] font-semibold text-amber-700">
                        Not read
                      </span>
                    )}
                  </div>
                  <input
                    type={field.type}
                    inputMode={field.type === "number" ? "decimal" : "text"}
                    step={field.type === "number" ? "any" : undefined}
                    min={field.type === "number" ? "0" : undefined}
                    value={form[field.key]}
                    onChange={(e) => updateField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={`min-h-[48px] w-full rounded-xl border px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20 ${
                      isMissing
                        ? "border-amber-400 bg-amber-50/40"
                        : "border-slate-300 bg-white"
                    }`}
                  />
                </label>
              );
            })}
          </div>

          {/* Monthly history */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold text-[#0f2147]">
                Previous Months History (optional)
              </span>
              <button
                type="button"
                onClick={addHistoryRow}
                className="min-h-[36px] rounded-lg bg-slate-100 px-3 text-xs font-semibold text-[#0f2147] hover:bg-slate-200"
              >
                + Add
              </button>
            </div>

            {form.history.length === 0 ? (
              <p className="text-xs text-slate-500">
                No previous month entries added.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {form.history.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.month}
                      onChange={(e) => updateHistoryRow(idx, "month", e.target.value)}
                      placeholder="Month (e.g. Jun)"
                      className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-slate-300 px-3 text-sm"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={row.units}
                      onChange={(e) => updateHistoryRow(idx, "units", e.target.value)}
                      placeholder="Units"
                      className="min-h-[44px] w-24 shrink-0 rounded-xl border border-slate-300 px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeHistoryRow(idx)}
                      aria-label={`Remove row ${idx + 1}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="mt-2 min-h-[54px] w-full rounded-xl bg-[#0f2147] text-base font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-[#173066]"
          >
            Confirm Bill Details
          </button>
        </form>
      )}

      {/* Confirmed Summary */}
      {confirmedBill && (
        <section className="rounded-2xl bg-white p-4 border-2 border-emerald-500 shadow-sm flex flex-col gap-4">
          {isDemoBill && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
              Demo Data (Offline Sample) — Illustrative bill values only, not a real bill.
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Confirmed
              </span>
              <h2 className="mt-1 text-lg font-bold text-[#0f2147]">
                Bill Summary
              </h2>
            </div>
            <span dir="rtl" lang="ur" className="text-sm font-semibold text-emerald-700">
              تصدیق شدہ
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <dt className="text-xs text-slate-500">Billing month</dt>
              <dd className="mt-0.5 text-base font-bold text-[#0f2147] break-words">
                {confirmedBill.billingMonth ?? "Not available"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <dt className="text-xs text-slate-500">Units consumed</dt>
              <dd className="mt-0.5 text-base font-bold text-[#0f2147] break-words">
                {confirmedBill.unitsConsumed !== null
                  ? `${confirmedBill.unitsConsumed} units`
                  : "Not available"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <dt className="text-xs text-slate-500">Amount payable</dt>
              <dd className="mt-0.5 text-base font-bold text-[#0f2147] break-words">
                {confirmedBill.amountDue !== null
                  ? `PKR ${Number(confirmedBill.amountDue).toLocaleString("en-PK")}`
                  : "Not available"}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <dt className="text-xs text-slate-500">Due date</dt>
              <dd className="mt-0.5 text-base font-bold text-[#0f2147] break-words">
                {confirmedBill.dueDate ?? "Not available"}
              </dd>
            </div>
          </dl>

          {/* Last-month comparison (only when previous data exists) */}
          {comparison && (
            <div
              className={`rounded-xl border p-3 text-sm ${
                comparison.direction === "up"
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : comparison.direction === "down"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              <p className="font-semibold">
                {comparison.direction === "up" &&
                  `${Math.abs(comparison.unitDiff)} units more than ${comparison.previousMonth}`}
                {comparison.direction === "down" &&
                  `${Math.abs(comparison.unitDiff)} units less than ${comparison.previousMonth}`}
                {comparison.direction === "same" &&
                  `Same usage as ${comparison.previousMonth}`}
                {comparison.percentChange !== null &&
                  comparison.direction !== "same" &&
                  ` (about ${Math.abs(comparison.percentChange)}%)`}
              </p>
              <p className="text-xs mt-0.5 opacity-80">
                {comparison.previousMonth}: {comparison.previousUnits} units →{" "}
                {comparison.currentMonth}: {comparison.currentUnits} units.
                Possible causes include weather or appliance usage changes, not
                confirmed facts.
              </p>
            </div>
          )}

          {/* Recharts history bar chart */}
          <BillHistoryChart history={confirmedBill.history} />

          {/* Urdu explanation built from plain template */}
          <div className="rounded-xl bg-[#0f2147] p-3.5 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#f5a623]">
              Simple Urdu Summary
            </p>
            <p dir="rtl" lang="ur" className="mt-1.5 text-base leading-loose text-white">
              {urduExplanation}
            </p>
            <ListenButton text={urduExplanation} />
          </div>

          {/* Bill-aware Q&A assistant (Urdu or English) */}
          <BillQuestionBox
            confirmedBill={confirmedBill}
            comparison={comparison}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmedBill(null)}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0f2147] hover:bg-slate-50"
            >
              Edit Details
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="min-h-[48px] rounded-xl bg-[#0f2147] text-sm font-semibold text-white hover:bg-[#173066]"
            >
              New Bill
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
