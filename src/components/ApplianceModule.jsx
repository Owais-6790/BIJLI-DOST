"use client";

import { useEffect, useMemo, useState } from "react";
import {
  APPLIANCE_PRESETS,
  SAMPLE_APPLIANCES,
  summarizeApplianceConsumption,
  validateApplianceInput,
} from "@/lib/calc";
import ApplianceChart from "@/components/ApplianceChart";

const STORAGE_KEY = "bijli-dost:appliances:v1";

function createInitialForm() {
  return {
    name: "",
    quantity: "1",
    watts: "",
    hoursPerDay: "",
  };
}

function sanitizeStoredList(parsed) {
  if (!Array.isArray(parsed)) return null;
  const cleaned = [];
  for (let i = 0; i < parsed.length; i++) {
    const entry = parsed[i];
    if (!entry || typeof entry !== "object") continue;
    const checked = validateApplianceInput(entry);
    if (checked.valid) {
      cleaned.push({
        id:
          typeof entry.id === "string" && entry.id
            ? entry.id
            : `app-${Date.now()}-${i}`,
        ...checked.value,
      });
    }
  }
  return cleaned;
}

export default function ApplianceModule() {
  const [appliances, setAppliances] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  const [form, setForm] = useState(createInitialForm);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        setAppliances(SAMPLE_APPLIANCES);
      } else {
        const parsed = JSON.parse(saved);
        const sanitized = sanitizeStoredList(parsed);
        setAppliances(sanitized ?? SAMPLE_APPLIANCES);
      }
    } catch {
      setAppliances(SAMPLE_APPLIANCES);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appliances));
    } catch {
      // Ignore storage quota / privacy-mode errors
    }
  }, [appliances, hydrated]);

  const summary = useMemo(
    () => summarizeApplianceConsumption(appliances),
    [appliances]
  );

  const isSampleSet = useMemo(() => {
    if (appliances.length !== SAMPLE_APPLIANCES.length) return false;
    return appliances.every(
      (item, idx) =>
        item.name === SAMPLE_APPLIANCES[idx].name &&
        Number(item.quantity) === SAMPLE_APPLIANCES[idx].quantity &&
        Number(item.watts) === SAMPLE_APPLIANCES[idx].watts &&
        Number(item.hoursPerDay) === SAMPLE_APPLIANCES[idx].hoursPerDay
    );
  }, [appliances]);

  function applyPreset(preset) {
    setFormError("");
    setEditingId(null);
    setForm({
      name: preset.name,
      quantity: String(preset.quantity),
      watts: String(preset.watts),
      hoursPerDay: String(preset.hoursPerDay),
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const checked = validateApplianceInput(form);
    if (!checked.valid) {
      setFormError(checked.error);
      return;
    }

    if (editingId) {
      setAppliances((prev) =>
        prev.map((item) =>
          item.id === editingId ? { id: editingId, ...checked.value } : item
        )
      );
      setEditingId(null);
    } else {
      const newItem = {
        id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ...checked.value,
      };
      setAppliances((prev) => [...prev, newItem]);
    }

    setForm(createInitialForm());
  }

  function handleEdit(item) {
    setFormError("");
    setEditingId(item.id);
    setForm({
      name: item.name,
      quantity: String(item.quantity),
      watts: String(item.watts),
      hoursPerDay: String(item.hoursPerDay),
    });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setFormError("");
    setForm(createInitialForm());
  }

  function handleRemove(id) {
    setAppliances((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      handleCancelEdit();
    }
  }

  function handleLoadSample() {
    setFormError("");
    setEditingId(null);
    setForm(createInitialForm());
    setAppliances(SAMPLE_APPLIANCES);
  }

  function handleClearAll() {
    setFormError("");
    setEditingId(null);
    setForm(createInitialForm());
    setAppliances([]);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Add / Edit Appliance Card */}
      <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-3.5">
        <div>
          <h2 className="text-base font-bold text-[#0f2147]">
            {editingId ? "Edit Appliance" : "Add Household Appliance"}
          </h2>
          <p dir="rtl" lang="ur" className="mt-1 text-sm text-slate-700">
            گھر کے آلات شامل کریں، واٹ اور روزانہ گھنٹے درج کر کے ماہانہ تخمینہ یونٹس دیکھیں۔
          </p>
        </div>

        {/* Quick presets */}
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2">
            Quick presets (editable watts &amp; hours):
          </p>
          <div className="flex flex-wrap gap-2">
            {APPLIANCE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-[#0f2147] transition active:scale-[0.98] hover:border-[#0f2147] hover:bg-slate-100"
              >
                + {preset.name} ({preset.watts}W)
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 pt-1">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              Appliance name
            </span>
            <input
              type="text"
              maxLength={40}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. AC, Water Pump, Iron"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
            />
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Quantity
              </span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={form.quantity}
                onChange={(e) =>
                  setForm((p) => ({ ...p, quantity: e.target.value }))
                }
                placeholder="1"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Watts (est.)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={form.watts}
                onChange={(e) =>
                  setForm((p) => ({ ...p, watts: e.target.value }))
                }
                placeholder="1200"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Hours / day
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="24"
                step="any"
                value={form.hoursPerDay}
                onChange={(e) =>
                  setForm((p) => ({ ...p, hoursPerDay: e.target.value }))
                }
                placeholder="5"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
              />
            </label>
          </div>

          <p className="text-[11px] text-slate-500">
            Formula: (Watts × Quantity × Hours/day × 30) ÷ 1000 = estimated
            monthly units.
          </p>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              {formError}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[50px] flex-1 rounded-xl bg-[#f5a623] px-4 text-sm font-bold text-[#0f2147] shadow-sm transition active:scale-[0.99] hover:bg-[#e59819]"
            >
              {editingId ? "Save Changes" : "Add Appliance"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Total & Largest Contributor Insight */}
      <section className="rounded-2xl bg-[#0f2147] p-4 text-white shadow-sm flex flex-col gap-3">
        {isSampleSet && (
          <div className="rounded-lg border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200">
            Demo Sample Data (Offline Default — 291 estimated monthly units)
          </div>
        )}
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#f5a623]">
              Total Estimated Monthly Units
            </p>
            <p className="mt-0.5 text-3xl font-bold tracking-tight">
              {summary.totalMonthlyUnits}{" "}
              <span className="text-sm font-medium text-slate-200">
                est. units / 30 days
              </span>
            </p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            {summary.items.length}{" "}
            {summary.items.length === 1 ? "item" : "items"}
          </span>
        </div>

        {summary.insightText ? (
          <div className="rounded-xl bg-white/10 p-3 border border-white/15">
            <p className="text-sm font-semibold text-white leading-snug">
              {summary.insightText}
            </p>
            <p className="mt-1 text-xs text-slate-200">
              {summary.largestContributor.name}:{" "}
              <strong>{summary.largestContributor.monthlyUnits}</strong>{" "}
              estimated monthly units (
              {summary.largestContributor.sharePercent}% of estimated total).
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-200">
            Add at least one appliance with usage hours above 0 to see your
            estimated breakdown and largest contributor.
          </p>
        )}
      </section>

      {/* Chart */}
      <ApplianceChart items={summary.items} />

      {/* Sorted Ranked List */}
      <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0f2147]">
              Appliance Breakdown (Highest to Lowest)
            </h3>
            <p className="text-[11px] text-slate-500">
              Saved automatically in this browser (no account required).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="min-h-[36px] rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-[#0f2147] hover:bg-slate-200"
            >
              Sample (291)
            </button>
            {summary.items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {!hydrated ? (
          <p className="py-4 text-center text-sm text-slate-500">
            Loading saved appliances...
          </p>
        ) : summary.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
            <p className="text-sm font-medium text-slate-700">
              No appliances added yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tap a quick preset above or load the 291-unit sample Karachi
              household set.
            </p>
          </div>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {summary.items.map((item, idx) => (
              <li
                key={item.id}
                className={`rounded-xl border p-3 ${
                  idx === 0 && item.monthlyUnits > 0
                    ? "border-[#f5a623] bg-amber-50/40"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          idx === 0 && item.monthlyUnits > 0
                            ? "bg-[#f5a623] text-[#0f2147]"
                            : "bg-[#0f2147] text-white"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <h4 className="truncate text-sm font-bold text-[#0f2147]">
                        {item.name}
                      </h4>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {item.quantity} × {item.watts} W × {item.hoursPerDay} h/day
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-[#0f2147]">
                      {item.monthlyUnits} units
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {item.sharePercent}% share
                    </p>
                  </div>
                </div>

                {/* Visual share bar */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      idx === 0 && item.monthlyUnits > 0
                        ? "bg-[#f5a623]"
                        : "bg-[#0f2147]"
                    }`}
                    style={{ width: `${Math.min(100, item.sharePercent)}%` }}
                  />
                </div>

                <div className="mt-2.5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0f2147] hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Honest Estimate Disclaimer */}
      <section className="rounded-2xl bg-slate-100 p-4 border border-slate-200">
        <p className="text-xs font-semibold text-slate-700">
          Estimate Notice
        </p>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          All figures above are <strong>estimated monthly units</strong>{" "}
          calculated from your entered wattage assumptions and daily hours — not
          measured meter units. This estimate excludes compressor/thermostat
          cycling, voltage fluctuations, wiring/standby losses, utility tariff
          slabs, and taxes or surcharges.
        </p>
      </section>
    </div>
  );
}
