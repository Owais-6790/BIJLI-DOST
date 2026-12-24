"use client";

import { useMemo, useState } from "react";
import {
  BACKUP_APPLIANCE_DEFAULTS,
  calculateBackupRuntime,
  calculateBackupTotalWatts,
} from "@/lib/calc";
import ListenButton from "@/components/ListenButton";

function createInitialLoads() {
  return BACKUP_APPLIANCE_DEFAULTS.map((item) => ({
    key: item.key,
    name: item.name,
    watts: String(item.watts),
    quantity: item.quantity,
    enabled: item.enabled,
  }));
}

export default function BackupPlannerModule() {
  const [ah, setAh] = useState("150");
  const [voltage, setVoltage] = useState(12);
  const [batteries, setBatteries] = useState("1");
  const [loads, setLoads] = useState(createInitialLoads);

  const loadCheck = useMemo(() => calculateBackupTotalWatts(loads), [loads]);

  const runtime = useMemo(() => {
    if (!loadCheck.valid) {
      return { valid: false, error: loadCheck.error };
    }
    return calculateBackupRuntime({
      ah,
      voltage,
      batteries,
      totalWatts: loadCheck.totalWatts,
    });
  }, [ah, voltage, batteries, loadCheck]);

  function toggleLoad(key) {
    setLoads((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, enabled: !item.enabled } : item
      )
    );
  }

  function updateQuantity(key, delta) {
    setLoads((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const nextQty = Math.max(1, Number(item.quantity || 1) + delta);
        return { ...item, quantity: nextQty };
      })
    );
  }

  function updateWatts(key, value) {
    setLoads((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, watts: value } : item
      )
    );
  }

  function handleReset() {
    setAh("150");
    setVoltage(12);
    setBatteries("1");
    setLoads(createInitialLoads());
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Live Estimate Output */}
      <section className="rounded-2xl bg-[#0f2147] p-4 text-white shadow-sm flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#f5a623] px-2.5 py-0.5 text-[11px] font-bold text-[#0f2147]">
            Estimate
          </span>
          <span className="text-xs text-slate-200">
            Load: {loadCheck.valid ? `${loadCheck.totalWatts} W` : "—"}
          </span>
        </div>

        {!runtime.valid ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-300/50 bg-amber-400/15 p-3 text-sm text-amber-100"
          >
            {runtime.error}
          </div>
        ) : runtime.noLoad ? (
          <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 text-sm text-slate-100">
            No appliances selected. Turn on at least one appliance card below to
            estimate battery backup time.
          </div>
        ) : (
          <>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#f5a623] font-semibold">
                Estimated Backup Runtime
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-white">
                {runtime.formatted}
              </p>
              <p className="mt-0.5 text-xs text-slate-200">
                Usable battery energy: {runtime.usableWh} Wh (80% efficiency,
                50% usable depth) • {runtime.totalWatts} W connected
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-3 border border-white/15">
              <p
                dir="rtl"
                lang="ur"
                className="text-base leading-loose text-white"
              >
                {runtime.urduSummary}
              </p>
              <ListenButton text={runtime.urduSummary} />
            </div>
          </>
        )}
      </section>

      {/* Battery Setup */}
      <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0f2147]">
            Battery Setup
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[34px] rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-[#0f2147] hover:bg-slate-200"
          >
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-slate-700 mb-1">
              Battery capacity (Ah)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              value={ah}
              onChange={(e) => setAh(e.target.value)}
              placeholder="150"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-700 mb-1">
              Number of batteries
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={batteries}
              onChange={(e) => setBatteries(e.target.value)}
              placeholder="1"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
            />
          </label>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1">
            Battery voltage
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[12, 24].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVoltage(v)}
                className={`min-h-[48px] rounded-xl border text-sm font-bold transition ${
                  voltage === v
                    ? "border-[#0f2147] bg-[#0f2147] text-white shadow-sm"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {v} V
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Large On/Off Appliance Cards */}
      <section className="flex flex-col gap-3">
        <div className="px-0.5">
          <h2 className="text-base font-bold text-[#0f2147]">
            Appliances on Backup
          </h2>
          <p className="text-xs text-slate-600">
            Tap a card to turn it on or off, adjust quantity, or edit watts.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {loads.map((item) => {
            const numericWatts = Number(item.watts);
            const itemSubtotal =
              item.enabled && Number.isFinite(numericWatts) && numericWatts > 0
                ? Math.round(numericWatts * item.quantity * 100) / 100
                : 0;

            return (
              <div
                key={item.key}
                className={`rounded-2xl border-2 p-4 shadow-sm transition ${
                  item.enabled
                    ? "border-[#f5a623] bg-white"
                    : "border-slate-200 bg-slate-50 opacity-85"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleLoad(item.key)}
                  aria-pressed={item.enabled}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 text-left"
                >
                  <div>
                    <h3 className="text-base font-bold text-[#0f2147]">
                      {item.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {item.enabled
                        ? `${itemSubtotal} W total (${item.quantity} × ${item.watts || 0} W)`
                        : "Off — tap to include"}
                    </p>
                  </div>
                  <span
                    className={`inline-flex min-h-[36px] min-w-[68px] items-center justify-center rounded-xl px-3 text-xs font-bold ${
                      item.enabled
                        ? "bg-[#f5a623] text-[#0f2147]"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {item.enabled ? "ON" : "OFF"}
                  </span>
                </button>

                <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 items-end">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-600 mb-1">
                      Quantity
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name} quantity`}
                        onClick={() => updateQuantity(item.key, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-bold text-[#0f2147] hover:bg-slate-100"
                      >
                        −
                      </button>
                      <span className="flex-1 text-center text-base font-bold text-[#0f2147]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name} quantity`}
                        onClick={() => updateQuantity(item.key, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-bold text-[#0f2147] hover:bg-slate-100"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-600 mb-1">
                      Watts each (editable)
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="any"
                      value={item.watts}
                      onChange={(e) => updateWatts(item.key, e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Honest Estimate Disclaimer */}
      <section className="rounded-2xl bg-slate-100 p-4 border border-slate-200">
        <p className="text-xs font-semibold text-slate-700">
          Estimate Notice
        </p>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          This backup duration is an <strong>estimate</strong> using{" "}
          <code>Ah × V × batteries × 0.8 × 0.5</code> divided by total watts.{" "}
          <strong>Older batteries run out sooner</strong>, and real backup time
          also depends on battery health, charge level, and inverter losses.
        </p>
      </section>
    </div>
  );
}
