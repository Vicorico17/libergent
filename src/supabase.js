import {
  buildHistoryPayloadFromEntries,
  HISTORY_TOP_KEYWORD_LIMIT,
  HISTORY_TOP_QUERY_LIMIT,
  MAX_HISTORY_ENTRIES
} from "./history-base.js";
import { isPublicSearchQuery } from "./search-policy.js";

const DEFAULT_TABLE = "search_events";
const DEFAULT_QUERY_STATS_TABLE = "search_query_stats";
const DEFAULT_KEYWORD_STATS_TABLE = "keyword_stats";
const DEFAULT_FEEDBACK_TABLE = "offer_feedback";
const DEFAULT_EMAIL_LEADS_TABLE = "email_leads";
const DEFAULT_SAVED_SEARCHES_TABLE = "saved_searches";
const DEFAULT_WHATSAPP_MESSAGES_TABLE = "whatsapp_messages";
const DEFAULT_DEAL_CASES_TABLE = "deal_cases";
const DEFAULT_DEAL_SEND_ATTEMPTS_TABLE = "deal_send_attempts";
const DEFAULT_DEAL_EVENTS_TABLE = "deal_events";
const DEFAULT_DEAL_CALLS_TABLE = "deal_calls";
const DEFAULT_VEHICLE_PRICE_OBSERVATIONS_TABLE = "vehicle_price_observations";
const DEFAULT_SHOP_SUGGESTIONS_TABLE = "shop_suggestions";
const DEFAULT_USER_ENTITLEMENTS_TABLE = "user_entitlements";
const DEFAULT_ALERT_PROFILES_TABLE = "alert_profiles";
const DEFAULT_ALERT_LISTING_STATE_TABLE = "alert_listing_state";
const DEFAULT_ALERT_EVENTS_TABLE = "alert_events";
const DEFAULT_NOTIFICATION_DELIVERIES_TABLE = "notification_deliveries";
const DEFAULT_DISCOVERY_PROBE_TERMS_TABLE = "discovery_probe_terms";
const DEFAULT_DISCOVERY_PROBE_RUNS_TABLE = "discovery_probe_runs";
const DEFAULT_DISCOVERY_PROBE_STATE_TABLE = "discovery_probe_state";

function trimTrailingSlash(value = "") {
  return value.replace(/\/+$/, "");
}

function normalizePublicRestTableName(value, fallback) {
  const tableName = String(value || fallback).trim();
  return tableName.startsWith("public.") ? tableName.slice("public.".length) : tableName;
}

function getSupabaseConfig(env = process.env) {
  const url = trimTrailingSlash(env.SUPABASE_URL || "");
  const apiKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";
  const table = normalizePublicRestTableName(env.SUPABASE_SEARCH_EVENTS_TABLE, DEFAULT_TABLE);
  const queryStatsTable = normalizePublicRestTableName(env.SUPABASE_QUERY_STATS_TABLE, DEFAULT_QUERY_STATS_TABLE);
  const keywordStatsTable = normalizePublicRestTableName(env.SUPABASE_KEYWORD_STATS_TABLE, DEFAULT_KEYWORD_STATS_TABLE);
  const feedbackTable = normalizePublicRestTableName(env.SUPABASE_FEEDBACK_TABLE, DEFAULT_FEEDBACK_TABLE);
  const emailLeadsTable = normalizePublicRestTableName(env.SUPABASE_EMAIL_LEADS_TABLE, DEFAULT_EMAIL_LEADS_TABLE);
  const savedSearchesTable = normalizePublicRestTableName(env.SUPABASE_SAVED_SEARCHES_TABLE, DEFAULT_SAVED_SEARCHES_TABLE);
  const whatsappMessagesTable = normalizePublicRestTableName(env.SUPABASE_WHATSAPP_MESSAGES_TABLE, DEFAULT_WHATSAPP_MESSAGES_TABLE);
  const dealCasesTable = normalizePublicRestTableName(env.SUPABASE_DEAL_CASES_TABLE, DEFAULT_DEAL_CASES_TABLE);
  const dealSendAttemptsTable = normalizePublicRestTableName(env.SUPABASE_DEAL_SEND_ATTEMPTS_TABLE, DEFAULT_DEAL_SEND_ATTEMPTS_TABLE);
  const dealEventsTable = normalizePublicRestTableName(env.SUPABASE_DEAL_EVENTS_TABLE, DEFAULT_DEAL_EVENTS_TABLE);
  const dealCallsTable = normalizePublicRestTableName(env.SUPABASE_DEAL_CALLS_TABLE, DEFAULT_DEAL_CALLS_TABLE);
  const vehiclePriceObservationsTable = normalizePublicRestTableName(env.SUPABASE_VEHICLE_PRICE_OBSERVATIONS_TABLE, DEFAULT_VEHICLE_PRICE_OBSERVATIONS_TABLE);
  const shopSuggestionsTable = normalizePublicRestTableName(env.SUPABASE_SHOP_SUGGESTIONS_TABLE, DEFAULT_SHOP_SUGGESTIONS_TABLE);
  const userEntitlementsTable = normalizePublicRestTableName(env.SUPABASE_USER_ENTITLEMENTS_TABLE, DEFAULT_USER_ENTITLEMENTS_TABLE);
  const alertProfilesTable = normalizePublicRestTableName(env.SUPABASE_ALERT_PROFILES_TABLE, DEFAULT_ALERT_PROFILES_TABLE);
  const alertListingStateTable = normalizePublicRestTableName(env.SUPABASE_ALERT_LISTING_STATE_TABLE, DEFAULT_ALERT_LISTING_STATE_TABLE);
  const alertEventsTable = normalizePublicRestTableName(env.SUPABASE_ALERT_EVENTS_TABLE, DEFAULT_ALERT_EVENTS_TABLE);
  const notificationDeliveriesTable = normalizePublicRestTableName(env.SUPABASE_NOTIFICATION_DELIVERIES_TABLE, DEFAULT_NOTIFICATION_DELIVERIES_TABLE);
  const discoveryProbeTermsTable = normalizePublicRestTableName(env.SUPABASE_DISCOVERY_PROBE_TERMS_TABLE, DEFAULT_DISCOVERY_PROBE_TERMS_TABLE);
  const discoveryProbeRunsTable = normalizePublicRestTableName(env.SUPABASE_DISCOVERY_PROBE_RUNS_TABLE, DEFAULT_DISCOVERY_PROBE_RUNS_TABLE);
  const discoveryProbeStateTable = normalizePublicRestTableName(env.SUPABASE_DISCOVERY_PROBE_STATE_TABLE, DEFAULT_DISCOVERY_PROBE_STATE_TABLE);

  if (!url || !apiKey) {
    return null;
  }

  return { url, apiKey, table, queryStatsTable, keywordStatsTable, feedbackTable, emailLeadsTable, savedSearchesTable, whatsappMessagesTable, dealCasesTable, dealSendAttemptsTable, dealEventsTable, dealCallsTable, vehiclePriceObservationsTable, shopSuggestionsTable, userEntitlementsTable, alertProfilesTable, alertListingStateTable, alertEventsTable, notificationDeliveriesTable, discoveryProbeTermsTable, discoveryProbeRunsTable, discoveryProbeStateTable };
}

function getRequestHeaders(apiKey) {
  const headers = {
    apikey: apiKey,
    "Content-Type": "application/json"
  };

  if (!apiKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return headers;
}

function mapEntryToRpcPayload(entry) {
  return {
    query_value: entry.query,
    condition_value: entry.condition,
    provider_value: entry.provider,
    site_keys_value: entry.siteKeys || [],
    searched_at_value: entry.searchedAt,
    successful_marketplaces_value: entry.successfulMarketplaces,
    marketplaces_value: entry.marketplaces,
    total_listings_value: entry.totalListings,
    credits_used_value: entry.creditsUsed,
    best_offer_value: entry.bestOffer
  };
}

function mapRowToEntry(row) {
  return {
    query: row.query || "",
    condition: row.condition || "any",
    provider: row.provider || "auto",
    siteKeys: Array.isArray(row.site_keys) ? row.site_keys : [],
    searchedAt: row.searched_at || row.created_at || new Date().toISOString(),
    successfulMarketplaces: row.successful_marketplaces ?? 0,
    marketplaces: row.marketplaces ?? 0,
    totalListings: row.total_listings ?? 0,
    creditsUsed: row.credits_used ?? 0,
    bestOffer: row.best_offer || null
  };
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Retry only idempotent reads. A database write may already have committed.
async function fetchDatabaseRead(url, init) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(4000) });
      if (attempt || ![502, 503, 504].includes(response.status)) return response;
      await response.body?.cancel();
    } catch (error) {
      if (attempt) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
}

async function requestSupabase(path, init = {}, env = process.env, send = fetch) {
  const config = getSupabaseConfig(env);
  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await send(`${config.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      ...getRequestHeaders(config.apiKey),
      ...(init.headers || {})
    }
  });

  if (!response.ok) {
    const payload = await parseResponse(response);
    const detail = typeof payload === "string"
      ? payload
      : payload?.message || payload?.error_description || payload?.hint || JSON.stringify(payload);
    throw new Error(`Supabase request failed (${response.status}): ${detail}`);
  }

  return parseResponse(response);
}

async function requestSupabaseCount(path, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    method: "HEAD",
    headers: {
      ...getRequestHeaders(config.apiKey),
      Prefer: "count=exact",
      Range: "0-0"
    }
  });

  if (!response.ok) {
    const payload = await parseResponse(response);
    const detail = typeof payload === "string"
      ? payload
      : payload?.message || payload?.error_description || payload?.hint || JSON.stringify(payload);
    throw new Error(`Supabase request failed (${response.status}): ${detail}`);
  }

  const contentRange = response.headers.get("content-range") || "";
  const total = Number.parseInt(contentRange.split("/")[1] || "0", 10);
  return Number.isFinite(total) ? total : 0;
}

export function isSupabaseConfigured(env = process.env) {
  return Boolean(getSupabaseConfig(env));
}

export async function insertShopSuggestionToSupabase(suggestion, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  await requestSupabase(config.shopSuggestionsTable, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(suggestion)
  }, env);
  return true;
}

export async function listShopSuggestionsFromSupabase(env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  return requestSupabase(`${config.shopSuggestionsTable}?select=*&order=created_at.desc`, {}, env);
}

export async function updateShopSuggestionStatusInSupabase(id, status, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  await requestSupabase(`${config.shopSuggestionsTable}?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ status, reviewed_at: new Date().toISOString() })
  }, env);
  return true;
}

export async function insertSearchEventToSupabase(entry, env = process.env) {
  if (!isPublicSearchQuery(entry.query)) return false;
  const config = getSupabaseConfig(env);
  if (!config) {
    return false;
  }

  await requestSupabase("rpc/log_search_event", {
    method: "POST",
    headers: {
      Prefer: "return=minimal"
    },
    body: JSON.stringify(mapEntryToRpcPayload(entry))
  }, env);

  return true;
}

export async function listOfferFeedback({ userId, query, id } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const params = new URLSearchParams({ select: "*", order: "created_at.desc,id.desc", limit: "201" });
  if (userId) params.set("user_id", `eq.${userId}`);
  if (id) params.set("id", `eq.${id}`);
  if (query) params.set("query", `eq.${query}`);
  return await requestSupabase(`${config.feedbackTable}?${params}`, {}, env) || [];
}

export async function updateOfferFeedbackReview(row, review, env = process.env) {
  const config = getSupabaseConfig(env);
  const params = new URLSearchParams({ id: `eq.${row.id}`, select: "id" });
  const updated = await requestSupabase(`${config.feedbackTable}?${params}`, {
    method: "PATCH", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ offer: { ...row.offer, review } })
  }, env);
  return Boolean(updated?.length);
}

export async function deleteOwnOfferFeedback(row, userId, env = process.env) {
  const config = getSupabaseConfig(env);
  const params = new URLSearchParams({ user_id: `eq.${userId}`, query: `eq.${row.query}` });
  // Remove repeated reports for the same listing so an older dislike cannot
  // reappear after the user restores it. Never use a caller-supplied owner.
  if (row.listing_fingerprint) params.set("listing_fingerprint", `eq.${row.listing_fingerprint}`);
  else params.set("id", `eq.${row.id}`);
  await requestSupabase(`${config.feedbackTable}?${params}`, { method: "DELETE" }, env);
}

export async function insertOfferFeedbackToSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return false;
  }

  const createdAt = entry.createdAt || new Date().toISOString();
  const feedbackRow = {
    user_id: entry.userId || null,
    query: entry.query || "",
    feedback: entry.feedback,
    reason: entry.reason || entry.offer?.reason || "",
    correction_text: entry.correctionText || "",
    session_id: entry.sessionId || "",
    search_id: entry.searchId || "",
    listing_fingerprint: entry.listingFingerprint || "",
    original_rank: entry.originalRank || null,
    algorithm_version: entry.algorithmVersion || "",
    applied_action: entry.appliedAction || "",
    query_understanding: entry.queryUnderstanding || {},
    listing_features: entry.listingFeatures || {},
    offer: entry.offer || null,
    offer_title: entry.offer?.title || "",
    offer_site: entry.offer?.site || "",
    offer_url: entry.offer?.url || "",
    created_at: createdAt
  };

  await requestSupabase(config.feedbackTable, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(feedbackRow)
  }, env);

  return true;
}

export async function insertEmailLeadToSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return false;
  }

  const now = entry.updatedAt || new Date().toISOString();
  const row = {
    email: String(entry.email || "").trim().toLowerCase(),
    source: entry.source || "search_results_popup",
    query: entry.query || "",
    page_path: entry.pagePath || "",
    updated_at: now
  };

  await requestSupabase(`${config.emailLeadsTable}?on_conflict=email`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  }, env);

  return true;
}

export async function insertSavedSearchToSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return false;
  }

  const now = entry.updatedAt || new Date().toISOString();
  const row = {
    email: String(entry.email || "").trim().toLowerCase(),
    query: entry.query || "",
    source: entry.source || "search_results_save",
    page_path: entry.pagePath || "",
    notifications_enabled: entry.notificationsEnabled !== false,
    created_at: entry.createdAt || now,
    updated_at: now
  };

  await requestSupabase(`${config.savedSearchesTable}?on_conflict=email,query`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  }, env);

  return true;
}

export async function insertVehiclePriceObservations(listings = [], env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  const observedAt = new Date().toISOString();
  const observedDay = observedAt.slice(0, 10);
  const rows = listings
    .filter((listing) => listing?.url && Number.isFinite(Number(listing.price ?? listing.priceRon ?? listing.numericPrice)))
    .map((listing) => ({
      listing_url: String(listing.url),
      source: String(listing.site || ""),
      title: String(listing.title || ""),
      price_ron: Math.round(Number(listing.priceRon ?? listing.numericPrice ?? listing.price)),
      observed_at: observedAt,
      observed_day: observedDay
    }));
  if (!rows.length) return false;
  await requestSupabase(`${config.vehiclePriceObservationsTable}?on_conflict=listing_url,observed_day`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows)
  }, env);
  return true;
}

export async function readVehiclePriceHistoryFromSupabase(listingUrl, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config || !listingUrl) return null;
  const query = new URLSearchParams({
    select: "price_ron,observed_at,observed_day",
    listing_url: `eq.${listingUrl}`,
    order: "observed_at.asc",
    limit: "180"
  });
  const rows = await requestSupabase(`${config.vehiclePriceObservationsTable}?${query.toString()}`, { method: "GET" }, env);
  if (!Array.isArray(rows) || !rows.length) return null;
  const observations = rows.map((row) => ({ priceRon: Number(row.price_ron), observedAt: row.observed_at || row.observed_day })).filter((row) => Number.isFinite(row.priceRon));
  if (!observations.length) return null;
  const initial = observations[0];
  const latest = observations[observations.length - 1];
  const firstMs = new Date(initial.observedAt).getTime();
  return {
    observations,
    firstObservedAt: initial.observedAt,
    lastObservedAt: latest.observedAt,
    daysOnMarket: Number.isFinite(firstMs) ? Math.max(0, Math.floor((Date.now() - firstMs) / 86400000)) : null,
    initialPriceRon: initial.priceRon,
    latestPriceRon: latest.priceRon,
    priceChangeRon: latest.priceRon - initial.priceRon,
    priceChangePct: initial.priceRon ? Math.round(((latest.priceRon - initial.priceRon) / initial.priceRon) * 1000) / 10 : null
  };
}

export async function readPremiumEntitlement(userId, email = "", env = process.env) {
  const allowlist = String(env.LIBERGENT_PREMIUM_EMAILS || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (email && allowlist.includes(String(email).toLowerCase())) return { active: true, plan: "premium", source: "allowlist" };
  if (env.LIBERGENT_PREMIUM_ALERTS_BETA === "1") return { active: true, plan: "premium", source: "beta" };
  const config = getSupabaseConfig(env);
  if (!config || !userId) return { active: false, plan: "free", source: "none" };
  const query = new URLSearchParams({
    select: "plan,status,expires_at",
    user_id: `eq.${userId}`,
    limit: "1"
  });
  const rows = await requestSupabase(`${config.userEntitlementsTable}?${query.toString()}`, { method: "GET" }, env);
  const row = Array.isArray(rows) ? rows[0] : null;
  const unexpired = !row?.expires_at || new Date(row.expires_at).getTime() > Date.now();
  return { active: row?.plan === "premium" && row?.status === "active" && unexpired, plan: row?.plan || "free", source: "database", expiresAt: row?.expires_at || null };
}

// Agent access is independent of search subscriptions and Premium beta overrides.
export async function readAgentEntitlement(userId, env = process.env) {
  if (!getSupabaseConfig(env) || !userId) return { active: false, plan: "agent", source: "none" };
  const query = new URLSearchParams({ select: "status,expires_at", user_id: `eq.${userId}`, limit: "1" });
  const rows = await requestSupabase(`agent_entitlements?${query}`, { method: "GET" }, env);
  const row = Array.isArray(rows) ? rows[0] : null;
  const unexpired = row?.expires_at == null || new Date(row.expires_at).getTime() > Date.now();
  return { active: row?.status === "active" && unexpired, plan: "agent", source: "database", expiresAt: row?.expires_at || null };
}

export async function readBillingCustomer(userId, env = process.env) {
  const query = new URLSearchParams({ select: "user_id,stripe_customer_id,stripe_subscription_id", user_id: `eq.${userId}`, limit: "1" });
  const rows = await requestSupabase(`billing_customers?${query}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function readBillingCustomerByStripeId(customerId, env = process.env) {
  const query = new URLSearchParams({ select: "user_id,stripe_customer_id,stripe_subscription_id", stripe_customer_id: `eq.${customerId}`, limit: "1" });
  const rows = await requestSupabase(`billing_customers?${query}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function applyBillingSubscription({ userId, customerId, subscriptionId, status, expiresAt, eventCreated }, env = process.env) {
  return requestSupabase("rpc/apply_billing_subscription", {
    method: "POST",
    body: JSON.stringify({ p_user_id: userId, p_customer_id: customerId, p_subscription_id: subscriptionId,
      p_status: status, p_expires_at: expiresAt, p_event_created: eventCreated })
  }, env);
}

export async function listAlertProfilesFromSupabase(userId, env = process.env, activeOnly = false) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({ select: "*", user_id: `eq.${userId}`, order: "created_at.desc", limit: "100" });
  if (activeOnly) query.set("status", "eq.active");
  const rows = await requestSupabase(`${config.alertProfilesTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function createAlertProfileInSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const rows = await requestSupabase(config.alertProfilesTable, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      user_id: entry.userId,
      email: String(entry.email || "").toLowerCase(),
      query: entry.query,
      criteria: entry.criteria || {},
      events: entry.events || {},
      frequency: entry.frequency || "daily",
      channel: entry.channel || "email_and_in_app",
      status: entry.status || "active",
      next_check_at: new Date().toISOString()
    })
  }, env);
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function updateAlertProfileInSupabase({ id, userId, changes }, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  const rows = await requestSupabase(`${config.alertProfilesTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() })
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function deleteAlertProfileInSupabase({ id, userId }, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  const query = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  await requestSupabase(`${config.alertProfilesTable}?${query.toString()}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }, env);
  return true;
}

export async function listAlertEventsFromSupabase(userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({ select: "*", user_id: `eq.${userId}`, order: "created_at.desc", limit: "100" });
  const rows = await requestSupabase(`${config.alertEventsTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function markAlertEventReadInSupabase({ id, userId }, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  const query = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  await requestSupabase(`${config.alertEventsTable}?${query.toString()}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ read_at: new Date().toISOString() }) }, env);
  return true;
}

export async function listDueAlertProfilesFromSupabase({ limit = 20 } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({ select: "*", status: "eq.active", lease_until: `lt.${new Date().toISOString()}`, next_check_at: `lte.${new Date().toISOString()}`, order: "next_check_at.asc", limit: String(limit) });
  const rows = await requestSupabase(`${config.alertProfilesTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function listAlertListingStatesFromSupabase(alertId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const states = [];
  for (let offset = 0; ; offset += 1000) {
    const query = new URLSearchParams({ select: "*", alert_id: `eq.${alertId}`, order: "listing_url.asc", limit: "1000", offset: String(offset) });
    const rows = await requestSupabase(`${config.alertListingStateTable}?${query}`, { method: "GET" }, env);
    if (!Array.isArray(rows)) throw new Error("Invalid alert listing state response.");
    states.push(...rows);
    if (rows.length < 1000) return states;
  }
}

export async function upsertAlertListingStatesInSupabase(alertId, listings, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config || !listings.length) return false;
  const now = new Date().toISOString();
  const rows = listings.map((item) => ({
    alert_id: alertId,
    listing_url: item.url,
    latest_price_ron: Math.round(Number(item.priceRon ?? item.numericPrice ?? item.price)),
    last_seen_at: now,
    snapshot: item
  }));
  await requestSupabase(`${config.alertListingStateTable}?on_conflict=alert_id,listing_url`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) }, env);
  return true;
}

export async function insertAlertEventsInSupabase(profile, events, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config || !events.length) return [];
  const rows = events.map((event) => ({ alert_id: profile.id, user_id: profile.user_id, event_type: event.type, event_key: event.eventKey, listing_url: event.listingUrl, payload: event.payload }));
  const inserted = await requestSupabase(`${config.alertEventsTable}?on_conflict=event_key`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify(rows) }, env);
  return Array.isArray(inserted) ? inserted : [];
}

export async function recordNotificationDeliveryInSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  await requestSupabase(config.notificationDeliveriesTable, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ event_id: entry.eventId, user_id: entry.userId, channel: entry.channel, status: entry.status, provider_message_id: entry.providerMessageId || "", error: entry.error || "", sent_at: entry.status === "sent" ? new Date().toISOString() : null }) }, env);
  return true;
}

export async function completeAlertProfileCheck(id, frequency = "daily", error = "", env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  const delayMs = frequency === "immediate" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const query = new URLSearchParams({ id: `eq.${id}` });
  await requestSupabase(`${config.alertProfilesTable}?${query.toString()}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_checked_at: new Date().toISOString(), next_check_at: new Date(Date.now() + delayMs).toISOString(), last_error: error, updated_at: new Date().toISOString() }) }, env);
  return true;
}

export async function insertWhatsAppInboundToSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return false;
  }

  const timestamp = entry.timestamp || new Date().toISOString();
  const from = String(entry.from || "").trim();
  const text = String(entry.text || "").trim();
  const messageId = String(entry.messageId || entry.message_id || `${from}:${timestamp}:${text}`).trim();
  const row = {
    message_id: messageId,
    direction: "inbound",
    channel: entry.channel || "whatsapp",
    from_number: from,
    to_number: String(entry.to || entry.to_number || "").trim(),
    text,
    received_at: timestamp,
    raw: entry.raw || null,
    created_at: entry.createdAt || new Date().toISOString()
  };

  await requestSupabase(`${config.whatsappMessagesTable}?on_conflict=message_id`, {
    method: "POST",
    headers: {
      Prefer: "resolution=ignore-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  }, env);

  return true;
}

export async function insertWhatsAppOutboundToSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;

  const timestamp = entry.timestamp || new Date().toISOString();
  const to = String(entry.to || entry.to_number || "").trim();
  const text = String(entry.text || "").trim();
  const messageId = String(entry.messageId || entry.message_id || `outbound:${to}:${timestamp}`).trim();
  const row = {
    message_id: messageId,
    direction: "outbound",
    channel: entry.channel || "whatsapp",
    from_number: String(entry.from || entry.from_number || "libergent-agent").trim(),
    to_number: to,
    text,
    received_at: timestamp,
    raw: entry.raw || null,
    created_at: entry.createdAt || new Date().toISOString()
  };

  await requestSupabase(`${config.whatsappMessagesTable}?on_conflict=message_id`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(row)
  }, env);
  return true;
}

export async function readWhatsAppMessagesFromSupabase({ limit = 500, userId = "", sellerPhone = "", direction = "" } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({
    select: "message_id,direction,channel,from_number,to_number,text,received_at,raw,created_at",
    order: "received_at.desc",
    limit: String(Math.max(1, Math.min(limit, 1000)))
  });
  if (userId) query.set("raw->>userId", `eq.${userId}`);
  if (sellerPhone) query.set("to_number", `eq.${sellerPhone}`);
  if (direction) query.set("direction", `eq.${direction}`);
  const rows = await requestSupabase(`${config.whatsappMessagesTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function findWhatsAppConversationOwner(sellerPhone, env = process.env, replyToMessageId = "") {
  if (replyToMessageId) {
    const config = getSupabaseConfig(env);
    if (!config) throw new Error("Supabase is not configured.");
    const query = new URLSearchParams({ select: "message_id,direction,to_number,raw", message_id: `eq.${replyToMessageId}`,
      direction: "eq.outbound", to_number: `eq.${sellerPhone}`, limit: "2" });
    const rows = await requestSupabase(`${config.whatsappMessagesTable}?${query}`, { method: "GET" }, env);
    if (!Array.isArray(rows) || rows.length !== 1) return null;
    const row = rows[0];
    return row.message_id === replyToMessageId && row.direction === "outbound" && row.to_number === sellerPhone && row.raw?.userId
      ? row.raw : null;
  }
  const rows = await readWhatsAppMessagesFromSupabase({ limit: 1000, sellerPhone, direction: "outbound" }, env);
  if (rows.length >= 1000) return null;
  const matchingOutbound = rows.filter((row) =>
    row.direction === "outbound" &&
    String(row.to_number || "").trim() === String(sellerPhone || "").trim() &&
    row.raw?.userId
  );
  const ownerIds = new Set(matchingOutbound.map((row) => String(row.raw.userId)));
  const listingUrls = new Set(matchingOutbound.map((row) => String(row.raw.listing?.url || "")));
  if (ownerIds.size !== 1 || listingUrls.size !== 1) return null;
  return matchingOutbound[0]?.raw || null;
}

export async function stopWhatsAppContact(sellerPhone, env = process.env) {
  if (!getSupabaseConfig(env)) throw new Error("Supabase is not configured.");
  await requestSupabase("whatsapp_contact_stops?on_conflict=seller_phone", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ seller_phone: sellerPhone })
  }, env);
}

export async function isWhatsAppContactStopped(sellerPhone, env = process.env) {
  if (!getSupabaseConfig(env)) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "seller_phone", seller_phone: `eq.${sellerPhone}`, limit: "1" });
  const rows = await requestSupabase(`whatsapp_contact_stops?${query}`, { method: "GET" }, env);
  if (!Array.isArray(rows)) throw new Error("Contact preferences unavailable.");
  return rows.length > 0;
}

export async function listDealCasesFromSupabase(userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "*", user_id: `eq.${userId}`, order: "updated_at.desc", limit: "100" });
  const rows = await requestSupabase(`${config.dealCasesTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function getDealCaseFromSupabase(id, userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "*", id: `eq.${id}`, user_id: `eq.${userId}`, limit: "1" });
  const rows = await requestSupabase(`${config.dealCasesTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function createDealCaseInSupabase(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const rows = await requestSupabase(config.dealCasesTable, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(entry)
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function updateDealCaseInSupabase(id, userId, changes, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  const rows = await requestSupabase(`${config.dealCasesTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() })
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function listDealEventsFromSupabase(id, userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "id,event_type,stage,details,created_at", deal_id: `eq.${id}`, user_id: `eq.${userId}`, order: "created_at.desc", limit: "100" });
  const rows = await requestSupabase(`${config.dealEventsTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function listDealCalls(dealId, userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "*", deal_id: `eq.${dealId}`, user_id: `eq.${userId}`, order: "created_at.desc", limit: "20" });
  const rows = await requestSupabase(`${config.dealCallsTable}?${query}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function getDealCall(id, dealId, userId, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "*", id: `eq.${id}`, deal_id: `eq.${dealId}`, user_id: `eq.${userId}`, limit: "1" });
  const rows = await requestSupabase(`${config.dealCallsTable}?${query}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function reserveDealCall(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const rows = await requestSupabase(`${config.dealCallsTable}?on_conflict=idempotency_key`, {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify(entry)
  }, env);
  if (Array.isArray(rows) && rows[0]) return { created: true, call: rows[0] };
  const query = new URLSearchParams({ select: "*", idempotency_key: `eq.${entry.idempotency_key}`, user_id: `eq.${entry.user_id}`, limit: "1" });
  const existing = await requestSupabase(`${config.dealCallsTable}?${query}`, { method: "GET" }, env);
  return { created: false, call: Array.isArray(existing) ? existing[0] || null : null };
}

export async function updateDealCall(id, userId, changes, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ id: `eq.${id}`, user_id: `eq.${userId}` });
  const rows = await requestSupabase(`${config.dealCallsTable}?${query}`, {
    method: "PATCH", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() })
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function listExpiredDealCalls(cutoff, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ select: "id,user_id,provider_call_id", created_at: `lt.${cutoff}`, provider_call_id: "neq.", recording_deleted_at: "is.null", order: "created_at.asc", limit: "100" });
  const rows = await requestSupabase(`${config.dealCallsTable}?${query}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function reserveDealSendAttempt(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const inserted = await requestSupabase(`${config.dealSendAttemptsTable}?on_conflict=idempotency_key`, {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify(entry)
  }, env);
  if (Array.isArray(inserted) && inserted[0]) return { created: true, attempt: inserted[0] };
  const query = new URLSearchParams({ select: "*", idempotency_key: `eq.${entry.idempotency_key}`, user_id: `eq.${entry.user_id}`, limit: "1" });
  const existing = await requestSupabase(`${config.dealSendAttemptsTable}?${query.toString()}`, { method: "GET" }, env);
  return { created: false, attempt: Array.isArray(existing) ? existing[0] || null : null };
}

export async function updateDealSendAttempt(key, userId, changes, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  const query = new URLSearchParams({ idempotency_key: `eq.${key}`, user_id: `eq.${userId}` });
  const rows = await requestSupabase(`${config.dealSendAttemptsTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() })
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function readSearchEventsFromSupabase({ limit = MAX_HISTORY_ENTRIES } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return [];
  }

  const upperBound = Math.max(0, limit - 1);
  const query = new URLSearchParams({
    select: "query,condition,provider,site_keys,searched_at,successful_marketplaces,marketplaces,total_listings,credits_used,best_offer,created_at",
    order: "searched_at.desc",
    limit: String(limit)
  });

  const rows = await requestSupabase(`${config.table}?${query.toString()}`, {
    method: "GET",
    headers: {
      Range: `0-${upperBound}`
    }
  }, env, fetchDatabaseRead);

  if (!Array.isArray(rows)) throw new Error("Invalid search history");
  return rows.map(mapRowToEntry);
}

function mapCountRow(row, key) {
  return {
    value: String(row[key] || ""),
    count: Number(row.search_count || 0)
  };
}

export async function readTopQueriesFromSupabase({ limit = HISTORY_TOP_QUERY_LIMIT } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return [];
  }

  const query = new URLSearchParams({
    select: "query,search_count,last_searched_at",
    order: "search_count.desc,last_searched_at.desc",
    limit: String(limit)
  });

  const rows = await requestSupabase(`${config.queryStatsTable}?${query.toString()}`, {
    method: "GET"
  }, env);

  return Array.isArray(rows) ? rows.map((row) => mapCountRow(row, "query")) : [];
}

export async function readTopKeywordsFromSupabase({ limit = HISTORY_TOP_KEYWORD_LIMIT } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    return [];
  }

  const query = new URLSearchParams({
    select: "keyword,search_count,last_searched_at",
    order: "search_count.desc,last_searched_at.desc",
    limit: String(limit)
  });

  const rows = await requestSupabase(`${config.keywordStatsTable}?${query.toString()}`, {
    method: "GET"
  }, env);

  return Array.isArray(rows) ? rows.map((row) => mapCountRow(row, "keyword")) : [];
}

export async function readRecentDiscoverySeedQueries({ limit = 100, days = 14, minimumSearchCount = 3, schedulerOnly = false } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const since = new Date(Date.now() - Math.max(1, days) * 24 * 60 * 60 * 1000).toISOString();
  const query = new URLSearchParams({
    select: schedulerOnly ? "query,search_count" : "query,search_count,last_searched_at",
    last_searched_at: `gte.${since}`,
    search_count: `gte.${Math.max(1, minimumSearchCount)}`,
    order: "search_count.desc,last_searched_at.desc",
    limit: String(Math.max(1, Math.min(500, limit)))
  });
  const rows = await requestSupabase(`${config.queryStatsTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows.map((row) => ({
    query: String(row.query || "").trim(),
    searchCount: Number(row.search_count) || 0,
    lastSearchedAt: row.last_searched_at || null
  })) : [];
}

export async function upsertDiscoveryProbeTerms(terms = [], env = process.env) {
  const config = getSupabaseConfig(env);
  const rows = terms.filter((term) => term?.query).map((term) => ({
    query: String(term.query).trim().slice(0, 80),
    origin: term.origin || "search_history",
    parent_query: term.parentQuery || null,
    search_count: Math.max(0, Number(term.searchCount) || 0),
    priority: Math.max(0, Math.min(100, Math.round(Number(term.priority) || 0))),
    status: "queued",
    updated_at: new Date().toISOString()
  }));
  if (!config || !rows.length) return 0;
  await requestSupabase(`${config.discoveryProbeTermsTable}?on_conflict=query`, {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(rows)
  }, env);
  return rows.length;
}

export async function listDiscoveryProbeTerms({ limit = 100, schedulerOnly = false } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({
    select: schedulerOnly ? "query,origin,parent_query,status" : "query,origin,parent_query,search_count,priority,useful_count,irrelevant_count,status,last_probed_at,created_at",
    status: "eq.queued",
    order: "priority.desc,last_probed_at.asc.nullsfirst,search_count.desc",
    limit: String(Math.max(1, Math.min(200, limit)))
  });
  const rows = await requestSupabase(`${config.discoveryProbeTermsTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows.map((row) => ({
    query: row.query,
    origin: row.origin,
    parentQuery: row.parent_query || "",
    searchCount: Number(row.search_count) || 0,
    priority: Number(row.priority) || 0,
    usefulCount: Number(row.useful_count) || 0,
    irrelevantCount: Number(row.irrelevant_count) || 0,
    lastProbedAt: row.last_probed_at || null,
    status: row.status
  })) : [];
}

export async function claimDiscoveryProbeLease({ now = new Date(), leaseUntil, token } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return null;
  const query = new URLSearchParams({ id: "eq.1", lease_until: `lt.${now.toISOString()}` });
  const rows = await requestSupabase(`${config.discoveryProbeStateTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ lease_until: leaseUntil.toISOString(), lease_token: token, updated_at: now.toISOString() })
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function releaseDiscoveryProbeLease({ token, nextSourceCursor } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config || !token) return false;
  const query = new URLSearchParams({ id: "eq.1", lease_token: `eq.${token}` });
  await requestSupabase(`${config.discoveryProbeStateTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ lease_until: new Date(0).toISOString(), lease_token: null, source_cursor: Math.max(0, Number(nextSourceCursor) || 0), updated_at: new Date().toISOString() })
  }, env);
  return true;
}

export async function markDiscoveryProbeTermSearched(queryValue, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config || !queryValue) return false;
  const query = new URLSearchParams({ query: `eq.${queryValue}` });
  await requestSupabase(`${config.discoveryProbeTermsTable}?${query.toString()}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ last_probed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
  }, env);
  return true;
}

export async function insertDiscoveryProbeRun(entry, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return false;
  await requestSupabase(config.discoveryProbeRunsTable, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(entry)
  }, env);
  return true;
}

export async function listDiscoveryProbeRuns({ limit = 30, schedulerOnly = false } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) return [];
  const query = new URLSearchParams({
    select: schedulerOnly ? "query,source_site,outcome,parsed_count,failed_sources,error,searched_at" : "id,query,source_site,parent_query,outcome,results_count,parsed_count,failed_sources,offers,suggested_queries,elapsed_ms,error,searched_at",
    order: "searched_at.desc",
    limit: String(Math.max(1, Math.min(100, limit)))
  });
  const rows = await requestSupabase(`${config.discoveryProbeRunsTable}?${query.toString()}`, { method: "GET" }, env);
  return Array.isArray(rows) ? rows : [];
}

export async function recordDiscoveryProbeFeedback({ query: queryValue, userId, feedback } = {}, env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) throw new Error("Supabase is not configured.");
  await requestSupabase("rpc/record_discovery_probe_feedback", {
    method: "POST",
    body: JSON.stringify({ query_value: queryValue, user_value: userId, feedback_value: feedback })
  }, env);
  return true;
}

export async function readHomepageSearches(env = process.env) {
  const config = getSupabaseConfig(env);
  const rows = await requestSupabase(`${config.table}?select=query,best_offer&order=searched_at.desc&limit=100`, { method: "GET" }, env, fetchDatabaseRead);
  if (!Array.isArray(rows)) throw new Error("Invalid search history");
  const { recentSearches } = buildHistoryPayloadFromEntries(rows.map(mapRowToEntry));
  const distinct = new Map();
  for (const entry of recentSearches) {
    const query = entry.query.trim().replace(/\s+/g, " ");
    const key = query.toLocaleLowerCase("ro");
    if (!distinct.has(key)) distinct.set(key, { query });
    if (distinct.size === 5) break;
  }
  return { recentSearches: [...distinct.values()] };
}

export async function readSupabaseHistoryPayload(env = process.env) {
  const config = getSupabaseConfig(env);
  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  // Rebuild public aggregates from eligible events. Legacy keyword aggregates
  // cannot distinguish a benign token that came from a private adult query.
  const entries = await readSearchEventsFromSupabase({}, env);
  return { ...buildHistoryPayloadFromEntries(entries), scope: "recent-public-events" };
}

export async function searchCreditWallet(userId, action, fields = {}, env = process.env) {
  return requestSupabase("rpc/search_credit_wallet", {
    method: "POST", body: JSON.stringify({ p_user_id: userId, p_action: action, ...fields })
  }, env);
}

export async function claimAlertScan(profile, env = process.env) {
  const config = getSupabaseConfig(env);
  const token = crypto.randomUUID();
  const now = new Date();
  const query = new URLSearchParams({ id: `eq.${profile.id}`, status: 'eq.active', next_check_at: `lte.${now.toISOString()}`, lease_until: `lt.${now.toISOString()}` });
  const rows = await requestSupabase(`${config.alertProfilesTable}?${query}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ lease_token: token, lease_until: new Date(now.getTime() + 120000).toISOString() })
  }, env);
  return rows?.[0] || null;
}

export async function commitAlertScan(profile, matching, events, sources, env = process.env) {
  return requestSupabase('rpc/commit_alert_scan', { method: 'POST', body: JSON.stringify({
    p_id: profile.id, p_token: profile.lease_token, p_sources: sources,
    p_states: matching.map(item => ({ ...item, priceRon: Math.round(Number(item.priceRon ?? item.numericPrice ?? item.price)) })), p_events: events
  }) }, env);
}

export async function failAlertScan(profile, env = process.env) {
  const config = getSupabaseConfig(env);
  const query = new URLSearchParams({ id: `eq.${profile.id}`, lease_token: `eq.${profile.lease_token}` });
  await requestSupabase(`${config.alertProfilesTable}?${query}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ last_error: 'Verificarea nu s-a încheiat. Încercăm din nou la următoarea oră.', next_check_at: new Date(Date.now() + 3600000).toISOString(), lease_token: null, lease_until: new Date(0).toISOString() })
  }, env);
}

export async function claimAlertEmails(env = process.env) {
  return requestSupabase('rpc/claim_alert_emails', { method: 'POST', body: JSON.stringify({ p_limit: 20 }) }, env);
}

export async function finishAlertEmail(batch, delivery, env = process.env) {
  const query = new URLSearchParams({ id: `eq.${batch.id}`, status: 'eq.sending', attempts: `eq.${batch.attempts}` });
  await requestSupabase(`alert_email_outbox?${query}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
    status: delivery.status, error: delivery.error || '', provider_message_id: delivery.providerMessageId || '',
    next_attempt_at: new Date(Date.now() + 3600000).toISOString()
  }) }, env);
}
