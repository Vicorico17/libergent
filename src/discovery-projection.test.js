import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { listDiscoveryProbeRuns, listDiscoveryProbeTerms, readRecentDiscoverySeedQueries } from "./supabase.js";
import { DISCOVERY_PROBE_SITES as sites, discoveryProbeSeeds, serializeProbeRun,
  chooseProbeSource, chooseScheduledProbeTerm, shouldTryProbeBrowser, isEligibleProbeQuery } from "./discovery-probes.js";

const now = Date.UTC(2026, 11, 21, 12);
const time = minutes => new Date(now - minutes * 60000).toISOString();
const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const curated = discoveryProbeSeeds();
const terms = rows(200, i => ({ query: curated[i]?.query ?? "laptop model " + i,
  origin: curated[i]?.origin ?? "search_history", parent_query: i === 0 ? "canapea" : null,
  search_count: i, priority: 20, useful_count: 0, irrelevant_count: 0, status: "queued",
  last_probed_at: time(i), created_at: time(i + 200) }));
const seeds = rows(100, i => ({ query: terms[i].query, search_count: 103-i, last_searched_at: time(i) }));

function decisions({ runs, queue, history }) {
  return {
    seeds: history.filter(s => isEligibleProbeQuery(s.query)).map(({ query, searchCount }) =>
      ({ query, searchCount, priority: Math.min(100, 10 + Math.round(Math.log2(searchCount) * 5)) })),
    choices: sites.map((site, cursor) => {
      const term = chooseScheduledProbeTerm(queue, site, runs);
      const browser = (at, outcome, error, parsed_count) =>
        shouldTryProbeBrowser({ source_site: site, outcome, error, parsed_count }, runs, at);
      return { site,
        selected: term && { query: term.query, parentQuery: term.parentQuery },
        timeline: [0, 14, 15, 59, 60].map(minutes => {
          const at = now + minutes * 60000;
          return { source: chooseProbeSource(runs, cursor, at),
            recovery: [browser(at, "empty", "", 0), browser(at, "empty", "", 2),
              browser(at, "error", "403", 0), browser(at, "error", "429", 0), browser(at, "results", "", 1)] };
        }) };
    })
  };
}

test("scheduler reads preserve scheduling inputs and reduce response bytes", async t => {
  t.mock.method(Date, "now", () => now);
  const env = { SUPABASE_URL: "https://offline.invalid", SUPABASE_SECRET_KEY: "fixture" };
  let input, requests, bytes;
  t.mock.method(globalThis, "fetch", async url => {
    const { pathname, searchParams } = new URL(url);
    const fields = searchParams.get("select").split(",");
    searchParams.delete("select");
    requests.push([pathname, searchParams.toString()]);
    const json = JSON.stringify(input.map(row => Object.fromEntries(fields.map(key => [key, row[key]]))));
    bytes[0] += Buffer.byteLength(json);
    bytes[1] += gzipSync(json).length;
    return new Response(json, { headers: { "content-type": "application/json" } });
  });
  async function read(data, schedulerOnly) {
    requests = [];
    bytes = [0, 0];
    input = data;
    const runs = await listDiscoveryProbeRuns({ limit: 100, schedulerOnly }, env);
    input = terms;
    const queue = await listDiscoveryProbeTerms({ limit: 200, schedulerOnly }, env);
    input = seeds;
    const history = await readRecentDiscoverySeedQueries({ limit: 100, days: 14, minimumSearchCount: 3, schedulerOnly }, env);
    return { runs, queue, history, requests, bytes };
  }
  for (const count of [0, 3, 5]) {
    const data = rows(100, i => {
      const site = sites[i % sites.length];
      const items = rows(count, j => ({ title: "Laptop ediție premium model " + i + " seria " + j,
        url: "https://shop.example.test/produse/laptop-premium/" + i + "-" + j,
        priceRon: 5000+i+j, relevanceScore: 90 }));
      return { id: i+1, ...serializeProbeRun({ query: terms[i].query, site, elapsedMs: 350,
        payload: { results: [{ ok: true, site, items }], summary: { searchedAt: time(i) } } }), suggested_queries: [] };
    });
    const full = await read(data, false);
    const slim = await read(data, true);
    t.diagnostic(JSON.stringify({ count, sites: sites.length, full: full.bytes, slim: slim.bytes }));
    assert.deepEqual(full.requests, slim.requests);
    assert.deepEqual(decisions(slim), decisions(full));
    assert.ok(slim.bytes.every((n, i) => n < full.bytes[i]));
    assert.equal("offers" in slim.runs[0], false);
    assert.deepEqual(full.runs[0].offers, data[0].offers);
    if (count) continue;
    const error = { ...data[0], outcome: "error", error: "timeout",
      failed_sources: [{ recovery: { attemptedAt: time(0) } }] };
    for (const prefix of [[error], [error, { ...error, searched_at: time(1) }],
      [{ ...error, error: "403" }], sites.map(source_site => ({ ...error, source_site }))]) {
      const recent = [...prefix, ...data.slice(prefix.length)];
      const a = await read(recent, false);
      const b = await read(recent, true);
      assert.deepEqual(decisions(b), decisions(a));
    }
  }
});
