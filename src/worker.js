import { catalogResults, enrichPrices, scheduledCatalog } from "./catalog-store.js";
import { handleAgentDiscovery } from "./agent-discovery.js";
import { needsBrowserFallback, preferBrowserFallback } from "./scrape-fallback.js";
export { ScrapeCoordinator } from "./scrape-coordinator.js";
import { configureScrapeCoordinator } from "./scrape-transport.js";
import { creditsEnabled, creditOffers, CREDIT_OFFERS, createCreditCheckout, fulfillCreditPack, fulfillWeeklyCredits } from "./credit-billing.js";
import { runCreditSearch, PREMIUM_SEARCH_COST } from "./search-credits.js";
import { readHomepageSearches, searchCreditWallet } from "./supabase.js";
import { checkFreeSearchLimits } from "./free-search-limits.js";
import { isSellerStopRequest } from "./contact-stop.js";
import { stopWhatsAppContact, isWhatsAppContactStopped } from "./supabase.js";
import { parseWhatsAppSendReceipt } from "./whatsapp-receipt.js";
import { searchCacheLifetimeSeconds, isSearchCacheFresh } from "./search-cache-policy.js";
import { getFreeSearchProvider, getFreeSearchSiteKeys } from "./free-search-policy.js";
import { handleAgentMcp } from './agent-mcp.js';
import { handleDeveloper } from './developer-api.js';
import { handleApiReference } from './developer-reference.js';
import { handleIntegration } from './integration.js';
export { IntegrationGateway } from './integration.js';
import { adultGateResponse, hasAdultConfirmation, issueAdultConfirmation, needsAdultConfirmation } from "./adult-access.js";
import { searchAcrossSites } from "./app.js";
import { handleMcp } from "./mcp.js";
import { handleSelling } from "./selling.js";
import { aggregateMarketplaceResults } from "./aggregate.js";
import { buildConversationHistory, getConversationById } from "./conversations.js";
import { buildDealOpeningDraft, buildDealReplyDraft, normalizeDealChange, normalizeDealCreate } from "./deals.js";
import { generateDealReplyWithModel } from "./deal-ai.js";
import { callBrief, masscallRequest, normalizeCallApproval, validProviderCallId } from "./masscall.js";
import { buildHistoryEntry, buildHistoryPayloadFromEntries } from "./history-base.js";
import { runMarketplaceHealthChecks } from "./health.js";
import { handleImageSearch } from "./image-search.js";
import { normalizeLeadPayload } from "./leads.js";
import { normalizeSavedSearchPayload } from "./saved-searches.js";
import { buildAlertEvents, MAX_ACTIVE_ALERTS, normalizeAlertProfile, validateAlertScan } from "./alerts.js";
import { claimAlertScan, commitAlertScan, failAlertScan, claimAlertEmails, finishAlertEmail } from "./supabase.js";
import { claimDiscoveryProbeLease, createAlertProfileInSupabase, deleteAlertProfileInSupabase, findWhatsAppConversationOwner, insertDiscoveryProbeRun, insertEmailLeadToSupabase, insertOfferFeedbackToSupabase, insertSavedSearchToSupabase, insertSearchEventToSupabase, insertShopSuggestionToSupabase, insertVehiclePriceObservations, insertWhatsAppInboundToSupabase, insertWhatsAppOutboundToSupabase, isSupabaseConfigured, listAlertEventsFromSupabase, listAlertListingStatesFromSupabase, listAlertProfilesFromSupabase, listDiscoveryProbeRuns, listDiscoveryProbeTerms, listDueAlertProfilesFromSupabase, listShopSuggestionsFromSupabase, markAlertEventReadInSupabase, markDiscoveryProbeTermSearched, readPremiumEntitlement, readRecentDiscoverySeedQueries, readSupabaseHistoryPayload, readVehiclePriceHistoryFromSupabase, readWhatsAppMessagesFromSupabase, recordDiscoveryProbeFeedback, releaseDiscoveryProbeLease, updateAlertProfileInSupabase, updateShopSuggestionStatusInSupabase, upsertDiscoveryProbeTerms } from "./supabase.js";
import { readAgentEntitlement, createDealCaseInSupabase, getDealCaseFromSupabase, listDealCasesFromSupabase, listDealEventsFromSupabase, reserveDealSendAttempt, updateDealCaseInSupabase, updateDealSendAttempt } from "./supabase.js";
import { getDealCall, listDealCalls, listExpiredDealCalls, reserveDealCall, updateDealCall } from "./supabase.js";
import { applyBillingSubscription, readBillingCustomer, readBillingCustomerByStripeId } from "./supabase.js";
import { assertConfiguredPrice, configuredPriceIds, createCheckoutSession, createPortalSession, entitlementFromSubscription, isBillingConfigured, isCheckoutConfigured, stripeGet, verifyStripeEvent } from "./billing.js";
import { normalizeShopSuggestion, normalizeShopSuggestionStatus } from "./shop-suggestions.js";
import { normalizeOfferFeedbackPayload } from "./feedback.js";
import { handleFeedbackApp } from "./feedback-app.js";
import { buildSourceCatalog } from "./source-catalog.js";
import { PREMIUM_BROWSER_SITE_KEYS, PREMIUM_SITE_KEYS, SITES, getPremiumSiteKeys, getSite } from "./sites.js";
import { getMarketplaceImageProxyTarget } from "./image-proxy.js";
import { buildAbortSignal } from "./abort.js";
import { discoverMuse } from "./muse-discovery.js";
import { extractPhonesFromListing, extractRomanianMobilePhones, normalizeRomanianMobilePhone } from "./phone-numbers.js";
import { benchmarkMarketplaceWithBrowser, normalizeBrowserEngine, revealOlxPhonesWithBrowser, searchMarketplacesWithBrowser } from "./providers/cloudflare-browser.js";
import { parseListingDetailsHtml } from "./listing-details.js";
import { resolveViewerLocation, viewerLocationCacheKey } from "./location-intelligence.js";
import { getSearchQueryError, isAdultProductQuery, isPublicSearchQuery, SEARCH_QUERY_LENGTH_MESSAGE, SEARCH_QUERY_REJECTION_MESSAGE } from "./search-policy.js";
import { applyJevProductDecision, getJevConfiguration } from "./jev.js";
import { buildProbeSuggestions, chooseProbeSource, chooseScheduledProbeTerm, discoveryProbeSeeds, probeQueryNiche, probeRecoveryAttempt, shouldTryProbeBrowser, mergeProbeRecovery, diagnoseProbeRun, discoveryRepairQueue, describeProbeError, discoverySourceStates, isEligibleProbeTerm, discoveryProbeFailure, isEligibleProbeQuery, serializeProbeRun } from "./discovery-probes.js";
import {
  IMAGE_PROXY_TIMEOUT_MS,
  MAX_API_SEARCH_LIMIT,
  MAX_API_SEARCH_PAGES,
  MAX_IMAGE_PROXY_BYTES,
  MAX_JSON_BODY_BYTES,
  parseMaxPriceRon,
  parseBoundedPositiveInteger
} from "./api-params.js";

const LEAD_API_PATHS = new Set(["/api/leads", "/api/lead", "/api/email-leads", "/api/email_leads", "/api/waitlist"]);
const MARKETPLACE_CONTACT_CACHE_SECONDS = 900;
const MARKETPLACE_DETAILS_CACHE_SECONDS = 1800;
const MAX_MARKETPLACE_DETAILS_HTML_BYTES = 6 * 1024 * 1024;
const PREMIUM_FREE_BROWSER_FALLBACK_SITE_KEYS = ["okazii.ro"];
const DEFAULT_PREMIUM_BROWSER_FALLBACK_LIMIT = 8;
const DEFAULT_PREMIUM_BROWSER_CONCURRENCY = 3;
const DEFAULT_PREMIUM_KITESURF_CONCURRENCY = 4;
const PREMIUM_BROWSER_FALLBACK_PRIORITY = [
  ...PREMIUM_FREE_BROWSER_FALLBACK_SITE_KEYS,
  ...PREMIUM_BROWSER_SITE_KEYS,
  "shopmania.ro",
  "hornbach.ro",
  "zalando.ro",
  "itgalaxy.ro",
  "evomag.ro",
  "aboutyou.ro",
  "ikea.com",
  "jysk.ro",
  "mobexpert.ro",
  "leroymerlin.ro",
  "sportano.ro",
  "f64.ro",
  "4fstore.ro"
];

function normalizeApiPathname(pathname = "") {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function applyEnv(env = {}) {
  configureScrapeCoordinator(env.SCRAPE_COORDINATOR);
  if (!globalThis.process) {
    globalThis.process = { env: {} };
  } else if (!globalThis.process.env) {
    globalThis.process.env = {};
  }

  globalThis.process.env.LIBERGENT_RUNTIME = "cloudflare-worker";

  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string" && key !== "LIBERGENT_FEEDS") {
      globalThis.process.env[key] = value;
    }
  }
}

function json(payload, status = 200) {
  return jsonResponse(JSON.stringify(payload, null, 2), status);
}

function jsonResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function getPremiumBrowserFallbackLimit(env = {}) {
  const configured = Number.parseInt(String(env.PREMIUM_BROWSER_FALLBACK_LIMIT || ""), 10);
  if (!Number.isFinite(configured)) return DEFAULT_PREMIUM_BROWSER_FALLBACK_LIMIT;
  return Math.max(0, Math.min(configured, PREMIUM_BROWSER_FALLBACK_PRIORITY.length));
}

function getPremiumBrowserConcurrency(env = {}) {
  const configured = Number.parseInt(String(env.PREMIUM_BROWSER_CONCURRENCY || ""), 10);
  if (!Number.isFinite(configured)) return DEFAULT_PREMIUM_BROWSER_CONCURRENCY;
  return Math.max(1, Math.min(configured, 4));
}

function isPremiumKitesurfEnabled(env = {}) {
  return !["0", "false", "off", "no"].includes(String(env.PREMIUM_KITESURF_ENABLED || "1").trim().toLowerCase());
}

function getPremiumKitesurfFallbackLimit(env = {}, eligibleCount = 0) {
  const configured = Number.parseInt(String(env.PREMIUM_KITESURF_FALLBACK_LIMIT || ""), 10);
  if (!Number.isFinite(configured)) return eligibleCount;
  return Math.max(0, Math.min(configured, eligibleCount));
}

function getPremiumKitesurfConcurrency(env = {}) {
  const configured = Number.parseInt(String(env.PREMIUM_KITESURF_CONCURRENCY || ""), 10);
  if (!Number.isFinite(configured)) return DEFAULT_PREMIUM_KITESURF_CONCURRENCY;
  return Math.max(1, Math.min(configured, 8));
}

function canTryChromiumAfterKitesurf(directResult, kitesurfResult) {
  if (kitesurfResult?.challengeDetected) return false;
  if ([directResult, kitesurfResult].some(result => ["blocked", "rate_limited"].includes(result?.outcome))) return false;
  if (!needsBrowserFallback(preferBrowserFallback(directResult, kitesurfResult))) return false;
  if (!directResult?.ok && /\b404\b|Search returned an error page|Search redirected/i.test(directResult?.error || "")) return false;
  return true;
}

function buildSearchCacheRequest(request, params, viewerLocation = null, tier = "premium") {
  const cacheUrl = new URL(`/api/search/${tier}-cache/v13`, request.url);
  if (params.sourceBudgetMs) cacheUrl.searchParams.set("sourceBudgetMs", String(params.sourceBudgetMs));
  if (tier === "free") cacheUrl.searchParams.set("jev", params.jevConfiguration || "");
  cacheUrl.searchParams.set("q", params.query.trim().toLocaleLowerCase("ro-RO"));
  cacheUrl.searchParams.set("condition", params.condition);
  cacheUrl.searchParams.set("maxPriceRon", String(params.maxPriceRon ?? ""));
  cacheUrl.searchParams.set("provider", params.provider);
  cacheUrl.searchParams.set("site", params.site);
  cacheUrl.searchParams.set("limit", String(params.limit ?? ""));
  cacheUrl.searchParams.set("pages", String(params.maxPages ?? ""));
  cacheUrl.searchParams.set("near", viewerLocationCacheKey(viewerLocation));
  cacheUrl.searchParams.set("mock", process.env.LIBERGENT_MOCK_SEARCH === "1" ? "1" : "0");
  return new Request(cacheUrl, { method: "GET" });
}

async function readSearchCache(cacheRequest) {
  const cache = globalThis.caches?.default;
  if (!cache) return null;
  const response = await cache.match(cacheRequest).catch(() => null);
  if (!response) return null;
  const payload = await response.json().catch(() => null);
  if (!isSearchCacheFresh(payload, response.headers.get("x-libergent-cached-at"))
    || isAdultProductQuery(JSON.stringify(payload))) return null;
  payload.summary = { ...payload.summary, cacheHit: true, browserSessionsUsed: 0 };
  return payload;
}

function writeSearchCache(cacheRequest, payload, context, serializedBody) {
  const cache = globalThis.caches?.default;
  const lifetime = searchCacheLifetimeSeconds(payload);
  if (!cache || !lifetime) return;
  const response = new Response(serializedBody ?? JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${lifetime}`,
      "x-libergent-cached-at": String(Date.now())
    }
  });
  const operation = cache.put(cacheRequest, response).catch(() => {});
  if (context?.waitUntil) context.waitUntil(operation);
}

function buildMarketplaceContactCacheRequest(request, targetUrl) {
  const cacheUrl = new URL("/api/marketplace/contact-cache/v1", request.url);
  cacheUrl.searchParams.set("url", `${targetUrl.origin}${targetUrl.pathname}`);
  return new Request(cacheUrl, { method: "GET" });
}

async function readMarketplaceContactCache(cacheRequest) {
  const cache = globalThis.caches?.default;
  if (!cache) return null;
  const response = await cache.match(cacheRequest);
  if (!response) return null;
  const payload = await response.json().catch(() => null);
  if (!payload) return null;
  payload.debug = { ...payload.debug, cacheHit: true };
  return json(payload, 200);
}

function writeMarketplaceContactCache(cacheRequest, payload, context) {
  const cache = globalThis.caches?.default;
  if (!cache) return;
  const response = new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${MARKETPLACE_CONTACT_CACHE_SECONDS}`
    }
  });
  const operation = cache.put(cacheRequest, response).catch(() => {});
  if (context?.waitUntil) context.waitUntil(operation);
}

function buildMarketplaceDetailsCacheRequest(request, targetUrl) {
  const cacheUrl = new URL("/api/marketplace/details-cache/v1", request.url);
  cacheUrl.searchParams.set("url", `${targetUrl.origin}${targetUrl.pathname}${targetUrl.search}`);
  return new Request(cacheUrl, { method: "GET" });
}

async function readMarketplaceDetailsCache(cacheRequest) {
  const cache = globalThis.caches?.default;
  if (!cache) return null;
  const response = await cache.match(cacheRequest);
  if (!response) return null;
  const payload = await response.json().catch(() => null);
  if (!payload) return null;
  payload.cacheHit = true;
  return json(payload, 200);
}

function writeMarketplaceDetailsCache(cacheRequest, payload, context) {
  const cache = globalThis.caches?.default;
  if (!cache) return;
  const response = new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${MARKETPLACE_DETAILS_CACHE_SECONDS}`
    }
  });
  const operation = cache.put(cacheRequest, response).catch(() => {});
  if (context?.waitUntil) context.waitUntil(operation);
}

function parseSupportedMarketplaceUrl(listingUrl) {
  let targetUrl;
  try {
    targetUrl = new URL(String(listingUrl || "").trim());
  } catch {
    throw new Error("Invalid listing URL.");
  }

  const allowed = Object.values(SITES).some((site) =>
    [site.key, ...(site.listingHosts || [])].some((host) =>
      targetUrl.hostname === host || targetUrl.hostname.endsWith(`.${host}`)
    )
  );
  if (targetUrl.protocol !== "https:" || !allowed) {
    throw new Error("Listing host is not supported.");
  }
  return targetUrl;
}

async function fetchSupportedMarketplacePage(targetUrl, { headers, timeoutMs }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let currentUrl = targetUrl;

  for (let redirectCount = 0; redirectCount <= 3; redirectCount += 1) {
    const response = await fetch(currentUrl.toString(), {
      headers,
      redirect: "manual",
      signal
    });
    if (response.status < 300 || response.status >= 400) {
      return { response, finalUrl: currentUrl };
    }

    const location = response.headers.get("location");
    if (!location) return { response, finalUrl: currentUrl };
    currentUrl = parseSupportedMarketplaceUrl(new URL(location, currentUrl).toString());
  }

  throw new Error("Listing redirected too many times.");
}

function getBearerTokenFromRequest(request) {
  const authorization = request.headers.get("authorization") || "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice("bearer ".length).trim();
  }
  return "";
}

function getAdminTokenFromRequest(request, url) {
  return getBearerTokenFromRequest(request) || String(request.headers.get("x-libergent-admin-token") || url.searchParams.get("token") || "").trim();
}

function isAuthorizedAdminRequest(request, url, env = {}) {
  const expectedToken = env.LIBERGENT_ADMIN_TOKEN || "";
  return Boolean(expectedToken) && getAdminTokenFromRequest(request, url) === expectedToken;
}

async function authenticateSupabaseUser(request, env = {}) {
  const accessToken = getBearerTokenFromRequest(request);
  if (!accessToken) return { error: "Authentication required.", status: 401 };

  const supabaseUrl = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
  const apiKey = String(env.SUPABASE_ANON_KEY || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "");
  if (!supabaseUrl || !apiKey) return { error: "Supabase authentication is not configured.", status: 503 };

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: apiKey, authorization: `Bearer ${accessToken}` }
    });
    const user = await response.json().catch(() => null);
    if (!response.ok || !user?.id) return { error: "Invalid or expired session.", status: 401 };
    return { user };
  } catch {
    return { error: "Authentication service unavailable.", status: 503 };
  }
}

function normalizeConversationListing(value = {}) {
  return {
    url: String(value.url || "").slice(0, 2000),
    title: String(value.title || "").slice(0, 300),
    marketplace: String(value.marketplace || value.source || "").slice(0, 80),
    imageUrl: String(value.imageUrl || value.image || "").slice(0, 2000),
    price: String(value.price || value.priceLabel || "").slice(0, 100),
    query: String(value.query || "").slice(0, 200)
  };
}

function getSearchRequestParams(url) {
  const query = url.searchParams.get("q")?.trim();
  if (!query) {
    throw new Error("Missing q parameter");
  }
  const queryError = getSearchQueryError(query);
  if (queryError) throw new Error(queryError);

  return {
    query,
    condition: url.searchParams.get("condition") || "any",
    maxPriceRon: parseMaxPriceRon(url.searchParams.get("maxPriceRon")),
    provider: url.searchParams.get("provider") || "auto",
    site: url.searchParams.get("site") || "default",
    limit: parseBoundedPositiveInteger(url.searchParams.get("limit"), {
      name: "limit",
      max: MAX_API_SEARCH_LIMIT
    }),
    maxPages: parseBoundedPositiveInteger(url.searchParams.get("pages"), {
      name: "pages",
      max: MAX_API_SEARCH_PAGES
    })
  };
}


async function searchPremiumBrowserSites(env, { query, limit, siteKeys, engine = "chromium", signal, condition = "any", allowAdult = false }) {
  if (!siteKeys.length) return [];
  const browserLimit = Math.min(limit ?? 20, 30);
  try {
    const results = await searchMarketplacesWithBrowser(
      env.BROWSER,
      siteKeys.map((siteKey) => ({ site: getSite(siteKey), query, limit: browserLimit, signal, condition, allowAdult })),
      {
        includeBodyText: true,
        concurrency: engine === "kitesurf" ? getPremiumKitesurfConcurrency(env) : getPremiumBrowserConcurrency(env),
        engine
      }
    );
    return results.map((result) => {
      if (!result?.challengeDetected) return result;
      return { ...result, ok: false, error: "Browser challenge detected." };
    });
  } catch (error) {
    return siteKeys.map((siteKey) => ({
      ok: false,
      site: siteKey,
      query,
      provider: engine === "kitesurf" ? "cloudflare-kitesurf" : "cloudflare-browser",
      browserEngine: engine,
      error: error instanceof Error ? error.message : String(error)
    }));
  }
}

async function proxyImage(url) {
  const targetUrl = getMarketplaceImageProxyTarget(url);
  if (!targetUrl) {
    return json({ error: "Image host is not allowed" }, 400);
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

  if (!response.ok) {
    return json({ error: `Image fetch failed (${response.status})` }, 502);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.startsWith("image/")) {
    return json({ error: "Upstream response is not an image" }, 502);
  }

  const contentLength = Number.parseInt(response.headers.get("content-length") || "", 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_PROXY_BYTES) {
    return json({ error: "Image response is too large." }, 413);
  }

  return new Response(limitResponseBody(response.body, MAX_IMAGE_PROXY_BYTES), {
    status: 200,
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=86400",
      "access-control-allow-origin": "*"
    }
  });
}

function limitResponseBody(body, maxBytes) {
  if (!body) {
    return body;
  }

  let totalBytes = 0;
  return body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      totalBytes += chunk.byteLength || 0;
      if (totalBytes > maxBytes) {
        throw new Error("Image response is too large.");
      }
      controller.enqueue(chunk);
    }
  }));
}

function buildEmptyHistoryPayload() {
  return buildHistoryPayloadFromEntries([]);
}

// Only non-critical history writes can run after the response.
async function saveSearchHistory(context, env, entry, results = []) {
  const writes = Promise.all([persistSearchEvent(entry, env), persistVehiclePriceHistory(results, env)]);
  if (context?.waitUntil) context.waitUntil(writes);
  else await writes;
}

async function persistSearchEvent(entry, env) {
  if (!isPublicSearchQuery(entry.query)) return;
  if (!isSupabaseConfigured(env)) {
    return;
  }

  try {
    await insertSearchEventToSupabase(entry, env);
  } catch (error) {
    console.warn("Failed to persist search event to Supabase:", error instanceof Error ? error.message : String(error));
  }
}

async function persistVehiclePriceHistory(results, env) {
  if (!isSupabaseConfigured(env)) return;
  const listings = results.flatMap((result) => result?.items || [])
    .filter((item) => ["autovit.ro", "bestauto.ro"].includes(item?.site));
  if (!listings.length) return;
  try {
    await insertVehiclePriceObservations(listings, env);
  } catch (error) {
    console.warn("Failed to persist vehicle price observations:", error instanceof Error ? error.message : String(error));
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

async function deliverAlertEmail(profile, event, env) {
  if (!profile.email) return { status: "skipped", error: "No email address on this account." };
  if (!env.ALERT_EMAIL_WEBHOOK_URL) return { status: "skipped", error: "ALERT_EMAIL_WEBHOOK_URL is not configured." };
  const payload = event.payload || {};
  const subject = event.event_type === "price_drop" ? `Preț redus: ${payload.title}` : `Alertă LiberGent: ${payload.title}`;
  const listingUrl = event.listing_url;
  const response = await fetch(env.ALERT_EMAIL_WEBHOOK_URL, {
    signal: AbortSignal.timeout(15000),
    method: "POST",
    headers: {
      "content-type": "application/json",
      "idempotency-key": profile.deliveryKey,
      ...(env.ALERT_EMAIL_WEBHOOK_TOKEN ? { authorization: `Bearer ${env.ALERT_EMAIL_WEBHOOK_TOKEN}` } : {})
    },
    body: JSON.stringify({
      to: profile.email,
      subject,
      text: `${payload.reason || "Am găsit o schimbare relevantă."}\n${payload.title || ""}\n${payload.priceRon ? `${payload.priceRon} RON` : ""}\n${listingUrl}`,
      html: `<h1>${escapeHtml(payload.title || "Alertă LiberGent")}</h1><p>${escapeHtml(payload.reason || "Am găsit o schimbare relevantă.")}</p><p><strong>${escapeHtml(payload.priceRon ? `${payload.priceRon} RON` : "")}</strong></p><p><a href="${escapeHtml(listingUrl)}">Vezi oferta</a></p><p>Poți pune alerta pe pauză din contul LiberGent.</p>`,
      metadata: { alertId: profile.id, eventId: event.id, eventType: event.event_type }
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) return { status: response.status >= 500 ? "unknown" : "failed", error: `Email webhook returned ${response.status}; ${response.status >= 500 ? "reconcile before retry" : "request rejected"}.` };
  if (typeof (result.id || result.messageId) !== "string" || !(result.id || result.messageId).trim()) return { status: "unknown", error: "Email webhook returned no receipt; reconcile before retry." };
  return { status: "sent", providerMessageId: result.id || result.messageId || "" };
}

async function deliverAlertDigest(profile, events, env) {
  if (!profile.email) return { status: "skipped", error: "No email address on this account." };
  if (!env.ALERT_EMAIL_WEBHOOK_URL) return { status: "skipped", error: "ALERT_EMAIL_WEBHOOK_URL is not configured." };
  const items = events.map((event) => event.payload || {});
  const response = await fetch(env.ALERT_EMAIL_WEBHOOK_URL, {
    signal: AbortSignal.timeout(15000),
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": profile.deliveryKey, ...(env.ALERT_EMAIL_WEBHOOK_TOKEN ? { authorization: `Bearer ${env.ALERT_EMAIL_WEBHOOK_TOKEN}` } : {}) },
    body: JSON.stringify({
      to: profile.email,
      subject: `${events.length} schimbări în alerta „${profile.query}”`,
      text: items.map((item, index) => `${index + 1}. ${item.title || "Ofertă"} — ${item.reason || "schimbare relevantă"}`).join("\n"),
      html: `<h1>${escapeHtml(profile.query)}</h1><p>${events.length} schimbări relevante:</p><ol>${events.map((event) => `<li><a href="${escapeHtml(event.listing_url)}">${escapeHtml(event.payload?.title || "Ofertă")}</a> — ${escapeHtml(event.payload?.reason || "schimbare relevantă")}</li>`).join("")}</ol><p>Poți gestiona alerta din contul LiberGent.</p>`,
      metadata: { alertId: profile.id, eventIds: events.map((event) => event.id), digest: true }
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) return { status: response.status >= 500 ? "unknown" : "failed", error: `Email webhook returned ${response.status}; ${response.status >= 500 ? "reconcile before retry" : "request rejected"}.` };
  if (typeof (result.id || result.messageId) !== "string" || !(result.id || result.messageId).trim()) return { status: "unknown", error: "Email webhook returned no receipt; reconcile before retry." };
  return { status: "sent", providerMessageId: result.id || result.messageId || "" };
}

async function runAlertProfile(candidate, env) {
  let profile;
  try {
    profile = await claimAlertScan(candidate, env);
    if (!profile) return { id: candidate.id, status: "skipped", events: 0 };
    if (isAdultProductQuery(profile.query)) throw new Error("Unsupported background search.");
    const payload = await searchAcrossSites({ query: profile.query, provider: "direct", limit: 80, maxPages: 1,
      siteKeys: getFreeSearchSiteKeys("all", profile.query), catalog: catalogResults(env.RETAIL_DB, profile.query, 80) });
    const successful = validateAlertScan(payload);
    const states = await listAlertListingStatesFromSupabase(profile.id, env);
    const evaluated = buildAlertEvents(profile, successful.flatMap(result => result.items),
      new Map(states.map(state => [state.listing_url, state])));
    const count = await commitAlertScan(profile, evaluated.matching, evaluated.events, successful.map(result => result.site), env);
    return { id: profile.id, status: "checked", listings: evaluated.matching.length, events: count };
  } catch {
    if (profile) await failAlertScan(profile, env).catch(() => {});
    return { id: candidate.id, status: "failed", error: "Alert scan failed; scheduled for retry.", events: 0 };
  }
}

async function runDueAccountAlerts(env) {
  if (!isSupabaseConfigured(env)) return { checked: 0, results: [] };
  const profiles = await listDueAlertProfilesFromSupabase({ limit: 20 }, env);
  const results = [];
  // Bound wall time: three direct searches in flight, each with its own scan lease.
  for (let offset = 0; offset < profiles.length; offset += 3) {
    results.push(...await Promise.all(profiles.slice(offset, offset + 3).map(profile => runAlertProfile(profile, env))));
  }
  const batches = await claimAlertEmails(env);
  for (const batch of batches) {
    const profile = { id: batch.alert_id, email: batch.email, query: batch.query, deliveryKey: batch.id };
    let delivery;
    try {
      delivery = batch.events.length === 1
        ? await deliverAlertEmail(profile, batch.events[0], env)
        : await deliverAlertDigest(profile, batch.events, env);
    } catch {
      delivery = { status: "unknown", error: "Email submission outcome is unknown; provider reconciliation required." };
    }
    // A failed status write leaves 'sending'; the next run marks it unknown, not resent.
    await finishAlertEmail(batch, delivery, env).catch(() => {});
  }
  return { checked: profiles.length, results };
}

async function runDiscoveryProbe(env) {
  if (!isSupabaseConfigured(env)) return { status: "skipped", reason: "Supabase is not configured." };
  const now = new Date();
  const leaseToken = crypto.randomUUID();
  let lease;
  try {
    lease = await claimDiscoveryProbeLease({
      now,
      leaseUntil: new Date(now.getTime() + 2 * 60 * 1000),
      token: leaseToken
    }, env);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failure = discoveryProbeFailure(error);
    if (failure.code !== "discovery_schema_not_ready") console.warn("Discovery probe lease failed:", message);
    return { status: failure.code === "discovery_schema_not_ready" ? "schema_not_ready" : "failed" };
  }
  if (!lease) return { status: "already_running" };

  let term = null;
  const sourceCursor = Number(lease.source_cursor) || 0;
  let nextSourceCursor = sourceCursor;
  try {
    const recentRuns = await listDiscoveryProbeRuns({ limit: 100, schedulerOnly: true }, env);
    const source = chooseProbeSource(recentRuns, sourceCursor);
    if (!source) return { status: "cooling_down" };
    const { site } = source;
    nextSourceCursor = source.nextCursor;
    await upsertDiscoveryProbeTerms(discoveryProbeSeeds(), env);
    const seeds = await readRecentDiscoverySeedQueries({ limit: 100, days: 14, minimumSearchCount: 3, schedulerOnly: true }, env);
    const eligibleSeeds = seeds.filter((seed) => isEligibleProbeQuery(seed.query));
    await upsertDiscoveryProbeTerms(eligibleSeeds.map((seed) => ({
      query: seed.query,
      origin: "search_history",
      searchCount: seed.searchCount,
      priority: Math.min(100, 10 + Math.round(Math.log2(Math.max(1, seed.searchCount)) * 5))
    })), env);

    const queuedTerms = await listDiscoveryProbeTerms({ limit: 200, schedulerOnly: true }, env);
    term = chooseScheduledProbeTerm(queuedTerms, site, recentRuns);
    if (!term) return { status: "no_eligible_terms" };

    const startedAt = Date.now();
    let run;
    try {
      const payload = await searchAcrossSites({
        query: term.query,
        condition: "any",
        provider: "direct",
        limit: 12,
        maxPages: 1,
        siteKeys: [site]
      });
      run = serializeProbeRun({ query: term.query, site, payload, elapsedMs: Date.now() - startedAt, parentQuery: term.parentQuery });
      let suggestionResults = payload.results || [];
      if (env.BROWSER && env.DISCOVERY_BROWSER_RECOVERY_ENABLED !== "0" && shouldTryProbeBrowser(run, recentRuns)) {
        const attemptedAt = new Date().toISOString();
        try {
          const browserResults = await searchPremiumBrowserSites(env, { query: term.query, limit: 12, siteKeys: [site] });
          const browserPayload = aggregateMarketplaceResults(browserResults, { condition: "any" });
          const browserRun = serializeProbeRun({ query: term.query, site, payload: browserPayload,
            elapsedMs: Date.now() - startedAt, parentQuery: term.parentQuery });
          run = mergeProbeRecovery(run, browserRun, attemptedAt);
          if (browserRun.outcome === "results") suggestionResults = browserPayload.results || [];
        } catch (error) {
          run = mergeProbeRecovery(run, { outcome: "error", results_count: 0, failed_sources: [{
            site, provider: "cloudflare-browser", error: error instanceof Error ? error.message : String(error)
          }] }, attemptedAt);
        }
        run.elapsed_ms = Date.now() - startedAt;
      }
      const suggestions = buildProbeSuggestions(term.query, suggestionResults, 3);
      if (suggestions.length) {
        await upsertDiscoveryProbeTerms(suggestions.map((query) => ({
          query,
          origin: "result_expansion",
          parentQuery: term.query,
          searchCount: 0,
          priority: 10
        })), env);
      }
      run.suggested_queries = suggestions;
    } catch (error) {
      run = {
        query: term.query,
        source_site: site,
        parent_query: term.parentQuery || null,
        outcome: "error",
        results_count: 0,
        parsed_count: 0,
        failed_sources: run?.failed_sources || [],
        offers: [],
        suggested_queries: [],
        elapsed_ms: Date.now() - startedAt,
        error: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        searched_at: new Date().toISOString()
      };
    }
    await insertDiscoveryProbeRun(run, env);
    await markDiscoveryProbeTermSearched(term.query, env);
    return { status: run.outcome, query: term.query, source: site, results: run.results_count };
  } catch (error) {
    console.warn("Discovery probe failed:", error instanceof Error ? error.message : String(error));
    return { status: "failed" };
  } finally {
    await releaseDiscoveryProbeLease({
      token: leaseToken,
      nextSourceCursor
    }, env).catch((error) => console.warn("Failed to release discovery probe lease:", error instanceof Error ? error.message : String(error)));
  }
}

async function authenticatePremiumUser(request, env, premiumMessage = "Premium este disponibil doar pentru conturile Premium.") {
  const auth = await authenticateSupabaseUser(request, env);
  if (!auth.user) return { response: json({ error: auth.error }, auth.status) };
  let entitlement;
  try {
    entitlement = await readPremiumEntitlement(auth.user.id, auth.user.email || "", env);
  } catch {
    return { response: json({ error: "Nu am putut verifica planul contului. Încearcă din nou.", code: "entitlement_unavailable" }, 503) };
  }
  if (!entitlement.active) return { response: json({ error: premiumMessage, code: "premium_required" }, 403) };
  return { user: auth.user, entitlement };
}

async function authenticateAgentUser(request, env) {
  const auth = await authenticateSupabaseUser(request, env);
  if (!auth.user) return { response: json({ ok: false, error: auth.error }, auth.status) };
  let entitlement;
  try {
    entitlement = await readAgentEntitlement(auth.user.id, env);
  } catch {
    return { response: json({ ok: false, error: "Accesul Libergent Agent nu poate fi verificat momentan.", code: "agent_access_unavailable" }, 503) };
  }
  if (!entitlement.active) return { response: json({ ok: false, error: "Contactarea vânzătorilor și negocierea necesită Libergent Agent. Premium include căutarea avansată.", code: "agent_required" }, 403) };
  return { user: auth.user, entitlement };
}

async function readRequestTextWithLimit(request, maxBytes) {
  const contentLength = Number.parseInt(request.headers.get("content-length") || "", 10);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error("Request body is too large.");
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return "";
  }

  const decoder = new TextDecoder();
  let text = "";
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
        // Request body is already being discarded.
      }
      throw new Error("Request body is too large.");
    }
    text += decoder.decode(value, { stream: true });
  }

  return text + decoder.decode();
}

async function parseJsonRequest(request) {
  try {
    const text = await readRequestTextWithLimit(request, MAX_JSON_BODY_BYTES);
    return { data: text ? JSON.parse(text) : null };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Request body is not valid JSON." };
  }
}

function normalizeInboundWhatsAppPayload(body = {}) {
  const from = String(body.from || body.senderE164 || body.senderId || "").trim();
  const text = String(body.text || body.message || body.content || "").trim();
  const timestamp = String(body.timestamp || body.receivedAt || new Date().toISOString()).trim();
  const to = String(body.to || body.to_number || "").trim();
  const rawMessageId = body.messageId || body.message_id;
  const messageId = typeof rawMessageId === "string" ? rawMessageId.trim() : "";
  if (!messageId || messageId.length > 512 || /[\u0000-\u001f]/.test(messageId)) {
    throw new Error("Expected a stable provider messageId.");
  }
  const replyToMessageId = body.replyToMessageId;
  if (replyToMessageId !== undefined && (typeof replyToMessageId !== "string" || !replyToMessageId.trim()
    || replyToMessageId.length > 512 || /[\u0000-\u001f]/.test(replyToMessageId))) {
    throw new Error("Expected replyToMessageId to be a valid provider message ID.");
  }
  if (!/^\+\d{8,15}$/.test(from)) {
    throw new Error("Expected from to be an E.164 phone number.");
  }
  if (!text || text.length > 8000) {
    throw new Error("Expected a non-empty text value under 8000 characters.");
  }
  return {
    from,
    to,
    text,
    timestamp,
    messageId,
    replyToMessageId: replyToMessageId?.trim() || "",
    channel: "whatsapp",
    raw: body.raw || body
  };
}

function getOlxOfferIdFromHtml(html = "") {
  const normalizedHtml = String(html)
    .replace(/\\+\"/g, '"')
    .replace(/\\u0022/gi, '"');

  const patterns = [
    /["'](?:ad|offer)["'][\s\S]{0,300}?["'](?:id|offerId|offer_id)["']\s*:\s*["']?(\d+)/i,
    /(?:data-ad-id|data-offer-id)\s*=\s*["'](\d+)["']/i,
    /["'](?:id|offerId|offer_id)["']\s*:\s*["']?(\d+)["']?\s*,\s*["']title["']/i
  ];

  for (const pattern of patterns) {
    const match = normalizedHtml.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

function getResponseCookieHeader(response) {
  const setCookies = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter(Boolean);
  return setCookies
    .map((value) => String(value).split(";", 1)[0].trim())
    .filter(Boolean)
    .join("; ");
}

async function fetchOlxOfferPhones(targetUrl, html, cookieHeader = "") {
  const offerId = getOlxOfferIdFromHtml(html);
  if (!offerId) {
    return { phones: [], debug: { offerId: "", attempts: [] } };
  }

  const attempts = [];
  for (const endpoint of ["phones", "limited-phones"]) {
    const response = await fetch(new URL(`/api/v1/offers/${offerId}/${endpoint}/`, targetUrl.origin).toString(), {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; LiberGent/1.0; +https://libergent.com)",
        accept: "application/json, text/plain, */*",
        "accept-language": "ro-RO,ro;q=0.9,en;q=0.8",
        "x-requested-with": "XMLHttpRequest",
        referer: targetUrl.toString(),
        ...(cookieHeader ? { cookie: cookieHeader } : {})
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      let detail = "";
      try {
        const parsed = JSON.parse(errorBody);
        detail = String(parsed.error?.detail || parsed.error?.message || parsed.error || parsed.message || "").slice(0, 240);
      } catch {
        detail = errorBody.replace(/\s+/g, " ").trim().slice(0, 240);
      }
      attempts.push({ endpoint, status: response.status, phones: 0, detail });
      continue;
    }

    const payload = await response.json().catch(() => null);
    const phones = extractOlxPhonesFromPayload(payload);
    attempts.push({ endpoint, status: response.status, phones: phones.length });
    if (phones.length) return { phones, debug: { offerId, cookieReceived: Boolean(cookieHeader), attempts } };
  }

  return { phones: [], debug: { offerId, cookieReceived: Boolean(cookieHeader), attempts } };
}

function extractOlxPhonesFromPayload(payload) {
  const values = [];

  function visit(value, key = "") {
    if (typeof value === "string") {
      if (/phone|number|tel/i.test(key)) values.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry) => visit(entry, key));
      return;
    }
    if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, childValue]) => visit(childValue, childKey));
    }
  }

  visit(payload);
  return [...new Set(values.flatMap(extractRomanianMobilePhones))];
}

async function resolveListingPhones(targetUrl, html, cookieHeader = "", env = {}) {
  if (targetUrl.hostname === "www.olx.ro" || targetUrl.hostname.endsWith(".olx.ro")) {
    const olxPhones = await fetchOlxOfferPhones(targetUrl, html, cookieHeader);
    if (olxPhones.phones.length) {
      return olxPhones;
    }
    const htmlPhones = extractPhonesFromListing({ html });
    if (htmlPhones.length) {
      return { phones: htmlPhones, debug: { ...olxPhones.debug, htmlPhones: htmlPhones.length } };
    }

    try {
      const browserResult = await revealOlxPhonesWithBrowser(env.BROWSER, targetUrl.toString());
      return {
        phones: browserResult.phones,
        debug: { ...olxPhones.debug, htmlPhones: 0, browser: browserResult.debug }
      };
    } catch (error) {
      return {
        phones: [],
        debug: {
          ...olxPhones.debug,
          htmlPhones: 0,
          browser: { configured: Boolean(env.BROWSER), error: error instanceof Error ? error.message : String(error) }
        }
      };
    }
  }
  return { phones: extractPhonesFromListing({ html }), debug: { provider: "html" } };
}

function classifyContactLookup(result = {}) {
  if (Array.isArray(result.phones) && result.phones.length) {
    return "phone_found";
  }
  const browserSignals = result.debug?.browser?.pageSignals || [];
  if (browserSignals.includes("verification")) {
    return "verification_required";
  }
  if (browserSignals.includes("login")) {
    return "login_required";
  }
  if (result.debug?.browser?.error) {
    return "browser_error";
  }
  return "phone_not_available";
}

async function handleApi(request, env, context) {
  applyEnv(env);

  const url = new URL(request.url);
  const apiPath = normalizeApiPathname(url.pathname);
  if (apiPath === "/api/muse/discover") return discoverMuse(request, env, authenticateSupabaseUser, parseJsonRequest);
  if (apiPath === "/api/adult-access") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const origin = request.headers.get("origin");
    const publicOrigin = String(env.LIBERGENT_PUBLIC_URL || "").replace(/\/+$/, "");
    if (origin && origin !== url.origin && origin !== publicOrigin) return json({ error: "Origin not allowed" }, 403);
    const parsed = await parseJsonRequest(request);
    if (parsed.error) return json({ error: parsed.error }, 400);
    if (parsed.data?.confirm === true) {
      const confirmation = await issueAdultConfirmation(env);
      return confirmation ? json(confirmation) : json({ error: "Confirmarea 18+ nu este configurata." }, 503);
    }
    const target = new URL(request.url);
    target.searchParams.set("q", String(parsed.data?.query || ""));
    target.searchParams.set("category", String(parsed.data?.category || ""));
    return json({ required: needsAdultConfirmation(target), confirmed: await hasAdultConfirmation(request, env) });
  }
  const adultSearch = needsAdultConfirmation(url);
  const allowAdult = adultSearch && await hasAdultConfirmation(request, env);
  if (["/api/search", "/api/search/free", "/api/search/premium"].includes(apiPath) && adultSearch && !allowAdult) return adultGateResponse();

  if (apiPath.startsWith("/api/selling/")) return handleSelling(request, env, authenticateSupabaseUser);

  if (apiPath === "/api/billing/config") {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
    return json({ available: isCheckoutConfigured(env) || (isBillingConfigured(env) && creditsEnabled(env)), offers: creditOffers(env), testMode: String(env.STRIPE_SECRET_KEY || "").startsWith("sk_test_") });
  }

  if (apiPath === "/api/billing/credits") {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);
    try {
      const entitlement = await readPremiumEntitlement(auth.user.id, auth.user.email || "", env);
      const wallet = creditsEnabled(env) ? await searchCreditWallet(auth.user.id, "status", {}, env) : null;
      return json({ enabled: creditsEnabled(env), premium: entitlement.active, searchCost: PREMIUM_SEARCH_COST, ...wallet });
    } catch {
      return json({ error: "Nu am putut încărca soldul. Încearcă din nou." }, 503);
    }
  }

  if (apiPath === "/api/billing/status") {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);
    if (!isBillingConfigured(env)) return json({ available: false, hasCustomer: false });
    try {
      const mapped = await readBillingCustomer(auth.user.id, env);
      return json({ available: true, hasCustomer: Boolean(mapped?.stripe_customer_id) });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/billing/webhook") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (!isBillingConfigured(env)) return json({ error: "Billing is not configured." }, 503);
    const rawBody = await request.text();
    if (rawBody.length > 65536) return json({ error: "Webhook too large." }, 413);
    const event = await verifyStripeEvent(rawBody, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET);
    if (!event?.id || !event?.type || !Number.isSafeInteger(event.created)) return json({ error: "Invalid Stripe signature or event." }, 400);
    const relevant = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed"]);
    if (!relevant.has(event.type)) return json({ ok: true, ignored: true });
    try {
      const object = event.data?.object || {};
      if (creditsEnabled(env) && event.type.startsWith("checkout.session.") && await fulfillCreditPack(object, env)) return json({ ok: true });
      const subscriptionId = event.type === "checkout.session.completed" ? object.subscription
        : event.type.startsWith("invoice.") ? (object.parent?.subscription_details?.subscription || object.subscription)
        : object.id;
      if (typeof subscriptionId !== "string" || !/^sub_[a-zA-Z0-9]+$/.test(subscriptionId)) return json({ ok: true, ignored: true });
      const subscription = await stripeGet(`/subscriptions/${subscriptionId}`, env);
      const allowedPriceIds = configuredPriceIds(env);
      if (!subscription.items?.data?.some((item) => allowedPriceIds.includes(item.price?.id))) return json({ ok: true, ignored: true });
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
      const mapped = customerId ? await readBillingCustomerByStripeId(customerId, env) : null;
      if (mapped?.stripe_subscription_id && mapped.stripe_subscription_id !== subscriptionId) {
        const current = await stripeGet(`/subscriptions/${mapped.stripe_subscription_id}`, env);
        if (["active", "trialing", "past_due"].includes(current.status)) return json({ ok: true, ignored: true });
      }
      const userId = subscription.metadata?.user_id || mapped?.user_id || (event.type === "checkout.session.completed" ? object.client_reference_id : "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId || "") || !/^cus_[a-zA-Z0-9]+$/.test(customerId || "")) {
        return json({ error: "Billing owner could not be resolved." }, 500);
      }
      const entitlement = entitlementFromSubscription(subscription);
      await applyBillingSubscription({ userId, customerId, subscriptionId, status: entitlement.status,
        expiresAt: entitlement.expires_at, eventCreated: event.created }, env);
      if (creditsEnabled(env)) await fulfillWeeklyCredits(event, subscription, userId, env);
      return json({ ok: true });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/billing/checkout" || apiPath === "/api/billing/portal") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (!isBillingConfigured(env)) return json({ error: "Billing is not configured." }, 503);
    if (apiPath.endsWith("/checkout") && !isCheckoutConfigured(env) && !creditsEnabled(env)) return json({ error: "Checkout plans are not configured." }, 503);
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);
    try {
      const mapped = await readBillingCustomer(auth.user.id, env);
      if (apiPath.endsWith("/portal")) {
        if (!mapped?.stripe_customer_id) return json({ error: "No billing account found." }, 404);
        const session = await createPortalSession({ customerId: mapped.stripe_customer_id, requestUrl: request.url, env });
        return json({ url: session.url });
      }
      const parsedBody = await parseJsonRequest(request);
      if (parsedBody.error) return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
      const plan = parsedBody.data?.plan;
      if (creditsEnabled(env) && Object.hasOwn(CREDIT_OFFERS, plan)) {
        if (plan === "weekly" && mapped?.stripe_subscription_id) {
          const current = await stripeGet(`/subscriptions/${mapped.stripe_subscription_id}`, env);
          if (["active", "trialing", "past_due", "unpaid", "incomplete"].includes(current.status)) return json({ error: "Gestionează abonamentul existent din cont.", code: "subscription_exists" }, 409);
        }
        const session = await createCreditCheckout({ user: auth.user, customerId: mapped?.stripe_customer_id,
          plan, returnTo: parsedBody.data?.returnTo, requestUrl: request.url, env });
        return json({ url: session.url });
      }
      if (creditsEnabled(env)) return json({ error: "Choose weekly, credits10 or credits30." }, 400);
      if (mapped?.stripe_subscription_id) {
        const subscription = await stripeGet(`/subscriptions/${mapped.stripe_subscription_id}`, env);
        if (["active", "trialing", "past_due", "unpaid"].includes(subscription.status)) {
          return json({ error: "A subscription already exists. Manage it in the billing portal.", code: "subscription_exists" }, 409);
        }
      }

      if (plan !== "weekly" && plan !== "annual") return json({ error: "Choose a valid billing plan." }, 400);
      const priceId = await assertConfiguredPrice(plan, env);
      const session = await createCheckoutSession({ user: auth.user, customerId: mapped?.stripe_customer_id,
        requestUrl: request.url, priceId, trialEligible: !mapped?.stripe_subscription_id, env });
      return json({ url: session.url });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/openclaw/inbound") {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const expectedToken = String(env.OPENCLAW_INBOUND_TOKEN || "");
    if (!expectedToken || getBearerTokenFromRequest(request) !== expectedToken) {
      return json({ error: "Unauthorized" }, 401);
    }

    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) {
      return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    }

    let inbound;
    try {
      inbound = normalizeInboundWhatsAppPayload(parsedBody.data || {});
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }

    if (!isSupabaseConfigured(env)) {
      return json({ ok: false, error: "Supabase is not configured." }, 503);
    }

    try {
      // Persist a seller-wide stop before attempting account/listing attribution.
      if (isSellerStopRequest(inbound.text)) await stopWhatsAppContact(inbound.from, env);
      const owner = await findWhatsAppConversationOwner(inbound.from, env, inbound.replyToMessageId);
      // Ownership comes only from our outbound history, never bridge metadata.
      inbound.raw = inbound.raw && typeof inbound.raw === "object" && !Array.isArray(inbound.raw)
        ? { ...inbound.raw } : {};
      delete inbound.raw.userId;
      delete inbound.raw.listing;
      if (owner?.userId) {
        inbound.raw = {
          ...(inbound.raw || {}),
          userId: owner.userId,
          listing: owner.listing || null
        };
      }
      await insertWhatsAppInboundToSupabase(inbound, env);
      return json({ ok: true }, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/sources" && request.method === "GET") {
    return json({ sources: buildSourceCatalog() }, 200);
  }

  if (apiPath === "/api/discovery/probes" && request.method === "GET") {
    if (!isSupabaseConfigured(env)) return json(discoveryProbeFailure("Supabase is not configured."), 503);
    try {
      const [allRuns, terms] = await Promise.all([
        listDiscoveryProbeRuns({ limit: 100 }, env),
        listDiscoveryProbeTerms({ limit: 200 }, env)
      ]);
      const runs = allRuns.filter((run) => isPublicSearchQuery(run.query) && !isAdultProductQuery(JSON.stringify(run.offers || [])));
      return json({
        runs: runs.slice(0, 30).map((run) => ({
          ...run, diagnostic: diagnoseProbeRun(run), recovery: probeRecoveryAttempt(run),
          error: run.outcome === "error" ? describeProbeError(run.error).message : run.error,
          failed_sources: (run.failed_sources || []).map((source) => ({ ...source, error: describeProbeError(source.error).message }))
        })),
        repairQueue: discoveryRepairQueue(runs),
        terms: terms.filter(isEligibleProbeTerm).map((term) => ({ ...term, niche: probeQueryNiche(term.query) })),
        sources: discoverySourceStates(runs),
        updatedAt: new Date().toISOString()
      }, 200);
    } catch (error) {
      console.warn("Discovery radar unavailable:", error instanceof Error ? error.message : String(error));
      return json(discoveryProbeFailure(error), 503);
    }
  }

  if (apiPath === "/api/discovery/probes/feedback" && request.method === "POST") {
    const auth = await authenticateSupabaseUser(request, env);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    const query = String(parsedBody.data?.query || "").trim();
    const feedback = String(parsedBody.data?.feedback || "");
    if (!isEligibleProbeQuery(query) || !["useful", "irrelevant"].includes(feedback)) {
      return json({ error: "Choose a valid product query and useful/irrelevant feedback." }, 400);
    }
    try {
      await recordDiscoveryProbeFeedback({ query, userId: auth.user.id, feedback }, env);
      return json({ ok: true }, 200);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
  }

  if (apiPath === "/api/image") {
    return proxyImage(url.searchParams.get("url") || "");
  }

  if (apiPath === "/api/search" || apiPath === "/api/search/free") {
    try {
      const { query, condition, provider, site, limit, maxPages, maxPriceRon } = getSearchRequestParams(url);
      const viewerLocation = resolveViewerLocation({
        cf: request.cf,
        headers: request.headers,
        overrideCity: url.searchParams.get("near") || url.searchParams.get("requesterLocation") || url.searchParams.get("location") || ""
      });
      const siteKeys = getFreeSearchSiteKeys(site, query);
      const freeProvider = getFreeSearchProvider(provider);
      // Opt in on staging first. An impatient source deadline trades inventory for speed.
      const budget = Number(env.LIBERGENT_FREE_SOURCE_BUDGET_MS);
      const sourceBudgetMs = Number.isInteger(budget) && budget >= 1000 && budget <= 60000 ? budget : 60000;
      const cacheRequest = buildSearchCacheRequest(request, {
        query, condition, provider: freeProvider, site, limit, maxPages, maxPriceRon, sourceBudgetMs,
        jevConfiguration: JSON.stringify({ ...getJevConfiguration(env, "free"), available: Boolean(String(env.JEV_API_KEY || "").trim()) })
      }, viewerLocation, "free");
      const cachedPayload = adultSearch || url.searchParams.get("refresh") === "1" ? null : await readSearchCache(cacheRequest);
      if (cachedPayload) {
        await saveSearchHistory(context, env, buildHistoryEntry({ query, condition, provider: freeProvider, siteKeys, payload: cachedPayload }));
        return jsonResponse(JSON.stringify(cachedPayload));
      }

      const payload = await searchAcrossSites({
        query,
        condition,
        provider: freeProvider,
        catalog: !adultSearch && ["all", "default"].includes(site) ? catalogResults(env.RETAIL_DB, query, limit) : null,
        signal: buildAbortSignal({ signal: request.signal, timeoutMs: sourceBudgetMs }),
        maxPriceRon,
        limit,
        maxPages,
        siteKeys,
        allowAdult,
        viewerLocation
      });

      payload.summary.jevDecision = await applyJevProductDecision(payload, { env, query, condition, tier: "free" });
      if (!adultSearch) await enrichPrices(payload, env.RETAIL_DB);
      if (!adultSearch) await saveSearchHistory(context, env, buildHistoryEntry({ query, condition, provider: freeProvider, siteKeys, payload }), payload.results || []);
      payload.searchTier = "free";
      payload.summary.cacheHit = false;
      // Reuse the wire body for a successful cache write rather than encoding
      // the same search results separately for the client and the cache.
      const body = JSON.stringify(payload);
      if (!adultSearch) writeSearchCache(cacheRequest, payload, context, body);
      return jsonResponse(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const statusCode = message === "Missing q parameter" || message === SEARCH_QUERY_REJECTION_MESSAGE || message === SEARCH_QUERY_LENGTH_MESSAGE || message.startsWith("Expected ") ||
        message.startsWith("Unsupported site") ||
        message.startsWith("Unsupported provider")
        ? 400
        : 500;
      return json({ error: message }, statusCode);
    }
  }

  if (apiPath === "/api/search/premium") {
    const premium = creditsEnabled(env) ? await authenticateSupabaseUser(request, env) : await authenticatePremiumUser(request, env);
    if (premium.response) return premium.response;
    if (!premium.user) return json({ error: premium.error }, premium.status);
    if (creditsEnabled(env) && request.method !== "POST") return json({ error: "Premium searches require POST." }, 405);

    if (!env.BROWSER) {
      return json({ error: "Cloudflare Browser Run is not configured." }, 503);
    }

    try {
      const params = getSearchRequestParams(url);
      const { query, condition, provider, site, limit, maxPages, maxPriceRon } = params;
      const viewerLocation = resolveViewerLocation({
        cf: request.cf,
        headers: request.headers,
        overrideCity: url.searchParams.get("near") || url.searchParams.get("requesterLocation") || url.searchParams.get("location") || ""
      });
      if (site !== "all" && site !== "default") {
        return json({ error: "Premium search currently supports site=all or site=default." }, 400);
      }

      const execute = async () => {
        const searchSignal = AbortSignal.timeout(90000);
        const cacheRequest = buildSearchCacheRequest(request, params, viewerLocation);
        const cachedPayload = adultSearch || url.searchParams.get("refresh") === "1" ? null : await readSearchCache(cacheRequest);
        if (cachedPayload) return cachedPayload;

        const premiumSiteKeys = [...new Set(getPremiumSiteKeys(query))];
        const freeSiteKeys = [...new Set(getFreeSearchSiteKeys(site, query).filter((siteKey) => !PREMIUM_SITE_KEYS.includes(siteKey)))];
        const eligibleSiteKeys = [...new Set([...freeSiteKeys, ...premiumSiteKeys])];
        const [feedResults, freePayload, directPremiumPayload] = await Promise.all([
          catalogResults(adultSearch ? null : env.RETAIL_DB, query, limit),
          searchAcrossSites({ allowAdult, query, condition, provider: "direct", limit, maxPages, siteKeys: freeSiteKeys, aggregate: false, signal: searchSignal }),
          searchAcrossSites({ allowAdult, query, condition, provider: "direct", limit, maxPages: 1, siteKeys: premiumSiteKeys, aggregate: false, signal: searchSignal })
        ]);
        const directResults = [...freePayload.results, ...directPremiumPayload.results];
        const directBySite = new Map(directResults.map((result) => [result.site, result]));
        const kitesurfFallbackLimit = getPremiumKitesurfFallbackLimit(env, eligibleSiteKeys.length);
        const kitesurfSiteKeys = isPremiumKitesurfEnabled(env)
          ? eligibleSiteKeys
            .filter((siteKey) => directBySite.get(siteKey)?.outcome !== "blocked" && needsBrowserFallback(directBySite.get(siteKey)))
            .slice(0, kitesurfFallbackLimit)
          : [];
        const kitesurfResults = await searchPremiumBrowserSites(env, {
          query,
          limit,
          siteKeys: kitesurfSiteKeys,
          signal: searchSignal, condition, allowAdult,
          engine: "kitesurf"
        });
        const kitesurfBySite = new Map(kitesurfResults.map((result) => [result.site, result]));
        const resultAfterKitesurf = (siteKey) => preferBrowserFallback(directBySite.get(siteKey), kitesurfBySite.get(siteKey));

        const chromiumFallbackLimit = getPremiumBrowserFallbackLimit(env);
        const chromiumSiteKeys = PREMIUM_BROWSER_FALLBACK_PRIORITY
          .filter((siteKey) => eligibleSiteKeys.includes(siteKey)
            && canTryChromiumAfterKitesurf(directBySite.get(siteKey), kitesurfBySite.get(siteKey)))
          .slice(0, chromiumFallbackLimit);
        const chromiumResults = await searchPremiumBrowserSites(env, {
          query,
          limit,
          siteKeys: chromiumSiteKeys,
          signal: searchSignal, condition, allowAdult,
          engine: "chromium"
        });
        const chromiumBySite = new Map(chromiumResults.map((result) => [result.site, result]));
        const bestResultForSite = (siteKey) => preferBrowserFallback(resultAfterKitesurf(siteKey), chromiumBySite.get(siteKey));
        const freeResults = freeSiteKeys.map(bestResultForSite);
        const premiumResults = premiumSiteKeys.map(bestResultForSite);
        const payload = aggregateMarketplaceResults(
          [...freeResults, ...premiumResults, ...feedResults],
          {
            condition,
            creditBudget: freePayload.summary?.creditBudget || 0,
            maxPriceRon,
            creditsUsed: freePayload.summary?.creditsUsed || 0,
            viewerLocation,
            allowAdult
          }
        );
        payload.summary.jevDecision = await applyJevProductDecision(payload, { env, query, condition });
        if (!adultSearch) await enrichPrices(payload, env.RETAIL_DB);
        payload.searchTier = "premium";
        payload.summary.premiumMarketplaces = premiumSiteKeys.length;
        payload.summary.browserEligibleMarketplaces = eligibleSiteKeys.length;
        payload.summary.browserFallbackLimit = kitesurfFallbackLimit;
        payload.summary.browserConcurrency = getPremiumKitesurfConcurrency(env);
        payload.summary.browserFallbackMarketplaces = [...new Set([...kitesurfSiteKeys, ...chromiumSiteKeys])];
        payload.summary.browserMarketplaces = kitesurfResults.length + chromiumResults.length;
        payload.summary.successfulBrowserMarketplaces = [...kitesurfResults, ...chromiumResults].filter((result) => result?.ok).length;
        payload.summary.browserSessionsUsed = [...kitesurfResults, ...chromiumResults]
          .reduce((sum, result) => sum + (result?.browserSessionsUsed || 0), 0);
        payload.summary.kitesurfEnabled = isPremiumKitesurfEnabled(env);
        payload.summary.kitesurfFallbackLimit = kitesurfFallbackLimit;
        payload.summary.kitesurfConcurrency = getPremiumKitesurfConcurrency(env);
        payload.summary.kitesurfFallbackMarketplaces = kitesurfSiteKeys;
        payload.summary.successfulKitesurfMarketplaces = kitesurfResults.filter((result) => result?.ok).length;
        payload.summary.chromiumFallbackLimit = chromiumFallbackLimit;
        payload.summary.chromiumConcurrency = getPremiumBrowserConcurrency(env);
        payload.summary.chromiumFallbackMarketplaces = chromiumSiteKeys;
        payload.summary.browserDiagnostics = [...kitesurfResults, ...chromiumResults].map((result) => ({
          site: result.site,
          engine: result.browserEngine || "chromium",
          ok: Boolean(result.ok),
          itemCount: result.itemCount ?? result.items?.length ?? 0,
          rawItemCount: result.rawItemCount ?? result.parsedItemCount ?? 0,
          durationMs: result.durationMs ?? null,
          challengeDetected: Boolean(result.challengeDetected),
          error: result.ok ? "" : result.error || "Browser search failed."
        }));
        payload.summary.cacheHit = false;

        if (!adultSearch) await saveSearchHistory(context, env, buildHistoryEntry({ query, condition, provider: "premium-kitesurf", siteKeys: eligibleSiteKeys, payload }), [...freeResults, ...premiumResults]);
        if (!adultSearch) writeSearchCache(cacheRequest, payload, context);
        return payload;
      };
      const payload = creditsEnabled(env) ? await runCreditSearch({ userId: premium.user.id,
        requestId: request.headers.get("x-search-request-id"), fingerprint: JSON.stringify({ params, viewerLocation, allowAdult }), execute, env }) : await execute();
      return json(payload, 200);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const statusCode = message === "Missing q parameter" || message === SEARCH_QUERY_REJECTION_MESSAGE || message === SEARCH_QUERY_LENGTH_MESSAGE || message.startsWith("Expected ") ||
        message.startsWith("Unsupported site") ||
        message.startsWith("Unsupported provider")
        ? 400
        : 500;
      return json({ error: message, ...(error.code ? { code: error.code } : {}), ...(error.wallet ? { credits: error.wallet } : {}) }, error.status || statusCode);
    }
  }

  if (apiPath === "/api/alerts" || apiPath.startsWith("/api/alerts/")) {
    const auth = await authenticateSupabaseUser(request, env);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const userId = auth.user.id;
    const eventMatch = apiPath.match(/^\/api\/alerts\/events(?:\/([^/]+))?$/);
    if (eventMatch) {
      if (request.method === "GET" && !eventMatch[1]) return json({ ok: true, events: await listAlertEventsFromSupabase(userId, env) }, 200);
      if (request.method === "PATCH" && eventMatch[1]) {
        await markAlertEventReadInSupabase({ id: decodeURIComponent(eventMatch[1]), userId }, env);
        return json({ ok: true }, 200);
      }
      return json({ error: "Method not allowed" }, 405);
    }

    const profileMatch = apiPath.match(/^\/api\/alerts\/([^/]+)$/);
    if (request.method === "GET" && apiPath === "/api/alerts") {
      const [alerts, events] = await Promise.all([listAlertProfilesFromSupabase(userId, env), listAlertEventsFromSupabase(userId, env)]);
      return json({ ok: true, maxActiveAlerts: MAX_ACTIVE_ALERTS, emailEnabled: Boolean(env.ALERT_EMAIL_WEBHOOK_URL), alerts, events }, 200);
    }
    if (request.method === "POST" && apiPath === "/api/alerts") {
      const parsedBody = await parseJsonRequest(request);
      if (parsedBody.error) return json({ error: parsedBody.error }, 400);
      try {
        const existing = await listAlertProfilesFromSupabase(userId, env, true);
        const profile = normalizeAlertProfile(parsedBody.data || {});
        if (profile.status === "active" && existing.filter((alert) => alert.status === "active").length >= MAX_ACTIVE_ALERTS) return json({ error: `Contul permite maximum ${MAX_ACTIVE_ALERTS} alerte active.` }, 409);
        const created = await createAlertProfileInSupabase({ ...profile, userId, email: auth.user.email || "" }, env);
        return json({ ok: true, alert: created }, 201);
      } catch (error) {
        if (String(error?.message).includes("Maximum 5 active alerts")) return json({ error: "Contul permite maximum 5 alerte active." }, 409);
        return json({ error: error instanceof Error ? error.message : String(error) }, 400);
      }
    }
    if (profileMatch && request.method === "PATCH") {
      const parsedBody = await parseJsonRequest(request);
      if (parsedBody.error) return json({ error: parsedBody.error }, 400);
      const body = parsedBody.data || {};
      const changes = {};
      if (["active", "paused"].includes(body.status)) changes.status = body.status;
      if (["daily", "immediate"].includes(body.frequency)) changes.frequency = body.frequency;
      if (body.events && typeof body.events === "object") changes.events = body.events;
      if (!Object.keys(changes).length) return json({ error: "No supported alert changes supplied." }, 400);
      if (changes.status === "active") {
        const existing = await listAlertProfilesFromSupabase(userId, env, true);
        const current = existing.find((alert) => alert.id === decodeURIComponent(profileMatch[1]));
        if (current?.status !== "active" && existing.filter((alert) => alert.status === "active").length >= MAX_ACTIVE_ALERTS) return json({ error: `Contul permite maximum ${MAX_ACTIVE_ALERTS} alerte active.` }, 409);
      }
      try {
        const updated = await updateAlertProfileInSupabase({ id: decodeURIComponent(profileMatch[1]), userId, changes }, env);
        return updated ? json({ ok: true, alert: updated }, 200) : json({ error: "Alert not found." }, 404);
      } catch (error) {
        if (String(error?.message).includes("Maximum 5 active alerts")) return json({ error: "Contul permite maximum 5 alerte active." }, 409);
        throw error;
      }
    }
    if (profileMatch && request.method === "DELETE") {
      await deleteAlertProfileInSupabase({ id: decodeURIComponent(profileMatch[1]), userId }, env);
      return json({ ok: true }, 200);
    }
    return json({ error: "Method not allowed" }, 405);
  }

  if (apiPath === "/api/admin/alerts/run") {
    if (!isAuthorizedAdminRequest(request, url, env)) return json({ error: "Unauthorized" }, 401);
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    return json({ ok: true, ...(await runDueAccountAlerts(env)) }, 200);
  }

  if (apiPath === "/api/saved-searches" || apiPath === "/api/saved_searches") {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) {
      return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    }

    let savedSearch;
    try {
      savedSearch = normalizeSavedSearchPayload(parsedBody.data || {});
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }

    if (!isSupabaseConfigured(env)) {
      return json({ ok: false, error: "Supabase is not configured." }, 200);
    }

    try {
      await insertSavedSearchToSupabase(savedSearch, env);
      return json({ ok: true }, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/health/sources") {
    if (!isAuthorizedAdminRequest(request, url, env)) {
      return json({ error: "Unauthorized" }, 401);
    }

    if (url.searchParams.get("live") !== "1") {
      return json({ error: "Add live=1 to run marketplace health checks." }, 400);
    }

    try {
      const query = url.searchParams.get("q") || undefined;
      const provider = url.searchParams.get("provider") || "auto";
      return json(await runMarketplaceHealthChecks({ query, provider }), 200);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/admin/browser-benchmark") {
    if (!isAuthorizedAdminRequest(request, url, env)) {
      return json({ error: "Unauthorized" }, 401);
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }
    if (!env.BROWSER) {
      return json({ error: "Cloudflare Browser Run is not configured." }, 503);
    }

    try {
      const site = getSite(url.searchParams.get("site") || "");
      const query = String(url.searchParams.get("q") || "iphone").trim().slice(0, 120);
      const engine = normalizeBrowserEngine(url.searchParams.get("engine") || "kitesurf");
      const limit = parseBoundedPositiveInteger(url.searchParams.get("limit"), {
        name: "limit",
        max: 30
      }) ?? 20;
      return json({
        ok: true,
        result: await benchmarkMarketplaceWithBrowser(env.BROWSER, { site, query, limit }, { engine })
      }, 200);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = message.startsWith("Unsupported site") || message.startsWith("Unsupported browser engine") || message.startsWith("Expected ") ? 400 : 500;
      return json({ ok: false, error: message }, status);
    }
  }

  if (apiPath === "/api/image-search") return handleImageSearch(request, env);

  if (apiPath === "/api/shop-suggestions") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) return json({ ok: false, error: parsedBody.error }, 400);
    try {
      const saved = await insertShopSuggestionToSupabase(normalizeShopSuggestion(parsedBody.data || {}), env);
      if (!saved) return json({ ok: false, error: "Shop suggestions are temporarily unavailable." }, 503);
      return json({ ok: true, status: "pending" }, 201);
    } catch (error) { return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400); }
  }

  if (apiPath === "/api/admin/shop-suggestions") {
    if (!isAuthorizedAdminRequest(request, url, env)) return json({ error: "Unauthorized" }, 401);
    try {
      if (request.method === "GET") return json({ suggestions: await listShopSuggestionsFromSupabase(env) }, 200);
      if (request.method === "PATCH") {
        const parsedBody = await parseJsonRequest(request);
        await updateShopSuggestionStatusInSupabase(String(parsedBody.data?.id || ""), normalizeShopSuggestionStatus(parsedBody.data?.status), env);
        return json({ ok: true }, 200);
      }
      return json({ error: "Method not allowed" }, 405);
    } catch (error) { return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400); }
  }

  if (apiPath === "/api/history") {
    try {
      if (!isSupabaseConfigured(env)) throw new Error("History unavailable");
      const read = url.searchParams.get("view") === "recent" ? readHomepageSearches : readSupabaseHistoryPayload;
      return json(await read(env));
    } catch {
      return json({ ...buildEmptyHistoryPayload(), error: "Istoricul nu este disponibil momentan." }, 503);
    }
  }

  if (LEAD_API_PATHS.has(apiPath)) {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) {
      return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    }

    let lead;
    try {
      lead = normalizeLeadPayload(parsedBody.data || {});
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }

    if (!isSupabaseConfigured(env)) {
      return json({ ok: false, error: "Supabase is not configured." }, 200);
    }

    try {
      await insertEmailLeadToSupabase(lead, env);
      return json({ ok: true }, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/deals" || apiPath.startsWith("/api/deals/")) {
    if (!isSupabaseConfigured(env)) return json({ error: "Supabase is not configured." }, 503);
    const agent = await authenticateAgentUser(request, env);
    if (agent.response) return agent.response;
    const userId = agent.user.id;
    const [dealId = "", subroute = "", extra = "", action = "", overflow = ""] = apiPath === "/api/deals" ? [] : apiPath.slice("/api/deals/".length).split("/");
    if (dealId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dealId)) return json({ error: "Invalid deal ID." }, 400);
    if (overflow || (subroute && !["suggest", "calls"].includes(subroute)) || (subroute !== "calls" && (extra || action))) return json({ error: "Not found" }, 404);

    try {
      if (dealId && subroute === "calls") {
        const deal = await getDealCaseFromSupabase(dealId, userId, env);
        if (!deal) return json({ error: "Deal not found." }, 404);
        if (!extra && request.method === "GET") return json({ ok: true, calls: await listDealCalls(dealId, userId, env) });
        if (!extra && request.method === "POST") {
          const parsed = await parseJsonRequest(request);
          if (parsed.error) return json({ error: parsed.error }, parsed.error.includes("large") ? 413 : 400);
          const approval = normalizeCallApproval(parsed.data || {}, deal, env);
          try {
            if (await isWhatsAppContactStopped(approval.destination, env)) {
              return json({ ok: false, code: "seller_contact_stopped", error: "Seller contact has stopped for this number." }, 409);
            }
          } catch {
            return json({ ok: false, code: "contact_preferences_unavailable", error: "Contact preferences are temporarily unavailable." }, 503);
          }
          const previous = await listDealCalls(dealId, userId, env);
          if (previous.some((call) => ["pending", "unknown", "queued", "ringing", "in-progress"].includes(call.status) && call.idempotency_key !== approval.idempotencyKey)) return json({ error: "This deal already has a pending or active call." }, 409);
          const today = new Date().toISOString().slice(0, 10);
          const configuredDaily = Number(env.LIBERGENT_CALLS_PER_DEAL_PER_DAY || 1);
          const maxDaily = Number.isInteger(configuredDaily) && configuredDaily >= 1 && configuredDaily <= 10 ? configuredDaily : 1;
          if (previous.filter((call) => call.created_at?.startsWith(today) && call.idempotency_key !== approval.idempotencyKey).length >= maxDaily) return json({ error: "Daily call limit reached for this deal." }, 429);
          const now = new Date().toISOString();
          const snapshot = callBrief(deal, approval.objective);
          let reservation;
          try {
            reservation = await reserveDealCall({
              idempotency_key: approval.idempotencyKey, deal_id: dealId, user_id: userId,
              destination: approval.destination, objective: approval.objective, contact_source: approval.contactSource,
              recording_consent_evidence: approval.recordingConsentEvidence,
              brief_snapshot: snapshot, buyer_approved_at: now, contact_permitted_at: now, recording_notice_acknowledged_at: now
            }, env);
          } catch (error) {
            if (/duplicate key|23505/.test(error instanceof Error ? error.message : "")) return json({ error: "Another pilot call is active." }, 409);
            throw error;
          }
          const { created, call } = reservation;
          if (!call) throw new Error("Could not reserve the call.");
          if (!created) {
            if (call.deal_id !== dealId || call.destination !== approval.destination || call.objective !== approval.objective || call.contact_source !== approval.contactSource || call.recording_consent_evidence !== approval.recordingConsentEvidence || call.brief_snapshot !== snapshot) return json({ error: "Idempotency key was used for a different call." }, 409);
            return json({ ok: true, call }, 200);
          }
          try {
            const provider = await masscallRequest("/v1/calls", { method: "POST", body: {
              callId: call.id, idempotencyKey: approval.idempotencyKey, to: approval.destination,
              objective: snapshot, contactSource: approval.contactSource, recordingRequired: true
            }, env });
            if (!validProviderCallId(provider.providerCallId)) throw new Error("Masscall returned an invalid call ID.");
            const updated = await updateDealCall(call.id, userId, { provider_call_id: provider.providerCallId, status: provider.status || "queued" }, env);
            return json({ ok: true, call: updated }, 201);
          } catch (error) {
            const status = error?.status && error.status < 500 ? "failed" : "unknown";
            const updated = await updateDealCall(call.id, userId, { status, failure_code: status === "failed" ? "provider_rejected" : "submission_uncertain" }, env);
            return json({ error: status === "unknown" ? "Call submission is uncertain. Check status; do not retry with a new key." : "Masscall rejected the call.", call: updated }, status === "unknown" ? 502 : 422);
          }
        }
        if (!/^[0-9a-f-]{36}$/i.test(extra) || !["", "stop", "recording"].includes(action)) return json({ error: "Not found" }, 404);
        const call = await getDealCall(extra, dealId, userId, env);
        if (!call) return json({ error: "Call not found." }, 404);
        if (!action && request.method === "GET") {
          if (!validProviderCallId(call.provider_call_id)) return json({ ok: true, call });
          try {
            const state = await masscallRequest(`/v1/calls/${call.provider_call_id}`, { env });
            const updated = await updateDealCall(call.id, userId, {
              status: state.status, duration_seconds: state.durationSeconds ?? null,
              recording_id: state.recordingId || "", recording_ready: state.recordingReady === true,
              failure_code: state.failureCode || ""
            }, env);
            return json({ ok: true, call: updated });
          } catch { return json({ ok: true, call: { ...call, status: "unknown" }, stale: true }); }
        }
        if (action === "stop" && request.method === "POST") {
          if (!validProviderCallId(call.provider_call_id)) return json({ error: "This call has no provider ID; status is uncertain." }, 409);
          const state = await masscallRequest(`/v1/calls/${call.provider_call_id}/stop`, { method: "POST", env });
          const updated = await updateDealCall(call.id, userId, { status: state.status || "canceled" }, env);
          return json({ ok: true, call: updated });
        }
        if (action === "recording" && request.method === "GET") {
          if (!validProviderCallId(call.provider_call_id) || !call.recording_ready || call.recording_deleted_at) return json({ error: "Recording is not available." }, 409);
          const audio = await masscallRequest(`/v1/calls/${call.provider_call_id}/recording`, { env });
          return new Response(audio.body, { status: 200, headers: { "content-type": "audio/mpeg", "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
        }
        if (action === "recording" && request.method === "DELETE") {
          if (!validProviderCallId(call.provider_call_id)) return json({ error: "Call has no provider ID." }, 409);
          await masscallRequest(`/v1/calls/${call.provider_call_id}/recording`, { method: "DELETE", env });
          const updated = await updateDealCall(call.id, userId, { recording_ready: false, recording_id: "", recording_deleted_at: new Date().toISOString() }, env);
          return json({ ok: true, call: updated });
        }
        return json({ error: "Method not allowed" }, 405);
      }
      if (request.method === "POST" && dealId && subroute === "suggest") {
        const deal = await getDealCaseFromSupabase(dealId, userId, env);
        if (!deal) return json({ error: "Deal not found." }, 404);
        const rows = await readWhatsAppMessagesFromSupabase({ limit: 1000, userId }, env);
        const conversation = buildConversationHistory(rows, { userId }).find((item) => item.listingUrl === deal.listing_url && item.messages.at(-1)?.direction === "inbound");
        if (!conversation || !buildDealReplyDraft(deal, conversation)) return json({ error: "No active seller reply to draft from." }, 409);
        try {
          return json({ ok: true, conversationId: conversation.id, proposal: await generateDealReplyWithModel(deal, conversation, env) });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return json({ error: message }, message.includes("not configured") ? 503 : 502);
        }
      }
      if (request.method === "GET" && !subroute) {
        if (dealId) {
          const deal = await getDealCaseFromSupabase(dealId, userId, env);
          if (!deal) return json({ error: "Deal not found." }, 404);
          const rows = await readWhatsAppMessagesFromSupabase({ limit: 1000, userId }, env);
          const conversations = buildConversationHistory(rows, { userId }).filter((item) => item.listingUrl === deal.listing_url);
          const replyConversation = conversations.find((item) => item.messages.at(-1)?.direction === "inbound");
          const events = await listDealEventsFromSupabase(dealId, userId, env);
          const calls = await listDealCalls(dealId, userId, env);
          return json({ ok: true, deal, events, calls, openingDraft: buildDealOpeningDraft(deal), conversations,
            replyDraft: buildDealReplyDraft(deal, replyConversation), replyConversationId: replyConversation?.id || null });
        }
        return json({ ok: true, deals: await listDealCasesFromSupabase(userId, env) });
      }
      if (request.method === "POST" && !dealId) {
        const parsed = await parseJsonRequest(request);
        if (parsed.error) return json({ error: parsed.error }, parsed.error.includes("large") ? 413 : 400);
        const entry = normalizeDealCreate(parsed.data || {});
        entry.listing_url = parseSupportedMarketplaceUrl(entry.listing_url).toString();
        const deal = await createDealCaseInSupabase({ ...entry, user_id: userId }, env);
        return json({ ok: true, deal, openingDraft: buildDealOpeningDraft(deal) }, 201);
      }
      if (request.method === "PATCH" && dealId && !subroute) {
        const current = await getDealCaseFromSupabase(dealId, userId, env);
        if (!current) return json({ error: "Deal not found." }, 404);
        const parsed = await parseJsonRequest(request);
        if (parsed.error) return json({ error: parsed.error }, parsed.error.includes("large") ? 413 : 400);
        const changes = normalizeDealChange(parsed.data || {}, current);
        const deal = await updateDealCaseInSupabase(dealId, userId, changes, env);
        return deal ? json({ ok: true, deal, openingDraft: buildDealOpeningDraft(deal) }) : json({ error: "Deal not found." }, 404);
      }
      return json({ error: "Method not allowed" }, 405);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return json({ ok: false, error: message }, /Supabase request failed/.test(message) ? 500 : 400);
    }
  }

  if (apiPath === "/api/conversations" || apiPath.startsWith("/api/conversations/")) {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);
    if (!isSupabaseConfigured(env)) return json({ error: "Supabase is not configured." }, 503);

    try {
      const rows = await readWhatsAppMessagesFromSupabase({ limit: 1000, userId: auth.user.id }, env);
      const conversationId = decodeURIComponent(apiPath.slice("/api/conversations/".length));
      if (apiPath !== "/api/conversations") {
        const conversation = getConversationById(rows, conversationId, { userId: auth.user.id });
        return conversation ? json({ ok: true, conversation }, 200) : json({ error: "Conversation not found." }, 404);
      }
      const conversations = buildConversationHistory(rows, { userId: auth.user.id });
      return json({ ok: true, conversations }, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }

  if (apiPath === "/api/whatsapp/send") {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const auth = await authenticateAgentUser(request, env);
    if (auth.response) return auth.response;

    if (env.LIBERGENT_WHATSAPP_DISABLED === "1") {
      return json({ ok: false, code: "sending_disabled", error: "WhatsApp sending is paused." }, 503);
    }
    if (!env.OPENCLAW_BRIDGE_URL || !env.OPENCLAW_BRIDGE_TOKEN) {
      return json({ ok: false, error: "WhatsApp bridge is not configured." }, 503);
    }

    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) {
      return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    }

    const body = parsedBody.data || {};
    const target = normalizeRomanianMobilePhone(body.target);
    const message = String(body.message || "").trim();
    if (message.length > 2000) return json({ error: "Message exceeds 2000 characters." }, 400);
    const allowed = String(env.LIBERGENT_WHATSAPP_ALLOWLIST || "").trim();
    if (allowed && !allowed.split(",").some(number => target && normalizeRomanianMobilePhone(number.trim()) === target)) {
      return json({ code: "recipient_restricted", error: "Recipient unavailable in this pilot." }, 403);
    }
    const listing = normalizeConversationListing(body.listing || {});
    if (!target) {
      return json({ ok: false, error: "Enter a valid Romanian mobile seller phone number." }, 400);
    }
    if (!message) {
      return json({ ok: false, error: "Message cannot be empty." }, 400);
    }

    const sendAttemptKey = String(body.idempotencyKey || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sendAttemptKey)) {
      return json({ error: "A valid idempotency key is required for messages." }, 400);
    }
    try {
      if (await isWhatsAppContactStopped(target, env)) {
        return json({ ok: false, code: "seller_contact_stopped", error: "Seller contact has stopped for this number." }, 409);
      }
    } catch {
      return json({ ok: false, code: "contact_preferences_unavailable", error: "Contact preferences are temporarily unavailable." }, 503);
    }
    if (body.dealId) {
      if (!body.conversationId) return json({ error: "Deal replies require an existing conversation." }, 400);
      try {
        const deal = await getDealCaseFromSupabase(String(body.dealId), auth.user.id, env);
        if (!deal || deal.listing_url !== listing.url) return json({ error: "Deal not found for this listing." }, 404);
        if (deal.paused_at || ["draft", "completed", "lost", "cancelled"].includes(deal.stage)) return json({ error: "This deal is not active for replies." }, 409);
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : String(error) }, 500);
      }
    }

    if (body.conversationId) {
      try {
        const rows = await readWhatsAppMessagesFromSupabase({ limit: 1000, userId: auth.user.id }, env);
        const conversation = getConversationById(rows, String(body.conversationId), { userId: auth.user.id });
        if (!conversation || conversation.sellerPhone !== target || conversation.listingUrl !== listing.url) {
          return json({ ok: false, error: "Conversation not found for this listing and seller." }, 404);
        }
        const lastInbound = [...conversation.messages].reverse().find((item) => item.direction === "inbound");
        if (conversation.status === "unavailable" || /nu mai (trimite|scrie)|oprește|opreste|\bstop\b/i.test(lastInbound?.text || "")) {
          return json({ ok: false, error: "Seller contact has stopped for this conversation." }, 409);
        }
      } catch (error) {
        return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
      }
    }

    if (sendAttemptKey) {
      try {
        const { created, attempt } = await reserveDealSendAttempt({
          guard_version: 1, idempotency_key: sendAttemptKey, deal_id: body.dealId ? String(body.dealId) : null, user_id: auth.user.id,
          seller_phone: target, message, listing_url: listing.url || ""
        }, env);
        if (!created) {
          if (!attempt) return json({ code: "send_guard", error: "Check previous attempts and sending limits before contacting this seller." }, 409);
          if (attempt.deal_id !== (body.dealId ? String(body.dealId) : null)
            || (!body.dealId && attempt.listing_url !== (listing.url || ""))
            || attempt.seller_phone !== target || attempt.message !== message) {
            return json({ error: "Idempotency key belongs to another request." }, 409);
          }
          if (attempt.status === "accepted") return json({ ok: true, deduplicated: true, target, messageId: attempt.provider_message_id,
            deliveryStatus: attempt.delivery_status, historySaved: Boolean(attempt.history_saved) });
          return json({ ok: false, error: `Send attempt is ${attempt.status}; review its outcome before sending again.`, code: "send_attempt_exists" }, 409);
        }
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : String(error) }, 503);
      }
    }

    try {
      const bridgeUrl = String(env.OPENCLAW_BRIDGE_URL).replace(/\/+$/, "");
      const response = await fetch(`${bridgeUrl}/whatsapp/send`, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(35000),
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${env.OPENCLAW_BRIDGE_TOKEN}`
        },
        body: JSON.stringify({ target, message, ...(sendAttemptKey ? { idempotencyKey: sendAttemptKey } : {}) })
      });
      const payload = await response.json().catch(() => ({}));
      const receipt = parseWhatsAppSendReceipt(payload);
      if (!response.ok || !receipt.accepted) {
        const outcome = receipt.status === "failed" ? "failed" : "unknown";
        if (sendAttemptKey) await updateDealSendAttempt(sendAttemptKey, auth.user.id, {
          status: outcome, error: `Bridge returned ${response.status}; send outcome ${outcome}.`
        }, env).catch(() => null);
        return json({ ok: false, code: outcome === "unknown" ? "send_outcome_unknown" : "send_rejected",
          deliveryStatus: outcome,
          error: outcome === "unknown"
            ? "Message acceptance could not be confirmed. Review its outcome before sending again."
            : "The messaging provider rejected the message." }, 502);
      }
      const deliveryStatus = receipt.status;
      const messageId = receipt.messageId;
      const timestamp = new Date().toISOString();
      let historySaved = false;
      let historyError = "";
      try {
        historySaved = await insertWhatsAppOutboundToSupabase({
          messageId,
          to: target,
          text: message,
          timestamp,
          raw: { userId: auth.user.id, listing, bridge: payload, deliveryStatus, attemptKey: sendAttemptKey.toLowerCase() }
        }, env);
      } catch (error) {
        historyError = error instanceof Error ? error.message : String(error);
      }
      if (sendAttemptKey) await updateDealSendAttempt(sendAttemptKey, auth.user.id, {
        status: "accepted", provider_message_id: messageId, delivery_status: deliveryStatus, history_saved: historySaved,
        error: historyError.slice(0, 500)
      }, env);
      const [conversation] = buildConversationHistory([{
        message_id: messageId,
        direction: "outbound",
        from_number: "libergent-agent",
        to_number: target,
        text: message,
        received_at: timestamp,
        raw: { userId: auth.user.id, listing, deliveryStatus }
      }], { userId: auth.user.id });
      return json({
        ok: true,
        target,
        messageId,
        deliveryStatus,
        conversationId: conversation?.id || null,
        historySaved,
        historyError: historyError ? "Message history unavailable." : null
      }, 200);
    } catch (error) {
      if (sendAttemptKey) await updateDealSendAttempt(sendAttemptKey, auth.user.id, {
        status: "unknown", error: (error instanceof Error ? error.message : String(error)).slice(0, 500)
      }, env).catch(() => null);
      return json({ ok: false, code: "send_outcome_unknown", deliveryStatus: "unknown",
        error: "Message acceptance could not be confirmed. Review its outcome before sending again." }, 502);
    }
  }

  if (apiPath === "/api/vehicle/price-history") {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
    try {
      const targetUrl = parseSupportedMarketplaceUrl(url.searchParams.get("url"));
      const history = await readVehiclePriceHistoryFromSupabase(targetUrl.toString(), env);
      return json({ ok: true, history }, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }
  }

  if (apiPath === "/api/marketplace/details") {
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }

    let targetUrl;
    try {
      targetUrl = parseSupportedMarketplaceUrl(url.searchParams.get("url"));
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }

    const detailsCacheRequest = buildMarketplaceDetailsCacheRequest(request, targetUrl);
    const cachedDetailsResponse = await readMarketplaceDetailsCache(detailsCacheRequest);
    if (cachedDetailsResponse) return cachedDetailsResponse;

    try {
      const { response, finalUrl } = await fetchSupportedMarketplacePage(targetUrl, {
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; LiberGent/1.0; +https://libergent.com)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "ro-RO,ro;q=0.9,en;q=0.7"
        },
        timeoutMs: 12000
      });
      if (!response.ok) {
        return json({ ok: false, error: `Listing fetch failed (${response.status}).` }, 502);
      }
      const contentLength = Number.parseInt(response.headers.get("content-length") || "0", 10);
      if (contentLength > MAX_MARKETPLACE_DETAILS_HTML_BYTES) {
        return json({ ok: false, error: "Listing response is too large." }, 502);
      }
      const html = await response.text();
      if (html.length > MAX_MARKETPLACE_DETAILS_HTML_BYTES) {
        return json({ ok: false, error: "Listing response is too large." }, 502);
      }
      const payload = {
        ok: true,
        marketplace: finalUrl.hostname.replace(/^www\./, ""),
        url: finalUrl.toString(),
        details: parseListingDetailsHtml(html, { url: finalUrl.toString() }),
        cacheHit: false
      };
      writeMarketplaceDetailsCache(detailsCacheRequest, payload, context);
      return json(payload, 200);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 502);
    }
  }

  if (apiPath === "/api/marketplace/contact") {
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }

    // Authenticate before cache reads, remote fetches, or browser recovery.
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ ok: false, error: auth.error }, auth.status);

    let targetUrl;
    try {
      targetUrl = parseSupportedMarketplaceUrl(url.searchParams.get("url"));
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
    }

    const contactCacheRequest = buildMarketplaceContactCacheRequest(request, targetUrl);
    const cachedContactResponse = await readMarketplaceContactCache(contactCacheRequest);
    if (cachedContactResponse) return cachedContactResponse;

    try {
      const { response } = await fetchSupportedMarketplacePage(targetUrl, {
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; LiberGent/1.0; +https://libergent.com)",
          accept: "text/html,application/xhtml+xml"
        },
        timeoutMs: 10000
      });
      if (!response.ok) {
        return json({ ok: false, phones: [], error: `Listing fetch failed (${response.status}).` }, 502);
      }
      const cookieHeader = getResponseCookieHeader(response);
      const html = await response.text();
      const result = await resolveListingPhones(targetUrl, html, cookieHeader, env);
      const payload = {
        ok: true,
        marketplace: targetUrl.hostname.replace(/^www\./, ""),
        contactStatus: classifyContactLookup(result),
        phones: result.phones,
        debug: { ...result.debug, cacheHit: false }
      };
      writeMarketplaceContactCache(contactCacheRequest, payload, context);
      return json(payload, 200);
    } catch (error) {
      return json({ ok: false, phones: [], error: error instanceof Error ? error.message : String(error) }, 502);
    }
  }

  if ((apiPath === "/api/feedback" && ["GET", "DELETE"].includes(request.method)) || apiPath === "/api/feedback/review") {
    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);
    const parsed = request.method === "GET" ? { data: {} } : await parseJsonRequest(request);
    if (parsed.error) return json({ error: parsed.error }, parsed.error.includes("large") ? 413 : 400);
    try {
      const result = await handleFeedbackApp({ method: request.method, reviewMode: apiPath.endsWith("/review"), userId: auth.user.id, query: url.searchParams.get("query"), body: parsed.data }, env);
      return json(result.payload, result.status);
    } catch {
      return json({ error: "Feedback service unavailable. Please try again." }, 503);
    }
  }

  if (apiPath === "/api/feedback") {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const auth = await authenticateSupabaseUser(request, env);
    if (!auth.user) return json({ error: auth.error }, auth.status);

    const parsedBody = await parseJsonRequest(request);
    if (parsedBody.error) {
      return json({ error: parsedBody.error }, parsedBody.error.includes("large") ? 413 : 400);
    }

    if (!isSupabaseConfigured(env)) {
      return json({ ok: false, error: "Supabase is not configured." }, 200);
    }

    try {
      const feedback = normalizeOfferFeedbackPayload(parsedBody.data, auth.user.id);
      await insertOfferFeedbackToSupabase(feedback, env);
      return json({ ok: true }, 200);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return json({ ok: false, error: message }, /Expected feedback|Unsupported feedback/.test(message) ? 400 : 500);
    }
  }

  return json({ error: "Not found" }, 404);
}

async function handleApiWithContentPolicy(request, env, context) {
  const url = new URL(request.url);
  const response = await handleApi(request, env, context);
  // Defense in depth for detail/image-intent endpoints and legacy snapshots.
  // Product titles can reveal adult content even when the request URL does not.
  if (response.headers.get("content-type")?.includes("application/json") && response.ok
      && url.pathname !== "/api/adult-access") {
    const payload = await response.clone().text();
    if (isAdultProductQuery(payload) && !await hasAdultConfirmation(request, env)) return adultGateResponse();
  }
  return response;
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);

    // Keep the owner trial isolated from website, account and developer routes.
    if (env.LIBERGENT_MCP_TEST_MODE === "1" && normalizeApiPathname(url.pathname) !== "/mcp") {
      return json({ error: "Not found" }, 404);
    }

    const discovery = handleAgentDiscovery(request, env);
    if (discovery) return discovery;

    if (url.pathname === '/api/v1/mcp') return handleAgentMcp(request, env);
    if (url.pathname.startsWith('/api/developer/')) return handleDeveloper(request, env);
    if (['/api/v1/demo', '/api/v1/sources', '/api/v1/openapi.json'].includes(url.pathname)) return handleApiReference(request);
    if (url.pathname === "/api/v1/search" || url.pathname === "/api/integrations/v1/search") {
      return handleIntegration(request, env);
    }

    if (normalizeApiPathname(url.pathname) === "/mcp") {
      return handleMcp(request, env, (apiRequest) => handleApiWithContentPolicy(apiRequest, env, context));
    }

    if (url.pathname.startsWith("/api/")) {
      if (["/api/search", "/api/search/free"].includes(normalizeApiPathname(url.pathname))) {
        const limited = await checkFreeSearchLimits(request, env);
        if (limited) return limited;
      }
      return handleApiWithContentPolicy(request, env, context);
    }

    return env.ASSETS.fetch(request);
  },
  async scheduled(controller, env, context) {
    applyEnv(env);
    const scheduledAt = new Date(Number(controller?.scheduledTime) || Date.now());
    if (env.RETAIL_DB) context.waitUntil(scheduledCatalog(env, scheduledAt).catch(() => console.error("Catalog refresh failed. Previous snapshot retained.")));
    context.waitUntil((async () => {
      try { await runDiscoveryProbe(env); }
      catch (error) { console.error("Discovery probe run failed", error instanceof Error ? error.message : String(error)); }
      if (scheduledAt.getUTCMinutes() === 15) {
        try { await runDueAccountAlerts(env); }
        catch (error) { console.error("Account alert run failed", error instanceof Error ? error.message : String(error)); }
        const days = Number(env.LIBERGENT_RECORDING_RETENTION_DAYS);
        if (Number.isInteger(days) && days >= 1 && days <= 30 && env.MASSCALL_SERVICE_URL && env.MASSCALL_SERVICE_TOKEN) {
          const cutoff = new Date(scheduledAt.getTime() - days * 86400000).toISOString();
          for (const call of await listExpiredDealCalls(cutoff, env)) {
            if (!validProviderCallId(call.provider_call_id)) continue;
            try {
              await masscallRequest(`/v1/calls/${call.provider_call_id}/recording`, { method: "DELETE", env });
              await updateDealCall(call.id, call.user_id, { recording_ready: false, recording_id: "", recording_deleted_at: new Date().toISOString() }, env);
            } catch (error) {
              console.error("Recording retention deletion failed", call.id, error instanceof Error ? error.message : String(error));
            }
          }
        }
      }
    })());
  }
};
