"use client"

import { useId, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase-browser"
import { marketplaceItem, parseFacebookBatch } from "@/lib/facebook-comparison"

function MusePilot({ query }: { query: string }) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [links, setLinks] = useState<string[]>([])
  async function search() {
    if (busy) return
    setBusy(true)
    setStatus("")
    setLinks([])
    try {
      const session = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session
      if (!session) return setStatus("Conectează-te cu un cont inclus în pilot.")
      const response = await fetch("/api/muse/discover", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ query, confirm: true }),
      })
      if (!response.ok) return setStatus(response.status === 429 ? "Limita pilotului a fost atinsă. Încearcă mai târziu." : "Pilot indisponibil pentru acest cont sau serviciu.")
      const payload = await response.json()
      const items = (payload.links as string[]).map(marketplaceItem).filter((url): url is string => !!url)
      setLinks(items)
      setStatus(items.length ? "Verifică fiecare link, prețul și locația înainte de a adăuga manual anunțul." : "Muse nu a citat linkuri directe. Pot exista oferte pe Facebook.")
    } catch { setStatus("Nu am putut verifica linkurile. Încearcă direct pe Facebook.") }
    finally { setBusy(false) }
  }
  return <div className="mt-4 border-t py-3 [overflow-wrap:anywhere]">
    <p>Opțional, trimite către Meta căutarea „{query}” pentru linkuri publice. Rezultatele pot fi incomplete.</p>
    <button type="button" className="min-h-11 font-bold underline" disabled={busy} onClick={search}>{busy ? "Căutăm…" : "Trimite căutarea către Meta · pilot"}</button>
    <p role="status">{status}</p>
    {links.map((link, index) => <a key={link} className="block py-3 underline" href={link} rel="noreferrer noopener" target="_blank">Anunț citat {index + 1} · neverificat ↗</a>)}
  </div>
}

export function FacebookBatch({ query, onImport }: {
  query: string
  onImport: (notes: { url: string; title: string; price: number }[]) => void
}) {
  const [text, setText] = useState("")
  const [notice, setNotice] = useState("")
  const help = useId()
  const { notes, skipped } = parseFacebookBatch(text)
  return <div className="min-w-0 text-xs leading-relaxed">
    <label className="block font-bold">Rezultate din Muse
      <textarea className="mt-2 block w-full min-w-0 border border-black bg-white p-3 text-base font-normal" rows={3}
        autoComplete="off" spellCheck={false} value={text} maxLength={12000} aria-describedby={help} aria-invalid={Boolean(text.trim() && !notes.length)}
        placeholder="Titlu | 1200 RON | https://www.facebook.com/marketplace/item/…"
        onChange={event => { setText(event.target.value); setNotice("") }} />
    </label>
    <p id={help} className="mt-2">Un anunț pe rând, maximum 20. Scrie prețul fără separator de mii. Nu include date personale.</p>
    {notes.length > 0 && <ul aria-label="Anunțuri pregătite pentru import" className="mt-2 max-h-48 divide-y divide-black/15 overflow-auto bg-[#F5F3EE] px-3" tabIndex={0}>
      {notes.map(note => <li key={note.url} className="flex flex-wrap justify-between gap-2 py-2"><span className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">{note.title}</span><strong>{note.price.toLocaleString("ro-RO")} RON</strong></li>)}
    </ul>}
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <button type="button" disabled={!notes.length} className="min-h-11 bg-black px-4 font-bold text-white disabled:opacity-40"
        onClick={() => { onImport(notes); setText(""); setNotice(`Adăugate sau actualizate: ${notes.length}. Rânduri ignorate: ${skipped}.`) }}>Importă local</button>
      {text && <button type="button" className="min-h-11 px-2 underline" onClick={() => { setText(""); setNotice("") }}>Golește câmpul</button>}
      <span role="status">{text.trim() ? `Pregătite pentru import: ${notes.length}. Ignorate sau duplicate: ${skipped}.` : notice}</span>
    </div>
    {process.env.NEXT_PUBLIC_MUSE_PILOT === "1" && <MusePilot key={query} query={query} />}
  </div>
}
