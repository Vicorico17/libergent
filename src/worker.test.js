import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import { buildConversationHistory } from "./conversations.js";

test("Free searches reuse a five-minute snapshot with isolated location and filters", async (t) => {
  const originalCaches = globalThis.caches;
  const originalMockSearch = process.env.LIBERGENT_MOCK_SEARCH;
  t.after(() => {
    globalThis.caches = originalCaches;
    if (originalMockSearch === undefined) delete process.env.LIBERGENT_MOCK_SEARCH;
    else process.env.LIBERGENT_MOCK_SEARCH = originalMockSearch;
  });
  const entries = new Map();
  const writes = [];
  globalThis.caches = { default: {
    match: async (request) => entries.get(request.url)?.clone(),
    put: async (request, response) => {
      assert.equal(response.headers.get("cache-control"), "public, max-age=300");
      entries.set(request.url, response.clone());
    }
  } };
  const search = async (suffix = "", query = "iphone") => {
    const response = await worker.fetch(new Request(`https://libergent.test/api/search/free?q=${query}&site=all${suffix}`),
      { LIBERGENT_MOCK_SEARCH: "1" }, { waitUntil: (operation) => writes.push(operation) });
    await Promise.all(writes);
    assert.equal(response.status, 200);
    return response.json();
  };
  const first = await search("&near=Bucuresti");
  const repeated = await search("&near=Bucuresti", "IPHONE");
  assert.equal(first.summary.cacheHit, false);
  assert.equal(repeated.summary.cacheHit, true);
  assert.equal(repeated.summary.searchedAt, first.summary.searchedAt);
  assert.deepEqual(repeated.results, first.results);
  assert.equal((await search("&near=Cluj-Napoca")).summary.cacheHit, false);
  assert.equal((await search("&near=Bucuresti&condition=new")).summary.cacheHit, false);
  entries.clear(); // Simulate Cache API expiry.
  assert.equal((await search("&near=Bucuresti")).summary.cacheHit, false);
});

test("Free search reuses its wire body on cache writes and decodes each overlapping cache hit once", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  const originalJson = Response.prototype.json;
  const originalEnv = { ...process.env };
  t.after(() => {
    globalThis.fetch = originalFetch;
    globalThis.caches = originalCaches;
    Response.prototype.json = originalJson;
    for (const name of Object.keys(process.env)) if (!(name in originalEnv)) delete process.env[name];
    Object.assign(process.env, originalEnv);
  });

  const events = [];
  let snapshot;
  let decodes = 0;
  let writes = 0;
  const env = {
    LIBERGENT_MOCK_SEARCH: "1",
    FREE_JEV_ENABLED: "0",
    SUPABASE_URL: "https://history.example.test",
    SUPABASE_SECRET_KEY: "fixture-not-a-secret"
  };
  globalThis.fetch = async (url, init) => {
    if (String(url) !== "https://history.example.test/rest/v1/rpc/log_search_event") {
      assert.fail(`Unexpected fixture request: ${url}`);
    }
    events.push(JSON.parse(init.body));
    return new Response(null, { status: 204 });
  };
  globalThis.caches = { default: {
    match: async () => snapshot && new Response(snapshot.body, { headers: snapshot.headers }),
    put: async (_key, response) => {
      writes++;
      snapshot = { body: await response.text(), headers: new Headers(response.headers) };
    }
  } };
  Response.prototype.json = function () {
    decodes++;
    return originalJson.call(this);
  };

  const url = "https://libergent.test/api/search/free?q=iphone&site=all&limit=5";
  const run = async () => {
    const cacheWrites = [];
    const response = await worker.fetch(new Request(url), env, {
      waitUntil: operation => cacheWrites.push(operation)
    });
    await Promise.all(cacheWrites);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const text = await response.text();
    return { text, data: JSON.parse(text) };
  };

  const fresh = await run();
  assert.equal(fresh.data.summary.cacheHit, false);
  assert.equal(fresh.text, snapshot.body);
  assert.equal(writes, 1);

  const hits = await Promise.all(Array.from({ length: 5 }, run));
  for (const { data } of hits) {
    assert.deepEqual(data, {
      ...fresh.data,
      summary: { ...fresh.data.summary, cacheHit: true, browserSessionsUsed: 0 }
    });
  }
  assert.equal(decodes, 5);
  assert.equal(writes, 1);
  assert.equal(events.length, 6);
  assert.ok(events.every(event => event.query_value === "iphone"
    && event.searched_at_value === fresh.data.summary.searchedAt
    && event.total_listings_value === fresh.data.summary.totalListings));

  // A fresh cache record can still be unusable if it contains restricted product data.
  const staleShape = JSON.parse(snapshot.body);
  staleShape.results.find(result => result.ok && result.items.length).items[0].title = "Vibrator";
  snapshot.body = JSON.stringify(staleShape);
  const filtered = await run();
  assert.equal(filtered.data.summary.cacheHit, false);
  assert.doesNotMatch(filtered.text, /Vibrator/);
  assert.equal(writes, 2);
});

test("exposes the direct search contract at /api/search/free", async (t) => {
  const originalMockSearch = process.env.LIBERGENT_MOCK_SEARCH;
  t.after(() => {
    if (originalMockSearch === undefined) {
      delete process.env.LIBERGENT_MOCK_SEARCH;
    } else {
      process.env.LIBERGENT_MOCK_SEARCH = originalMockSearch;
    }
  });

  const response = await worker.fetch(
    new Request("https://libergent.test/api/search/free?q=iphone&site=default&limit=5"),
    { LIBERGENT_MOCK_SEARCH: "1" }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.searchTier, "free");
  assert.ok(payload.summary.marketplaces > 0);
});

test("enriches a supported listing directly when its analysis is opened", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async () => new Response(`
    <script type="application/ld+json">
      {"@type":"Product","name":"Produs test","description":"Descriere completă","offers":{"@type":"Offer","price":100,"priceCurrency":"RON","areaServed":{"name":"Brașov"}}}
    </script>
  `, { status: 200, headers: { "content-type": "text/html" } });

  const listingUrl = "https://www.olx.ro/d/oferta/produs-test-ID123.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/details?url=${encodeURIComponent(listingUrl)}`),
    {}
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.details.description, "Descriere completă");
  assert.equal(payload.details.location, "Brașov");
  assert.equal(payload.details.extraction.provider, "direct");
  assert.equal(payload.details.extraction.browserUsed, false);
});

test("rejects unsupported hosts for listing enrichment", async () => {
  const response = await worker.fetch(
    new Request("https://libergent.test/api/marketplace/details?url=https%3A%2F%2Fexample.com%2Fproduct"),
    {}
  );
  const payload = await response.json();

  assert.equal(response.status, 400);
  assert.equal(payload.ok, false);
  assert.match(payload.error, /not supported/i);
});

test("requires authentication before Premium search", async () => {
  const response = await worker.fetch(
    new Request("https://libergent.test/api/search/premium?q=iphone&site=all"),
    {}
  );
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.match(payload.error, /authentication/i);
});

test("requires authentication before accepting search feedback", async () => {
  const response = await worker.fetch(new Request("https://libergent.test/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "whiteboard", feedback: "dislike", reason: "part_or_accessory" })
  }), {});
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.match(payload.error, /authentication/i);
});

test("stores authenticated structured search feedback", async (t) => {
  const originalFetch = globalThis.fetch;
  let storedRow;

  globalThis.fetch = async (url, init = {}) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") {
      return new Response(JSON.stringify({ id: "user-1", email: "buyer@example.test" }), { status: 200 });
    }
    if (requestUrl.startsWith("https://supabase.example/rest/v1/offer_feedback")) {
      storedRow = JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    return new Response("[]", { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(new Request("https://libergent.test/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer user-token" },
    body: JSON.stringify({
      query: "whiteboard",
      feedback: "dislike",
      reason: "part_or_accessory",
      correctionText: "whiteboard magnetic 120x90",
      sessionId: "session-1",
      searchId: "search-1",
      listingFingerprint: "olx:marker-1",
      originalRank: 1,
      appliedAction: "hide_similar",
      queryUnderstanding: { target: "whiteboard" },
      listingFeatures: { accessoryTerms: ["marker"] },
      offer: { title: "Set markere whiteboard", site: "olx", url: "https://example.test/marker-1", priceRon: 25 }
    })
  }), {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_SECRET_KEY: "service-secret"
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(storedRow.user_id, "user-1");
  assert.equal(storedRow.reason, "part_or_accessory");
  assert.equal(storedRow.correction_text, "whiteboard magnetic 120x90");
  assert.equal(storedRow.applied_action, "hide_similar");
  assert.equal(storedRow.algorithm_version, "feedback-loop-v1");
});

test("keeps Premium search locked for a signed-in free account", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") return new Response(JSON.stringify({ id: "user-free", email: "free@example.test" }), { status: 200 });
    if (requestUrl.includes("/rest/v1/user_entitlements")) return new Response("[]", { status: 200 });
    return new Response("[]", { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(new Request("https://libergent.test/api/search/premium?q=iphone&site=all", {
    headers: { authorization: "Bearer user-token" }
  }), {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_SECRET_KEY: "service-secret",
    BROWSER: {}
  });
  const payload = await response.json();

  assert.equal(response.status, 403);
  assert.equal(payload.code, "premium_required");
});

test("entitlement outages do not classify paying accounts as Free", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") {
      return Response.json({ id: "user-premium", email: "premium@example.test" });
    }
    if (requestUrl.includes("/rest/v1/user_entitlements")) {
      return new Response("Service unavailable", { status: 503 });
    }
    throw new Error(`Unexpected downstream request: ${requestUrl}`);
  };
  for (const path of ["/api/search/premium?q=iphone&site=all"]) {
    const response = await worker.fetch(new Request(`https://libergent.test${path}`, {
      headers: { authorization: "Bearer user-token" }
    }), { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "service-secret" });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "entitlement_unavailable");
  }
});

test("allows automatic alerts for Free accounts", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") return new Response(JSON.stringify({ id: "user-free", email: "free@example.test" }), { status: 200 });
    if (requestUrl.includes("/rest/v1/user_entitlements")) return new Response("[]", { status: 200 });
    return new Response("[]", { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(new Request("https://libergent.test/api/alerts", { headers: { authorization: "Bearer user-token" } }), {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_SECRET_KEY: "service-secret"
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.maxActiveAlerts, 5);
});

test("returns Premium alert profiles and inbox events for entitled users", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") return new Response(JSON.stringify({ id: "user-premium", email: "premium@example.test" }), { status: 200 });
    if (requestUrl.includes("/rest/v1/alert_profiles")) return new Response(JSON.stringify([{ id: "alert-1", query: "BMW 320d", status: "active" }]), { status: 200 });
    if (requestUrl.includes("/rest/v1/alert_events")) return new Response(JSON.stringify([{ id: "event-1", event_type: "price_drop" }]), { status: 200 });
    return new Response("[]", { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(new Request("https://libergent.test/api/alerts", { headers: { authorization: "Bearer user-token" } }), {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_SECRET_KEY: "service-secret",
    LIBERGENT_PREMIUM_EMAILS: "premium@example.test"
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.alerts[0].id, "alert-1");
  assert.equal(payload.events[0].event_type, "price_drop");
});

test("Premium search skips Browser Run when direct marketplace results are usable", async (t) => {
  const originalMockSearch = process.env.LIBERGENT_MOCK_SEARCH;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") {
      return new Response(JSON.stringify({ id: "user-premium", email: "premium@example.test" }), { status: 200 });
    }
    return new Response("[]", { status: 200 });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalMockSearch === undefined) {
      delete process.env.LIBERGENT_MOCK_SEARCH;
    } else {
      process.env.LIBERGENT_MOCK_SEARCH = originalMockSearch;
    }
  });

  const response = await worker.fetch(
    new Request("https://libergent.test/api/search/premium?q=iphone&site=all&limit=5", {
      headers: { authorization: "Bearer user-token" }
    }),
    {
      BROWSER: {},
      LIBERGENT_MOCK_SEARCH: "1",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SECRET_KEY: "service-secret",
      LIBERGENT_PREMIUM_EMAILS: "premium@example.test"
    }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.summary.browserMarketplaces, 0);
  assert.equal(payload.summary.browserSessionsUsed, 0);
  assert.equal(payload.summary.browserFallbackLimit, payload.summary.browserEligibleMarketplaces);
  assert.equal(payload.summary.kitesurfEnabled, true);
  assert.equal(payload.summary.successfulKitesurfMarketplaces, 0);
  assert.deepEqual(payload.summary.browserFallbackMarketplaces, []);
  assert.deepEqual(payload.summary.kitesurfFallbackMarketplaces, []);
  assert.deepEqual(payload.summary.chromiumFallbackMarketplaces, []);
  assert.deepEqual(payload.summary.browserDiagnostics, []);
});

test("Premium search attempts recovery for ambiguous failures but skips confirmed empty sources", async (t) => {
  const originalMockSearch = process.env.LIBERGENT_MOCK_SEARCH;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") {
      return new Response(JSON.stringify({ id: "user-premium", email: "premium@example.test" }), { status: 200 });
    }
    if (String(url).startsWith("https://supabase.example/")) {
      return new Response("[]", { status: 200 });
    }
    return new Response("<html><body>No matching products</body></html>", {
      status: 200,
      headers: { "content-type": "text/html" }
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalMockSearch === undefined) {
      delete process.env.LIBERGENT_MOCK_SEARCH;
    } else {
      process.env.LIBERGENT_MOCK_SEARCH = originalMockSearch;
    }
  });

  const browserBinding = {
    fetch: async () => new Response("preview browser unavailable", { status: 503 })
  };
  const response = await worker.fetch(
    new Request("https://libergent.test/api/search/premium?q=iphone&site=all&limit=5", {
      headers: { authorization: "Bearer user-token" }
    }),
    {
      BROWSER: browserBinding,
      LIBERGENT_MOCK_SEARCH: "0",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SECRET_KEY: "service-secret",
      LIBERGENT_PREMIUM_EMAILS: "premium@example.test"
    }
  );
  const payload = await response.json();
  const kitesurfDiagnostics = payload.summary.browserDiagnostics.filter((entry) => entry.engine === "kitesurf");
  const chromiumDiagnostics = payload.summary.browserDiagnostics.filter((entry) => entry.engine === "chromium");

  assert.equal(response.status, 200);
  const confirmedEmpty = payload.results.filter(result => result.outcome === "empty").length;
  assert.ok(confirmedEmpty > 0);
  assert.equal(payload.summary.kitesurfFallbackMarketplaces.length, payload.summary.browserEligibleMarketplaces - confirmedEmpty);
  assert.equal(kitesurfDiagnostics.length, payload.summary.browserEligibleMarketplaces - confirmedEmpty);
  const emptySites = new Set(payload.results.filter(result => result.outcome === "empty").map(result => result.site));
  const expectedChromium = ["okazii.ro", "compari.ro", "pcgarage.ro", "flanco.ro", "altex.ro", "shopmania.ro", "itgalaxy.ro", "evomag.ro"].filter(site => !emptySites.has(site));
  assert.equal(chromiumDiagnostics.length, expectedChromium.length);
  assert.deepEqual(payload.summary.chromiumFallbackMarketplaces, expectedChromium);
  assert.equal(kitesurfDiagnostics.every((entry) => entry.ok === false), true);
});

test("keeps deal records behind Agent and scopes reads to the authenticated owner", async (t) => {
  const originalFetch = globalThis.fetch;
  const seen = [];
  let agent = false;
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    seen.push(requestUrl);
    if (requestUrl.endsWith("/auth/v1/user")) return new Response(JSON.stringify({ id: "buyer-1", email: "buyer@example.test" }), { status: 200 });
    if (requestUrl.includes("/agent_entitlements")) return new Response(JSON.stringify(agent ? [{ status: "active" }] : []), { status: 200 });
    if (requestUrl.includes("/whatsapp_contact_stops")) return Response.json([]);
    if (requestUrl.includes("/deal_cases")) return new Response(JSON.stringify([]), { status: 200 });
    throw new Error(`Unexpected fetch: ${requestUrl}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const env = { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "service-secret" };
  const request = () => new Request("https://libergent.test/api/deals", { headers: { authorization: "Bearer buyer-token" } });
  const free = await worker.fetch(request(), env);
  assert.equal(free.status, 403);
  assert.equal((await free.json()).code, "agent_required");
  assert.equal(seen.some((entry) => entry.includes("/deal_cases")), false);
  agent = true;
  const paid = await worker.fetch(request(), env);
  assert.equal(paid.status, 200);
  assert.equal(new URL(seen.find((entry) => entry.includes("/deal_cases"))).searchParams.get("user_id"), "eq.buyer-1");
});

test("deal call approval reserves one provider call across duplicate requests", async (t) => {
  const originalFetch = globalThis.fetch;
  const dealId = "11111111-1111-4111-8111-111111111111";
  const callId = "22222222-2222-4222-8222-222222222222";
  const key = "33333333-3333-4333-8333-333333333333";
  const listingUrl = "https://www.olx.ro/d/oferta/phone-ID123.html";
  let call = null;
  let providerPosts = 0;
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    if (target.endsWith("/auth/v1/user")) return Response.json({ id: "buyer-1", email: "premium@example.test" });
    if (target.includes("/agent_entitlements")) return Response.json([{ status: "active" }]);
    if (String(url).includes("/whatsapp_contact_stops")) return Response.json([]);
    if (target.includes("/deal_cases")) return Response.json([{ id: dealId, user_id: "buyer-1", stage: "draft", paused_at: null, listing_url: listingUrl, listing_title: "Phone", listing_price: "1200 RON", brief: { maxPriceRon: 1500, openingOfferRon: 1100, questions: [] } }]);
    if (target.includes("/deal_calls")) {
      if (init.method === "POST") {
        if (call) return Response.json([]);
        call = { ...JSON.parse(init.body), id: callId, status: "pending", created_at: new Date().toISOString(), provider_call_id: "" };
        return Response.json([call], { status: 201 });
      }
      if (init.method === "PATCH") { call = { ...call, ...JSON.parse(init.body) }; return Response.json([call]); }
      if (target.includes("idempotency_key")) return Response.json(call ? [call] : []);
      return Response.json(call ? [call] : []);
    }
    if (target === "https://masscall.example/v1/calls") {
      providerPosts++;
      assert.equal(init.headers.authorization, `Bearer ${"s".repeat(40)}`);
      assert.equal(JSON.parse(init.body).callId, callId);
      return Response.json({ providerCallId: "CA" + "a".repeat(32), status: "queued" }, { status: 201 });
    }
    throw new Error(`Unexpected fetch ${target}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const env = { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "secret", LIBERGENT_PREMIUM_EMAILS: "premium@example.test", LIBERGENT_CALLING_ENABLED: "1", LIBERGENT_ALLOWED_DESTINATIONS: "+40712345679", LIBERGENT_RECORDING_RETENTION_DAYS: "7", MASSCALL_SERVICE_URL: "https://masscall.example", MASSCALL_SERVICE_TOKEN: "s".repeat(40), MASSCALL_CALLER_ID: "+40712345678" };
  const body = { to: "+40712345679", objective: "Check condition", contactSource: listingUrl, recordingConsentEvidence: "Test recipient agreed", buyerApproved: true, contactPermitted: true, recordingNoticeAcknowledged: true, idempotencyKey: key };
  const request = () => new Request(`https://libergent.test/api/deals/${dealId}/calls`, { method: "POST", headers: { authorization: "Bearer buyer-token", "content-type": "application/json" }, body: JSON.stringify(body) });
  const first = await worker.fetch(request(), env);
  assert.equal(first.status, 201);
  const repeated = await worker.fetch(request(), env);
  assert.equal(repeated.status, 200);
  assert.equal(providerPosts, 1);
  assert.equal((await repeated.json()).call.provider_call_id, "CA" + "a".repeat(32));
});

test("rejects a deal agreement above the buyer's ceiling before writing", async (t) => {
  const originalFetch = globalThis.fetch;
  let patches = 0;
  globalThis.fetch = async (url, init = {}) => {
    const requestUrl = String(url);
    if (requestUrl.endsWith("/auth/v1/user")) return new Response(JSON.stringify({ id: "buyer-1", email: "buyer@example.test" }), { status: 200 });
    if (requestUrl.includes("/agent_entitlements")) return new Response(JSON.stringify([{ plan: "premium", status: "active" }]), { status: 200 });
    if (requestUrl.includes("/whatsapp_contact_stops")) return Response.json([]);
    if (requestUrl.includes("/deal_cases")) {
      if (init.method === "PATCH") patches++;
      return new Response(JSON.stringify([{ id: "11111111-1111-4111-8111-111111111111", user_id: "buyer-1", stage: "negotiating", paused_at: null, brief: { maxPriceRon: 1800 } }]), { status: 200 });
    }
    throw new Error(`Unexpected fetch: ${requestUrl}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(new Request("https://libergent.test/api/deals/11111111-1111-4111-8111-111111111111", {
    method: "PATCH", headers: { authorization: "Bearer buyer-token", "content-type": "application/json" },
    body: JSON.stringify({ action: "terms_agreed", agreedPriceRon: 1900, agreedTerms: "Ridicare" })
  }), { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "service-secret" });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /exceeds/);
  assert.equal(patches, 0);
});

test("a repeated deal reply returns its saved send attempt without calling the bridge", async (t) => {
  const originalFetch = globalThis.fetch;
  const listingUrl = "https://www.olx.ro/d/oferta/test.html";
  const sellerPhone = "+40722123456";
  const dealId = "11111111-1111-4111-8111-111111111111";
  const idempotencyKey = "22222222-2222-4222-8222-222222222222";
  const row = { message_id: "original", direction: "outbound", to_number: sellerPhone, text: "Salut", received_at: "2026-09-28T10:00:00Z", raw: { userId: "buyer-1", listing: { url: listingUrl, title: "Test OLX" } } };
  const [conversation] = buildConversationHistory([row], { userId: "buyer-1" });
  let bridgeCalls = 0;
  globalThis.fetch = async (url, init = {}) => {
    const requestUrl = String(url);
    if (requestUrl.endsWith("/auth/v1/user")) return new Response(JSON.stringify({ id: "buyer-1", email: "buyer@example.test" }), { status: 200 });
    if (requestUrl.includes("/agent_entitlements")) return new Response(JSON.stringify([{ plan: "premium", status: "active" }]), { status: 200 });
    if (requestUrl.includes("/whatsapp_contact_stops")) return Response.json([]);
    if (requestUrl.includes("/deal_cases")) return new Response(JSON.stringify([{ id: dealId, user_id: "buyer-1", listing_url: listingUrl, stage: "negotiating", brief: { maxPriceRon: 1800 } }]), { status: 200 });
    if (requestUrl.includes("/whatsapp_messages")) return new Response(JSON.stringify([row]), { status: 200 });
    if (requestUrl.includes("/deal_send_attempts")) {
      if (init.method === "POST") return new Response(JSON.stringify([]), { status: 201 });
      return new Response(JSON.stringify([{ idempotency_key: idempotencyKey, deal_id: dealId, user_id: "buyer-1", seller_phone: sellerPhone, message: "Mulțumesc", status: "accepted", provider_message_id: "provider-1", delivery_status: "sent", history_saved: true }]), { status: 200 });
    }
    bridgeCalls++;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(new Request("https://libergent.test/api/whatsapp/send", {
    method: "POST", headers: { authorization: "Bearer buyer-token", "content-type": "application/json" },
    body: JSON.stringify({ dealId, idempotencyKey, conversationId: conversation.id, target: sellerPhone, message: "Mulțumesc", listing: { url: listingUrl, title: "Test OLX" } })
  }), { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "service-secret", OPENCLAW_BRIDGE_URL: "https://bridge.example", OPENCLAW_BRIDGE_TOKEN: "secret" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deduplicated, true);
  assert.equal(bridgeCalls, 0);
});

test("AI deal proposal requires a configured model and never contacts the seller", async (t) => {
  const originalFetch = globalThis.fetch;
  let externalCalls = 0;
  const dealId = "11111111-1111-4111-8111-111111111111";
  const listingUrl = "https://www.olx.ro/d/oferta/test.html";
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl.endsWith("/auth/v1/user")) return new Response(JSON.stringify({ id: "buyer-1", email: "buyer@example.test" }), { status: 200 });
    if (requestUrl.includes("/agent_entitlements")) return new Response(JSON.stringify([{ plan: "premium", status: "active" }]), { status: 200 });
    if (requestUrl.includes("/whatsapp_contact_stops")) return Response.json([]);
    if (requestUrl.includes("/deal_cases")) return new Response(JSON.stringify([{ id: dealId, user_id: "buyer-1", listing_url: listingUrl, listing_title: "Test", stage: "negotiating", brief: { maxPriceRon: 1800, openingOfferRon: 1500, questions: [] } }]), { status: 200 });
    if (requestUrl.includes("/whatsapp_messages")) return new Response(JSON.stringify([
      { message_id: "out", direction: "outbound", to_number: "+40722123456", text: "Salut", received_at: "2026-09-28T10:00:00Z", raw: { userId: "buyer-1", listing: { url: listingUrl } } },
      { message_id: "in", direction: "inbound", from_number: "+40722123456", text: "Ce preț oferiți?", received_at: "2026-09-28T10:01:00Z", raw: { userId: "buyer-1", listing: { url: listingUrl } } }
    ]), { status: 200 });
    externalCalls++;
    throw new Error(`Unexpected external call: ${requestUrl}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(new Request(`https://libergent.test/api/deals/${dealId}/suggest`, {
    method: "POST", headers: { authorization: "Bearer buyer-token" }
  }), { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "service-secret" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not configured/);
  assert.equal(externalCalls, 0);
});

test("posts WhatsApp messages to the configured OpenClaw bridge", async (t) => {
  const originalFetch = globalThis.fetch;
  let bridgeRequest;
  let storedMessage;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url, init) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") {
      return new Response(JSON.stringify({ id: "user-1", email: "buyer@example.test" }), { status: 200 });
    }
    if (requestUrl.includes("/agent_entitlements")) return Response.json([{ status: "active" }]);
    if (requestUrl.includes("/whatsapp_contact_stops")) return Response.json([]);
    if (requestUrl.includes("/deal_send_attempts")) return Response.json([JSON.parse(init.body)]);
    if (requestUrl.startsWith("https://supabase.example/rest/v1/whatsapp_messages")) {
      storedMessage = JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    bridgeRequest = { url: requestUrl, init };
    return new Response(JSON.stringify({ ok: true, messageId: "msg_123" }), { status: 200 });
  };

  const response = await worker.fetch(
    new Request("https://libergent.test/api/whatsapp/send", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer user-token" },
      body: JSON.stringify({ idempotencyKey: "22222222-2222-4222-8222-222222222222", target: "0722 123 456", message: "Salut", listing: { url: "https://www.olx.ro/d/oferta/test.html", title: "Test OLX" } })
    }),
    {
      OPENCLAW_BRIDGE_URL: "https://bridge.example/",
      OPENCLAW_BRIDGE_TOKEN: "secret",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SECRET_KEY: "service-secret"
    }
  );

  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.target, "+40722123456");
  assert.equal(payload.messageId, "msg_123");
  assert.equal(payload.deliveryStatus, "queued");
  assert.equal(storedMessage.raw.deliveryStatus, "queued");
  assert.match(payload.conversationId, /^wa_/);
  assert.equal(payload.historySaved, true);
  assert.equal(bridgeRequest.url, "https://bridge.example/whatsapp/send");
  assert.equal(bridgeRequest.init.redirect, "error");
  assert.ok(bridgeRequest.init.signal instanceof AbortSignal);
  assert.equal(bridgeRequest.init.headers.authorization, "Bearer secret");
  assert.equal(bridgeRequest.init.body, JSON.stringify({ target: "+40722123456", message: "Salut", idempotencyKey: "22222222-2222-4222-8222-222222222222" }));
  assert.equal(storedMessage.raw.userId, "user-1");
  assert.equal(storedMessage.raw.listing.title, "Test OLX");
});

test("requires the OpenClaw bridge token before sending WhatsApp messages", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => Response.json(String(url).includes("/agent_entitlements") ? [{ status: "active" }] : { id: "user-1" });
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = await worker.fetch(
    new Request("https://libergent.test/api/whatsapp/send", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer user-token" },
      body: JSON.stringify({ target: "+40722123456", message: "Salut" })
    }),
    {
      OPENCLAW_BRIDGE_URL: "https://bridge.example",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SECRET_KEY: "service-secret"
    }
  );

  const payload = await response.json();

  assert.equal(response.status, 503);
  assert.equal(payload.ok, false);
  assert.match(payload.error, /not configured/i);
});

test("returns only the authenticated account's seller conversations", async (t) => {
  const originalFetch = globalThis.fetch;
  let historyRequestUrl = "";
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    if (requestUrl === "https://supabase.example/auth/v1/user") {
      return new Response(JSON.stringify({ id: "user-1" }), { status: 200 });
    }
    historyRequestUrl = requestUrl;
    return new Response(JSON.stringify([
      { message_id: "mine", direction: "outbound", from_number: "agent", to_number: "+40722111111", text: "Salut", received_at: "2026-07-19T10:00:00Z", raw: { userId: "user-1", listing: { url: "https://example.test/mine", title: "Al meu" } } },
      { message_id: "theirs", direction: "outbound", from_number: "agent", to_number: "+40722222222", text: "Secret", received_at: "2026-07-19T10:01:00Z", raw: { userId: "user-2", listing: { url: "https://example.test/theirs", title: "Al altuia" } } }
    ]), { status: 200 });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = await worker.fetch(new Request("https://libergent.test/api/conversations", {
    headers: { authorization: "Bearer user-token" }
  }), {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_SECRET_KEY: "service-secret"
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.conversations.length, 1);
  assert.equal(payload.conversations[0].listingTitle, "Al meu");
  assert.doesNotMatch(JSON.stringify(payload), /Secret|Al altuia/);
  assert.equal(new URL(historyRequestUrl).searchParams.get("raw->>userId"), "eq.user-1");
});


test("resolves OLX listing phones through the OLX offer phone endpoint", async (t) => {
  const originalFetch = globalThis.fetch;
  const requestedUrls = [];

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "user-1" });
    requestedUrls.push(String(url));
    if (String(url).includes("/api/v1/offers/299484800/phones/")) {
      return new Response(JSON.stringify({ data: { phones: ["076 720 9070"] } }), { status: 200 });
    }
    return new Response(String.raw`window.__PRERENDERED_STATE__= "{\\"ad\\":{\\"ad\\":{\\"id\\":299484800,\\"title\\":\\"Kirby Air Riders Nintendo Switch 2 nou sigilat\\"}}}"; support +40201100020`, { status: 200 });
  };

  const listingUrl = "https://www.olx.ro/d/oferta/kirby-air-riders-nintendo-switch-2-nou-sigilat-IDkgBG0.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/contact?url=${encodeURIComponent(listingUrl)}`, {
      headers: { authorization: "Bearer user-token" }
    }),
    { SUPABASE_URL: "https://supabase.example", SUPABASE_ANON_KEY: "test-key" }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload.phones, ["+40767209070"]);
  assert.equal(payload.contactStatus, "phone_found");
  assert.equal(payload.marketplace, "olx.ro");
  assert.equal(payload.debug.offerId, "299484800");
  assert.equal(requestedUrls[1], "https://www.olx.ro/api/v1/offers/299484800/phones/");
});

test("resolves OLX listing phones when the ad JSON uses normal quotes and spacing", async (t) => {
  const originalFetch = globalThis.fetch;
  const requestedUrls = [];

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "user-1" });
    requestedUrls.push(String(url));
    if (String(url).includes("/api/v1/offers/421337/phones/")) {
      return new Response(JSON.stringify({ data: { phones: ["0744 555 666"] } }), { status: 200 });
    }
    return new Response(
      '<script>window.state = {"ad":{"id":421337, "title":"Aparat de cafea"}}</script>',
      { status: 200 }
    );
  };

  const listingUrl = "https://www.olx.ro/d/oferta/aparat-de-cafea-bialetti-new-venus-2-cani-IDkMfce.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/contact?url=${encodeURIComponent(listingUrl)}`, {
      headers: { authorization: "Bearer user-token" }
    }),
    { SUPABASE_URL: "https://supabase.example", SUPABASE_ANON_KEY: "test-key" }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload.phones, ["+40744555666"]);
  assert.equal(requestedUrls[1], "https://www.olx.ro/api/v1/offers/421337/phones/");
});

test("resolves OLX phones when the phone endpoint returns phone objects", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "user-1" });
    if (String(url).includes("/api/v1/offers/421338/phones/")) {
      return new Response(JSON.stringify({ data: { phones: [{ phoneNumber: "0755 111 222" }] } }), { status: 200 });
    }
    return new Response('<script>window.state = {"ad":{"id":421338,"title":"Aparat"}}</script>', { status: 200 });
  };

  const listingUrl = "https://www.olx.ro/d/oferta/aparat-IDtest.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/contact?url=${encodeURIComponent(listingUrl)}`, {
      headers: { authorization: "Bearer user-token" }
    }),
    { SUPABASE_URL: "https://supabase.example", SUPABASE_ANON_KEY: "test-key" }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload.phones, ["+40755111222"]);
});

test("falls back to OLX limited-phones when the regular endpoint is empty", async (t) => {
  const originalFetch = globalThis.fetch;
  const requestedUrls = [];
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url) => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "user-1" });
    const requestUrl = String(url);
    requestedUrls.push(requestUrl);
    if (requestUrl.includes("/limited-phones/")) {
      return new Response(JSON.stringify({ data: { phones: ["0733 444 555"] } }), { status: 200 });
    }
    if (requestUrl.includes("/phones/")) {
      return new Response(JSON.stringify({ data: { phones: [] } }), { status: 200 });
    }
    return new Response('<script>window.state = {"ad":{"id":421339,"title":"Aparat"}}</script>', { status: 200 });
  };

  const listingUrl = "https://www.olx.ro/d/oferta/espressor-IDkMeZT.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/contact?url=${encodeURIComponent(listingUrl)}`, {
      headers: { authorization: "Bearer user-token" }
    }),
    { SUPABASE_URL: "https://supabase.example", SUPABASE_ANON_KEY: "test-key" }
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload.phones, ["+40733444555"]);
  assert.deepEqual(payload.debug.attempts, [
    { endpoint: "phones", status: 200, phones: 0 },
    { endpoint: "limited-phones", status: 200, phones: 1 }
  ]);
  assert.equal(requestedUrls[1], "https://www.olx.ro/api/v1/offers/421339/phones/");
  assert.equal(requestedUrls[2], "https://www.olx.ro/api/v1/offers/421339/limited-phones/");
});

test("keeps OLX listing cookies when requesting the seller phone", async (t) => {
  const originalFetch = globalThis.fetch;
  let phoneRequest;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url, init = {}) => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "user-1" });
    if (String(url).includes("/api/v1/offers/421340/phones/")) {
      phoneRequest = init;
      return new Response(JSON.stringify({ data: { phones: ["0722 333 444"] } }), { status: 200 });
    }
    return new Response('<script>window.state = {"ad":{"id":421340,"title":"Aparat"}}</script>', {
      status: 200,
      headers: { "set-cookie": "device_id=public-session; Path=/; Secure; HttpOnly" }
    });
  };

  const listingUrl = "https://www.olx.ro/d/oferta/espressor-IDcookie.html";
  const response = await worker.fetch(
    new Request(`https://libergent.test/api/marketplace/contact?url=${encodeURIComponent(listingUrl)}`, {
      headers: { authorization: "Bearer user-token" }
    }),
    { SUPABASE_URL: "https://supabase.example", SUPABASE_ANON_KEY: "test-key" }
  );
  const payload = await response.json();

  assert.deepEqual(payload.phones, ["+40722333444"]);
  assert.equal(payload.debug.cookieReceived, true);
  assert.equal(phoneRequest.headers.cookie, "device_id=public-session");
  assert.equal(phoneRequest.headers["x-requested-with"], "XMLHttpRequest");
});

test("does not report bridge application failures as successful delivery", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let writes = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url).endsWith("/auth/v1/user")) return Response.json({ id: "buyer" });
    if (String(url).includes("/agent_entitlements")) return Response.json([{ status: "active" }]);
    if (String(url).includes("/whatsapp_contact_stops")) return Response.json([]);
    if (String(url).includes("/deal_send_attempts")) return Response.json([JSON.parse(init.body)]);
    if (String(url).includes("/rest/")) writes++;
    return Response.json({ ok: true, result: { ok: false, error: "delivery rejected" } });
  };
  const response = await worker.fetch(new Request("https://libergent.test/api/whatsapp/send", {
    method: "POST", headers: { authorization: "Bearer token", "content-type": "application/json" },
    body: JSON.stringify({ idempotencyKey: "22222222-2222-4222-8222-222222222222", target: "+40722000000", message: "test" })
  }), { SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "test", OPENCLAW_BRIDGE_URL: "https://bridge.example", OPENCLAW_BRIDGE_TOKEN: "test" });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).ok, false);
  assert.equal(writes, 0);
});

test("explicit refresh bypasses and replaces search cache for both tiers without bypassing Premium auth", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  const originalEnv = { ...process.env };
  t.after(() => {
    globalThis.fetch = originalFetch;
    globalThis.caches = originalCaches;
    for (const name of Object.keys(process.env)) if (!(name in originalEnv)) delete process.env[name];
    Object.assign(process.env, originalEnv);
  });
  const entries = new Map();
  const writes = [];
  globalThis.caches = { default: {
    match: async request => entries.get(request.url)?.clone(),
    put: async (request, response) => { entries.set(request.url, response.clone()); }
  } };
  globalThis.fetch = async url => {
    if (String(url) === "https://supabase.example/auth/v1/user") return Response.json({ id: "premium-buyer", email: "premium@example.test" });
    if (String(url).startsWith("https://supabase.example/")) return Response.json([]);
    throw new Error(`Unexpected network request: ${url}`);
  };
  const env = { LIBERGENT_MOCK_SEARCH: "1", SUPABASE_URL: "https://supabase.example", SUPABASE_SECRET_KEY: "secret", LIBERGENT_PREMIUM_EMAILS: "premium@example.test", BROWSER: {} };
  const run = async (tier, refresh = false, authorized = true) => {
    const response = await worker.fetch(new Request(`https://libergent.test/api/search/${tier}?q=iphone&site=all&limit=5${refresh ? "&refresh=1" : ""}`, { headers: authorized ? { authorization: "Bearer token" } : {} }), env, { waitUntil: promise => writes.push(promise) });
    await Promise.all(writes);
    return { status: response.status, payload: await response.json() };
  };
  for (const tier of ["free", "premium"]) {
    assert.equal((await run(tier)).payload.summary.cacheHit, false);
    assert.equal((await run(tier)).payload.summary.cacheHit, true);
    const refreshed = await run(tier, true);
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.payload.summary.cacheHit, false);
    const reused = await run(tier);
    assert.equal(reused.payload.summary.cacheHit, true);
    assert.equal(reused.payload.summary.searchedAt, refreshed.payload.summary.searchedAt);
    assert.deepEqual(reused.payload.results, refreshed.payload.results);
  }
  assert.equal((await run("premium", true, false)).status, 401);
});

test("free JEV selects once per snapshot and configuration changes bypass cached decisions", async (t) => {
  const originalCaches = globalThis.caches;
  const originalFetch = globalThis.fetch;
  const originalMock = process.env.LIBERGENT_MOCK_SEARCH;
  const originalInfo = console.info;
  const logs = [];
  console.info = (line) => logs.push(JSON.parse(line));
  t.after(() => {
    globalThis.caches = originalCaches;
    globalThis.fetch = originalFetch;
    console.info = originalInfo;
    if (originalMock === undefined) delete process.env.LIBERGENT_MOCK_SEARCH;
    else process.env.LIBERGENT_MOCK_SEARCH = originalMock;
  });
  const entries = new Map();
  globalThis.caches = { default: {
    match: async request => entries.get(request.url)?.clone(),
    put: async (request, response) => { entries.set(request.url, response.clone()); }
  } };
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.typesafe.ai/v1/systemone");
    calls++;
    const { questions } = JSON.parse(options.body);
    return Response.json({ answers: Object.fromEntries(Object.entries(questions).map(([key, question]) =>
      [key, { type: "choice", choice: Object.keys(question.criteria)[0], confidence: 0.9 }])), usage: { input_tokens: 1500 } });
  };
  const search = async (suffix = "", overrides = {}, path = "free") => {
    const writes = [];
    const response = await worker.fetch(new Request(`https://libergent.test/api/search${path ? `/${path}` : ""}?q=iphone&site=all${suffix}`),
      { LIBERGENT_MOCK_SEARCH: "1", JEV_API_KEY: "test", FREE_JEV_ENABLED: "1", ...overrides },
      { waitUntil: operation => writes.push(operation) });
    await Promise.all(writes);
    assert.equal(response.status, 200);
    return response.json();
  };
  const first = await search();
  assert.equal(first.summary.jevDecision.status, "selected");
  assert.equal(calls, 1);
  const repeated = await search();
  assert.equal(repeated.summary.cacheHit, true);
  assert.deepEqual(repeated.summary.jevDecision, first.summary.jevDecision);
  assert.equal(calls, 1);
  assert.equal((await search("", { FREE_JEV_ENABLED: "0" })).summary.jevDecision.status, "disabled");
  assert.equal(calls, 1);
  await search("&refresh=1");
  assert.equal(calls, 2);
  await search("", { FREE_JEV_MODEL: "different-model" });
  assert.equal(calls, 3);
  const alias = await search("&refresh=1", {}, "");
  assert.equal(alias.summary.jevDecision.status, "selected");
  assert.equal(calls, 4);
  assert.equal(logs.filter(log => log.event === "jev_usage").length, calls);
});

test("homepage history retries a transient database failure and returns only five distinct public queries", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.method, "GET");
    assert.equal(new URL(url).searchParams.get("limit"), "100");
    if (++calls === 1) return new Response(null, { status: 503 });
    return Response.json(["Laptop", "laptop", "", "iPhone", "ceas", "mouse", "monitor", "tablet"].map(query => ({
      query, best_offer: { title: "Test", price: 99 }
    })));
  });
  const result = await worker.fetch(new Request("https://libergent.test/api/history?view=recent"), {
    SUPABASE_URL: "https://history.example.test", SUPABASE_SECRET_KEY: "fixture"
  });
  assert.equal(result.status, 200);
  assert.equal(calls, 2);
  assert.deepEqual(await result.json(), {recentSearches: ["Laptop", "iPhone", "ceas", "mouse", "monitor"].map(query => ({ query }))});
});

test("history reports failure instead of a successful empty database response", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return new Response("private details", { status: 403 }); });
  const result = await worker.fetch(new Request("https://libergent.test/api/history"), {
    SUPABASE_URL: "https://history.example.test", SUPABASE_SECRET_KEY: "fixture"
  });
  assert.equal(result.status, 503);
  assert.equal(calls, 1);
  assert.doesNotMatch(await result.text(), /private details/);
});
