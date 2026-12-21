"use client";

/* eslint-disable @next/next/no-img-element */

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, Bookmark, Clock3, Crown, ExternalLink, LayoutDashboard, LogOut, MessageSquare, Plus, Search, Trash2, UserRound } from "lucide-react";
import { LogoIcon } from "@/components/LogoIcon";
import { AccountCreditBalance } from "@/components/CreditBalance";
import { BillingAction } from "@/components/BillingAction";
import {
  readAccountActivity,
  readSavedListings,
  removeSavedListing,
  writeAccountAlerts,
  writeSavedListingIds,
  type AccountActivityRecord,
  type AccountAlertRecord,
  type SavedListingRecord,
} from "@/lib/account-data";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { AccountSessionState } from "@/lib/use-account-session";

const CREAM = "#F3F0E7";
const INK = "#111111";
const PINK = "#FF4F8B";
const GREEN = "#198754";
const MONO = "var(--font-mono-var), monospace";

type AccountSection = "overview" | "favorites" | "alerts" | "conversations" | "history";
type AccountPlanStatus = "loading" | "premium" | "required" | "error";

type ConversationMessage = {
  id: string;
  direction: "inbound" | "outbound";
  text: string;
  timestamp: string;
};

type SellerConversation = {
  id: string;
  sellerPhone: string;
  marketplace: string;
  listingUrl: string;
  listingTitle: string;
  listingPrice: string;
  status: string;
  lastMessageAt: string;
  lastMessage: string;
  messageCount: number;
  messages: ConversationMessage[];
};

type AlertEvent = {
  id: string;
  event_type: "new_match" | "new_strong_match" | "price_drop" | "better_than_shortlist";
  listing_url: string;
  payload: { title?: string; priceRon?: number; reason?: string; source?: string };
  read_at?: string | null;
  created_at: string;
};

const STATUS_LABELS: Record<string, string> = {
  contacted: "Contactat",
  replied: "A răspuns",
  negotiating: "În negociere",
  unavailable: "Indisponibil",
  deal_agreed: "Acord stabilit",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recent";
  return new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 p-8 text-center" style={{ border: `1px dashed ${INK}66`, background: "white" }}>
      <div className="text-[13px] font-bold uppercase">{title}</div>
      <p className="max-w-lg text-[11px] uppercase leading-relaxed" style={{ color: `${INK}99` }}>{description}</p>
      {action}
    </div>
  );
}

function SectionHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b border-black pb-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: PINK }}>{eyebrow}</div>
        <h1 className="text-[23px] font-bold uppercase leading-tight sm:text-[30px]">{title}</h1>
        <p className="mt-2 text-[11px] uppercase leading-relaxed" style={{ color: `${INK}99` }}>{description}</p>
      </div>
      {action}
    </div>
  );
}

function MetricCard({ label, value, note, onClick }: { label: string; value: number; note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="p-5 text-left transition-transform hover:-translate-y-1" style={{ border: `1px solid ${INK}`, background: "white", boxShadow: `3px 3px 0 ${INK}` }}>
      <div className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: `${INK}88` }}>{label}</div>
      <div className="my-3 text-[30px] font-bold" style={{ color: PINK }}>{value}</div>
      <div className="text-[9px] font-bold uppercase leading-relaxed">{note}</div>
    </button>
  );
}

function PlanBadge({ status }: { status: AccountPlanStatus }) {
  const premium = status === "premium";
  const label = premium ? "Plan Premium" : status === "required" ? "Plan Free" : status === "loading" ? "Verificăm planul" : "Plan indisponibil";
  return (
    <span className="inline-flex w-fit items-center gap-2 px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-[0.12em]" style={{ border: `1px solid ${INK}`, background: premium ? PINK : status === "required" ? CREAM : "white", color: INK }}>
      <Crown size={11} fill={premium ? INK : "none"} />{label}
    </span>
  );
}

export function AccountDashboard({ account, next }: { account: AccountSessionState; next: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [section, setSection] = useState<AccountSection>(params.get("section") === "alerts" ? "alerts" : "overview");
  const [favorites, setFavorites] = useState<SavedListingRecord[]>([]);
  const [alerts, setAlerts] = useState<AccountAlertRecord[]>([]);
  const [activity, setActivity] = useState<AccountActivityRecord[]>([]);
  const [conversations, setConversations] = useState<SellerConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [conversationStatus, setConversationStatus] = useState<"loading" | "ready" | "error">("loading");
  const [conversationError, setConversationError] = useState("");
  const [alertQuery, setAlertQuery] = useState(params.get("q") || "");
  const [alertMode, setAlertMode] = useState("products");
  const [vehicleFilters, setVehicleFilters] = useState(false);
  const [alertBusy, setAlertBusy] = useState(false);
  const busy = useRef(false);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [alertReload, setAlertReload] = useState(0);
  const [planStatus, setPlanStatus] = useState<AccountPlanStatus>("loading");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertPriceMax, setAlertPriceMax] = useState("");
  const [alertYearFrom, setAlertYearFrom] = useState("");
  const [alertMileageMax, setAlertMileageMax] = useState("");
  const [alertLocation, setAlertLocation] = useState("");
  const [alertFrequency, setAlertFrequency] = useState<"daily" | "immediate">("daily");
  const [alertEvents, setAlertEvents] = useState<AlertEvent[]>([]);
  const [alertAccess, setAlertAccess] = useState<"loading" | "ready" | "error">("loading");
  const [signingOut, setSigningOut] = useState(false);
  const selectedConversation = conversations.find((item) => item.id === selectedConversationId) || conversations[0] || null;

  useEffect(() => {
    queueMicrotask(() => {
      setFavorites(readSavedListings(account.userId));
      setActivity(readAccountActivity(account.userId));
    });
  }, [account.userId]);

  useEffect(() => {
    let active = true;
    async function loadAlerts() {
      setAlertAccess("loading");
      const supabase = getSupabaseBrowserClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (!session?.access_token) {
        if (active) setAlertAccess("error");
        return;
      }
      try {
        const response = await fetch("/api/alerts", { headers: { authorization: `Bearer ${session.access_token}` } });
        const payload = await response.json().catch(() => ({}));
        if (!active) return;
        if (!response.ok) throw new Error(payload.error || "Alertele nu au putut fi încărcate.");
        const mapped = (Array.isArray(payload.alerts) ? payload.alerts : []).map((alert: Record<string, unknown>) => ({
          id: String(alert.id || ""), query: String(alert.query || ""), email: String(alert.email || account.email || ""),
          enabled: alert.status === "active", createdAt: String(alert.created_at || new Date().toISOString()), syncStatus: "synced" as const,
          frequency: alert.frequency === "immediate" ? "immediate" as const : "daily" as const,
          criteria: (alert.criteria || {}) as AccountAlertRecord["criteria"], lastCheckedAt: String(alert.last_checked_at || ""), lastError: String(alert.last_error || "")
        }));
        setAlerts(mapped);
        writeAccountAlerts(account.userId, mapped);
        setAlertEvents(Array.isArray(payload.events) ? payload.events : []);
        setAlertAccess("ready");
        setEmailEnabled(payload.emailEnabled === true);
      } catch {
        if (active) setAlertAccess("error");
      }
    }
    loadAlerts();
    return () => { active = false; };
  }, [account.email, account.userId, alertReload]);

  useEffect(() => {
    let active = true;
    async function loadPlan() {
      const session = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session;
      if (!session) return;
      try {
        const response = await fetch("/api/billing/credits", { headers: { authorization: `Bearer ${session.access_token}` } });
        const payload = await response.json();
        if (active) setPlanStatus(response.ok ? (payload.premium ? "premium" : "required") : "error");
      } catch { if (active) setPlanStatus("error"); }
    }
    void loadPlan();
    return () => { active = false; };
  }, [account.userId]);

  useEffect(() => {
    let active = true;
    async function loadConversations() {
      setConversationStatus("loading");
      const supabase = getSupabaseBrowserClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (!session?.access_token) {
        if (active) {
          setConversationStatus("error");
          setConversationError("Sesiunea a expirat. Reconectează-te pentru conversațiile private.");
        }
        return;
      }
      try {
        const response = await fetch("/api/conversations", { headers: { authorization: `Bearer ${session.access_token}` } });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "Conversațiile nu au putut fi încărcate.");
        if (!active) return;
        const nextConversations = Array.isArray(payload.conversations) ? payload.conversations : [];
        setConversations(nextConversations);
        setSelectedConversationId(nextConversations[0]?.id || "");
        setConversationStatus("ready");
        setConversationError("");
      } catch (error) {
        if (!active) return;
        setConversationStatus("error");
        setConversationError(error instanceof Error ? error.message : "Conversațiile nu au putut fi încărcate.");
      }
    }
    loadConversations();
    return () => { active = false; };
  }, []);

  const navItems = useMemo(() => [
    { id: "overview" as const, label: "Prezentare", icon: LayoutDashboard, count: null },
    { id: "favorites" as const, label: "Anunțuri apreciate", icon: Bookmark, count: favorites.length },
    { id: "alerts" as const, label: "Alerte", icon: Bell, count: alerts.filter((alert) => alert.enabled).length },
    { id: "conversations" as const, label: "Conversații", icon: MessageSquare, count: conversations.length },
    { id: "history" as const, label: "Istoric LiberGent", icon: Clock3, count: activity.length },
  ], [activity.length, alerts, conversations.length, favorites.length]);

  function deleteFavorite(id: string) {
    removeSavedListing(account.userId, id);
    const nextFavorites = favorites.filter((favorite) => favorite.id !== id);
    setFavorites(nextFavorites);
    writeSavedListingIds(account.userId, new Set(nextFavorites.map((favorite) => favorite.id)));
  }

  function updateAlerts(nextAlerts: AccountAlertRecord[]) {
    setAlerts(nextAlerts);
    writeAccountAlerts(account.userId, nextAlerts);
  }

  async function createAlert(event: FormEvent) {
    event.preventDefault();
    const query = alertQuery.trim();
    if (!query || !account.email || alertAccess !== "ready") return;
    if (busy.current) return;
    busy.current = true; setAlertBusy(true);
    setAlertMessage("Salvăm alerta...");
    try {
      const supabase = getSupabaseBrowserClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (!session?.access_token) throw new Error("Sesiunea a expirat.");
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          query,
          criteria: { priceMaxRon: alertPriceMax, yearFrom: vehicleFilters ? alertYearFrom : "", mileageMaxKm: vehicleFilters ? alertMileageMax : "", location: alertLocation },
          events: { newProducts: alertMode === "products", newStrongMatch: true, priceDrop: true, betterThanShortlist: true },
          frequency: alertFrequency
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.alert) throw new Error(payload.error || "Alerta nu a putut fi creată.");
      const created: AccountAlertRecord = {
        id: payload.alert.id, query: payload.alert.query, email: payload.alert.email, enabled: true,
        createdAt: payload.alert.created_at, syncStatus: "synced", frequency: payload.alert.frequency,
        criteria: payload.alert.criteria || {}, lastCheckedAt: payload.alert.last_checked_at || "", lastError: payload.alert.last_error || ""
      };
      updateAlerts([created, ...alerts]);
      setAlertQuery(""); setAlertPriceMax(""); setAlertYearFrom(""); setAlertMileageMax(""); setAlertLocation("");
      setAlertMessage("Alerta este activă. Prima scanare stabilește baza; următoarele detectează schimbările.");
    } catch (error) {
      setAlertMessage(error instanceof Error ? error.message : "Alerta nu a putut fi creată.");
    } finally { busy.current = false; setAlertBusy(false); }
  }

  async function alertAction(path: string, method: string, body?: object) {
    if (busy.current) return;
    busy.current = true; setAlertBusy(true);
    try {
      const session = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session;
      if (!session?.access_token) throw new Error("Sesiunea a expirat. Reconectează-te.");
      const response = await fetch(path, { method, headers: { authorization: `Bearer ${session.access_token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Modificarea nu a fost salvată. Încearcă din nou.");
      setAlertMessage("Modificarea a fost salvată.");
      setAlertReload(value => value + 1);
    } catch (error) { setAlertMessage(error instanceof Error ? error.message : "Serviciu indisponibil."); }
    finally { busy.current = false; setAlertBusy(false); }
  }

  const mutateAlert = (id: string, method: "PATCH" | "DELETE", body?: object) => alertAction(`/api/alerts/${encodeURIComponent(id)}`, method, body);
  const markAlertEventRead = (id: string) => alertAction(`/api/alerts/events/${encodeURIComponent(id)}`, "PATCH", {});

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSigningOut(false);
      return;
    }
    router.replace(next);
  }

  return (
    <main className="min-h-screen" style={{ background: CREAM, color: INK, fontFamily: MONO }}>
      <header className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6" style={{ borderBottom: `1px solid ${INK}`, background: "white" }}>
        <Link href="/" className="flex items-center gap-3"><LogoIcon size={28} /><span className="text-[13px] font-bold uppercase tracking-widest">LiberGent<span style={{ color: PINK }}>.</span></span></Link>
        <Link href={next} className="px-3 py-2 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}` }}>Înapoi în aplicație</Link>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-64px)] max-w-[1500px] grid-cols-1 lg:grid-cols-[290px_1fr]">
        <aside className="flex flex-col border-b border-black bg-white lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-3 p-5" style={{ borderBottom: `1px solid ${INK}` }}>
            <div className="flex h-11 w-11 items-center justify-center text-[16px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: PINK }}>{(account.displayName || account.email || "L").slice(0, 1)}</div>
            <div className="min-w-0"><div className="truncate text-[11px] font-bold uppercase">{account.displayName || "Cont LiberGent"}</div><div className="truncate text-[9px]" style={{ color: `${INK}88` }}>{account.email}</div><div className="mt-2"><PlanBadge status={planStatus} /></div><BillingAction kind="portal" /></div>
          </div>
          <nav className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1" aria-label="Meniu cont">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button key={item.id} type="button" onClick={() => setSection(item.id)} className="flex min-h-14 items-center gap-3 px-4 py-3 text-left text-[9px] font-bold uppercase" style={{ borderBottom: `1px solid ${INK}22`, background: active ? INK : "white", color: active ? "white" : INK }}>
                  <Icon size={15} /><span className="min-w-0 flex-1">{item.label}</span>{item.count !== null ? <span style={{ color: active ? PINK : `${INK}88` }}>{item.count}</span> : null}
                </button>
              );
            })}
          </nav>
          <div className="mt-auto hidden p-4 lg:block">
            <button type="button" onClick={signOut} disabled={signingOut} className="flex w-full items-center justify-center gap-2 px-4 py-3 text-[9px] font-bold uppercase disabled:opacity-50" style={{ border: `1px solid ${INK}` }}><LogOut size={14} />{signingOut ? "Se închide..." : "Deconectează-te"}</button>
          </div>
        </aside>

        <section className="min-w-0 p-5 sm:p-8 lg:p-10">
          {section === "overview" && (
            <div className="flex flex-col gap-8">
              <AccountCreditBalance />
              <SectionHeader eyebrow="Account control center" title={`Salut, ${account.displayName || "bine ai revenit"}`} description="Toate deciziile tale de cumpărare într-un singur loc: favorite, monitorizări, selleri și istoricul recomandărilor." />
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between" style={{ border: `2px solid ${INK}`, background: planStatus === "premium" ? PINK : "white", boxShadow: `4px 4px 0 ${INK}` }}>
                <div className="flex items-start gap-3"><Crown size={22} fill={planStatus === "premium" ? INK : "none"} /><div><div className="text-[13px] font-bold uppercase">{planStatus === "premium" ? "Premium activ" : planStatus === "required" ? "Cont Free" : planStatus === "loading" ? "Verificăm abonamentul" : "Statutul planului nu este disponibil"}</div><p className="mt-1 text-[9px] uppercase leading-relaxed" style={{ color: `${INK}99` }}>{planStatus === "premium" ? "Ai acces la căutarea Premium. Alertele și inboxul sunt incluse în cont." : planStatus === "required" ? "Poți căuta produse și crea până la cinci alerte active, cu notificări în cont." : "Reîncarcă pagina dacă verificarea nu se finalizează."}</p></div></div>
                {planStatus === "required" ? <Link href="/pricing" className="shrink-0 px-4 py-3 text-center text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Vezi Premium</Link> : <PlanBadge status={planStatus} />}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Anunțuri apreciate" value={favorites.length} note="Produse păstrate pentru comparație" onClick={() => setSection("favorites")} />
                <MetricCard label="Alerte active" value={alerts.filter((alert) => alert.enabled).length} note="Căutări urmărite în cont" onClick={() => setSection("alerts")} />
                <MetricCard label="Conversații" value={conversations.length} note="Discuții private cu sellerii" onClick={() => setSection("conversations")} />
                <MetricCard label="Sesiuni LiberGent" value={activity.length} note="Căutări și recomandări recente" onClick={() => setSection("history")} />
              </div>
              <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
                <div className="p-5" style={{ border: `1px solid ${INK}`, background: "white" }}><div className="mb-4 text-[11px] font-bold uppercase">Activitate recentă</div>{activity.slice(0, 3).length ? activity.slice(0, 3).map((entry) => <Link key={entry.id} href={`/search?q=${encodeURIComponent(entry.query)}&tier=${entry.tier}`} className="flex items-center justify-between gap-4 border-t border-black/15 py-3 text-[10px]"><span className="font-bold uppercase">{entry.query}</span><span style={{ color: `${INK}77` }}>{entry.resultCount} rezultate</span></Link>) : <p className="text-[10px] uppercase" style={{ color: `${INK}77` }}>Prima ta căutare conectată va apărea aici.</p>}</div>
                <div className="p-5" style={{ border: `1px solid ${INK}`, background: PINK }}><UserRound size={22} /><div className="mt-5 text-[9px] font-bold uppercase opacity-70">Metodă conectare</div><div className="mt-1 text-[14px] font-bold uppercase">{account.provider}</div><div className="mt-4 break-all text-[10px]">{account.email}</div></div>
              </div>
            </div>
          )}

          {section === "favorites" && (
            <div className="flex flex-col gap-7">
              <SectionHeader eyebrow="Shortlist" title="Anunțuri apreciate" description="Favoritele sunt separate pe cont. Deschide sursa originală pentru disponibilitatea și prețul curent." action={<Link href="/search" className="flex items-center gap-2 px-4 py-3 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}><Search size={13} />Caută produse</Link>} />
              {favorites.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{favorites.map((item) => <article key={item.id} className="flex flex-col overflow-hidden" style={{ border: `1px solid ${INK}`, background: "white" }}>{item.image ? <img src={item.image} alt="" className="aspect-[16/9] w-full object-cover" style={{ borderBottom: `1px solid ${INK}` }} /> : <div className="flex aspect-[16/9] items-center justify-center" style={{ background: `${INK}0D`, borderBottom: `1px solid ${INK}` }}><Bookmark size={24} /></div>}<div className="flex flex-1 flex-col gap-3 p-4"><div className="flex justify-between gap-3 text-[8px] font-bold uppercase"><span>{item.source}</span><span>{item.condition}</span></div><h2 className="line-clamp-2 text-[12px] font-bold uppercase">{item.title}</h2><div className="text-[15px] font-bold" style={{ color: PINK }}>{item.priceLabel}</div><div className="text-[9px] uppercase" style={{ color: `${INK}77` }}>{item.city || "Locație nespecificată"} · salvat {formatDate(item.savedAt)}</div><div className="mt-auto grid grid-cols-[1fr_auto] gap-2">{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 px-3 py-2 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Marketplace <ExternalLink size={11} /></a> : <span />}<button type="button" onClick={() => deleteFavorite(item.id)} aria-label={`Elimină ${item.title}`} className="p-2" style={{ border: `1px solid ${INK}` }}><Trash2 size={13} /></button></div></div></article>)}</div> : <EmptyState title="Nu ai anunțuri apreciate" description="Apasă «Salvează în favorite» pe un rezultat și vei păstra aici titlul, prețul, marketplace-ul și locația." action={<Link href="/search" className="px-4 py-3 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Începe o căutare</Link>} />}
            </div>
          )}

          {section === "alerts" && (
            <div className="flex flex-col gap-7">
              <SectionHeader eyebrow="Căutările tale, urmărite" title="Alerte pentru produse" description="Spune-ne ce cauți. Te anunțăm când apar produse noi care se potrivesc sau oferte bune. Până la 5 alerte active, incluse în cont." action={<button type="button" disabled={alertBusy} onClick={() => setAlertReload(value => value + 1)} className="min-h-11 border border-black px-4 text-xs">Actualizează inboxul</button>} />
              <p className="text-xs">{emailEnabled ? "Notificări în cont și prin email. Prima scanare reține produsele existente; apoi urmărim noutățile." : "Notificările apar în acest inbox. Livrarea prin email nu este activată momentan. Prima scanare reține produsele existente."}</p>
              {alertAccess === "loading" ? (
                <EmptyState title="Încărcăm alertele" description="Încărcăm monitorizările și inboxul de alerte." />
              ) : alertAccess === "error" ? (
                <EmptyState title="Alertele nu pot fi încărcate" description={alertMessage || "Serviciul de alerte nu este disponibil momentan. Încearcă din nou mai târziu."} />
              ) : (
                <>
                  <form onSubmit={createAlert} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3" style={{ border: `1px solid ${INK}`, background: "white" }}>
                    <label className="grid gap-2 text-[9px] font-bold uppercase sm:col-span-2 lg:col-span-3">Ce produs cauți?<input value={alertQuery} onChange={(event) => setAlertQuery(event.target.value)} required maxLength={240} placeholder="ex: iPhone 15, bicicletă gravel, BMW 320d" className="min-h-11 px-3 text-[11px] outline-none" style={{ border: `1px solid ${INK}` }} /></label>
                    <label className="grid gap-2 text-[9px] font-bold uppercase">Preț maxim RON<input value={alertPriceMax} onChange={(event) => setAlertPriceMax(event.target.value)} inputMode="numeric" placeholder="90000" className="min-h-11 px-3 text-[11px]" style={{ border: `1px solid ${INK}` }} /></label>
                    {vehicleFilters && <label className="grid gap-2 text-[9px] font-bold uppercase">An minim (auto)<input value={alertYearFrom} onChange={(event) => setAlertYearFrom(event.target.value)} inputMode="numeric" placeholder="2018" className="min-h-11 px-3 text-[11px]" style={{ border: `1px solid ${INK}` }} /></label>}
                    {vehicleFilters && <label className="grid gap-2 text-[9px] font-bold uppercase">Kilometri maximi (auto)<input value={alertMileageMax} onChange={(event) => setAlertMileageMax(event.target.value)} inputMode="numeric" placeholder="180000" className="min-h-11 px-3 text-[11px]" style={{ border: `1px solid ${INK}` }} /></label>}
                    <label className="grid gap-2 text-[9px] font-bold uppercase">Locație<input value={alertLocation} onChange={(event) => setAlertLocation(event.target.value)} placeholder="București" className="min-h-11 px-3 text-[11px]" style={{ border: `1px solid ${INK}` }} /></label>
                    <label className="grid gap-2 text-[9px] font-bold uppercase">Frecvență<select value={alertFrequency} onChange={(event) => setAlertFrequency(event.target.value === "immediate" ? "immediate" : "daily")} className="min-h-11 px-3 text-[11px]" style={{ border: `1px solid ${INK}` }}><option value="daily">Rezumat zilnic</option><option value="immediate">Verificare orară</option></select></label>
                    <label className="grid gap-2 text-[9px] font-bold uppercase">Ce vrei să afli?<select value={alertMode} onChange={event => setAlertMode(event.target.value)} className="min-h-11 border border-black px-3 text-[11px]"><option value="products">Produse noi și reduceri de preț</option><option value="deals">Doar oferte bune și reduceri de preț</option></select></label>
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={vehicleFilters} onChange={event => setVehicleFilters(event.target.checked)} />Adaugă filtre auto</label>
                    {alertQuery.trim() && <p className="text-sm break-words sm:col-span-2 lg:col-span-3" aria-live="polite">
                      Urmărești „{alertQuery.trim()}” {alertFrequency === "immediate" ? "orar" : "zilnic"}
                      {alertLocation.trim() && ` în ${alertLocation.trim()}`}
                      {alertPriceMax && `, până la ${alertPriceMax} RON`}.
                    </p>}
                    <button type="submit" disabled={alertAccess !== "ready" || alertBusy || alerts.filter(alert => alert.enabled).length >= 5} className="flex min-h-11 items-center justify-center gap-2 self-end px-4 text-[9px] font-bold uppercase disabled:opacity-50" style={{ border: `1px solid ${INK}`, background: PINK }}><Plus size={13} />{alertBusy ? "Se salvează..." : "Creează alertă"}</button>
                    {alertMessage ? <p role="status" className="text-[9px] uppercase leading-relaxed sm:col-span-2 lg:col-span-3" style={{ color: `${INK}99` }}>{alertMessage}</p> : null}
                  </form>

                  {alertAccess === "ready" && <p role="status" className="text-sm">
                    {alerts.filter(alert => alert.enabled).length} din 5 alerte active.
                    {alerts.filter(alert => alert.enabled).length >= 5 && " Pune o alertă pe pauză pentru a activa alta."}
                  </p>}
                  {alerts.length ? <div className="grid gap-3">{alerts.map((alert) => <article key={alert.id} className="grid items-center gap-4 p-4 sm:grid-cols-[1fr_auto_auto]" style={{ border: `1px solid ${INK}`, background: "white" }}><div><div className="text-[12px] font-bold uppercase">{alert.query}</div><div className="mt-1 text-[9px] uppercase" style={{ color: `${INK}77` }}>{alert.frequency === "immediate" ? "orar" : "zilnic"} · {alert.criteria?.priceMaxRon ? `max ${Number(alert.criteria.priceMaxRon).toLocaleString("ro-RO")} RON · ` : ""}{alert.lastCheckedAt ? `verificată ${formatDate(alert.lastCheckedAt)}` : "prima scanare în așteptare"}</div>{alert.lastError ? <div className="mt-2 text-[9px]" style={{ color: PINK }}>! {alert.lastError}</div> : null}</div><span className="w-fit px-2 py-1 text-[8px] font-bold uppercase" style={{ border: `1px solid ${alert.enabled ? GREEN : PINK}`, color: alert.enabled ? GREEN : PINK }}>{alert.enabled ? "Activă" : "Pauză"}</span><div className="flex gap-2"><button type="button" disabled={alertBusy || (!alert.enabled && alerts.filter(item => item.enabled).length >= 5)} onClick={() => mutateAlert(alert.id, "PATCH", { status: alert.enabled ? "paused" : "active" })} className="px-3 py-2 text-[8px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: alert.enabled ? INK : "white", color: alert.enabled ? "white" : INK }}>{alert.enabled ? "Pauză" : "Activează"}</button><button type="button" disabled={alertBusy} onClick={() => mutateAlert(alert.id, "DELETE")} aria-label={`Șterge alerta ${alert.query}`} className="p-2" style={{ border: `1px solid ${INK}` }}><Trash2 size={12} /></button></div></article>)}</div> : <EmptyState title="Nicio alertă încă" description="Creează prima monitorizare. Scanarea inițială stabilește ofertele existente fără să trimită notificări vechi." />}

                  <section className="grid gap-3"><div className="flex items-end justify-between border-b border-black pb-3"><div><div className="text-[9px] font-bold uppercase" style={{ color: PINK }}>Notification center</div><h2 className="text-[17px] font-bold uppercase">Inbox alerte</h2></div><span className="text-[9px] font-bold uppercase">{alertEvents.filter((event) => !event.read_at).length} necitite</span></div>{alertEvents.length ? alertEvents.map((event) => <article key={event.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]" style={{ border: `1px solid ${INK}`, background: event.read_at ? CREAM : "white", boxShadow: event.read_at ? "none" : `3px 3px 0 ${PINK}` }}><div><div className="text-[8px] font-bold uppercase" style={{ color: PINK }}>{({ new_match: "Produs nou", new_strong_match: "Ofertă bună", price_drop: "Preț redus", better_than_shortlist: "Ofertă mai bună" })[event.event_type]}</div><div className="mt-1 text-[12px] font-bold uppercase">{event.payload?.title || "Schimbare relevantă"}</div><div className="mt-2 text-[10px]">{event.payload?.reason}</div><div className="mt-2 text-[9px] uppercase" style={{ color: `${INK}77` }}>{event.payload?.source} · {event.payload?.priceRon ? `${Number(event.payload.priceRon).toLocaleString("ro-RO")} RON · ` : ""}{formatDate(event.created_at)}</div></div><div className="flex items-center gap-2">{!event.read_at ? <button type="button" disabled={alertBusy} onClick={() => markAlertEventRead(event.id)} className="px-3 py-2 text-[8px] font-bold uppercase" style={{ border: `1px solid ${INK}` }}>Marchează citită</button> : null}<a href={event.listing_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 text-[8px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Oferta <ExternalLink size={11} /></a></div></article>) : <p className="p-4 text-[10px] uppercase" style={{ border: `1px dashed ${INK}55`, color: `${INK}77` }}>Evenimentele noi, reducerile și ofertele mai bune vor apărea aici.</p>}</section>
                </>
              )}
            </div>
          )}

          {section === "conversations" && (
            <div className="flex flex-col gap-7">
              <SectionHeader eyebrow="Private seller inbox" title="Conversații" description="Mesajele sunt încărcate prin sesiunea ta și filtrate după cont. Răspunsurile sellerilor apar în același fir." action={<Link href="/deals" className="border border-black bg-black px-4 py-3 text-[10px] font-bold uppercase text-white">Asistentul de negociere Premium</Link>} />
              {conversationStatus === "loading" ? <EmptyState title="Se încarcă conversațiile" description="Verificăm mesajele private asociate contului." /> : conversations.length ? <div className="grid min-h-[520px] overflow-hidden lg:grid-cols-[330px_1fr]" style={{ border: `1px solid ${INK}`, background: "white" }}><div className="border-b border-black lg:border-b-0 lg:border-r">{conversations.map((conversation) => <button key={conversation.id} type="button" onClick={() => setSelectedConversationId(conversation.id)} className="w-full border-b border-black/15 p-4 text-left" style={{ background: selectedConversation?.id === conversation.id ? CREAM : "white" }}><div className="flex justify-between gap-3"><span className="truncate text-[10px] font-bold uppercase">{conversation.listingTitle}</span><span className="shrink-0 text-[8px] font-bold uppercase" style={{ color: PINK }}>{STATUS_LABELS[conversation.status] || conversation.status}</span></div><div className="mt-1 text-[8px] uppercase" style={{ color: `${INK}77` }}>{conversation.marketplace} · {conversation.sellerPhone}</div><div className="mt-2 truncate text-[9px]">{conversation.lastMessage}</div></button>)}</div>{selectedConversation ? <div className="flex min-h-0 flex-col"><div className="border-b border-black p-4"><div className="text-[12px] font-bold uppercase">{selectedConversation.listingTitle}</div><div className="mt-1 text-[9px] uppercase" style={{ color: `${INK}77` }}>{selectedConversation.listingPrice} · {selectedConversation.messageCount} mesaje</div></div><div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">{selectedConversation.messages.map((message) => <div key={message.id} className={`flex ${message.direction === "outbound" ? "justify-end" : "justify-start"}`}><div className="max-w-[85%] p-3 text-[10px] leading-relaxed" style={{ border: `1px solid ${INK}`, background: message.direction === "outbound" ? INK : CREAM, color: message.direction === "outbound" ? "white" : INK }}><div>{message.text}</div><div className="mt-2 text-[8px] opacity-60">{formatDate(message.timestamp)}</div></div></div>)}</div>{selectedConversation.listingUrl ? <a href={selectedConversation.listingUrl} target="_blank" rel="noopener noreferrer" className="m-4 flex items-center justify-center gap-2 p-3 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}` }}>Deschide anunțul <ExternalLink size={12} /></a> : null}</div> : null}</div> : <EmptyState title="Nicio conversație încă" description={conversationStatus === "error" ? conversationError : "Când contactezi un seller dintr-un rezultat, firul privat va apărea aici."} action={<Link href="/search" className="px-4 py-3 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Găsește un produs</Link>} />}
            </div>
          )}

          {section === "history" && (
            <div className="flex flex-col gap-7">
              <SectionHeader eyebrow="LiberGent memory" title="Istoric LiberGent" description="Aici vezi căutările și recomandările generate cât timp ai fost conectat. Istoricul unei conversații complete cu asistentul va folosi aceeași secțiune când chatul este lansat." />
              {activity.length ? <div className="grid gap-3">{activity.map((entry) => <article key={entry.id} className="grid gap-4 p-4 md:grid-cols-[1fr_auto]" style={{ border: `1px solid ${INK}`, background: "white" }}><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-[12px] font-bold uppercase">{entry.query}</h2><span className="px-2 py-1 text-[8px] font-bold uppercase" style={{ background: entry.tier === "premium" ? PINK : CREAM, border: `1px solid ${INK}` }}>{entry.tier}</span></div><div className="mt-2 text-[9px] uppercase" style={{ color: `${INK}77` }}>{formatDate(entry.searchedAt)} · {entry.resultCount} rezultate</div>{entry.bestOfferTitle ? <div className="mt-3 text-[10px]"><span className="font-bold uppercase">Recomandare:</span> {entry.bestOfferTitle} {entry.bestOfferPrice ? `— ${entry.bestOfferPrice}` : ""}</div> : null}</div><div className="flex items-center gap-2"><Link href={`/search?q=${encodeURIComponent(entry.query)}&tier=${entry.tier}`} className="flex items-center gap-2 px-3 py-2 text-[8px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}><Search size={11} />Repetă</Link>{entry.bestOfferUrl ? <a href={entry.bestOfferUrl} target="_blank" rel="noopener noreferrer" aria-label="Deschide recomandarea" className="p-2" style={{ border: `1px solid ${INK}` }}><ExternalLink size={12} /></a> : null}</div></article>)}</div> : <EmptyState title="Istoricul este gol" description="Următoarea căutare făcută în timp ce ești conectat va salva aici întrebarea, numărul de rezultate și recomandarea principală." action={<Link href="/search" className="px-4 py-3 text-[9px] font-bold uppercase" style={{ border: `1px solid ${INK}`, background: INK, color: "white" }}>Începe o căutare</Link>} />}
            </div>
          )}

          <button type="button" onClick={signOut} disabled={signingOut} className="mt-8 flex w-full items-center justify-center gap-2 px-4 py-3 text-[9px] font-bold uppercase disabled:opacity-50 lg:hidden" style={{ border: `1px solid ${INK}`, background: "white" }}><LogOut size={14} />{signingOut ? "Se închide..." : "Deconectează-te"}</button>
        </section>
      </div>
    </main>
  );
}
