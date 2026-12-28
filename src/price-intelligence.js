import { classifyOfferKind, configurationKey } from "./market-segment.js";
import { listingIdentity } from "./listing-identity.js";

const DAY = 86_400_000;
const WINDOW_DAYS = 90;
const norm = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const money = value => Math.round(value * 100) / 100;
const positive = value => Number.isFinite(value) && value >= 0.01;
const day = date => new Date(date).toISOString().slice(0, 10);

function barcode(item) {
  const code = String(item.gtin || item.ean || item.upc || "").replace(/[\s-]/g, "");
  if (!/^(?:\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return null;
  const digits = code.padStart(14, "0");
  const sum = [...digits].reduce((n, d, i) => n + Number(d) * (i % 2 ? 1 : 3), 0);
  return sum % 10 === 0 ? "gtin:" + digits : null;
}

function partCode(item) {
  const brand = norm(item.brand);
  const mpn = norm(item.mpn);
  return brand && mpn.length >= 4 && /\d/.test(mpn) && !/^0+$/.test(mpn) ? "mpn:" + brand + ":" + mpn : null;
}

function modelKey(item) {
  const config = configurationKey(item);
  if (config !== undefined) return config;
  const brand = norm(item.brand);
  const model = norm(item.model);
  const variant = norm(item.variant);
  if (brand && variant && model.length >= 3 && /\d/.test(model)) return ["model", brand, model, variant].join(":");
  // For unstructured listings, only accept the entire title with a model token.
  const title = norm(item.title).replace(/\b(nou|noua|new|sigilat|folosit|utilizat|second hand|refurbished|reconditionat)\b/g, " ").trim().replace(/\s+/g, " ");
  if (title.length < 8 || !/\b[a-z]+\d+[a-z0-9]*\b/.test(title)) return null;
  return "title:" + title;
}

function identity(item) {
  if (!item?.title || item.queryCategory === "vehicle" || (item.listingType && item.listingType !== "main_product")) return null;
  const title = norm(item.title);
  if (/\b(husa|folie|cablu|carcasa|incarcator|cover|charger|piese|defect\w*|compatibil\w*)\b/.test(title)) return null;
  const gtin = barcode(item);
  const mpn = partCode(item);
  const model = modelKey(item);
  const key = gtin || mpn || model;
  return key && key.length <= 240 ? { gtin, mpn, model, key, variant: norm(item.variant) } : null;
}

export function productKey(item) {
  return identity(item)?.key ?? null;
}

function compatible(a, b) {
  if (!a || !b || (a.variant && b.variant && a.variant !== b.variant)) return false;
  if (a.model?.startsWith("phone:") && b.model?.startsWith("phone:") && a.model !== b.model) return false;
  if (a.gtin && b.gtin) return a.gtin === b.gtin;
  if (a.mpn && b.mpn) return a.mpn === b.mpn;
  return Boolean(a.model && a.model === b.model);
}

export function sameProduct(a, b) {
  return compatible(identity(a), identity(b));
}

function segment(item) {
  const description = norm([item.title, item.condition].join(" "));
  if (/\b(resigilat\w*|open box)\b/.test(description)) return null;
  if (/\b(reconditionat\w*|refurbished|renewed)\b/.test(description) || /^(flip|klap)(\.ro)?$/i.test(item.site)) return "refurbished";
  const kind = classifyOfferKind(item);
  return kind === "new" ? "retail" : kind === "used" ? "used" : null;
}

function merchant(item) {
  // A comparison platform without a merchant is not itself a retailer.
  const value = item.merchant || item.merchantDomain || (item.sourceType === "retailer" ? item.site : "");
  return String(value || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
}

// Partner catalogs may use the shop's display name instead of its domain.
// Only collapse the Romanian suffix, keeping foreign storefronts distinct.
function shopKey(item) {
  return norm(merchant(item).replace(/\.ro$/, "")).replace(/ /g, "");
}

function usable(item) {
  return !item.priceUnit && positive(item.priceRon) && item.inStock !== false &&
    !/^(?:out of stock|outofstock|indisponibil|sold out|unavailable|discontinued|stoc epuizat)$/.test(norm(item.availability)) &&
    !item.riskFlags?.some(flag => flag.severity === "bad") && !item.rejectionReasons?.length;
}

function better(a, b) {
  if (usable(a) !== usable(b)) return usable(a);
  const fresh = value => Date.parse(value.fetchedAt) || 0;
  if (fresh(a) !== fresh(b)) return fresh(a) > fresh(b);
  if (a.sourceType !== b.sourceType) return a.sourceType === "retailer";
  return a.priceRon < b.priceRon;
}

// Deduplicate syndication, not individuals selling similar second-hand items.
// Keep original objects, because aggregate ranking attaches metadata by reference.
export function dedupeOffers(items) {
  const seen = new Map();
  const output = [];
  for (const item of items) {
    const shop = shopKey(item);
    const group = segment(item);
    const id = shop && group === "retail" ? identity(item) : null;
    const keys = [];
    if (item.url) keys.push("url:" + group + ":" + listingIdentity(item));
    if (id) {
      keys.push("retail:" + shop + ":" + id.key + ":" + id.variant);
      if (id.model && id.model !== id.key) keys.push("retail:" + shop + ":" + id.model + ":" + id.variant);
    }
    // A feed's GTIN and an unstructured shop listing can match the same
    // configuration. Explicitly conflicting GTINs must always stay separate.
    const index = keys.map(key => seen.get(key)).find(i =>
      i !== undefined && (!id || compatible(id, identity(output[i])))
    ) ?? output.length;
    if (index === output.length || better(item, output[index])) output[index] = item;
    for (const k of keys) seen.set(k, index);
  }
  return output;
}

// Separate item prices from shipping. Unknown delivery costs must not be treated as free.
function summarize(items) {
  if (!items.length) return null;
  const sorted = items.slice().sort((a, b) => a.priceRon - b.priceRon);
  const best = sorted[0];
  const delivered = sorted.filter(item => Number.isFinite(item.shippingRon) && item.shippingRon >= 0);
  delivered.sort((a,b) => (a.priceRon+a.shippingRon) - (b.priceRon+b.shippingRon));
  const winner = delivered[0];
  const total = sorted.reduce((sum, item) => sum + item.priceRon, 0);
  const shippingRon = Number.isFinite(best.shippingRon) && best.shippingRon >= 0 ? money(best.shippingRon) : null;
  return {
    count: sorted.length,
    delivered: winner ? {
      totalRon: money(winner.priceRon + winner.shippingRon), count: delivered.length,
      url: winner.url || "", site: merchant(winner) || winner.site || ""
    } : null,
    averageRon: money(total / sorted.length),
    lowestRon: money(best.priceRon),
    site: merchant(best) || best.site || "",
    url: best.url || "",
    shippingRon,
    warranty: String(best.warranty || "").slice(0, 120),
    sourceAgeLabel: String(best.sourceAgeLabel || "").slice(0, 40),
    availability: best.availability === "in_stock" ? "in_stock" : "unknown",
    fetchedAt: Number.isFinite(Date.parse(best.fetchedAt)) ? new Date(best.fetchedAt).toISOString() : null
  };
}

// UTC observation date, one low per product and calendar day, never a synthetic
// zero for days without inventory. Reprocessing yesterday's feed stays yesterday.
export function dailyPriceRows(items, now = new Date()) {
  const lows = new Map();
  for (const item of items) {
    if (!usable(item) || segment(item) !== "retail" || item.sourceAgeLabel) continue;
    const observed = item.fetchedAt ? Date.parse(item.fetchedAt) : +now;
    if (!Number.isFinite(observed) || observed > +now || observed < +now - WINDOW_DAYS * DAY) continue;
    const date = day(observed);
    const id = identity(item);
    if (!id) continue;
    // Exact SKU history and broader phone-configuration history live under
    // separate keys, so a title-only classified can use feed observations.
    const keys = [id.key];
    if (id.model?.startsWith("phone:") && id.model !== id.key) keys.push(id.model);
    for (const key of keys) {
      const index = date + ":" + key;
      if (!lows.has(index) || item.priceRon < lows.get(index).retailRon) {
        lows.set(index, { productKey: key, date, retailRon: money(item.priceRon) });
      }
    }
  }
  return [...lows.values()];
}

function previousPrices(history, key, now) {
  const today = day(now);
  const cutoff = day(+now - WINDOW_DAYS * DAY);
  const lows = new Map();
  for (const row of history) {
    if (row?.productKey !== key || !positive(row.retailRon)) continue;
    const date = row.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < cutoff || date >= today ||
        !Number.isFinite(Date.parse(date)) || day(date) !== date) continue;
    lows.set(date, Math.min(row.retailRon, lows.get(date) ?? Infinity));
  }
  const series = [...lows].sort(([a], [b]) => a.localeCompare(b)).map(([date, retailRon]) => ({ date, retailRon }));
  const low = series.reduce((lowest, row) => !lowest || row.retailRon < lowest.retailRon ? row : lowest, null);
  return { windowDays: WINDOW_DAYS, days: series.length, series, lowestRon: low?.retailRon ?? null, lowestDate: low?.date ?? null };
}

export function buildPriceInsights(reference, items, history = [], now = new Date()) {
  const anchor = identity(reference);
  if (!anchor) return null;
  const groups = { retail: [], used: [], refurbished: [] };
  const matching = items.filter(item => usable(item) && compatible(anchor, identity(item)));
  if (!matching.includes(reference) && usable(reference)) matching.push(reference);
  for (const item of dedupeOffers(matching)) {
    const group = segment(item);
    if (group) groups[group].push(item);
  }
  const retail = summarize(groups.retail);
  const used = summarize(groups.used);
  const refurbished = summarize(groups.refurbished);
  if (!retail && !used && !refurbished) return null;
  const previous = previousPrices(history, anchor.key, now);
  return {
    productKey: anchor.key,
    title: reference.title,
    retail, used, refurbished,
    history: previous,
    savingsRon: used && retail ? money(retail.lowestRon - used.lowestRon) : null,
    savingsPct: used && retail ? Math.round((1 - used.lowestRon / retail.lowestRon) * 100) : null,
    belowUsedAveragePct: used && used.count >= 2 ? Math.round((1 - used.lowestRon / used.averageRon) * 100) : null
  };
}
