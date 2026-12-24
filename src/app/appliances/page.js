import Link from "next/link";
import Header from "@/components/Header";
import ApplianceModule from "@/components/ApplianceModule";

export default function AppliancesPage() {
  return (
    <>
      <Header
        title="Appliance Consumption"
        subtitle="Estimated monthly units breakdown"
        showBack
      />
      <main className="flex-1 px-4 py-4 flex flex-col gap-4">
        <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#0f2147]">
              UPS / Battery Backup Planner
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Estimate how long your battery can run fans, lights, Wi-Fi, and TV.
            </p>
          </div>
          <Link
            href="/appliances/backup"
            className="shrink-0 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#0f2147] px-3.5 text-xs font-bold text-white transition hover:bg-[#173066]"
          >
            Backup Planner →
          </Link>
        </section>

        <ApplianceModule />
      </main>
    </>
  );
}
