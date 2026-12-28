"use client"

import { useState } from "react"
import type { SearchPayload } from "@/app/search/search-data"
import { parseManualPrice } from "@/lib/facebook-comparison"
import { resalePermalink, resaleSearches, retailSearches, retailHomepages } from "../../../../src/resale-fallback.js"

const external = { target: "_blank", rel: "noopener noreferrer", referrerPolicy: "no-referrer" } as const
const format = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" })
type Note = { label: string; url: string; price: number; title: string }

export function RetailFallback({ query, payload }: { query: string; payload: SearchPayload | null }) {
  const shops = retailSearches(query, payload?.results)
  const homes = retailHomepages(query, payload?.results)
  if (!shops.length && !homes.length) return null
  return (
    <section className="mb-3 border border-black bg-white p-4 text-sm text-black">
      <h2 className="font-bold">Verifică prețurile direct pe site</h2>
      <p className="mt-1 text-xs">Aceste surse nu au r&#259;spuns complet. Linkurile se deschid separat. Pre&#539;urile g&#259;site manual nu intr&#259; &#238;n clasament.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {shops.map(shop => <a key={shop.site} href={shop.url} {...external}
          className="inline-flex min-h-11 items-center border border-black px-3 font-bold">{shop.label} ↗</a>)}
      </div>
      {homes.length > 0 && <div className="mt-3 text-xs">
        <p>Magazine unde po&#539;i c&#259;uta manual produsul</p>
        <div className="flex flex-wrap gap-x-4">
          {homes.map(shop => <a key={shop.site} href={shop.url} {...external}
            className="inline-flex min-h-11 items-center underline">{shop.site} &#8599;</a>)}
        </div>
      </div>}
    </section>
  )
}

export function ResaleFallback({ query, payload }: { query: string; payload: SearchPayload | null }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [error, setError] = useState("")
  const shops = resaleSearches(query, payload?.results)
  if (!shops.length) return null
  const field = "block min-h-11 w-full min-w-0 border border-black/40 px-2 text-base"
  return (
    <section className="mb-3 border border-black bg-white p-4 text-sm text-black">
      <h2 className="font-bold">Verifică separat anunțurile lipsă</h2>
      <p className="mt-1 text-xs">Aceste site-uri nu au răspuns complet. Poți continua căutarea în file noi.</p>
      <div className="my-3 flex flex-wrap gap-2">
        {shops.map(shop => <a key={shop.site} href={shop.url} {...external}
          className="inline-flex min-h-11 items-center border border-black px-3 font-bold">{shop.label} ↗</a>)}
      </div>
      <details>
        <summary className="cursor-pointer py-3 text-xs font-bold">Compară manual prețurile{notes.length ? " (" + notes.length + ")" : ""}</summary>
        <p className="mb-3 text-xs">Notele sunt neverificate, rămân doar în această pagină și nu schimbă clasamentul.</p>
        <form autoComplete="off" className="grid gap-2 sm:grid-cols-2" onSubmit={event => {
          event.preventDefault()
          const form = event.currentTarget
          const data = new FormData(form)
          const link = resalePermalink(String(data.get("url")), shops.map(shop => shop.site))
          const price = parseManualPrice(String(data.get("price")))
          const title = String(data.get("title")).trim()
          if (!link) return setError("Copiază adresa HTTPS a unui anunț de pe un site din lista de mai sus.")
          if (!price || !title) return setError("Introdu titlul și prețul în lei, fără separator de mii.")
          setNotes(prev => [{ ...link, price, title }, ...prev.filter(note => note.url !== link.url)]
            .sort((a, b) => a.price - b.price))
          setError("")
          form.reset()
        }}>
          <label>Titlu<input required name="title" maxLength={160} className={field} /></label>
          <label>Preț în lei<input required name="price" inputMode="decimal" maxLength={12} className={field} /></label>
          <label>Link anunț<input required name="url" type="url" maxLength={2048} className={field} /></label>
          <button type="submit" className="min-h-11 self-end bg-black px-3 font-bold text-white">Adaugă</button>
        </form>
        {error && <p role="alert" className="mt-2 text-red-800">{error}</p>}
        <ol aria-live="polite">
          {notes.map(note => <li key={note.url} className="mt-2 flex flex-wrap items-center gap-3 border-t py-2">
            <a {...external} href={note.url} className="min-w-0 flex-1 break-words underline">{note.label} · <bdi>{note.title}</bdi></a>
            <strong>{format.format(note.price)}</strong>
            <button type="button" className="min-h-11 underline" onClick={() => setNotes(prev => prev.filter(n => n.url !== note.url))}>Șterge</button>
          </li>)}
        </ol>
      </details>
    </section>
  )
}
