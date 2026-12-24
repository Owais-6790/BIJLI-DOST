import Link from "next/link";
import Header from "@/components/Header";

const MODULES = [
  {
    href: "/bill",
    badge: "01",
    title: "Bijli Dost",
    urduTitle: "بل اور میٹر",
    description:
      "Scan or enter your bill, monitor meter units, and get a clear Urdu explanation.",
    cta: "Open Bill & Monitor",
    accentBorder: "border-l-[#f5a623]",
    iconBg: "bg-[#fef3d6] text-[#9a6300]",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M8 13h8" />
        <path d="M8 17h5" />
      </svg>
    ),
  },
  {
    href: "/gridwatch",
    badge: "02",
    title: "GridWatch",
    urduTitle: "علاقائی بجلی رپورٹس",
    description:
      "Report local power issues, confirm community reports, and share restoration updates.",
    cta: "Open Community Reports",
    accentBorder: "border-l-emerald-600",
    iconBg: "bg-emerald-50 text-emerald-700",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: "/appliances",
    badge: "03",
    title: "Appliance Consumption",
    urduTitle: "آلات کی بجلی کا اندازہ",
    description:
      "Add household appliances, estimate monthly units, and see the largest contributor.",
    cta: "Estimate Appliances",
    accentBorder: "border-l-sky-600",
    iconBg: "bg-sky-50 text-sky-700",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M8 15v2" />
        <path d="M12 11v6" />
        <path d="M16 7v10" />
      </svg>
    ),
  },
];

export default function HomePage() {
  return (
    <>
      <Header subtitle="Power at Home • Karachi" />

      <main className="flex-1 px-4 py-5 flex flex-col gap-5">
        <section className="rounded-2xl bg-[#0f2147] text-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#f5a623]">
            One app, three tools
          </p>
          <p dir="rtl" lang="ur" className="mt-1.5 text-base font-semibold text-white">
            اپنا بجلی کا بل سمجھیں، یونٹس مانیٹر کریں اور علاقائی مسائل دیکھیں
          </p>
          <p className="mt-1 text-sm text-slate-200 leading-snug">
            Choose an option below to get started.
          </p>
        </section>

        <section aria-label="Modules" className="flex flex-col gap-4">
          {MODULES.map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className={`group block rounded-2xl bg-white p-4 border border-slate-200 border-l-4 ${mod.accentBorder} shadow-sm transition active:scale-[0.99] hover:shadow-md`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-xl ${mod.iconBg}`}
                >
                  {mod.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-400">
                      {mod.badge}
                    </span>
                    <span
                      dir="rtl"
                      lang="ur"
                      className="text-xs font-semibold text-slate-600"
                    >
                      {mod.urduTitle}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#0f2147] leading-snug mt-0.5">
                    {mod.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex min-h-[48px] items-center justify-between rounded-xl bg-slate-50 px-4 text-sm font-semibold text-[#0f2147] border border-slate-200 group-hover:bg-[#0f2147] group-hover:text-white group-hover:border-[#0f2147] transition">
                <span>{mod.cta}</span>
                <span aria-hidden="true" className="text-base">
                  →
                </span>
              </div>
            </Link>
          ))}
        </section>

        <footer className="mt-auto pt-2 pb-4 text-center">
          <p className="text-xs text-slate-500 leading-relaxed">
            Calculated values are estimates, not measured usage. Community reports
            are user-submitted signals, not official K-Electric complaints.
          </p>
        </footer>
      </main>
    </>
  );
}
