import audit from "../docs/benchmarks/public-redirects-2026-12-28T15-58-59-379Z.json" with { type: "json" };
import probes from "../docs/benchmarks/ro-offers.json" with { type: "json" };
import { RO_VALIDATION } from "./ro-validation.js";
import { SITES, FREE_CAR_SITE_KEYS, FREE_TECH_SITE_KEYS, PREMIUM_SITE_KEYS } from "./sites.js";
import { SOURCE_VALIDATION_SNAPSHOT as previous } from "./source-validation-snapshot.js";

const SOURCE_VALIDATION_SNAPSHOT = { ...previous, ...RO_VALIDATION };
for (const [site, probe] of Object.entries(probes)) {
  if (Date.parse(probe.observedAt) <= Date.parse(SOURCE_VALIDATION_SNAPSHOT[site]?.checkedAt)) continue;
  SOURCE_VALIDATION_SNAPSHOT[site] = {
    checkedAt: probe.observedAt, environment: "local-node",
    queries: probe.checks.map(c => ({
      query: c.query, ok: Number.isFinite(c.offers), accepted: c.offers ?? 0,
      error: Number.isFinite(c.offers) ? "" : c.state
    }))
  };
}

const auditRows = new Map(audit.rows.map(row => [row.domain, {
  outcome: row.outcome, query: row.query, checkedAt: audit.finishedAt
}]));

// Customer-facing coverage comes from the same registry as search routing.
// Registration is not evidence that a source is healthy or returns inventory.
export function buildSourceCatalog() {
  return Object.entries(SITES).map(([domain, site]) => ({
    domain,
    label: site.label || domain,
    publicAudit: auditRows.get(domain) ?? null,
    offerTest: probes[domain] ?? null,
    sourceType: site.sourceType || "classifieds",
    sourceCategory: ["totalconvert.ro", "hopeamanet.ro", "interlink.ro", "it-sh.ro"].includes(domain) ? "second_hand"
      : FREE_TECH_SITE_KEYS.includes(domain) ? "refurbished"
      : site.sourceType === "price_aggregator" ? "price_comparison"
      : site.sourceType === "retailer_marketplace" ? "mixed"
      : site.sourceType === "retailer" ? "retail" : "second_hand",
    tier: PREMIUM_SITE_KEYS.includes(domain) ? "premium" : "free",
    status: site.integrationStatus,
    productionValidation: previous[domain]?.productionChecks?.map((check) => ({
      checkedAt: check.checkedAt, query: check.query, ok: check.ok, accepted: check.accepted, error: check.error, cacheHit: check.cacheHit
    })) || [],
    browserValidation: previous[domain]?.browserChecks?.map((check) => ({
      checkedAt: check.checkedAt, query: check.query, engine: check.engine,
      accepted: check.accepted, priceVerified: check.priceVerified
    })) || [],
    directValidation: SOURCE_VALIDATION_SNAPSHOT[domain] ? {
      checkedAt: SOURCE_VALIDATION_SNAPSHOT[domain].checkedAt,
      environment: SOURCE_VALIDATION_SNAPSHOT[domain].environment,
      queriesChecked: SOURCE_VALIDATION_SNAPSHOT[domain].queries.length,
      queriesWithAcceptedOffers: SOURCE_VALIDATION_SNAPSHOT[domain].queries.filter((query) => query.accepted > 0).length,
      checks: SOURCE_VALIDATION_SNAPSHOT[domain].queries.map((query) => ({
        query: query.query, ok: query.ok, accepted: query.accepted, error: query.error
      }))
    } : null,
    categories: site.niches || [],
    selection: FREE_CAR_SITE_KEYS.includes(domain) ? "vehicles"
      : FREE_TECH_SITE_KEYS.includes(domain) ? "refurbished-tech"
      : "query-dependent",
  })).sort((a, b) => a.domain.localeCompare(b.domain, "en"));
}
