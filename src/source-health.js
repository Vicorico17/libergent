// Search and audit observations have different queries and timestamps. Do
// not merge their counts or impute today's availability from a prior audit.
const measured = value => Number.isFinite(value) && value >= 0 ? value : null;
const canonical = value => String(value ?? "").trim().toLowerCase().replace(/^www\./, "");

function failureState(row, blocked) {
  const reason = String(row.error ?? "");
  if (row.outcome === "rate_limited" || row.upstreamStatus === 429 || /\b429\b|rate limit/i.test(reason)) return "limited";
  if (blocked || row.challengeDetected || row.outcome === "blocked" || [401, 403].includes(row.upstreamStatus)
    || /\b(?:401|403)\b|access denied|challenge|captcha/i.test(reason)) return "blocked";
  if (row.outcome === "timeout" || /timeout|timed out|timpul maxim/i.test(reason)) return "timeout";
  if (row.outcome === "parser_failure" || /no recognizable listings/i.test(reason)) return "unreadable";
  return "unavailable";
}

function time(value) {
  const instant = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(instant) ? instant : null;
}

/**
 * @param {Array<{site: string, offers: number|null, parsed: number|null, state: string, issue: boolean, duration: number|null, query: string}>} rows
 * @param {string|undefined} observedAt
 * @param {number|null} credits
 */
function totals(rows, observedAt, credits = null, cached = false) {
  return {
    rows: rows.sort((a, b) => (b.offers ?? -1) - (a.offers ?? -1) || a.site.localeCompare(b.site, "ro")),
    productive: rows.filter(row => row.offers > 0).length,
    issues: rows.filter(row => row.issue).length,
    observedAt: time(observedAt),
    credits,
    cached
  };
}

export function searchHealth(payload) {
  const summary = payload?.summary;
  const blocked = new Set((summary?.blockedMarketplaces ?? []).map(canonical));
  const rows = (payload?.results ?? []).map(result => {
    const site = canonical(result.site) + (result.provider === "feed" ? " · catalog" : "");
    // Raw counts are often zero-filled on errors. No conclusion about
    // available inventory is possible in that case.
    const parsed = result.ok ? measured(result.parsedItemCount) ?? measured(result.rawItemCount) : null;
    const offers = result.ok
      ? measured(result.includedItemCount) ?? measured(result.itemCount) ?? measured(result.items?.length)
      : null;
    const issue = !result.ok || Boolean(result.pageError);
    const state = !result.ok ? failureState(result, blocked.has(site))
      : issue ? "partial"
      : offers > 0 ? "offers"
      : result.outcome === "empty" ? "empty"
      : offers === 0 ? "unmatched" : "responded";
    return { site, offers, parsed, state, issue, duration: measured(result.durationMs), query: "" };
  });
  // Provider creditsUsed and wallet credits are different units.
  return totals(rows, summary?.searchedAt, measured(payload?.credits?.spent), Boolean(summary?.cacheHit || payload?.credits?.replay));
}

export function auditHealth(audit) {
  const rows = audit.rows.filter(row => row.outcome !== "skipped").map(row => {
    const empty = row.outcome === "empty";
    const issue = !["eligible", "no_eligible", "empty"].includes(row.outcome);
    return {
      site: canonical(row.domain),
      offers: issue ? null : empty ? 0 : measured(row.eligible),
      parsed: measured(row.raw),
      state: issue ? failureState(row, false) : empty ? "empty" : row.outcome === "eligible" ? "offers" : "unmatched",
      issue, duration: measured(row.ms), query: row.query ?? ""
    };
  });
  return totals(rows, audit.finishedAt);
}
