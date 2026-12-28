"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { discoveryAge } from "./discovery-age";

const types = {
  retail: "Magazine", price_comparison: "Comparatoare", second_hand: "Second-hand",
  refurbished: "Recondiționate", mixed: "Marketplace mixt"
};
const states: Record<string, string> = {quote:"Preț pe unitate",unavailable:"Indisponibil",rate_limited:"Limită de acces",unmatched:"Fără potriviri",empty:"Fără rezultate",blocked:"Acces blocat",timeout:"Timp depășit",skipped:"Sursă exclusă",eligible:"Produse găsite"};
const normalize = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
type Source = {
  label: string; sourceCategory: keyof typeof types;
  publicAudit?: {outcome:string; checkedAt:string; query?:string} | null;
  offerTest?: {observedAt:string; checks:{query:string;state:string;offers?:number;routed:boolean;explicitStock?:number;ms:number}[]} | null;
  domain: string; tier: "free" | "premium"; status: string; selection: string; categories: string[];
  productionValidation?: { checkedAt: string; accepted: number; ok?: boolean; error?: string }[];
  browserValidation?: { checkedAt: string; accepted: number; engine: string; priceVerified: boolean }[];
  directValidation?: { checkedAt: string; queriesChecked: number; queriesWithAcceptedOffers: number;
    checks?: { query: string; ok: boolean; accepted: number; error: string }[] } | null;
};
type Availability = "available" | "empty" | "failed" | "unknown";
const AVAILABILITY_ORDER: Record<Availability, number> = { available: 0, empty: 1, failed: 1, unknown: 2 };

function evidence(source: Source) {
  const checks = (source.productionValidation || []).filter(check => Number.isFinite(Date.parse(check.checkedAt)));
  const latestProduction = checks.reduce((latest, check) => check.checkedAt > latest ? check.checkedAt : latest, "");
  const direct = source.directValidation;
  const browser = (source.browserValidation || [])
    .filter(check => check.accepted > 0 && check.priceVerified && Number.isFinite(Date.parse(check.checkedAt)))
    .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))[0];
  if (browser && (!direct || browser.checkedAt.slice(0, 10) >= direct.checkedAt.slice(0, 10)) &&
    (!latestProduction || browser.checkedAt.slice(0, 10) >= latestProduction.slice(0, 10))) {
    return { state: "available" as Availability, date: browser.checkedAt,
      detail: `${browser.accepted} oferte · Cloudflare Browser Run (${browser.engine})`, reason: "" };
  }
  if (latestProduction && (!direct || latestProduction.slice(0, 10) >= direct.checkedAt.slice(0, 10))) {
    const latest = checks.filter(check => check.checkedAt.slice(0, 10) === latestProduction.slice(0, 10));
    const accepted = latest.filter(check => check.accepted > 0).length;
    const failed = latest.every(check => check.ok === false);
    return { state: (accepted ? "available" : failed ? "failed" : "empty") as Availability, date: latestProduction,
      detail: `${accepted}/${latest.length} căutări cu oferte · pe site`, reason: failed ? latest[0]?.error || "Verificarea a eșuat." : "" };
  }
  if (direct && direct.queriesChecked > 0 && Number.isFinite(Date.parse(direct.checkedAt))) {
    const failed = direct.checks?.length === direct.queriesChecked && direct.checks.every(check => !check.ok);
    return { state: (direct.queriesWithAcceptedOffers > 0 ? "available" : failed ? "failed" : "empty") as Availability, date: direct.checkedAt,
      detail: `${direct.queriesWithAcceptedOffers}/${direct.queriesChecked} căutări cu oferte · test direct`,
      reason: failed ? direct.checks?.[0]?.error || "Verificarea a eșuat." : "" };
  }
  return { state: "unknown" as Availability, date: "", detail: "Nu există încă o verificare publicată.", reason: "" };
}

function StatusBadge({ state }: { state: Availability }) {
  const label = state === "available" ? "Oferte" : state === "empty" ? "Fără oferte" : state === "failed" ? "Eroare" : "Neverificat";
  const color = state === "available" ? "border-[#16a34a] bg-[#dcfce7] text-[#14532d]"
    : state === "unknown" ? "border-[#999] bg-[#eee] text-[#555]" : "border-[#dc2626] bg-[#fee2e2] text-[#991b1b]";
  return <span className={`shrink-0 border px-2 py-1 text-[10px] font-bold uppercase ${color}`}>{label}</span>;
}

export function DiscoveryStatus() {
  const [sources, setSources] = useState<Source[]>([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [tier,setTier] = useState("");
  const [kind,setKind] = useState("");
  const [mode,setMode] = useState("");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    fetch("/api/sources", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Sources unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.sources)) throw new Error("Invalid catalog");
        if (active) {
          setLoadedAt(Date.now());
          setSources(payload.sources.filter((source: Source) => typeof source?.domain === "string"));
        }
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { clearTimeout(timeout); if (active) setLoading(false); });
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [attempt]);
  const rows = sources.map(source => ({ source, check: evidence(source) }))
    .sort((a, b) => AVAILABILITY_ORDER[a.check.state] - AVAILABILITY_ORDER[b.check.state]
      || a.source.domain.localeCompare(b.source.domain, "ro"));
  const tested = sources.filter(s=>s.offerTest);
  const hits = (s: Source) => s.offerTest?.checks.filter(c=>c.routed && Number(c.offers)>0).length ?? 0;
  const results = tested.filter(s=>hits(s)>0);
  const blocked = sources.filter(s=>s.publicAudit?.outcome==="blocked");
  const filtered = rows.filter(({source:s}) =>
    (!tier || s.tier===tier) && (!kind || s.sourceCategory===kind) &&
    (!mode || (mode==="offers" ? hits(s)>0 : mode==="blocked" ? s.publicAudit?.outcome==="blocked" :
      mode==="untested" ? !s.offerTest : s.offerTest && !hits(s))) &&
    normalize([s.domain,s.label,types[s.sourceCategory],...s.categories,...(s.offerTest?.checks.map(c=>c.query) || [])].join(" ")).includes(normalize(query)));
  const control = "min-w-0 min-h-12 border border-black/40 bg-white px-3 text-xs font-bold";
  if (loading) return <p role="status" className="py-12">Se încarcă sursele…</p>;
  if (error) return <button className={control} onClick={()=>{setError(false);setLoading(true);setAttempt(v=>v+1)}}>Catalog indisponibil. Încearcă din nou</button>;
  return <section className="mt-8" aria-label="Catalogul surselor">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[[sources.length,"Surse în catalog"],[tested.length,"Testate pentru preț"],[results.length,"Cu oferte la test"],[blocked.length,"Blocate la audit"]].map(([value,label],i)=>
        <div key={label} className={"border-2 border-black p-4 "+(i===2?"bg-[#dcfce7]":"bg-white")}>
          <strong className="block text-3xl">{value}</strong><span className="text-xs">{label}</span>
        </div>)}
    </div>
    <p className="my-4 text-xs leading-relaxed">Testele de preț numără sursele cu cel puțin o ofertă relevantă în lei. Auditul inițial a verificat accesul separat. Datele sunt istorice și nu garantează stocul actual.</p>
    <div className="flex flex-wrap gap-2">
      {["",...Object.keys(types)].map(key=><button key={key} aria-pressed={kind===key} onClick={()=>setKind(key)}
        className={"min-h-11 border border-black px-3 text-xs font-bold "+(kind===key?"bg-black text-white":"bg-white hover:bg-pink-100")}>
        {types[key as keyof typeof types] || "Toate"} · {sources.filter(s=>!key||s.sourceCategory===key).length}
      </button>)}
    </div>
    <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
      <label className={control+" flex items-center gap-2"}><Search size={16} aria-hidden="true"/>
        <input aria-label="Caută în catalog" placeholder="Sursă, categorie sau produs testat" className="min-w-0 flex-1 py-3" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <select aria-label="Plan" className={control} value={tier} onChange={e=>setTier(e.target.value)}><option value="">Toate planurile</option><option value="free">Free</option><option value="premium">Premium</option></select>
      <select aria-label="Rezultat" className={control} value={mode} onChange={e=>setMode(e.target.value)}>
        <option value="">Toate rezultatele</option><option value="offers">Cu oferte la test</option><option value="none">Fără preț confirmat</option><option value="untested">Fără test de preț</option><option value="blocked">Blocate la audit</option>
      </select>
    </div>
    <div className="flex min-h-12 items-center justify-between text-xs"><span role="status">{filtered.length} din {sources.length} surse</span>
      <button className="min-h-11 underline" onClick={()=>{setKind("");setTier("");setMode("");setQuery("")}}>Șterge filtrele</button></div>
    <div className="divide-y divide-black/15 border-2 border-black bg-white">
      {filtered.map(({source:s,check})=><details key={s.domain} className="group">
        <summary className="cursor-pointer list-none p-4 hover:bg-[#fff1f6] group-open:bg-[#fff1f6]">
          <span className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <strong className="break-all text-sm">{s.domain}</strong>
            <span className="text-xs">{types[s.sourceCategory]} · {s.tier==="free"?"Free":"Premium"}</span>
            <span className="flex items-center gap-2 text-xs">
              {s.offerTest ? <><StatusBadge state={hits(s)?"available":check.state}/>{hits(s)}/{s.offerTest.checks.length} căutări cu preț</> :
              s.publicAudit?.outcome==="blocked"?"Acces blocat la audit":"Fără test de preț"}
            </span>
            <span className="text-xs underline">Detalii <span className="inline-block group-open:rotate-180">↓</span></span>
          </span>
        </summary>
        <div className="space-y-2 bg-[#fffdf7] p-4 text-xs leading-relaxed">
          {s.offerTest && <p className="font-bold">Test de preț · {discoveryAge(s.offerTest.observedAt,loadedAt)}</p>}
          {s.offerTest?.checks.map(c=><div key={c.query} className="flex flex-wrap justify-between gap-2 border-b border-black/10 py-2">
            <a className="font-bold underline" href={"/search/?q="+encodeURIComponent(c.query)}>Caută „{c.query}” ↗</a>
            <span>{c.offers ? c.offers+" oferte · "+(c.explicitStock||0)+" cu stoc indicat" : states[c.state] || "Fără preț"} · {c.ms} ms</span>
          </div>)}
          {s.publicAudit && <p>Audit inițial · {discoveryAge(s.publicAudit.checkedAt,loadedAt)} · {states[s.publicAudit.outcome] || "Fără ofertă confirmată"} {s.publicAudit.query && " · "+s.publicAudit.query}</p>}
          {check.date && <p>{discoveryAge(check.date,loadedAt)} · {check.detail}</p>}
          {s.publicAudit?.outcome!=="skipped" && <a className="inline-block py-2 underline" target="_blank" rel="noopener noreferrer" href={"https://"+s.domain}>Deschide {s.label || s.domain} ↗</a>}
        </div>
      </details>)}
      {!filtered.length && <p className="p-5">Nicio sursă pentru filtrele alese.</p>}
    </div>
  </section>;
}
