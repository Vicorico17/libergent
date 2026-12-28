"use client"

import { useMemo, useState } from "react"
import type { SearchPayload } from "@/app/search/search-data"
import { auditHealth, searchHealth } from "../../../../src/source-health.js"
import audit from "../../../../docs/benchmarks/public-redirects-2026-12-28T13-53-53-484Z.json"

const historical = auditHealth(audit)
const status: Record<string, string> = {
  offers: "Cu oferte", partial: "Rezultate parțiale", empty: "Fără rezultate",
  unmatched: "Fără potriviri", responded: "A răspuns", blocked: "Acces blocat",
  limited: "Acces limitat", timeout: "Timp depășit", unreadable: "Pagină necitită",
  unavailable: "Indisponibilă",
}
const timestamp = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bucharest",
})
const seconds = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 })

export function SourceHealth({ payload }: { payload: SearchPayload | null }) {
  const [history, setHistory] = useState(false)
  const [filter, setFilter] = useState<"all" | "offers" | "issues">("all")
  const current = useMemo(() => searchHealth(payload), [payload])
  if (!current.rows.length) return null
  const report = history ? historical : current
  const rows = report.rows.filter(row => filter === "all" || (filter === "issues" ? row.issue : (row.offers ?? 0) > 0))
  const controls = [
    ["all", "Toate", report.rows.length],
    ["offers", "Cu oferte", report.productive],
    ["issues", "Cu probleme", report.issues],
  ] as const

  return (
    <section aria-label="Starea surselor" className="min-w-0 bg-white text-xs text-[#111]">
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase">{history ? "Test anterior al surselor" : "Starea surselor"}</h3>
          <button type="button" className="min-h-10 font-semibold underline underline-offset-4"
            onClick={() => { setHistory(!history); setFilter("all") }}>
            {history ? "Înapoi la căutare" : "Vezi testul anterior"}
          </button>
        </div>
        <p className="leading-relaxed text-neutral-700">
          {history ? "Test încheiat" : report.cached ? "Căutare salvată" : "Căutare efectuată"}
          {report.observedAt !== null && <> pe <time dateTime={new Date(report.observedAt).toISOString()}>{timestamp.format(report.observedAt)}</time> (ora României)</>}
          {report.credits !== null && <> · Costul căutării {report.credits} {report.credits === 1 ? "credit" : "credite"}</>}
        </p>
        {history && <p className="border-l-2 border-[#FF3366] pl-3 leading-relaxed">
          Am testat prima pagină pentru un termen ales separat pe fiecare site. Aceste rezultate descriu testul din ziua respectivă.
        </p>}
        <div role="group" aria-label="Filtrează sursele" className="flex flex-wrap gap-1">
          {controls.map(([key, label, count]) => (
            <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}
              className="min-h-10 border border-black/25 px-3 text-xs aria-pressed:bg-[#111] aria-pressed:text-white">
              {label} <strong className="tabular-nums">{count}</strong>
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <div tabIndex={0} role="region" aria-label="Rezultate pe surse" className="max-h-96 overflow-auto">
          <table className="w-full table-fixed text-left text-[11px] sm:text-xs">
            <thead className="sticky top-0 bg-[#F5F3EE]">
              <tr>
                <th scope="col" className="w-[41%] py-3 pl-3">Sursă</th>
                <th scope="col" className="w-[33%] py-3 text-right">Oferte / citite</th>
                <th scope="col" className="py-3 pr-3 text-right">Timp</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row, i) => (
                <tr key={row.site + i} className="border-b border-black/10">
                  <th scope="row" className="break-words py-2 pl-3">
                    {row.site || "Sursă fără nume"}
                    {row.query && <span className="block font-normal text-neutral-600">„{row.query}”</span>}
                    <span className={row.issue ? "block font-normal text-red-800" : "block font-normal text-neutral-600"}>{status[row.state]}</span>
                  </th>
                  <td className="text-right"><strong>{row.offers ?? "—"}</strong> / {row.parsed ?? "—"}</td>
                  <td className="pr-3 text-right">{row.duration === null ? "—" : row.duration < 1000 ? Math.round(row.duration) + " ms" : seconds.format(row.duration / 1000) + " s"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="p-3">{filter === "issues" ? "Nicio problemă raportată." : "Nicio ofertă potrivită."}</p>}
      <p className="p-3 leading-relaxed text-neutral-600">
        Oferte acceptate din totalul anunțurilor citite{history ? "" : ", înainte de filtrele din pagină"}. Linia indică date lipsă. Rezultatele parțiale apar și la probleme.
      </p>
    </section>
  )
}
