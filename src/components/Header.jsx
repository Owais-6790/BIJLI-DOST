import Link from "next/link";

export default function Header({ title = "Bijli Dost", subtitle, showBack = false, backHref = "/" }) {
  return (
    <header className="sticky top-0 z-20 w-full bg-[#0f2147] text-white shadow-md">
      <div className="flex items-center gap-3 px-4 py-3.5 min-h-[60px]">
        {showBack ? (
          <Link
            href={backHref}
            aria-label="Back to home"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition active:scale-95 hover:bg-white/20"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f5a623] text-[#0f2147] font-bold">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="truncate text-lg font-bold tracking-tight leading-snug">
              {title}
            </h1>
            {!showBack && (
              <span dir="rtl" lang="ur" className="shrink-0 text-sm text-[#f5a623] font-semibold">
                بجلی دوست
              </span>
            )}
          </div>
          {subtitle && (
            <p className="truncate text-xs text-slate-200 leading-tight mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
