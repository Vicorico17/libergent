import type { SearchResultItem } from "@/app/search/search-data"

type MarketSample = {
  count: number
  averageRon: number
  lowestRon: number
  site: string
  url: string
  shippingRon: number | null
  delivered?: { totalRon: number; count: number; site: string; url: string } | null
  warranty: string
  availability: string
  fetchedAt: string | null
  sourceAgeLabel?: string
}

export type DealInsights = {
  productKey: string
  title: string
  retail: MarketSample | null
  used: MarketSample | null
  refurbished: MarketSample | null
  savingsRon: number | null
  savingsPct: number | null
  belowUsedAveragePct: number | null
  history: {
    windowDays: number
    days: number
    series: { date: string; retailRon: number }[]
    lowestRon: number | null
    lowestDate: string | null
  }
}

const money = (value: number) => value.toLocaleString("ro-RO", { maximumFractionDigits: 2 }) + " lei"
const shortDate = (date: string) => new Date(date).toLocaleDateString("ro-RO", { dateStyle: "medium", timeZone: "UTC" })
const markets = [
  ["used", "Second-hand"],
  ["refurbished", "Recondiționat"],
  ["retail", "Nou în magazin"],
] as const

function History({ history }: { history: DealInsights["history"] }) {
  if (!history.days || !history.lowestDate || !history.lowestRon) return null
  return (
    <details className="border-t border-black/20 text-xs">
      <summary className="cursor-pointer px-5 py-4 font-bold">
        Minim retail anterior · {money(history.lowestRon)} pe {shortDate(history.lowestDate)}
      </summary>
      <p className="px-5 pb-3 text-black/70">
        Avem prețuri din {history.days === 1 ? "o zi" : history.days + " zile"} din ultimele {history.windowDays} de zile, fără ziua de azi.
      </p>
      <div className="max-h-60 overflow-auto px-5 pb-4">
        <table className="w-full text-left tabular-nums">
          <caption className="sr-only">Cele mai mici prețuri observate la produsele noi</caption>
          <thead><tr><th scope="col">Data</th><th scope="col" className="text-right">Minim retail</th></tr></thead>
          <tbody>{history.series.slice().reverse().map(point => (
            <tr key={point.date} className="border-t border-black/10">
              <td className="py-2">{shortDate(point.date)}</td><td className="text-right">{money(point.retailRon)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </details>
  )
}

export function PriceIntelligence({ insights, candidates = [], onInspect }: {
  insights?: DealInsights | null
  candidates?: SearchResultItem[]
  onInspect?: (item: SearchResultItem) => void
}) {
  if (!insights) return null
  const active = markets.filter(([key]) => insights[key])
  const count = active.reduce((sum, [key]) => sum + (insights[key]?.count ?? 0), 0)
  if (!active.length || (count < 2 && !insights.history.days)) return null
  const { savingsRon, savingsPct, belowUsedAveragePct } = insights
  return (
    <section aria-label="Comparație de prețuri" className="overflow-hidden border-2 border-[#111] bg-[#fffdf5] text-[#111]">
      <header className="p-5">
        <h2 className="text-lg font-bold">Ce prețuri am găsit pentru acest model?</h2>
        <p className="mt-1 break-words text-sm text-black/75">{insights.title}</p>
      </header>
      <div className={"grid gap-px border-y border-black/20 bg-black/20 " +
        (active.length === 3 ? "md:grid-cols-3" : active.length === 2 ? "md:grid-cols-2" : "")}>
        {active.map(([key, label]) => {
          const sample = insights[key]!
          const delivered = sample.delivered
          const alternative = delivered && delivered.url !== sample.url && candidates.find(item => item.url === delivered.url)
          const offer = sample.url ? candidates.find(item => item.url === sample.url) : undefined
          return (
            <article key={key} className="flex min-w-0 flex-col gap-2 bg-white p-5 text-xs">
              <h3 className="font-bold uppercase tracking-wide">{label}</h3>
              <p className="break-words text-2xl font-bold tabular-nums">{money(sample.lowestRon)}</p>
              <p className="break-words font-bold">{sample.site || "Sursă neprecizată"}</p>
              <p className="text-black/70">
                {sample.count > 1 ? "Media celor " + sample.count + " oferte este " + money(sample.averageRon) + "." : "O singură ofertă comparabilă."}
              </p>
              {sample.shippingRon != null && <p>{sample.shippingRon === 0 ? "Livrare gratuită" :
                money(sample.lowestRon + sample.shippingRon) + " cu livrare"}</p>}
              {sample.shippingRon == null && <p>Cost de livrare necunoscut</p>}
              {delivered && delivered.url !== sample.url && <div className="border-t border-black/15 pt-2">
                <p className="font-bold">Cel mai mic total cu livrare cunoscută</p>
                <p>{money(delivered.totalRon)} · {delivered.site}</p>
                <p>Transport cunoscut pentru {delivered.count} din {sample.count} oferte.</p>
                {alternative && onInspect && <button type="button" className="min-h-11 underline"
                  onClick={() => onInspect(alternative)}>Vezi oferta cu livrare</button>}
              </div>}
              {sample.warranty && <p className="break-words">Garanție · {sample.warranty}</p>}
              {sample.sourceAgeLabel ? <p className="text-black/70">Preț raportat de sursă {sample.sourceAgeLabel}</p> :
                sample.fetchedAt && <p className="text-black/70">Preț observat pe {shortDate(sample.fetchedAt)}</p>}
              {key === "retail" && sample.availability === "unknown" && <p className="text-black/70">Stoc neconfirmat</p>}
              {offer && onInspect && <button type="button" className="mt-auto min-h-11 border border-black px-3 font-bold hover:bg-black hover:text-white"
                onClick={() => onInspect(offer)}>Vezi oferta · {label}</button>}
            </article>
          )
        })}
      </div>
      <div className="space-y-2 p-5 text-sm">
        {savingsRon != null && <p className="font-bold">
          {savingsRon > 0 ? "Cel mai mic preț second-hand este cu " + money(savingsRon) +
            (savingsPct ? " (" + savingsPct + "%)" : "") + " sub cel mai mic preț pentru produsul nou."
            : savingsRon < 0 ? "Produsul nou costă cu " + money(-savingsRon) + " mai puțin decât cea mai ieftină ofertă second-hand."
              : "Prețul minim este același pentru produsul nou și cel second-hand."}
        </p>}
        {belowUsedAveragePct != null && belowUsedAveragePct > 0 && <p>
          Minimul second-hand este cu {belowUsedAveragePct}% sub media ofertelor second-hand comparabile.
        </p>}
        <p className="text-xs leading-relaxed text-black/70">
          Comparăm prețurile afișate pentru aceeași configurație, fără transport. Verifică varianta, starea, garanția și prețul final la vânzător.
        </p>
      </div>
      <History history={insights.history} />
    </section>
  )
}
