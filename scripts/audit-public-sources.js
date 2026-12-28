/**
 * Preview with node scripts/audit-public-sources.js. Pass --live to send
 * one public GET per eligible registry entry. --redirects rechecks baseline
 * redirects with up to two additional HTTPS requests. Never logs page content.
 */
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { SITES } from "../src/sites.js";
import { SOURCE_VALIDATION_SNAPSHOT as snapshot } from "../src/source-validation-snapshot.js";
import { parseSiteHtml } from "../src/site-html-parser.js";
import { parseAltexSearchJson } from "../src/parsers/retail.js";
import { extractNichidutaCards } from "../src/parsers/nichiduta.js";
import { filterRelevantItems, detectSearchResponseFailure } from "../src/search.js";
import { isCollectionCandidate, classifyCollectedListing } from "../src/aggregate.js";
import { uniqueListings } from "../src/listing-identity.js";
import { isChallengeHtml, extractionOutcome } from "../src/scrape-outcome.js";
import { readBoundedResponse } from "../src/scrape-transport.js";

const overrides = {
  "epretz.ro": "iphone 15", "pretzi.ro": "iphone 15 128gb", "vreaupret.ro": "iphone 15 pro max", "automag.ro": "aditiv ulei motor",
  "regatuljocurilor.ro": "catan", "anuntul.ro": "iphone 15 pro max", "zeedo.ro": "chitara electrica",
  "totalconvert.ro": "iphone 15 pro max", "hopeamanet.ro": "iphone 15 pro max",
  "pricehunter.ro": "televizor samsung", "istoric-preturi.info": "iphone 16 128gb",
  "miculmester.ro": "agrotextil", "ambient.ro": "gresie", "pravaliacucarti.ro": "harry potter",
  "interlink.ro": "thinkpad", "it-sh.ro": "thinkpad",
  "pchouse.ro": "thinkpad", "gymbeam.ro": "whey", "electronic-star.ro": "boxe active",
  "sportvision.ro": "adidas", "intersport.ro": "adidas", "4fstore.ro": "tricou",
  "tenis-shop.ro": "racheta tenis", "bricksdepot.ro": "lego", "dormeo.ro": "saltea",
  "deichmann.com": "pantofi sport", "roata.ro": "anvelope", "elefant.ro": "harry potter",
  "noriel.ro": "lego", "drmax.ro": "sampon", "helpnet.ro": "sampon", "springfarma.com": "sampon",
  "egradini.ro": "masina de tuns iarba", "fashionhouse.ro": "pantofi", "scule.ro": "bormasina bosch"
};
const allowedQueries = new Set([
  ...Object.values(overrides), "bmw x5", "iphone 15 pro", "iphone 15", "iphone 16",
  "ssd samsung 1tb", "adidas samba", "canapea extensibila", "bicicleta mtb",
  "camera foto sony", "sony a7", "chitara electrica", "royal canin", "filtru ulei",
  "hrana caine", "joc de societate", "carucior sport", "carucior copii", "parfum dama",
  "pantofi sport dama", "lenovo v15", "casti sony", "camera hikvision",
  "anvelope 205 55 r16", "dune", "yamaha p-45"
]);
const live = process.argv.includes("--live");
const started = new Date();
const dir = new URL("../docs/benchmarks/", import.meta.url);
const quality = process.argv.includes("--quality");
const only = process.argv.find(arg => arg.startsWith("--only="))?.slice(7).split(",");
if (only && (!quality || only.some(key => !Object.hasOwn(SITES, key)))) throw new Error("--only requires --quality and registered domains");
const follow = quality || process.argv.includes("--redirects");
const baselineName = process.argv.find(arg => arg.startsWith("--baseline="))?.slice(11) ||
  (quality ? "public-redirects-2026-12-21T12-26-16-814Z.json" : "public-sources-2026-12-21T12-24-05-742Z.json");
if (!/^public-(?:sources|redirects)-[0-9TZ-]+\.json$/.test(baselineName)) throw new Error("Expected an audit filename");
const baseline = follow ? JSON.parse(await readFile(new URL(baselineName, dir), "utf8")) : null;
const rows = Object.entries(SITES).map(([domain, site]) => {
  const query = overrides[domain] || snapshot[domain]?.queries?.[0]?.query;
  const row = { domain, registry: site.integrationStatus, strategy: site.strategy };
  const skip = reason => ({ ...row, outcome: "skipped", reason });
  if (site.provider !== "direct" || !["active", "experimental"].includes(site.integrationStatus)) return skip("not a current direct source");
  if (domain === "musicshop.ro") return skip("previous validation found a domain for sale");
  if (!allowedQueries.has(query)) return skip("no reviewed public query");
  const url = new URL(site.searchUrl(query));
  const intended = url.hostname === domain || url.hostname.endsWith("." + domain)
    || (domain === "bricodepot.ro" && url.hostname === "bricostore.ro")
    || (domain === "zeedo.ro" && url.hostname === "www.zeedoshop.ro")
    || (domain === "thomann.de" && url.hostname === "www.thomann.ro");
  if (!intended || url.protocol !== "https:" || url.username || url.password || url.port) return skip("unapproved destination");
  return { ...row, query, outcome: "planned" };
});

// No subdomain expansion, arbitrary path tokens, new parameters, tracking
// identifiers, challenge, sign-in or off-site destinations. Follow a public
// search only if the original reviewed query remains in the URL.
function approvedRedirect(raw, from, domain, query) {
  try {
    if (!raw) return "missing_location";
    const next = new URL(raw, from);
    if (![domain, "www." + domain].includes(next.hostname)) return "external_host";
    if (next.protocol !== "https:" || next.username || next.password || next.port || next.hash) return "unsafe_destination";
    const norm = value => value.toLowerCase().replace(/[-+_\s]+/g, " ").trim();
    const path = decodeURIComponent(next.pathname).toLowerCase();
    const terms = new Set([...norm(query).split(" "), "ro", "ro-ro", "autoturisme", "anunturi", "c",
      "catalogsearch", "result", "v2", "search", "cautare", "cauta", "rezultatele", "cautarii", "index.php", "produse", "produse-cautate"]);
    if (path.split(/[\/_+\s-]+/).some(t => t && !terms.has(t))) return "unapproved_path";
    let search = norm(path.replace(/\//g, " ")).includes(norm(query));
    for (const [k,v] of next.searchParams) {
      if ((k === "post_type" && v === "product") || (k === "controller" && v === "search")) continue;
      if (!["s","q","term","search","search_query","query","keyword"].includes(k) || norm(v) !== norm(query)) return "unapproved_parameters";
      search = true;
    }
    return search ? next : "missing_search";
  } catch { return "invalid_redirect"; }
}

async function check(row) {
  const site = SITES[row.domain];
  const query = row.query;
  const url = site.searchUrl(query);
  let current = url;
  const startedAt = Date.now();
  const signal = AbortSignal.timeout(10000);
  let parsing = false;
  try {
    const json = site.strategy === "direct-json-retail";
    let response;
    const visited = new Set();
    for (;;) {
      visited.add(current);
      if (follow) row.requests = visited.size;
      response = await fetch(current, {
        method: "GET", signal, redirect: "manual", credentials: "omit",
        headers: { "user-agent": "LiberGent-SourceAudit/1.0 (+https://libergent.com/)", accept: json ? "application/json" : "text/html", "accept-language": "ro-RO,ro;q=0.9" }
      });
      row.http = response.status;
      if (!follow) break;
      (row.statuses ??= []).push(response.status);
      if (![301,302,303,307,308].includes(response.status) || response.headers.get("cf-mitigated") === "challenge") break;
      await response.body?.cancel();
      if (row.statuses.length === 3) return "redirect_limit";
      const next = approvedRedirect(response.headers.get("location"), current, row.domain, query);
      if (typeof next === "string") {
        row.reason = next;
        return "redirect_declined";
      }
      if (visited.has(next.href)) return "redirect_loop";
      current = next.href;
    }
    if (!response.ok || response.headers.get("cf-mitigated") === "challenge") {
      await response.body?.cancel();
      if (row.http === 429) return "rate_limited";
      if ([401,403,451].includes(row.http) || response.headers.get("cf-mitigated") === "challenge") return "blocked";
      return row.http >= 300 && row.http < 400 ? "redirect_not_followed" : "http_error";
    }
    const html = new TextDecoder().decode(await readBoundedResponse(response, row.domain === "olx.ro" ? 8388608 : 4194304));
    if (isChallengeHtml(html)) return "blocked";
    if (detectSearchResponseFailure(url, response.url, html)) return "invalid_response";
    parsing = true;
    if (row.domain === "nichiduta.ro") {
      row.raw = extractNichidutaCards(html).length;
      return row.raw ? "price_requires_second_request" : "parser_failure";
    }
    const parsed = json
      ? parseAltexSearchJson(JSON.parse(html), 100, { origin: new URL(site.searchPageUrl?.(query) || url).origin, sellerName: site.label, query })
      : parseSiteHtml({ site, url: current, query, html, limit: 100 });
    row.raw = parsed.rawItemCount ?? parsed.items.length;
    const outcome = extractionOutcome(parsed);
    if (outcome !== "results") return outcome;
    const filtered = site.disableQueryFilter ? parsed.items : filterRelevantItems(parsed.items, query);
    const candidates = uniqueListings(filtered, row.domain);
    row.matched = candidates.length;
    const eligible = candidates.map(item => ({
      ...item, sourceType: item.sourceType || site.sourceType || "classifieds",
      condition: item.condition || site.defaultCondition || "", sellerType: item.sellerType || site.defaultSellerType || ""
    })).filter(item => isCollectionCandidate(item, query));
    row.eligible = eligible.length;
    if (quality) {
      const https = value => { try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; } };
      const offers = eligible.map(item => classifyCollectedListing(item, query));
      const priced = item => Number.isFinite(item.priceRon) && item.priceRon > 0;
      const count = test => offers.filter(test).length;
      row.quality = {
        priced: count(priced), https: count(item => https(item.url)),
        withPriceAndLink: count(item => priced(item) && https(item.url)),
        image: count(item => https(item.imageUrl || item.image)),
        location: count(item => !!item.location?.trim()), posted: count(item => !!item.postedAt)
      };
    }
    return row.eligible ? "eligible" : "no_eligible";
  } catch (error) {
    if (signal.aborted) return "timeout";
    if (error.outcome === "invalid_response") return "invalid_response";
    if (parsing) return "parser_failure";
    if (["ENOTFOUND","EAI_AGAIN"].includes(error.cause?.code)) return "dns_error";
    return "transport_error";
  } finally { row.ms = Date.now() - startedAt; }
}

const planned = rows.filter(r => r.outcome === "planned" && (!only || only.includes(r.domain)) && (!follow ||
  baseline.rows.some(old => old.domain === r.domain && old.query === r.query && (quality
    ? ["eligible", "parser_failure", "no_eligible"].includes(old.outcome)
    : old.outcome === "redirect_not_followed"))));
console.log({ inventory: rows.length, planned: planned.length, skipped: rows.filter(r => r.reason) });
if (live) {
  const queue = planned.values();
  let completed = 0;
  async function worker() {
    for (const row of queue) {
      row.outcome = await check(row);
      if (++completed % 10 === 0) console.log({ completed });
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  const counts = {};
  const merged = quality ? planned : follow ? baseline.rows.map(old => planned.find(r => r.domain === old.domain) ?? old) : rows;
  for (const row of merged) counts[row.outcome] = (counts[row.outcome] || 0) + 1;
  const report = {
    startedAt: started.toISOString(), finishedAt: new Date().toISOString(),
    methodology: "Local direct public GET, one query per source, 3 concurrent, 10s timeout, no redirects, retries, login, browser or paid providers. First page, up to 100 parsed cards. Eligible means local classifier accepted at least one candidate. Not a production availability or relevance estimate. No personal data or page content retained.",
    inventory: merged.length, attempted: follow ? baseline.attempted : planned.length, counts, rows: merged,
    ...(follow ? {
      baseline: baselineName,
      methodology: "Merged local evidence. Only prior redirect rows were rechecked. Up to two public HTTPS redirects per site on exact registry apex or www only, query and route allowlist, no cookies, credentials, retries or challenge handling. Concurrency 3, 10s total per domain. Other results unchanged from baseline.",
      rechecked: planned.length,
      secondPassRequests: planned.reduce((n, r) => n + r.requests, 0)
    } : {}),
    ...(quality ? { inventory: rows.length, attempted: planned.length,
      methodology: "Independent first-page recheck of prior eligible, empty-after-filtering and parser failures only. Up to two restricted public redirects. Positive normalized RON and HTTPS links are field presence, not verified prices or stock. No individual offers stored." } : {})
  };
  await mkdir(dir, { recursive: true });
  const file = (quality ? "public-quality-" : follow ? "public-redirects-" : "public-sources-") + report.startedAt.replace(/[:.]/g, "-") + ".json";
  await writeFile(new URL(file, dir), JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  console.log({ file, counts });
}
