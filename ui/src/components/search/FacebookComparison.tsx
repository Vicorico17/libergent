"use client";

import { useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { marketplaceItem, parseManualPrice } from "@/lib/facebook-comparison";
import { FacebookBatch } from "./FacebookBatch";

type Note = { url: string; title: string; price: number };
type Reference = { title: string; priceLabel: string; source: string };
const field = "mt-1 block min-h-11 w-full min-w-0 border border-black/40 bg-white px-3 text-base font-normal";
const money = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });
const external = { target: "_blank", rel: "noopener noreferrer", referrerPolicy: "no-referrer" } as const;

export function FacebookComparison({ query, reference }: { query: string; reference?: Reference | null }) {
  // Volatile by design. A query or account change remounts this component.
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState("");
  const errorId = useId();
  const list = useRef<HTMLHeadingElement>(null);
  function validation(name: string) {
    return { "aria-invalid": invalid === name, "aria-describedby": invalid === name ? errorId : undefined };
  }
  function addNotes(incoming: Note[]) {
    const valid = new Map<string, Note>();
    for (const note of incoming) {
      const url = marketplaceItem(note.url);
      if (url && note.title.trim() && Number.isFinite(note.price) && note.price > 0) {
        valid.set(url, { url, title: note.title.trim().slice(0, 160), price: note.price });
      }
    }
    setNotes(current => [...valid.values(), ...current.filter(note => !valid.has(note.url))]);
    setError("");
    setInvalid("");
    setNotice("");
  }
  if (!query.trim()) return null;

  return (
    <section aria-label="Comparație manuală Facebook Marketplace" className="min-w-0 border border-[#111] bg-white p-4 text-sm text-[#111]">
      <h2 className="font-bold">Facebook Marketplace · compară cu „{query}”</h2>
      <p className="my-2 text-xs">Lipește textul anunțului în câmpul pentru link sau completează datele mai jos. Verifică prețul înainte de adăugare.</p>
        <p className="bg-[#F5F3EE] p-3 text-xs leading-relaxed">Comparația se șterge când reîncarci pagina sau schimbi căutarea. Anunțurile adăugate aici sunt neverificate și nu apar în clasament.</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
          <h3 className="font-bold">Un singur anunț</h3>
        </div>
        <form autoComplete="off" className="my-4 grid min-w-0 gap-3 text-xs font-bold sm:grid-cols-2 xl:grid-cols-[1fr_1fr_9rem_auto] xl:items-end"
          onInput={() => { setError(""); setInvalid(""); setNotice(""); }}
          onSubmit={event => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            const url = marketplaceItem(String(data.get("item")));
            const title = String(data.get("title")).trim();
            const price = parseManualPrice(String(data.get("price")));
            function fail(name: string, message: string) {
              setInvalid(name);
              setError(message);
              const control = form.elements.namedItem(name);
              if (control instanceof HTMLInputElement) control.focus();
            }
            if (!url) return fail("item", "Deschide anunțul și copiază adresa completă https://www.facebook.com/marketplace/item/… din browser.");
            if (!title) return fail("title", "Completează titlul anunțului.");
            if (price === null) return fail("price", "Scrie prețul în lei, fără separator de mii. Exemplu: 4500,50.");
            addNotes([{ url, title, price }]);
            setNotice(notes.some(note => note.url === url) ? "Anunț actualizat." : "Anunț adăugat.");
            form.reset();
          }}>
          <label className="min-w-0">Link anunț Facebook<input {...validation("item")} onPaste={event => {
            const raw = event.clipboardData.getData("text").trim();
            const link = raw.match(/https?:\/\/[^\s]+/i)?.[0];
            const url = link && marketplaceItem(link);
            const form = event.currentTarget.form;
            if (!form || !link || !url || raw === link) return;
            event.preventDefault();
            const lines = raw.replace(link, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
            const prices = lines.filter(line => /^[\d. ]+(?:,\d{1,2})?\s*(lei|ron)$/i.test(line));
            const title = lines.find(line => !prices.includes(line));
            form.reset();
            event.currentTarget.value = url;
            const nameField = form.elements.namedItem("title");
            const priceField = form.elements.namedItem("price");
            if (title && nameField instanceof HTMLInputElement) nameField.value = title.slice(0, 160);
            if (prices.length === 1 && priceField instanceof HTMLInputElement) {
              const amount = prices[0].replace(/\s*(lei|ron)$/i, "").replace(/^(\d{1,3})[. ](\d{3})(?=,|$)/, "$1$2");
              if (parseManualPrice(amount) !== null) priceField.value = amount;
            }
            setError(""); setInvalid(""); setNotice("Verifică datele anunțului.");
          }} required name="item" type="url" maxLength={2048} className={field} placeholder="https://www.facebook.com/…" /></label>
          <label className="min-w-0">Titlu anunț<input {...validation("title")} required name="title" maxLength={160} className={field} placeholder="Model și variantă" /></label>
          <label className="min-w-0">Preț (RON)<input {...validation("price")} required name="price" inputMode="decimal" maxLength={12} className={field} placeholder="4500" /></label>
          <button type="submit" className="min-h-11 bg-[#FF78A5] px-4">Adaugă local</button>
        </form>
        {error && <p id={errorId} role="alert" className="mb-3 text-xs text-red-800 [overflow-wrap:anywhere]">{error}</p>}
        <p role="status" className="text-xs">{notice}</p>
        {notes.length > 0 && <button type="button" className="mb-2 min-h-11 text-xs font-bold underline underline-offset-4" onClick={() => list.current?.focus()}>Vezi comparația ({notes.length}) ↓</button>}
        <div className="mb-4 border-t border-black/20 pt-4">
          <details>
            <summary className="cursor-pointer py-3 font-bold">Importă mai multe anunțuri</summary>
            <FacebookBatch query={query} onImport={addNotes} />
          </details>
        </div>
        {notes.length > 0 && <h3 ref={list} tabIndex={-1} className="mb-3 scroll-mt-32 font-bold">Comparația ta · {notes.length} {notes.length === 1 ? "anunț" : "anunțuri"}</h3>}
        <div aria-live="polite" aria-relevant="all" className="divide-y divide-black/15 text-xs">
          {notes.length > 0 && reference && (
            <p className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F3EE] p-3">
              <span className="min-w-0 flex-1 basis-44 [overflow-wrap:anywhere]">Reper LiberGent · {reference.source} · {reference.title}</span>
              <strong>{reference.priceLabel}</strong>
            </p>
          )}
          {notes.map(note => (
            <div key={note.url} className="flex flex-wrap items-center gap-3 py-2">
              <a {...external} href={note.url} className="min-w-0 flex-1 basis-44 underline underline-offset-2 [overflow-wrap:anywhere]">Facebook · {note.title} ↗</a>
              <strong>{money.format(note.price)}</strong>
              <button type="button" className="flex size-11 items-center justify-center" aria-label={`Șterge ${note.title}`} onClick={() => { setNotice(""); setNotes(current => current.filter(item => item.url !== note.url)); }}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          ))}
        </div>
        {notes.length > 0 && <p className="mt-2 text-xs">Compară aceeași variantă și stare. Confirmă moneda, prețul și disponibilitatea cu vânzătorul.</p>}
    </section>
  );
}
