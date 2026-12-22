import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import worker from "./worker.js";
import { handleMcp } from "./mcp.js";
import { compactOffer, buildConnectorSearchResult } from "./mcp-results.js";

async function connect(t, env = {}, fetcher) {
  const original = { ...process.env };
  t.after(() => {
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
  });
  const client = new Client({ name: "libergent-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL("https://libergent.test/mcp"), {
    fetch: fetcher || ((url, init) => {
      const request = new Request(url, init);
      Object.defineProperty(request, "cf", { value: { city: "București", country: "RO" } });
      return worker.fetch(request, { LIBERGENT_MCP_ENABLED: "1", LIBERGENT_MOCK_SEARCH: "1", ...env });
    })
  }));
  t.after(() => client.close());
  return client;
}

test("MCP initializes, advertises three tools, and lists only Free sources", async (t) => {
  const client = await connect(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["search_products", "get_listing_details", "list_sources"]);
  assert.ok(tools.every((tool) => tool.annotations.readOnlyHint && tool.annotations.openWorldHint));
  const result = await client.callTool({ name: "list_sources", arguments: {} });
  assert.equal(result.structuredContent.data.tier, "free");
  assert.ok(result.structuredContent.data.sources.some((source) => source.domain === "olx.ro"));
  assert.ok(!result.structuredContent.data.sources.some((source) => source.domain === "emag.ro"));
});

test("MCP search honors budgets, explicit city, and ignores client edge geolocation", async (t) => {
  const client = await connect(t);
  const search = async (args) => (await client.callTool({ name: "search_products", arguments: { query: "iphone", ...args } })).structuredContent.data;
  const result = await search({ maxPriceRon: 3000, limit: 2 });
  assert.ok(result.offers.length > 0 && result.offers.length <= 2);
  assert.ok(result.offers.every((offer) => offer.priceRon <= 3000));
  assert.ok(result.recommendedOffer.priceRon <= 3000);
  assert.equal(result.locationResolved, null);
  assert.equal((await search({ city: "Brașov" })).locationResolved.city, "Brașov");
  const unknown = await search({ city: "Unknown city" });
  assert.equal(unknown.locationResolved, null);
  assert.ok(unknown.notes.some((note) => note.includes("could not be resolved")));
  const empty = await search({ maxPriceRon: 1 });
  assert.deepEqual(empty.offers, []);
  assert.equal(empty.recommendedOffer, null);
});

test("connector preserves Libergent selections and evidence instead of selecting its own winner", () => {
  const ranked = { url: "ranked-first", rank: 1, priceRon: 100 };
  const chosen = { url: "libergent-choice", rank: 4, priceRon: 200,
    recommendation: { reasons: ["Libergent evidence"], strong: true },
    jevDecision: { provider: "jev", confidence: 0.9, candidateCount: 4 } };
  const summary = {
    rankedOffers: [ranked, chosen], bestOffer: chosen, bestUsedOffer: chosen,
    closestUsedOffer: ranked, bestNewBenchmark: { url: "retail", priceRon: 3000 },
    recommendedOffers: [chosen], maxPriceRon: 500, condition: "used",
    priceIntelligence: { savingsVsNewPct: 93 }, jevDecision: { status: "selected" },
    successfulMarketplaces: 1, marketplaces: 2, failedMarketplaces: [{ site: "vinted.ro" }]
  };
  const result = buildConnectorSearchResult({ summary }, { query: "phone", limit: 1 });
  assert.equal(result.status, "partial");
  assert.deepEqual(result.recommendedOffer, compactOffer(chosen));
  assert.equal(result.offers[0].url, ranked.url);
  assert.deepEqual(result.bestUsedOffer.jevDecision, chosen.jevDecision);
  assert.deepEqual(result.priceIntelligence, summary.priceIntelligence);
  assert.equal(result.newPriceBenchmark.priceRon, 3000);
  const noDecision = buildConnectorSearchResult({ summary: { ...summary, bestOffer: null, bestUsedOffer: null } }, { query: "phone" });
  assert.equal(noDecision.recommendedOffer, null);
  assert.equal(noDecision.bestUsedOffer, null);
});

test("MCP rejects invalid inputs and unsupported listing URLs before any external fetch", async (t) => {
  const client = await connect(t);
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("Unexpected network request"); };
  t.after(() => { globalThis.fetch = original; });
  for (const args of [{ limit: 21 }, { maxPriceRon: -1 }, { query: "" }, { condition: "broken" }]) {
    assert.equal((await client.callTool({ name: "search_products", arguments: { query: "iphone", ...args } })).isError, true);
  }
  const result = await client.callTool({ name: "get_listing_details", arguments: { url: "https://127.0.0.1/private" } });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /not supported/i);
});

test("MCP listing details reuse extraction without returning seller contact data", async (t) => {
  const client = await connect(t);
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<script type="application/ld+json">{"@type":"Product","name":"Phone","description":"Used phone","offers":{"@type":"Offer","price":100,"priceCurrency":"RON","seller":{"name":"Seller","telephone":"private-number"}}}</script>');
  t.after(() => { globalThis.fetch = original; });
  const result = await client.callTool({ name: "get_listing_details", arguments: { url: "https://www.olx.ro/d/oferta/phone-ID123.html" } });
  assert.equal(result.structuredContent.data.title, "Phone");
  assert.equal(result.structuredContent.data.pricing.itemPrice, 100);
  assert.ok(!JSON.stringify(result).includes("private-number"));
});

test("MCP reuses search cache with separate city entries", async (t) => {
  const original = globalThis.caches;
  const entries = new Map();
  globalThis.caches = { default: {
    match: async (request) => entries.get(request.url)?.clone(),
    put: async (request, response) => { entries.set(request.url, response.clone()); }
  } };
  t.after(() => { globalThis.caches = original; });
  const client = await connect(t);
  const search = async (args) => (await client.callTool({ name: "search_products", arguments: { query: "iphone", ...args } })).structuredContent.data;
  assert.equal((await search({})).cacheHit, false);
  assert.equal((await search({ maxPriceRon: 3000 })).cacheHit, false);
  assert.equal((await search({ maxPriceRon: 3000 })).cacheHit, true);
  assert.equal((await search({ city: "Brașov" })).cacheHit, false);
});

test("MCP is disabled by default, validates Origin, bounds bodies, and applies configured quota", async () => {
  assert.equal((await worker.fetch(new Request("https://libergent.test/mcp"), {})).status, 404);
  assert.equal((await worker.fetch(new Request("https://libergent.test/mcp", { headers: { origin: "https://evil.test" } }), { LIBERGENT_MCP_ENABLED: "1" })).status, 403);
  assert.equal((await worker.fetch(new Request("https://libergent.test/mcp", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: "x".repeat(65537)
  }), { LIBERGENT_MCP_ENABLED: "1" })).status, 413);
  const response = await handleMcp(new Request("https://libergent.test/mcp"), {
    LIBERGENT_MCP_ENABLED: "1", MCP_RATE_LIMITER: { limit: async () => ({ success: false }) }
  }, () => { throw new Error("Quota must reject before calling API"); });
  assert.equal(response.status, 429);
});

test("MCP search returns the same Libergent decisions as the website API", async (t) => {
  const client = await connect(t);
  const params = new URLSearchParams({ q: "iphone", condition: "used", maxPriceRon: "3000", near: "Brașov", provider: "direct", site: "all", limit: "80", pages: "1" });
  const direct = await (await worker.fetch(new Request(`https://libergent.test/api/search/free?${params}`), { LIBERGENT_MOCK_SEARCH: "1" })).json();
  const connector = (await client.callTool({ name: "search_products", arguments: { query: "iphone", condition: "used", maxPriceRon: 3000, city: "Brașov" } })).structuredContent.data;
  for (const [output, field] of [["recommendedOffer", "bestOffer"], ["bestUsedOffer", "bestUsedOffer"], ["closestUsedOffer", "closestUsedOffer"], ["newPriceBenchmark", "bestNewBenchmark"]]) {
    assert.deepEqual(connector[output], compactOffer(direct.summary[field]));
  }
  assert.deepEqual(connector.priceIntelligence, direct.summary.priceIntelligence);
  assert.deepEqual(connector.queryUnderstanding, direct.summary.queryUnderstanding);
  assert.deepEqual(connector.offers, direct.summary.rankedOffers.slice(0, 10).map(compactOffer));
  for (const value of ["-1", "NaN", "Infinity", "100ron", "100000001"]) {
    params.set("maxPriceRon", value);
    assert.equal((await worker.fetch(new Request(`https://libergent.test/api/search/free?${params}`), {})).status, 400);
  }
});

test("Free-only connector rejects Premium instead of silently downgrading it", async (t) => {
  const client = await connect(t);
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("Premium rejection must not contact external services"); };
  t.after(() => { globalThis.fetch = original; });
  for (const name of ["search_products", "list_sources"]) {
    const result = await client.callTool({ name, arguments: { query: "iphone", tier: "premium" } });
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent, undefined);
  }
  const result = await client.callTool({ name: "search_products", arguments: { query: "iphone", tier: "free" } });
  assert.equal(result.structuredContent.data.searchTier, "free");
  assert.deepEqual(result.structuredContent.data.usage, { tier: "free", feeRon: 0, billable: false });
});

test("isolated MCP trial fails closed without quotas and hides other routes", async () => {
  const env = { LIBERGENT_MCP_ENABLED: "1", LIBERGENT_MCP_TEST_MODE: "1" };
  assert.equal((await worker.fetch(new Request("https://libergent.test/mcp"), env)).status, 503);
  for (const path of ["/", "/api/search/free?q=iphone", "/api/billing/status", "/developers/"]) {
    assert.equal((await worker.fetch(new Request(`https://libergent.test${path}`), env)).status, 404);
  }
  const broken = { limit: async () => { throw new Error("Quota service down"); } };
  assert.equal((await worker.fetch(new Request("https://libergent.test/mcp"), {
    ...env, MCP_RATE_LIMITER: broken, MCP_SEARCH_LIMITER: broken
  })).status, 503);
});

test("trial search quota prevents execution while source discovery remains available", async (t) => {
  const client = await connect(t, {
    LIBERGENT_MCP_TEST_MODE: "1",
    MCP_RATE_LIMITER: { limit: async () => ({ success: true }) },
    MCP_SEARCH_LIMITER: { limit: async () => ({ success: false }) }
  });
  const result = await client.callTool({ name: "search_products", arguments: { query: "iphone" } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /search limit reached/);
  assert.equal(result.structuredContent, undefined);
  const sources = await client.callTool({ name: "list_sources", arguments: {} });
  assert.equal(sources.structuredContent.data.tier, "free");
});

test("MCP listing details enforce the same adult-content gate as the website", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => new Response('<html><head><title>Lovense product</title><meta property="og:title" content="Lovense product"></head><body>Lovense product</body></html>', { headers: { 'content-type': 'text/html' } });
  const client = await connect(t);
  const result = await client.callTool({ name: "get_listing_details", arguments: { url: "https://www.olx.ro/d/oferta/product-ID123.html" } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /18 ani/);
  assert.equal(result.structuredContent, undefined);
});

test("MCP advertises noauth metadata through SDK discovery", async t => {
  const client = await connect(t);
  const { tools } = await client.listTools();
  for (const tool of tools) assert.deepEqual(tool._meta?.securitySchemes, [{ type: "noauth" }]);
});

test("MCP logs one outcome without query text per successful or refused search", async t => {
  const events = [];
  t.mock.method(console, "log", line => {
    if (line.includes("libergent_mcp_usage")) events.push(JSON.parse(line));
  });
  let attempts = 0;
  const client = await connect(t, {
    MCP_SEARCH_LIMITER: { limit: async () => ({ success: ++attempts === 1 }) }
  });
  const call = () => client.callTool({ name: "search_products", arguments: { query: "iphone" } });
  assert.equal((await call()).structuredContent.data.usage.billable, false);
  assert.equal((await call()).isError, true);
  assert.deepEqual(events.map(event => event.outcome), ["complete", "rate_limited"]);
  assert.ok(!JSON.stringify(events).includes("iphone"));
});

test("MCP rejects malformed search responses without leaking upstream diagnostics", async t => {
  const responses = [
    () => Response.json({}),
    () => new Response("private diagnostic", { status: 502 }),
    () => { throw new Error("private diagnostic"); }
  ];
  const client = await connect(t, {}, (url, init) => handleMcp(new Request(url, init),
    { LIBERGENT_MCP_ENABLED: "1" }, () => responses.shift()()));
  for (let remaining = responses.length; remaining; remaining--) {
    const result = await client.callTool({ name: "search_products", arguments: { query: "iphone" } });
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent, undefined);
    assert.match(result.content[0].text, /service unavailable/i);
    assert.doesNotMatch(result.content[0].text, /private diagnostic/i);
  }
});
