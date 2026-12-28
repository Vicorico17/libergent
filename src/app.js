import { buildAbortSignal } from "./abort.js";
import { errorOutcome } from "./scrape-outcome.js";
import { getDefaultSiteKeys, getSite } from "./sites.js";
import { isAdultProductQuery, isPornographicQuery } from "./search-policy.js";
import { runSearch } from "./search.js";
import { aggregateMarketplaceResults } from "./aggregate.js";
import { buildMockSearchResult } from "./mock.js";
import {
  REMOTE_PROVIDER_FALLBACK_ORDER,
  isProviderConfigured,
  normalizeSearchProvider
} from "./provider-options.js";

const MAX_CREDITS_PER_SITE = 3;
const DEFAULT_SITE_TIMEOUT_MS = 20000;
const SERVERLESS_MAX_RESULTS_PER_SITE = 500;
const SERVERLESS_SITE_TIMEOUT_MS = 30000;
const CLOUDFLARE_WORKER_MAX_PAGES_PER_SITE = 2;
const SITE_SEARCH_ATTEMPTS = 2;
const SITE_RETRY_DELAY_MS = 300;
const SITE_SEARCH_CONCURRENCY = 3;

function isServerlessRuntime() {
  return Boolean(
    process.env.VERCEL ||
    process.env.CF_PAGES ||
    process.env.LIBERGENT_RUNTIME === "cloudflare-worker"
  );
}

function isCloudflareWorkerRuntime() {
  return process.env.LIBERGENT_RUNTIME === "cloudflare-worker";
}

function isMockSearchEnabled() {
  return process.env.LIBERGENT_MOCK_SEARCH === "1";
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const finish = () => { signal?.removeEventListener("abort", abort); resolve(); };
    const timer = setTimeout(finish, ms);
    const abort = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); reject(signal.reason); };
    signal?.addEventListener("abort", abort, { once: true });
  });
}

function withTimeout(operation, timeoutMs, message) {
  const controller = new AbortController();
  let timeoutId;

  timeoutId = setTimeout(() => {
    controller.abort(new Error(message));
  }, timeoutMs);

  return operation(controller.signal).catch((error) => {
    if (controller.signal.aborted) {
      throw new Error(message);
    }
    throw error;
  }).finally(() => {
    clearTimeout(timeoutId);
  });
}

function buildSiteFailureResult({ siteKey, query, condition, provider, error, attempts = 1 }) {
  const requestedProvider = provider || "direct";
  let resolvedProvider = requestedProvider === "auto" ? "auto" : requestedProvider;
  try {
    const site = getSite(siteKey);
    resolvedProvider = requestedProvider === "auto" ? site.provider : resolvedProvider;
  } catch {
    // Keep the normalized request provider for invalid site keys.
  }

  return {
    ok: false,
    outcome: errorOutcome(error),
    site: siteKey,
    query,
    condition,
    provider: resolvedProvider,
    attempts,
    ...(Number.isInteger(error?.upstreamStatus) ? { upstreamStatus: error.upstreamStatus } : {}),
    error: error instanceof Error ? error.message : String(error)
  };
}

function getCreditsPerPage(site, provider) {
  const resolvedProvider = provider === "auto" ? site.provider : provider;
  if (resolvedProvider !== "firecrawl") {
    return 0;
  }

  return Math.max(1, site.estimatedCreditsPerPage || 0);
}

function supportsDirectProvider(site) {
  return ["direct-html-local", "direct-html-retail", "direct-json-retail"].includes(site.strategy);
}

function getProviderCandidates(site, requestedProvider) {
  if (requestedProvider !== "auto") {
    return [requestedProvider];
  }

  const primaryProvider = normalizeSearchProvider(site.provider || "direct");
  const candidates = [primaryProvider];

  if (primaryProvider !== "direct" && supportsDirectProvider(site)) {
    candidates.push("direct");
  }

  for (const fallbackProvider of REMOTE_PROVIDER_FALLBACK_ORDER) {
    if (!candidates.includes(fallbackProvider) && isProviderConfigured(fallbackProvider)) {
      candidates.push(fallbackProvider);
    }
  }

  return candidates;
}

function getMaxAffordablePages(site, provider) {
  const creditsPerPage = getCreditsPerPage(site, provider);
  const siteMaxPages = site.maxPages ?? site.defaultMaxPages ?? 1;

  if (creditsPerPage <= 0) {
    return siteMaxPages;
  }

  return Math.max(1, Math.min(siteMaxPages, Math.floor(MAX_CREDITS_PER_SITE / creditsPerPage)));
}

function getCreditBudget(siteKeys, provider) {
  return siteKeys.reduce((sum, siteKey) => {
    const site = getSite(siteKey);
    const creditsPerPage = getCreditsPerPage(site, provider);
    if (creditsPerPage <= 0) {
      return sum;
    }

    return sum + (getMaxAffordablePages(site, provider) * creditsPerPage);
  }, 0);
}

function getSiteTimeoutMs(site, pages) {
  const configuredTimeout = site.timeoutMs ?? DEFAULT_SITE_TIMEOUT_MS;
  if (isServerlessRuntime()) {
    return Math.min(configuredTimeout * Math.max(1, pages), SERVERLESS_SITE_TIMEOUT_MS);
  }

  return Math.max(
    DEFAULT_SITE_TIMEOUT_MS,
    Math.min(configuredTimeout * Math.max(1, pages), DEFAULT_SITE_TIMEOUT_MS * Math.max(1, pages))
  );
}

function getDefaultLimit(site, pages, provider) {
  if (getCreditsPerPage(site, provider) <= 0) {
    return (site.pageSize || site.defaultLimit || 20) * Math.max(1, pages);
  }

  return site.defaultLimit ?? site.pageSize ?? 20;
}

async function searchSiteOnce({ siteKey, query, condition, provider, limit, maxPages, attempt, signal: searchSignal }) {
  let site;
  let searchProvider = normalizeSearchProvider(provider);
  let resolvedProvider = searchProvider;

  try {
    searchSignal?.throwIfAborted();
    site = getSite(siteKey);
    resolvedProvider = searchProvider === "auto" ? site.provider : searchProvider;
    const affordablePages = getMaxAffordablePages(site, searchProvider);
    const runtimeMaxPages = isCloudflareWorkerRuntime()
      ? Math.min(affordablePages, CLOUDFLARE_WORKER_MAX_PAGES_PER_SITE)
      : affordablePages;
    const desiredPages = Math.min(maxPages ?? runtimeMaxPages, runtimeMaxPages);
    const runtimeMaxResults = isServerlessRuntime()
      ? Math.min((site.pageSize || SERVERLESS_MAX_RESULTS_PER_SITE) * desiredPages, SERVERLESS_MAX_RESULTS_PER_SITE)
      : Number.POSITIVE_INFINITY;
    const desiredLimit = Math.min(limit ?? getDefaultLimit(site, desiredPages, searchProvider), runtimeMaxResults);
    const affordableLimit = Math.min(desiredLimit, (site.pageSize || desiredLimit) * desiredPages);
    const result = await withTimeout(
      (signal) => runSearch({
        provider: searchProvider,
        site,
        query,
        limit: affordableLimit,
        maxPages: desiredPages,
        condition,
        allowAdult: isAdultProductQuery(query),
        signal: buildAbortSignal({ signal: searchSignal ? AbortSignal.any([signal, searchSignal]) : signal })
      }),
      getSiteTimeoutMs(site, desiredPages),
      `${site.label} a depășit timpul maxim de răspuns.`
    );
    return { ok: true, attempts: attempt, ...result };
  } catch (error) {
    return buildSiteFailureResult({
      siteKey,
      query,
      condition,
      provider: resolvedProvider,
      attempts: attempt,
      error
    });
  }
}

function isRetryableResult(result) {
  if (!result.ok) {
    if (["parser_failure", "invalid_response", "blocked", "rate_limited"].includes(result.outcome)) return false;
    // Never immediately repeat a rate-limited request, even a challenge response.
    if (result.upstreamStatus === 429) return false;
    if (/Cloudflare challenge/i.test(result.error || "")) {
      return result.site === "vinted.ro";
    }

    if (result.upstreamStatus >= 400 && result.upstreamStatus < 500
      && ![408, 425].includes(result.upstreamStatus)) return false;

    return !/Missing environment variables|Unsupported site/i.test(result.error || "");
  }

  const rawItemCount = Number.isFinite(result.rawItemCount) ? result.rawItemCount : result.itemCount || 0;
  return result.itemCount === 0 && rawItemCount === 0 && result.totalResults !== 0;
}

function shouldTryNextProvider(result, providerIndex, providerCandidates, requestedProvider) {
  if (requestedProvider !== "auto" || providerIndex >= providerCandidates.length - 1) {
    return false;
  }

  if (!result.ok) {
    return !/Unsupported site|Unsupported provider/i.test(result.error || "");
  }

  if (result.outcome === "empty") return false;
  const rawItemCount = Number.isFinite(result.rawItemCount) ? result.rawItemCount : result.itemCount || 0;
  return result.itemCount === 0 && rawItemCount === 0;
}

function buildProviderFallbackEntry(result) {
  return {
    provider: result.provider,
    ok: result.ok,
    attempts: result.attempts,
    itemCount: result.ok ? result.itemCount : 0,
    rawItemCount: result.ok ? result.rawItemCount ?? null : null,
    reason: result.ok ? "empty response" : result.error
  };
}

function attachProviderFallbacks(result, providerFallbacks) {
  return providerFallbacks.length
    ? { ...result, providerFallbacks }
    : result;
}

async function searchSiteWithProvider({ siteKey, query, condition, provider, limit, maxPages, signal }) {
  const errors = [];

  for (let attempt = 1; attempt <= SITE_SEARCH_ATTEMPTS; attempt += 1) {
    const result = await searchSiteOnce({ siteKey, query, condition, provider, limit, maxPages, attempt, signal });

    if (!isRetryableResult(result) || attempt === SITE_SEARCH_ATTEMPTS) {
      return errors.length ? { ...result, previousErrors: errors } : result;
    }

    if (!result.ok) {
      errors.push(result.error);
    } else {
      errors.push("empty response");
    }

    const retryDelayMs = result.site === "vinted.ro" && /Cloudflare challenge/i.test(result.error || "")
      ? 1200
      : SITE_RETRY_DELAY_MS * attempt;
    await delay(retryDelayMs, signal);
  }

  return buildSiteFailureResult({
    siteKey,
    query,
    condition,
    provider,
    attempts: SITE_SEARCH_ATTEMPTS,
    error: "Marketplace search did not complete."
  });
}

async function searchSite({ siteKey, query, condition, provider, limit, maxPages, signal }) {
  let site;
  let requestedProvider;

  try {
    site = getSite(siteKey);
    requestedProvider = normalizeSearchProvider(provider);
  } catch (error) {
    return buildSiteFailureResult({
      siteKey,
      query,
      condition,
      provider,
      attempts: SITE_SEARCH_ATTEMPTS,
      error
    });
  }

  const providerCandidates = getProviderCandidates(site, requestedProvider);
  const providerFallbacks = [];
  let lastResult = null;
  let lastSuccessfulResult = null;

  for (const [providerIndex, providerCandidate] of providerCandidates.entries()) {
    const result = await searchSiteWithProvider({
      siteKey,
      query,
      condition,
      provider: providerCandidate,
      limit,
      maxPages,
      signal
    });

    lastResult = result;
    if (result.ok) {
      lastSuccessfulResult = result;
    }

    if (!shouldTryNextProvider(result, providerIndex, providerCandidates, requestedProvider)) {
      if (!result.ok && lastSuccessfulResult) {
        return attachProviderFallbacks(lastSuccessfulResult, [
          ...providerFallbacks,
          buildProviderFallbackEntry(result)
        ]);
      }

      return attachProviderFallbacks(result, providerFallbacks);
    }

    providerFallbacks.push(buildProviderFallbackEntry(result));
  }

  return attachProviderFallbacks(lastResult || buildSiteFailureResult({
    siteKey,
    query,
    condition,
    provider: requestedProvider,
    attempts: SITE_SEARCH_ATTEMPTS,
    error: "Marketplace search did not complete."
  }), providerFallbacks);
}

async function settleWithConcurrency(items, concurrency, mapper) {
  const settled = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      const start = Date.now();

      try {
        settled[index] = { status: "fulfilled", value: await mapper(items[index], index) };
      } catch (reason) {
        settled[index] = { status: "rejected", reason };
      }
      settled[index].durationMs = Math.max(0, Date.now() - start);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return settled;
}

async function searchAllRequestedSites({ orderedSiteKeys, query, condition, provider, limit, maxPages, signal }) {
  const settled = await settleWithConcurrency(
    orderedSiteKeys,
    provider === "direct" ? 5 : SITE_SEARCH_CONCURRENCY,
    (siteKey) => searchSite({ siteKey, query, condition, provider, limit, maxPages, signal })
  );

  return settled.map((entry, index) => {
    if (entry.status === "fulfilled") {
      return { ...entry.value, durationMs: entry.durationMs };
    }

    return { ...buildSiteFailureResult({
      siteKey: orderedSiteKeys[index],
      query,
      condition,
      provider,
      attempts: SITE_SEARCH_ATTEMPTS,
      error: entry.reason
    }), durationMs: entry.durationMs };
  });
}

export async function searchAcrossSites({
  query,
  condition = "any",
  provider = "auto",
  limit,
  maxPages,
  siteKeys = getDefaultSiteKeys(),
  catalog = null,
  viewerLocation = null,
  requesterLocation = "",
  maxPriceRon,
  aggregate = true,
  allowAdult = false,
  signal
}) {
  signal = buildAbortSignal({ signal, timeoutMs: 60000 });
  if (isPornographicQuery(query)) throw new Error("Pornographic searches are not supported.");
  if (isAdultProductQuery(query) && !allowAdult) throw new Error("Adult confirmation required before searching.");
  const requestedProvider = normalizeSearchProvider(provider);
  const orderedSiteKeys = [...new Set(siteKeys)].sort((a, b) => getSite(a).priority - getSite(b).priority);
  const creditBudget = getCreditBudget(orderedSiteKeys, requestedProvider);

  if (isMockSearchEnabled()) {
    const mockResults = orderedSiteKeys.map((siteKey) =>
      buildMockSearchResult({ siteKey, query, condition, provider: "mock" })
    );
    if (!aggregate) {
      return { results: mockResults, summary: { creditBudget, creditsUsed: 0 } };
    }
    return aggregateMarketplaceResults(
      mockResults,
      {
        condition,
        creditBudget,
        creditsUsed: 0,
        viewerLocation,
        requesterLocation,
        maxPriceRon,
        allowAdult
      }
    );
  }

  const rawResults = await searchAllRequestedSites({
    orderedSiteKeys,
    query,
    condition,
    provider: requestedProvider,
    limit,
    maxPages,
    signal
  });

  if (catalog) rawResults.push(...await catalog);
  if (!aggregate) {
    return {
      results: rawResults,
      summary: {
        creditBudget,
        creditsUsed: rawResults.reduce((sum, result) => sum + (result.ok ? result.creditsUsed || 0 : 0), 0)
      }
    };
  }

  return aggregateMarketplaceResults(rawResults, {
    condition,
    maxPriceRon,
    creditBudget,
    creditsUsed: rawResults.reduce((sum, result) => sum + (result.ok ? result.creditsUsed || 0 : 0), 0),
    viewerLocation,
    requesterLocation,
    allowAdult
  });
}
