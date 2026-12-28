import { catalogResults, enrichPrices } from "./catalog-store.js";
import { handleApiReference } from "./developer-reference.js";
import { handleAgentDiscovery } from "./agent-discovery.js";
import { applyJevProductDecision } from "./jev.js";
import { creditsEnabled } from "./credit-billing.js";
import { runCreditSearch } from "./search-credits.js";
import { getFreeSearchProvider, getFreeSearchSiteKeys } from "./free-search-policy.js";
import { adultGateResponse, hasAdultConfirmation, needsAdultConfirmation } from "./adult-access.js";
import http from "node:http";
import { Readable } from "node:stream";
import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";
import { loadEnv } from "./env.js";
import { runMarketplaceHealthChecks } from "./health.js";
import { handleImageSearch } from "./image-search.js";
import { searchAcrossSites } from "./app.js";
import { aggregateMarketplaceResults } from "./aggregate.js";
import { buildHistoryPayload, logSearchEvent } from "./history.js";
import { PREMIUM_SITE_KEYS, getDefaultSiteKeys, getPremiumSiteKeys, getSiteKeysForAllSearch } from "./sites.js";
import { normalizeLeadPayload } from "./leads.js";
import { normalizeSavedSearchPayload } from "./saved-searches.js";
import { MAX_ACTIVE_ALERTS, normalizeAlertProfile } from "./alerts.js";
import { createAlertProfileInSupabase, deleteAlertProfileInSupabase, insertEmailLeadToSupabase, insertOfferFeedbackToSupabase, insertSavedSearchToSupabase, insertShopSuggestionToSupabase, isSupabaseConfigured, listAlertEventsFromSupabase, listAlertProfilesFromSupabase, listShopSuggestionsFromSupabase, markAlertEventReadInSupabase, readPremiumEntitlement, updateAlertProfileInSupabase, updateShopSuggestionStatusInSupabase } from "./supabase.js";
import { normalizeShopSuggestion, normalizeShopSuggestionStatus } from "./shop-suggestions.js";
import { normalizeOfferFeedbackPayload } from "./feedback.js";
import { handleFeedbackApp } from "./feedback-app.js";
import { buildSourceCatalog } from "./source-catalog.js";
import { getMarketplaceImageProxyTarget } from "./image-proxy.js";
import { buildAbortSignal } from "./abort.js";
import { resolveViewerLocation } from "./location-intelligence.js";
import { getSearchQueryError, isAdultProductQuery } from "./search-policy.js";
import worker from "./worker.js";
import {
  IMAGE_PROXY_TIMEOUT_MS,
  MAX_API_SEARCH_LIMIT,
  MAX_API_SEARCH_PAGES,
  MAX_IMAGE_PROXY_BYTES,
  MAX_JSON_BODY_BYTES,
  parseMaxPriceRon,
  parseBoundedPositiveInteger
} from "./api-params.js";

const PORT = Number.parseInt(process.env.PORT || "8787", 10);
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "ui", "out");
const LEAD_API_PATHS = new Set(["/api/leads", "/api/lead", "/api/email-leads", "/api/email_leads", "/api/waitlist"]);

loadEnv(ROOT);
let retailDb;
if (process.env.LIBERGENT_CATALOG_PATH !== "off") {
  try { retailDb = (await import("./catalog-local.js")).openCatalog(); }
  catch { console.warn("Local retail storage unavailable; live search remains enabled."); }
}

function normalizeApiPathname(pathname = "") {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function sendJson(res, statusCode, payload) {
  if (statusCode < 400 && isAdultProductQuery(JSON.stringify(payload)) && !res.adultAccessConfirmed) {
    statusCode = 403;
    payload = { code: "adult_confirmation_required", error: "Confirma explicit ca ai cel putin 18 ani pentru a continua." };
  }
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload, null, 2));
}

function getAdminTokenFromRequest(req, url) {
  const authorization = String(req.headers.authorization || "");
  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice("bearer ".length).trim();
  }

  return String(req.headers["x-libergent-admin-token"] || url.searchParams.get("token") || "").trim();
}

function isAuthorizedAdminRequest(req, url) {
  const expectedToken = process.env.LIBERGENT_ADMIN_TOKEN || "";
  return Boolean(expectedToken) && getAdminTokenFromRequest(req, url) === expectedToken;
}

async function authenticateSupabaseUser(req) {
  const authorization = String(req.headers.authorization || "");
  const token = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { error: "Authentication required.", status: 401 };
  const supabaseUrl = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !apiKey) return { error: "Supabase authentication is not configured.", status: 503 };
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: apiKey, authorization: `Bearer ${token}` } });
    const user = await response.json().catch(() => null);
    if (!response.ok || !user?.id) return { error: "Invalid or expired session.", status: 401 };
    return { user };
  } catch {
    return { error: "Authentication service unavailable.", status: 503 };
  }
}

async function authenticatePremiumUser(req, premiumMessage = "Premium este disponibil doar pentru conturile Premium.") {
  const auth = await authenticateSupabaseUser(req);
  if (!auth.user) return auth;
  try {
    const entitlement = await readPremiumEntitlement(auth.user.id, auth.user.email || "");
    if (!entitlement.active) return { error: premiumMessage, code: "premium_required", status: 403 };
    return { user: auth.user, entitlement };
  } catch {
    return { error: "Entitlement service unavailable.", status: 503 };
  }
}

async function proxyImage(res, imageUrl) {
  const targetUrl = getMarketplaceImageProxyTarget(imageUrl);
  if (!targetUrl) {
    sendJson(res, 400, { error: "Image host is not allowed" });
    return;
  }

  const response = await fetch(targetUrl, {
    signal: buildAbortSignal({ timeoutMs: IMAGE_PROXY_TIMEOUT_MS }),
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; libergent/0.1; +https://localhost)",
      accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      referer: "https://www.olx.ro/"
    },
    redirect: "follow"
  });

  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || !contentType.startsWith("image/")) {
    sendJson(res, 502, { error: `Image fetch failed (${response.status})` });
    return;
  }

  const body = await readResponseBufferWithLimit(response, MAX_IMAGE_PROXY_BYTES);
  res.writeHead(200, {
    "content-type": contentType,
    "cache-control": "public, max-age=86400",
    "access-control-allow-origin": "*"
  });
  res.end(body);
}

async function readResponseBufferWithLimit(response, maxBytes) {
  const contentLength = Number.parseInt(response.headers.get("content-length") || "", 10);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error("Image response is too large.");
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) {
      throw new Error("Image response is too large.");
    }
    return Buffer.from(arrayBuffer);
  }

  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // Upstream body is already being discarded.
      }
      throw new Error("Image response is too large.");
    }
    chunks.push(value);
  }

  const output = Buffer.alloc(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  const typeMap = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  };

  try {
    const data = fs.readFileSync(filePath);
    res.writeHead(200, { "Content-Type": typeMap[ext] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

function readJsonBody(req, maxBytes = MAX_JSON_BODY_BYTES) {
  return new Promise((resolve) => {
    let body = "";
    let bytes = 0;
    let tooLarge = false;

    req.on("data", (chunk) => {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) {
        tooLarge = true;
        return;
      }
      body += chunk;
    });
    req.on("end", () => {
      if (tooLarge) {
        resolve({ error: "Request body is too large." });
        return;
      }

      try {
        resolve({ data: body ? JSON.parse(body) : null });
      } catch {
        resolve({ error: "Request body is not valid JSON." });
      }
    });
    req.on("error", () => resolve({ error: "Request body could not be read." }));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `localhost:${PORT}`}`);
  const apiPath = normalizeApiPathname(url.pathname);
  const discovery = handleAgentDiscovery(new Request(url, { method: req.method }), process.env);
  if (['/api/v1/demo', '/api/v1/sources', '/api/v1/openapi.json'].includes(url.pathname)) {
    const response = handleApiReference(new Request(url, { method: req.method }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  if (discovery) {
    res.writeHead(discovery.status, Object.fromEntries(discovery.headers));
    res.end(await discovery.text());
    return;
  }
  const accessRequest = new Request(url, { headers: req.headers });
  const adultSearch = needsAdultConfirmation(url);
  const allowAdult = adultSearch && await hasAdultConfirmation(accessRequest, process.env);
  res.adultAccessConfirmed = allowAdult;
  if (["/api/search", "/api/search/free", "/api/search/premium"].includes(apiPath) && adultSearch && !allowAdult) {
    const response = adultGateResponse();
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  if (apiPath === "/api/adult-access") {
    const parsed = req.method === "POST" ? await readJsonBody(req) : null;
    if (parsed?.error) { sendJson(res, 400, { error: parsed.error }); return; }
    const response = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, ...(parsed ? { body: JSON.stringify(parsed.data) } : {}) }), process.env, {});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }

  if (apiPath === "/mcp" || apiPath === "/api/integrations/v1/search" || apiPath.startsWith("/api/v1/") || apiPath.startsWith("/api/developer/") || apiPath.startsWith("/api/selling/")) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > (apiPath === "/mcp" ? 64 * 1024 : 10 * 1024 * 1024)) { sendJson(res, 413, { error: "Request too large." }); return; }
      chunks.push(chunk);
    }
    const response = await worker.fetch(new Request(url, {
      method: req.method,
      headers: {
        ...(apiPath === "/mcp" ? req.headers : {}),
        authorization: String(req.headers.authorization || ""),
        cookie: String(req.headers.cookie || ""),
        "content-type": String(req.headers["content-type"] || "application/json")
      },
      ...(["GET", "HEAD"].includes(req.method) ? {} : { body: Buffer.concat(chunks) })
    }), process.env, {});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }

  if (apiPath.startsWith("/api/billing/")) {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
      if (chunks.reduce((total, value) => total + value.length, 0) > 65536) {
        sendJson(res, 413, { error: "Request too large." });
        return;
      }
    }
    const response = await worker.fetch(new Request(url, {
      method: req.method,
      headers: {
        authorization: String(req.headers.authorization || ""),
        "stripe-signature": String(req.headers["stripe-signature"] || "")
      },
      ...(req.method === "POST" ? { body: Buffer.concat(chunks) } : {})
    }), process.env, {});
    res.writeHead(response.status, { "Content-Type": response.headers.get("content-type") || "application/json", "Cache-Control": "no-store" });
    res.end(await response.text());
    return;
  }

  if (apiPath === "/api/muse/discover" || apiPath === "/api/deals" || apiPath.startsWith("/api/deals/") || apiPath === "/api/whatsapp/send" || apiPath === "/api/conversations" || apiPath.startsWith("/api/conversations/")) {
    const parsed = req.method === "POST" || req.method === "PATCH" ? await readJsonBody(req) : null;
    if (parsed?.error) { sendJson(res, parsed.error.includes("large") ? 413 : 400, { error: parsed.error }); return; }
    const response = await worker.fetch(new Request(url, {
      method: req.method,
      headers: { authorization: String(req.headers.authorization || ""), "content-type": "application/json" },
      ...(parsed ? { body: JSON.stringify(parsed.data) } : {})
    }), process.env, {});
    res.writeHead(response.status, { "Content-Type": response.headers.get("content-type") || "application/json", "Cache-Control": "no-store" });
    res.end(await response.text());
    return;
  }

  if (apiPath === "/api/sources" && req.method === "GET") {
    sendJson(res, 200, { sources: buildSourceCatalog() });
    return;
  }

  if (apiPath === "/api/image") {
    try {
      await proxyImage(res, url.searchParams.get("url") || "");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, message.includes("too large") ? 413 : 500, { error: message });
    }
    return;
  }

  if (apiPath === "/api/search" || apiPath === "/api/search/free") {
    const query = url.searchParams.get("q")?.trim();
    const condition = url.searchParams.get("condition") || "any";
    const provider = url.searchParams.get("provider") || "auto";
    const site = url.searchParams.get("site") || "default";
    const limitParam = url.searchParams.get("limit");
    const pagesParam = url.searchParams.get("pages");

    if (!query) {
      sendJson(res, 400, { error: "Missing q parameter" });
      return;
    }
    const queryError = getSearchQueryError(query);
    if (queryError) {
      sendJson(res, 400, { error: queryError });
      return;
    }

    try {
      const viewerLocation = resolveViewerLocation({
        headers: req.headers,
        overrideCity: url.searchParams.get("near") || url.searchParams.get("requesterLocation") || url.searchParams.get("location") || "",
        fallbackCity: process.env.LIBERGENT_DEMO_CITY || ""
      });
      const limit = parseBoundedPositiveInteger(limitParam, {
        name: "limit",
        max: MAX_API_SEARCH_LIMIT
      });
      const maxPages = parseBoundedPositiveInteger(pagesParam, {
        name: "pages",
        max: MAX_API_SEARCH_PAGES
      });
      const siteKeys = getFreeSearchSiteKeys(site, query);
      const freeProvider = getFreeSearchProvider(provider);
      const maxPriceRon = parseMaxPriceRon(url.searchParams.get("maxPriceRon"));
      const payload = await searchAcrossSites({ allowAdult, query, condition, provider: freeProvider, limit, maxPages, siteKeys, viewerLocation, maxPriceRon,
        catalog: !adultSearch && ["default","all"].includes(site) ? catalogResults(retailDb, query, limit) : null });
      payload.summary.jevDecision = await applyJevProductDecision(payload, { env: process.env, query, condition, tier: "free" });
      if (!adultSearch) await enrichPrices(payload, retailDb);
      payload.searchTier = "free";
      if (!adultSearch) await logSearchEvent({ query, condition, provider: freeProvider, siteKeys, payload });
      sendJson(res, 200, payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const statusCode = message.startsWith("Expected ") ||
        message.startsWith("Unsupported site") ||
        message.startsWith("Unsupported provider")
        ? 400
        : 500;
      sendJson(res, statusCode, { error: message });
    }
    return;
  }

  if (apiPath === "/api/search/premium") {
    const premium = creditsEnabled(process.env) ? await authenticateSupabaseUser(req) : await authenticatePremiumUser(req);
    if (creditsEnabled(process.env) && req.method !== "POST") { sendJson(res, 405, { error: "Premium searches require POST." }); return; }
    if (!premium.user) {
      sendJson(res, premium.status, { error: premium.error, ...(premium.code ? { code: premium.code } : {}) });
      return;
    }

    const query = url.searchParams.get("q")?.trim();
    const condition = url.searchParams.get("condition") || "any";
    const provider = url.searchParams.get("provider") || "auto";
    const site = url.searchParams.get("site") || "default";
    const limitParam = url.searchParams.get("limit");
    const pagesParam = url.searchParams.get("pages");

    if (!query) {
      sendJson(res, 400, { error: "Missing q parameter" });
      return;
    }
    const queryError = getSearchQueryError(query);
    if (queryError) {
      sendJson(res, 400, { error: queryError });
      return;
    }

    try {
      const viewerLocation = resolveViewerLocation({
        headers: req.headers,
        overrideCity: url.searchParams.get("near") || url.searchParams.get("requesterLocation") || url.searchParams.get("location") || "",
        fallbackCity: process.env.LIBERGENT_DEMO_CITY || ""
      });
      if (site !== "all" && site !== "default") {
        sendJson(res, 400, { error: "Premium search currently supports site=all or site=default." });
        return;
      }
      const limit = parseBoundedPositiveInteger(limitParam, { name: "limit", max: MAX_API_SEARCH_LIMIT });
      const maxPages = parseBoundedPositiveInteger(pagesParam, { name: "pages", max: MAX_API_SEARCH_PAGES });
      const premiumSiteKeys = getPremiumSiteKeys(query);
      const maxPriceRon = parseMaxPriceRon(url.searchParams.get("maxPriceRon"));
      const freeSiteKeys = (site === "all" ? getSiteKeysForAllSearch(query) : getDefaultSiteKeys())
        .filter((siteKey) => !PREMIUM_SITE_KEYS.includes(siteKey));
      const execute = async () => {
        const [feedResults, freePayload, premiumPayload] = await Promise.all([
          catalogResults(adultSearch ? null : retailDb, query, limit),
          searchAcrossSites({ allowAdult, query, condition, provider: provider === "auto" ? "direct" : provider, limit, maxPages, siteKeys: freeSiteKeys }),
          searchAcrossSites({ allowAdult, query, condition, provider: provider === "auto" ? "direct" : provider, limit, maxPages: 1, siteKeys: premiumSiteKeys })
        ]);
        const payload = aggregateMarketplaceResults([...freePayload.results, ...premiumPayload.results, ...feedResults], {
          condition,
          maxPriceRon,
          creditBudget: freePayload.summary?.creditBudget || 0,
          creditsUsed: freePayload.summary?.creditsUsed || 0,
          viewerLocation,
          allowAdult
        });
        if (!adultSearch) await enrichPrices(payload, retailDb);
        payload.searchTier = "premium";
        payload.summary.premiumMarketplaces = premiumSiteKeys.length;
        payload.summary.browserSessionsUsed = 0;
        payload.summary.browserFallbackMarketplaces = [];
        if (!adultSearch) await logSearchEvent({ query, condition, provider: "premium-direct", siteKeys: [...freeSiteKeys, ...premiumSiteKeys], payload });
        return payload;
      };
      const payload = creditsEnabled(process.env) ? await runCreditSearch({ userId: premium.user.id,
        requestId: req.headers["x-search-request-id"], fingerprint: JSON.stringify({ query, condition, provider, site, limit, maxPages, maxPriceRon, viewerLocation, allowAdult }), execute, env: process.env }) : await execute();
      sendJson(res, 200, payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, error.status || (message.startsWith("Expected ") || message.startsWith("Unsupported ") ? 400 : 500), { error: message, code: error.code, credits: error.wallet });
    }
    return;
  }

  if (apiPath === "/api/alerts" || apiPath.startsWith("/api/alerts/")) {
    const premium = await authenticateSupabaseUser(req);
    if (!premium.user) {
      sendJson(res, premium.status, { error: premium.error, ...(premium.code ? { code: premium.code } : {}) });
      return;
    }
    const userId = premium.user.id;
    const eventMatch = apiPath.match(/^\/api\/alerts\/events(?:\/([^/]+))?$/);
    if (eventMatch) {
      if (req.method === "GET" && !eventMatch[1]) sendJson(res, 200, { ok: true, events: await listAlertEventsFromSupabase(userId) });
      else if (req.method === "PATCH" && eventMatch[1]) { await markAlertEventReadInSupabase({ id: decodeURIComponent(eventMatch[1]), userId }); sendJson(res, 200, { ok: true }); }
      else sendJson(res, 405, { error: "Method not allowed" });
      return;
    }
    const profileMatch = apiPath.match(/^\/api\/alerts\/([^/]+)$/);
    if (req.method === "GET" && apiPath === "/api/alerts") {
      const [alerts, events] = await Promise.all([listAlertProfilesFromSupabase(userId), listAlertEventsFromSupabase(userId)]);
      sendJson(res, 200, { ok: true, maxActiveAlerts: MAX_ACTIVE_ALERTS, emailEnabled: Boolean(process.env.ALERT_EMAIL_WEBHOOK_URL), alerts, events });
      return;
    }
    if (req.method === "POST" && apiPath === "/api/alerts") {
      const parsedBody = await readJsonBody(req);
      if (parsedBody.error) { sendJson(res, 400, { error: parsedBody.error }); return; }
      try {
        const existing = await listAlertProfilesFromSupabase(userId, process.env, true);
        const profile = normalizeAlertProfile(parsedBody.data || {});
        if (profile.status === "active" && existing.filter((alert) => alert.status === "active").length >= MAX_ACTIVE_ALERTS) { sendJson(res, 409, { error: `Contul permite maximum ${MAX_ACTIVE_ALERTS} alerte active.` }); return; }
        const alert = await createAlertProfileInSupabase({ ...profile, userId, email: premium.user.email || "" });
        sendJson(res, 201, { ok: true, alert });
      } catch (error) {
        sendJson(res, String(error?.message).includes("Maximum 5 active alerts") ? 409 : 400, { error: error instanceof Error ? error.message : String(error) });
      }
      return;
    }
    if (profileMatch && req.method === "PATCH") {
      const parsedBody = await readJsonBody(req);
      if (parsedBody.error) { sendJson(res, 400, { error: parsedBody.error }); return; }
      const body = parsedBody.data || {};
      const changes = {};
      if (["active", "paused"].includes(body.status)) changes.status = body.status;
      if (["daily", "immediate"].includes(body.frequency)) changes.frequency = body.frequency;
      if (body.events && typeof body.events === "object") changes.events = body.events;
      if (!Object.keys(changes).length) {
        sendJson(res, 400, { error: "No supported alert changes supplied." });
        return;
      }
      try {
        const alert = await updateAlertProfileInSupabase({ id: decodeURIComponent(profileMatch[1]), userId, changes });
        sendJson(res, alert ? 200 : 404, alert ? { ok: true, alert } : { error: "Alert not found." });
      } catch (error) {
        if (String(error?.message).includes("Maximum 5 active alerts")) sendJson(res, 409, { error: "Contul permite maximum 5 alerte active." });
        else throw error;
      }
      return;
    }
    if (profileMatch && req.method === "DELETE") {
      await deleteAlertProfileInSupabase({ id: decodeURIComponent(profileMatch[1]), userId });
      sendJson(res, 200, { ok: true });
      return;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  if (apiPath === "/api/saved-searches" || apiPath === "/api/saved_searches") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (parsedBody.error) {
      sendJson(res, parsedBody.error.includes("large") ? 413 : 400, { error: parsedBody.error });
      return;
    }

    let savedSearch;
    try {
      savedSearch = normalizeSavedSearchPayload(parsedBody.data || {});
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
      return;
    }

    if (!isSupabaseConfigured()) {
      sendJson(res, 200, { ok: false, error: "Supabase is not configured." });
      return;
    }

    try {
      await insertSavedSearchToSupabase(savedSearch);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
    return;
  }

  if (apiPath === "/api/health/sources") {
    if (!isAuthorizedAdminRequest(req, url)) {
      sendJson(res, 401, { error: "Unauthorized" });
      return;
    }

    if (url.searchParams.get("live") !== "1") {
      sendJson(res, 400, { error: "Add live=1 to run marketplace health checks." });
      return;
    }

    try {
      const query = url.searchParams.get("q") || undefined;
      const provider = url.searchParams.get("provider") || "auto";
      sendJson(res, 200, await runMarketplaceHealthChecks({ query, provider }));
    } catch (error) {
      sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
    }
    return;
  }

  if (apiPath === "/api/image-search") {
    const request = new Request(url, { method: req.method, headers: req.headers,
      ...(req.method !== "GET" && req.method !== "HEAD" ? { body: Readable.toWeb(req), duplex: "half" } : {}) });
    const response = await handleImageSearch(request, process.env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }

  if (apiPath === "/api/history") {
    sendJson(res, 200, await buildHistoryPayload());
    return;
  }

  if (LEAD_API_PATHS.has(apiPath)) {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (parsedBody.error) {
      sendJson(res, parsedBody.error.includes("large") ? 413 : 400, { error: parsedBody.error });
      return;
    }

    let lead;
    try {
      lead = normalizeLeadPayload(parsedBody.data || {});
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
      return;
    }

    if (!isSupabaseConfigured()) {
      sendJson(res, 200, { ok: false, error: "Supabase is not configured." });
      return;
    }

    try {
      await insertEmailLeadToSupabase(lead);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
    return;
  }

  if (apiPath === "/api/shop-suggestions") {
    if (req.method !== "POST") { sendJson(res, 405, { error: "Method not allowed" }); return; }
    const parsedBody = await readJsonBody(req);
    try {
      const suggestion = normalizeShopSuggestion(parsedBody.data || {});
      await insertShopSuggestionToSupabase(suggestion);
      sendJson(res, 201, { ok: true, status: "pending" });
    } catch (error) { sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) }); }
    return;
  }

  if (apiPath === "/api/admin/shop-suggestions") {
    if (!isAuthorizedAdminRequest(req, url)) { sendJson(res, 401, { error: "Unauthorized" }); return; }
    try {
      if (req.method === "GET") sendJson(res, 200, { suggestions: await listShopSuggestionsFromSupabase() });
      else if (req.method === "PATCH") {
        const parsedBody = await readJsonBody(req);
        await updateShopSuggestionStatusInSupabase(String(parsedBody.data?.id || ""), normalizeShopSuggestionStatus(parsedBody.data?.status));
        sendJson(res, 200, { ok: true });
      } else sendJson(res, 405, { error: "Method not allowed" });
    } catch (error) { sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) }); }
    return;
  }

  if ((apiPath === "/api/feedback" && ["GET", "DELETE"].includes(req.method)) || apiPath === "/api/feedback/review") {
    const auth = await authenticateSupabaseUser(req);
    if (!auth.user) { sendJson(res, auth.status, { error: auth.error }); return; }
    const parsed = req.method === "GET" ? { data: {} } : await readJsonBody(req);
    if (parsed.error) { sendJson(res, parsed.error.includes("large") ? 413 : 400, { error: parsed.error }); return; }
    try {
      const result = await handleFeedbackApp({ method: req.method, reviewMode: apiPath.endsWith("/review"), userId: auth.user.id, query: url.searchParams.get("query"), body: parsed.data });
      sendJson(res, result.status, result.payload);
    } catch {
      sendJson(res, 503, { error: "Feedback service unavailable. Please try again." });
    }
    return;
  }

  if (apiPath === "/api/feedback") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const auth = await authenticateSupabaseUser(req);
    if (!auth.user) {
      sendJson(res, auth.status, { error: auth.error });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (parsedBody.error) {
      sendJson(res, parsedBody.error.includes("large") ? 413 : 400, { error: parsedBody.error });
      return;
    }

    if (!isSupabaseConfigured()) {
      sendJson(res, 200, { ok: false, error: "Supabase is not configured." });
      return;
    }

    try {
      const feedback = normalizeOfferFeedbackPayload(parsedBody.data, auth.user.id);
      await insertOfferFeedbackToSupabase(feedback);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, /Expected feedback|Unsupported feedback/.test(message) ? 400 : 500, { ok: false, error: message });
    }
    return;
  }

  const staticPath = url.pathname.endsWith("/")
    ? path.join(ASSETS_DIR, url.pathname, "index.html")
    : path.join(ASSETS_DIR, url.pathname);
  const routePath = path.join(ASSETS_DIR, url.pathname, "index.html");
  const filePath = fs.existsSync(staticPath) ? staticPath : routePath;

  sendFile(res, filePath);
});

server.listen(PORT, HOST, () => {
  console.log(`libergent server running at http://${HOST}:${PORT}`);
});
