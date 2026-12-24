"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Camera, Laptop, Search, ShieldCheck, Smartphone, Watch } from "lucide-react";
import { ImageSearch } from "@/components/ImageSearch";
import { RecentSearches } from "@/components/RecentSearches";

const examples = [
  {
    label: "Telefoane", Icon: Smartphone, model: "iPhone 16 Pro 256 GB",
    compare: "Compară aceeași capacitate de stocare. Varianta Pro Max are alt preț.",
    inspect: "Cere istoricul pieselor și starea bateriei. Verifică dacă poți activa telefonul cu propriul cont.",
  },
  {
    label: "Laptopuri", Icon: Laptop, model: "MacBook Pro M4 14",
    compare: "Verifică diagonala, memoria și stocarea. M4 și M4 Pro sunt procesoare diferite.",
    inspect: "Testează ecranul și porturile. Cere numărul de cicluri ale bateriei și verifică blocarea de activare.",
  },
  {
    label: "Foto", Icon: Camera, model: "Sony Alpha A7 IV",
    compare: "Separă ofertele pentru corpul aparatului de pachetele care includ un obiectiv.",
    inspect: "Cere fotografii originale făcute cu aparatul. Testează focalizarea și verifică senzorul pe un fundal uniform.",
  },
  {
    label: "Ceasuri", Icon: Watch, model: "Rolex Submariner 124060",
    compare: "Verifică referința exactă și anul. Cutia, actele și istoricul de service pot influența prețul.",
    inspect: "Programează o verificare la un ceasornicar independent înainte de plată. Fotografiile nu confirmă autenticitatea.",
  },
];

function searchUrl(query: string) {
  return `/search?q=${encodeURIComponent(query.trim())}`;
}

export function Hero() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const router = useRouter();
  const current = examples[selected];

  return (
    <section id="cautare" className="bg-[#F3F0E7] text-[#101010]">
      <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-4 pt-24 pb-12 sm:px-8 md:pt-36 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:px-12 lg:pt-40 lg:pb-20">
        <div className="min-w-0">
          <h1 className="text-[clamp(2.35rem,5vw,4.75rem)] leading-[1.03] font-bold tracking-[-0.05em] text-balance">
            Găsește cel mai bun deal<br />din România<span className="text-[#C51D55]">.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-black/75 lg:text-lg">
            LiberGent te ajută să cumperi și să vinzi în România. Caută produse noi,
            second-hand și recondiționate pe marketplace-uri și în magazine, compară ofertele
            și îți explică avantajele, prețurile și riscurile. LiberGent pregătește discuția
            cu vânzătorul și te ajută să finalizezi negocierea. Iar când vinzi, creezi anunțul o singură
            dată și îl refolosești pe mai multe platforme.
          </p>

          <form
            role="search"
            className="mt-6 flex flex-col border-2 border-black bg-white shadow-[4px_4px_0_#101010] focus-within:ring-2 focus-within:ring-[#C51D55] focus-within:ring-offset-2 sm:flex-row lg:flex-col xl:flex-row"
            onSubmit={event => {
              event.preventDefault();
              if (query.trim()) router.push(searchUrl(query));
            }}
          >
            <div className="flex min-h-14 min-w-0 flex-1 items-center gap-2 pl-3">
              <Search size={20} className="shrink-0" aria-hidden="true" />
              <input
                type="search" aria-label="Ce produs cauți?" required pattern=".*\S.*"
                value={query} onChange={event => setQuery(event.target.value)}
                placeholder="Caută iPhone, laptop, mobilă..."
                className="min-w-0 flex-1 py-3 text-base outline-none"
                autoComplete="off"
              />
              <ImageSearch onSearch={q => { setQuery(q); router.push(searchUrl(q)); }} />
            </div>
            <button type="submit" className="flex min-h-14 items-center justify-center gap-3 bg-[#101010] px-5 font-mono text-xs font-bold tracking-wide text-white uppercase transition-colors hover:bg-[#FF4F8B] hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2">
              Caută gratuit <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
          <nav aria-label="Căutări sugerate" className="mt-5 flex flex-wrap gap-2">
            {examples.map(({ model }) => (
              <Link key={model} href={searchUrl(model)} prefetch={false}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/30 bg-white/40 px-3 text-xs font-semibold hover:border-black hover:bg-white">
                {model} <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <div className="mt-6"><RecentSearches /></div>
        </div>

        <aside aria-labelledby="buyer-guide" className="min-w-0 border-2 border-black bg-[#171817] p-5 text-[#F3F0E7] shadow-[6px_6px_0_#FF4F8B] sm:p-8">
          <h2 id="buyer-guide" className="flex items-center gap-3 font-mono text-xs font-bold tracking-widest uppercase">
            <ShieldCheck className="text-[#FF78A5]" aria-hidden="true" /> Înainte să cumperi
          </h2>
          <div role="group" aria-label="Alege categoria" className="my-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {examples.map(({ label, Icon }, index) => (
              <button key={label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}
                className="flex flex-col items-center gap-2 border border-white/30 py-3 text-xs font-semibold hover:border-white aria-pressed:border-[#FF78A5] aria-pressed:bg-[#FF78A5] aria-pressed:text-black">
                <Icon size={22} aria-hidden="true" />{label}
              </button>
            ))}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{current.model}</h3>
            <dl className="mt-5 space-y-4">
              {[[ "01", "Compară", current.compare ], [ "02", "Verifică", current.inspect ]].map(([number, label, tip]) => (
                <div key={number} className="border-t border-white/20 pt-4">
                  <dt className="font-mono text-xs font-bold tracking-wider uppercase"><span className="mr-3 text-[#FF78A5]">{number}</span>{label}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-white/85">{tip}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Link href={searchUrl(current.model)} prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#FF99BC] underline underline-offset-4">
            Caută {current.model} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <p className="mt-3 text-xs leading-relaxed text-white/70">LiberGent nu autentifică produsele. Evită plata în avans dacă nu poți verifica produsul și vânzătorul.</p>
        </aside>
      </div>
    </section>
  );
}
