import "./globals.css";

export const metadata = {
  title: "Bijli Dost — Understand Bills, GridWatch & Appliances",
  description:
    "Mobile-first electricity companion for Karachi households: understand bills in Urdu, track community outage reports, and estimate appliance consumption.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#f4f6fa] text-slate-900 min-h-screen overflow-x-hidden">
        <div className="mx-auto min-h-screen w-full max-w-md flex flex-col bg-[#f4f6fa] shadow-sm">
          {children}
        </div>
      </body>
    </html>
  );
}
