import Link from "next/link";
import Header from "@/components/Header";
import BillModule from "@/components/BillModule";
import UnitMonitor from "@/components/UnitMonitor";

export default function BillPage() {
  return (
    <>
      <Header
        title="Bijli Dost"
        subtitle="Bill summary & smart unit monitor"
        showBack
      />
      <main className="flex-1 px-4 py-4 flex flex-col gap-5">
        <BillModule />

        <UnitMonitor />

        <section className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#0f2147]">
              See which appliances use the most units
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Estimate monthly units by appliance in the shared Appliance
              Consumption tool.
            </p>
          </div>
          <Link
            href="/appliances"
            className="shrink-0 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#f5a623] px-3.5 text-xs font-bold text-[#0f2147] transition hover:bg-[#e59819]"
          >
            Appliances →
          </Link>
        </section>

        <section className="mt-auto rounded-2xl bg-slate-100 p-3.5 border border-slate-200">
          <p className="text-xs text-slate-600 leading-relaxed">
            Privacy rule: Bill photos, names, addresses, QR contents, and
            account or meter numbers are never stored or logged.
          </p>
        </section>
      </main>
    </>
  );
}
