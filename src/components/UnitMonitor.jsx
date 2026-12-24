"use client";

import { useState } from "react";
import { calculateUnitMonitor } from "@/lib/calc";

export default function UnitMonitor() {
  const [previousReading, setPreviousReading] = useState("");
  const [todayReading, setTodayReading] = useState("");
  const [daysElapsed, setDaysElapsed] = useState("");
  const [cycleDays, setCycleDays] = useState("30");
  const [planningTarget, setPlanningTarget] = useState("300");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [isDemo, setIsDemo] = useState(false);

  function handleCalculate(event) {
    event.preventDefault();
    setError("");
    setIsDemo(false);

    const output = calculateUnitMonitor({
      previousReading,
      todayReading,
      daysElapsed,
      cycleDays,
      planningTarget,
    });

    if (!output.valid) {
      setResult(null);
      setError(output.error);
      return;
    }

    setResult(output);
  }

  function handleLoadDemo() {
    const demo = {
      previousReading: "5000",
      todayReading: "5120",
      daysElapsed: "15",
      cycleDays: "30",
      planningTarget: "300",
    };
    setPreviousReading(demo.previousReading);
    setTodayReading(demo.todayReading);
    setDaysElapsed(demo.daysElapsed);
    setCycleDays(demo.cycleDays);
    setPlanningTarget(demo.planningTarget);
    setError("");
    setResult(calculateUnitMonitor(demo));
    setIsDemo(true);
  }

  function handleReset() {
    setPreviousReading("");
    setTodayReading("");
    setDaysElapsed("");
    setCycleDays("30");
    setPlanningTarget("300");
    setResult(null);
    setError("");
    setIsDemo(false);
  }

  return (
    <section
      aria-labelledby="unit-monitor-heading"
      className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-col gap-4"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-block rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
            Separate Tool
          </span>
          <button
            type="button"
            onClick={handleLoadDemo}
            className="min-h-[32px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-[#0f2147] hover:bg-slate-100"
          >
            Load Demo Readings
          </button>
        </div>
        <h2
          id="unit-monitor-heading"
          className="mt-1.5 text-lg font-bold text-[#0f2147]"
        >
          Smart Unit Monitor
        </h2>
        <p dir="rtl" lang="ur" className="mt-1 text-sm text-slate-700">
          یہ ریڈنگز بل سے نہیں بلکہ سیدھے اپنے بجلی کے میٹر سے دیکھ کر درج کریں۔
        </p>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          Check the numbers directly on your <strong>electricity meter itself</strong>{" "}
          (not the bill page) to see your daily average and estimated units for
          the cycle.
        </p>
      </div>

      <form onSubmit={handleCalculate} className="flex flex-col gap-3">
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">
            Last meter reading (on last reading date)
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={previousReading}
            onChange={(e) => setPreviousReading(e.target.value)}
            placeholder="e.g. 5000"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">
            Today&apos;s meter reading
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={todayReading}
            onChange={(e) => setTodayReading(e.target.value)}
            placeholder="e.g. 5120"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              Days elapsed
            </span>
            <input
              type="number"
              inputMode="numeric"
              step="any"
              min="1"
              value={daysElapsed}
              onChange={(e) => setDaysElapsed(e.target.value)}
              placeholder="e.g. 15"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              Cycle days
            </span>
            <input
              type="number"
              inputMode="numeric"
              step="any"
              min="1"
              value={cycleDays}
              onChange={(e) => setCycleDays(e.target.value)}
              placeholder="30"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
            />
          </label>
        </div>

        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">
            Planning target (units, editable)
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="1"
            value={planningTarget}
            onChange={(e) => setPlanningTarget(e.target.value)}
            placeholder="e.g. 300"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#0f2147]/20"
          />
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="submit"
            className="col-span-2 min-h-[50px] rounded-xl bg-[#0f2147] text-sm font-bold text-white shadow-sm transition active:scale-[0.99] hover:bg-[#173066]"
          >
            Calculate Usage
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[50px] rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Clear
          </button>
        </div>
      </form>

      {result && (
        <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 flex flex-col gap-3">
          {isDemo && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950">
              Demo Data (Sample Readings: 5000 → 5120 over 15 days)
            </div>
          )}
          {result.cycleCompleted && (
            <div className="rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-xs font-semibold text-sky-900">
              Billing cycle completed ({result.daysElapsed} of {result.cycleDays} days).
              Showing actual units used instead of an in-progress forecast.
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-white p-2.5 border border-slate-200">
              <p className="text-[11px] text-slate-500">Used so far</p>
              <p className="text-lg font-bold text-[#0f2147]">{result.usedUnits}</p>
              <p className="text-[10px] text-slate-400">units</p>
            </div>
            <div className="rounded-lg bg-white p-2.5 border border-slate-200">
              <p className="text-[11px] text-slate-500">Daily avg</p>
              <p className="text-lg font-bold text-[#0f2147]">{result.dailyAverage}</p>
              <p className="text-[10px] text-slate-400">units/day</p>
            </div>
            <div className="rounded-lg bg-white p-2.5 border border-slate-200">
              <p className="text-[11px] text-slate-500">
                {result.cycleCompleted ? "Cycle total" : `${result.cycleDays}-day est.`}
              </p>
              <p className="text-lg font-bold text-[#0f2147]">{result.projectedUnits}</p>
              <p className="text-[10px] text-slate-400">
                {result.cycleCompleted ? "actual units" : "est. units"}
              </p>
            </div>
          </div>

          {result.target !== null && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                result.targetStatus === "over"
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {result.targetStatus === "over" && (
                <>
                  <strong>{Math.abs(result.targetDelta)} units above</strong> your{" "}
                  {result.target}-unit planning target
                  {result.cycleCompleted ? " for this completed cycle." : " at your current daily pace (estimate)."}
                </>
              )}
              {result.targetStatus === "under" && (
                <>
                  <strong>{Math.abs(result.targetDelta)} units below</strong> your{" "}
                  {result.target}-unit planning target
                  {result.cycleCompleted ? " for this completed cycle." : " at your current daily pace (estimate)."}
                </>
              )}
              {result.targetStatus === "on" && (
                <>
                  Right on your <strong>{result.target}-unit</strong> planning target.
                </>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Estimate only: based on the meter readings and days you entered. Actual
            bill units depend on the utility&apos;s official meter reading date.
          </p>
        </div>
      )}
    </section>
  );
}
