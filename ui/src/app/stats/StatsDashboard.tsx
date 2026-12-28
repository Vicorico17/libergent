"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LogoIcon } from "@/components/LogoIcon";
import { shoppingStats, sampleStats, validCount, type History, type Source } from "./stats-data";
import styles from "./stats.module.css";

type Snapshot = { history: History | null; sources: Source[] | null; checkedAt: number; errors: string[] };
const format = (value: number | null | undefined) => value == null ? "—" : value.toLocaleString("ro-RO");
function date(value: string | null) {
  return value ? new Date(value).toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" }) : "Nicio activitate înregistrată";
}
async function fetchJson(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Unavailable");
  const data = await response.json();
  if (!data || data.error) throw new Error("Unavailable");
  return data;
}
function Metric({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return <article className={styles.metric} data-accent={accent}><p>{label}</p><strong>{value}</strong><span>{note}</span></article>;
}
export function StatsDashboard() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let disposed = false;
    let busy = false;
    let controller: AbortController | null = null;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      setRefreshing(true);
      controller = new AbortController();
      const timer = setTimeout(() => controller?.abort(), 12_000);
      const results = await Promise.allSettled([
        fetchJson("/api/history", controller.signal).then(data => {
          if (!validCount(data.totals?.searches) || !validCount(data.totals?.uniqueQueries) || !Array.isArray(data.recentSearches) || !Array.isArray(data.dailyTrend)) throw new Error("Invalid history");
          return data as History;
        }),
        fetchJson("/api/sources", controller.signal).then(data => {
          if (!Array.isArray(data.sources)) throw new Error("Invalid sources");
          return data.sources.filter((source: Source) => typeof source?.domain === "string") as Source[];
        }),

      ]);
      clearTimeout(timer);
      if (!disposed) {
        const [history, sources] = results;
        setSnapshot({ history: history.status === "fulfilled" ? history.value : null, sources: sources.status === "fulfilled" ? sources.value : null, checkedAt: Date.now(), errors: results.flatMap((result, index) => result.status === "rejected" ? [["istoricul căutărilor", "catalogul surselor"][index]] : []) });
        setRefreshing(false);
      }
      busy = false;
    }
    void refresh();
    const interval = setInterval(() => void refresh(), 30_000);
    const visible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => { disposed = true; controller?.abort(); clearInterval(interval); document.removeEventListener("visibilitychange", visible); };
  }, [attempt]);

  const history = snapshot?.history || null;
  const sources = snapshot?.sources || null;
  const sample = sampleStats(history);
  const shopping = shoppingStats(history);
  const trend = (history?.dailyTrend || []).filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day.date) && validCount(day.count)).slice(-14);
  const maxDaily = Math.max(1, ...trend.map(day => day.count));

  return <div className={styles.page}>
    <Navbar />
    <main className={styles.main}>
      <header className={styles.hero}>
        <div><p className={styles.eyebrow}>LIBERGENT / ÎN CIFRE</p><h1>Cine găsește<br /><span>oferta câștigătoare?</span></h1><p className={styles.intro}>Vezi de unde vin primele recomandări și câte opțiuni au cumpărătorii la fiecare căutare.</p></div>
        <div className={styles.heroMascot}><LogoIcon size={112} /><span>OBSERVĂ. COMPARĂ. RAPORTEAZĂ.</span></div>
      </header>
      <div className={styles.toolbar}>
        <p role="status"><span className={styles.indicator} data-ok={Boolean(snapshot && !snapshot.errors.length)} />{refreshing ? "Actualizăm datele…" : snapshot?.errors.length ? "Date parțial indisponibile" : "Conectat la datele LiberGent"}<small>Actualizare automată la 30 secunde{snapshot ? ` · ${new Date(snapshot.checkedAt).toLocaleTimeString("ro-RO")}` : ""}</small></p>
        <button type="button" disabled={refreshing} onClick={() => setAttempt(value => value + 1)}><RefreshCw size={14} aria-hidden="true" />Actualizează</button>
      </div>
      {snapshot && snapshot.errors.length > 0 && <p className={styles.error} role="alert">Nu putem încărca: {snapshot.errors.join(", ")}. Valorile lipsă apar ca „—”. Poți reîncerca folosind Actualizează.</p>}
      <section className={styles.metrics} aria-label="Statistici principale">
        <Metric label="Căutări înregistrate" value={format(history?.totals.searches)} note="În istoricul serverului LiberGent" accent />
        <Metric label="Căutări distincte" value={format(history?.totals.uniqueQueries)} note="Termeni diferiți în istoricul serverului" />
        <Metric label="Surse în catalog" value={sources ? format(new Set(sources.map(source => source.domain)).size) : "—"} note="Marketplace-uri și magazine · nu toate sunt active" />
        <Metric label="Oferte pe căutare" value={format(shopping.mean)} note="Media căutărilor recente cu date, inclusiv cele fără rezultate" />
      </section>
      <section className={styles.panel} aria-labelledby="buyers">
        <div className={styles.sectionHeader}><h2 id="buyers">Unde apar cele mai bune oferte?</h2><Link href="/discovery">Vezi toate sursele ↗</Link></div>
        <p className={styles.note}>Din ultimele {history ? sample.size : "–"} căutări salvate. Prima recomandare ține cont de relevanță și preț. Aceeași ofertă poate apărea în mai multe căutări.</p>
        <div className={styles.agentCards}>
          <article className={styles.agentCard}>
            <h3>Top 5 surse după primele recomandări</h3>
            {shopping.leaders.slice(0,5).map(([domain,n],i)=><div className="mt-4" key={domain}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><span className="break-all">{i+1}. {domain}</span><strong>{n}</strong></div>
              <div className="h-2 bg-black/10"><div className={i===0?"h-full bg-[#ff3377]":"h-full bg-black"} style={{width:n/shopping.leaders[0][1]*100+"%"}}/></div>
            </div>)}
            {!shopping.leaders.length && <p className={styles.note}>Nu sunt încă recomandări cu preț și sursă.</p>}
          </article>
          <article className={styles.agentCard}>
            <h3>Câte opțiuni găsești?</h3>
            {shopping.measured ? <>
              <strong className="my-4 block text-4xl">{Math.round(100*(shopping.bins[2]+shopping.bins[3])/shopping.measured)}%</strong>
              <p className={styles.note}>din {shopping.measured} căutări au returnat cel puțin 6 oferte.</p>
              <div className="my-4 flex h-5 overflow-hidden" aria-hidden="true">{shopping.bins.map((n,i)=><div key={i} style={{width:100*n/shopping.measured+"%",background:["#aaa","#ffb5ce","#ff3377","#111"][i]}}/>)}</div>
              {["Fără oferte","1–5 oferte","6–20 de oferte","Peste 20 de oferte"].map((label,i)=><div key={label} className="flex justify-between border-t border-black/15 py-2 text-sm"><span>{label}</span><strong>{shopping.bins[i]}</strong></div>)}
            </> : <p className={styles.note}>Încă nu avem date despre rezultate.</p>}
          </article>
        </div>
      </section>
      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="trend-heading"><p className={styles.eyebrow}>RITMUL CĂUTĂRILOR</p><h2 id="trend-heading">Activitate pe zile</h2><p className={styles.note}>Ultimele {trend.length} zile cu date, din maximum 500 de căutări recente. Zilele sunt în UTC; valorile pot fi parțiale.</p>
          {!history ? <p className={styles.empty}>{snapshot ? "Istoric indisponibil." : "Se încarcă istoricul…"}</p> : !trend.length ? <p className={styles.empty}>Graficul va apărea după primele căutări.</p> : <div className={styles.chart} role="list" aria-label="Căutări pe zi">{trend.map(day => <div key={day.date} role="listitem" className={styles.barColumn} title={`${day.date}: ${day.count} căutări`} aria-label={`${day.date}: ${day.count} căutări`}><span>{format(day.count)}</span><div className={styles.barTrack}><div style={{ height: `${day.count / maxDaily * 100}%` }} /></div><small>{day.date.slice(8)}/{day.date.slice(5, 7)}</small></div>)}</div>}
        </section>
        <section className={styles.panel} aria-labelledby="results-heading"><p className={styles.eyebrow}>CE GĂSIM</p><h2 id="results-heading">Rezultate recente</h2><p className={styles.note}>Eșantion: {history ? sample.size : "—"} căutări recente. Ofertele pot apărea în mai multe căutări; nu sunt produse unice.</p><dl className={styles.results}><div><dt>Oferte returnate</dt><dd>{format(sample.listings)}</dd></div><div><dt>Căutări cu rezultate</dt><dd>{sample.withResults == null ? "—" : `${sample.withResults}%`}</dd></div><div><dt>Răspunsuri reușite de la surse</dt><dd>{sample.sourceSuccess == null ? "—" : `${sample.sourceSuccess}%`}</dd></div></dl><Link href="/#cautare" className={styles.cta}>Pornește o căutare <ArrowUpRight size={18} aria-hidden="true" /></Link></section>
      </div>
      <p className={styles.footnote}>Cifrele provin din istoricul căutărilor salvate și din catalogul LiberGent. Recomandările nu indică vânzări finalizate.</p>
    </main><Footer />
  </div>;
}
