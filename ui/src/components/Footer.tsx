import Link from "next/link";
import { LogoIcon } from "./LogoIcon";

const BG    = "#0A0A0A";
const CREAM = "#F3F0E7";
const PINK  = "#FF2A6D";
const MONO  = "var(--font-mono-var), monospace";

const NAV_LINKS = {
  Produs: [
    { label: "Căutare", href: "/#cautare" },
    { label: "Vinde", href: "/vinde" },
    { label: "Discovery", href: "/discovery" },
    { label: "Premium", href: "/pricing" },
    { label: "Trenduri", href: "/trenduri" },
    { label: "Statistici live", href: "/stats" },
    { label: "Developer API", href: "/developers" },
  ],
  Legal: [
    { label: "Politică de confidențialitate", href: "/confidentialitate" },
    { label: "Termeni", href: "/termeni" },
    { label: "Cookie-uri", href: "/confidentialitate/#cookie-uri" },
  ],
  Development: [
    { label: "MCP, API și integrări", href: "/development" },
  ],
};


export function Footer() {
  return (
    <footer
      className="px-6 py-14"
      style={{ background: BG, fontFamily: MONO, borderTop: "2px solid #1A1A1A" }}
    >
      <div className="max-w-[1280px] mx-auto">

        {/* Brand, product links and legal links */}
        <div
          className="grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-0"
          style={{ borderBottom: `1px solid ${CREAM}12` }}
        >
          {/* Col 1: Brand */}
          <div
            className="flex flex-col gap-5 pb-10 md:pb-14 md:pr-8"
            style={{ borderRight: `1px solid ${CREAM}12` }}
          >
            <Link href="/" className="flex items-center gap-3">
              <LogoIcon size={24} color={CREAM} eyeColor={BG} />
              <span className="text-[13px] tracking-widest uppercase" style={{ color: CREAM }}>
                LiberGent
              </span>
            </Link>
            <p className="text-[12px] leading-relaxed" style={{ color: `${CREAM}55` }}>
              Cel mai puternic motor de căutare agentic pentru produse noi sau folosite din România.
            </p>
            <div className="flex items-center gap-2 text-[10px] tracking-widest uppercase" style={{ color: `${CREAM}33` }}>
              <div style={{ width: 4, height: 4, background: PINK, flexShrink: 0 }} />
              <span>Observă · Analizează · Livrează</span>
            </div>
          </div>

          {/* Link groups */}
          {Object.entries(NAV_LINKS).map(([section, items]) => (
            <div
              key={section}
              className="flex flex-col gap-5 pb-10 md:pb-14 md:px-8"
              style={{ borderRight: `1px solid ${CREAM}12` }}
            >
              <div className="text-[10px] tracking-widest uppercase" style={{ color: `${CREAM}44` }}>
                {section}
              </div>
              <ul className="flex flex-col gap-3">
                {items.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-[12px] opacity-40 hover:opacity-100 transition-opacity duration-150"
                      style={{ color: CREAM }}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom strip */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6">

          {/* Left: pink dot + copyright */}
          <div className="flex items-center gap-2.5">
            <div style={{ width: 6, height: 6, background: PINK, flexShrink: 0 }} />
            <span className="text-[11px]" style={{ color: `${CREAM}33` }}>
              © 2026 LiberGent — Toate drepturile rezervate.
            </span>
          </div>

          <nav aria-label="Rețele sociale" className="flex items-center gap-2 text-[#F3F0E7]">
            <a href="https://www.instagram.com/explore/search/keyword/?q=libergent" target="_blank" rel="noopener noreferrer"
              aria-label="Caută LiberGent pe Instagram" title="Caută LiberGent pe Instagram" className="grid size-11 place-items-center border border-white/25 hover:border-[#FF2A6D] hover:text-[#FF2A6D]">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" stroke="none" fill="currentColor"/>
              </svg>
            </a>
            <a href="https://www.tiktok.com/search?q=libergent" target="_blank" rel="noopener noreferrer"
              aria-label="Caută LiberGent pe TikTok" title="Caută LiberGent pe TikTok" className="grid size-11 place-items-center border border-white/25 hover:border-[#FF2A6D] hover:text-[#FF2A6D]">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13 2h3.5a5.6 5.6 0 0 0 5.3 5.4v3.5a9 9 0 0 1-5.3-1.8v6.8a6.7 6.7 0 1 1-6.7-6.7l1.1.1v3.6a3.2 3.2 0 1 0 2.1 3V2Z"/>
              </svg>
            </a>
          </nav>

          {/* Right: tagline + dot */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px]" style={{ color: `${CREAM}2A` }}>
              Caută produse. Compară oferte. Alege mai bine.
            </span>
            <div style={{ width: 4, height: 4, background: PINK, opacity: 0.5, flexShrink: 0 }} />
          </div>

        </div>
      </div>
    </footer>
  );
}
