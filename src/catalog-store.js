import { parseProductFeed, MAX_FEED_BYTES, normalizeMerchantDomain } from "./feeds.js";
import { productKey, dailyPriceRows, buildPriceInsights } from "./price-intelligence.js";
import { filterRelevantItems } from "./search.js";

const DAY = 86400000;
const normalized = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/(\d)\s+(gb|tb|mb)\b/g, "$1$2").replace(/[^a-z0-9]+/g, " ").trim();

const insertHistory = "INSERT INTO retail_history(productKey,date,retailRon) " +
  "SELECT json_extract(value,'$.productKey'),json_extract(value,'$.date'),json_extract(value,'$.retailRon') " +
  "FROM json_each(?) WHERE true ON CONFLICT(productKey,date) DO UPDATE SET retailRon=min(retailRon,excluded.retailRon)";

function historyStatements(db, rows) {
  const statements = [];
  for (let i = 0; i < rows.length; i += 250) {
    statements.push(db.prepare(insertHistory).bind(JSON.stringify(rows.slice(i, i + 250))));
  }
  return statements;
}

// A D1 batch is transactional. A rejected or incomplete import cannot delete a good catalog.
export async function publishFeed(db, text, config, now = new Date()) {
  if (!/^[a-z0-9._-]{1,80}$/i.test(config.id ?? "main")) throw new Error("Invalid feed ID");
  const merchant = normalizeMerchantDomain(config.merchant);
  if (!merchant) throw new Error("Specify a single store domain per feed");
  const parsed = parseProductFeed(text, { ...config, merchant, fetchedAt: now });
  const { items, truncated, ...stats } = parsed;
  if (truncated || !items.length || items.length < (config.minProducts ?? 1)) throw new Error("Insufficient valid products");
  const feed = [items[0].provider, merchant, config.id || "main"].join(":");
  const version = crypto.randomUUID();
  const active = await db.prepare("SELECT version,observed FROM feed_versions WHERE feed=?").bind(feed).first();
  if (active && active.observed >= now.toISOString()) throw new Error("Feed already refreshed");
  const statements = [];
  // Compare-and-swap to reject concurrent replacements with a stale snapshot.
  statements.push(db.prepare("INSERT INTO feed_versions(feed,version,observed,size) VALUES(?,?,?,?) " +
    "ON CONFLICT(feed) DO UPDATE SET version=CASE WHEN feed_versions.version=? THEN excluded.version ELSE NULL END," +
    "observed=excluded.observed,size=excluded.size").bind(feed, version, now.toISOString(), items.length, active?.version || ""));
  if (active) statements.push(db.prepare("DELETE FROM catalog WHERE version=?").bind(active.version));
  for (let i = 0; i < items.length; i += 120) {
    const rows = items.slice(i, i + 120).map(({ affiliateUrl, ...item }) => ({
      keywords: normalized([item.title, item.brand, item.model, item.gtin, item.sku, item.mpn, item.variant].join(" ")), item
    }));
    statements.push(db.prepare("INSERT INTO catalog(keywords,version,item) " +
      "SELECT json_extract(value,'$.keywords'),?,json_extract(value,'$.item') FROM json_each(?)")
      .bind(version, JSON.stringify(rows)));
  }
  statements.push(...historyStatements(db, dailyPriceRows(items.filter(i => i.availability === "in_stock"), now)));
  await db.batch(statements);
  return { ...stats, merchant, accepted: items.length, fetchedAt: now.toISOString() };
}

export async function catalogResults(db, query, limit = 60, now = new Date()) {
  if (!db) return [];
  const terms = [...new Set(normalized(query).split(" ").filter(Boolean))].slice(0, 12);
  if (!terms.length) return [];
  const started = Date.now();
  try {
    const { results } = await db.prepare("SELECT c.item FROM catalog c JOIN feed_versions f ON f.version=c.version " +
      "WHERE catalog MATCH ? AND f.observed>=? AND f.observed<=? ORDER BY rank LIMIT 400")
      .bind(terms.map(t => '"' + t + '"').join(" AND "), new Date(+now - DAY).toISOString(), now.toISOString()).all();
    const groups = new Map();
    for (const row of results) {
      const item = JSON.parse(row.item);
      if (item.comparisonSource && !(Date.parse(item.fetchedAt) >= +now - DAY && Date.parse(item.fetchedAt) <= +now)) continue;
      const exactCode = [item.gtin, item.sku, item.mpn].some(v => v && normalized(v) === normalized(query));
      if (exactCode) item.matchedCatalogCode = query;
      if (!exactCode && !filterRelevantItems([item], query).length) continue;
      const group = groups.get(item.site) || [];
      if (group.length < Math.min(limit, 80)) group.push(item);
      groups.set(item.site, group);
    }
    return [...groups].map(([site, items]) => ({
      site, query, items, ok: true, outcome: "results", provider: "feed", strategy: "catalog",
      durationMs: Date.now() - started, pagesUsed: 0, creditsUsed: 0, itemCount: items.length,
      rawItemCount: items.length, fetchedAt: items.map(i => i.fetchedAt).sort()[0]
    }));
  } catch {
    return [{ site: "catalog", query, ok: false, provider: "feed", outcome: "error", error: "Catalog unavailable", items: [] }];
  }
}

export async function enrichPrices(payload, db, now = new Date()) {
  const { summary, results } = payload;
  const anchor = summary.bestUsedOffer || summary.bestOffer || payload.bestOffer;
  const offers = results.filter(r => r.ok && r.provider !== "mock").flatMap(r => r.items || []);
  const key = productKey(anchor);
  let history = [];
  if (db && offers.length) {
    try {
      const rows = dailyPriceRows(offers.filter(i => i.availability !== "unknown" && i.provider !== "mock"), now);
      const batch = historyStatements(db, rows.slice(0, 500));
      if (key) batch.push(db.prepare("SELECT * FROM retail_history WHERE productKey=? AND date<? ORDER BY date DESC LIMIT 90")
        .bind(key, now.toISOString().slice(0, 10)));
      if (batch.length) {
        const responses = await db.batch(batch);
        if (key) history = responses.at(-1).results;
      }
    } catch { summary.historyUnavailable = true; }
  }
  summary.dealInsights = buildPriceInsights(anchor, offers, history, now);
  return payload;
}

export async function downloadFeed(config) {
  // URLs are operator secrets. No public request supplies a feed URL or credentials.
  const url = new URL(config.url);
  if (url.protocol !== "https:" || url.username || url.password || !normalizeMerchantDomain(url.hostname))
    throw new Error("Invalid feed URL");
  const response = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: "error" });
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > MAX_FEED_BYTES)
    throw new Error("Feed download failed");
  let size = 0, text = "";
  const decode = new TextDecoder("utf-8", { fatal: true });
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_FEED_BYTES) throw new Error("Oversized feed");
    text += decode.decode(chunk, { stream: true });
  }
  return text + decode.decode();
}

export async function scheduledCatalog(env, now) {
  const db = env.RETAIL_DB;
  if (!db) return;
  if (now.getUTCMinutes() === 0 && now.getUTCHours() === 0)
    await db.prepare("DELETE FROM retail_history WHERE date<?").bind(new Date(+now - 90 * DAY).toISOString().slice(0,10)).run();
  const feeds = JSON.parse(env.LIBERGENT_FEEDS || "[]");
  if (!feeds.length) return;
  // Stagger downloads. At most one feed per tick, roughly every six hours per merchant.
  const minute = Math.floor(+now / 60000) % Math.max(360, feeds.length);
  const config = feeds[minute];
  if (config) await publishFeed(db, await downloadFeed(config), config, now);
}
