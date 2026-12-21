import test from "node:test";
import assert from "node:assert/strict";
import { runSearch } from "./search.js";
import { SITES } from "./sites.js";
import { aggregateMarketplaceResults } from "./aggregate.js";

const carSearch = (options = {}) => runSearch({
  query: "Toyota Corolla", site: SITES["autovit.ro"], provider: "direct", maxPages: 1, ...options
});

test("Autovit retains parser evidence without resurrecting unrelated vehicles", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(
    '<article><a href="/autoturisme/anunt/a.html"><h2>BMW X5</h2></a>35000 EUR</article>'
  ));
  const page = await carSearch();
  assert.equal(page.rawItemCount, 1);
  assert.deepEqual(page.items, []);
  assert.equal(aggregateMarketplaceResults([{ ...page, ok: true }]).bestOffer, null);
});

test("a direct page timeout never starts another header attempt", async t => {
  let deadlines = 0;
  const controller = new AbortController();
  const original = AbortSignal.timeout;
  t.mock.method(AbortSignal, "timeout", ms => {
    if (ms !== 1234) return original(ms);
    deadlines++;
    return controller.signal;
  });
  t.mock.method(globalThis, "fetch", async () => {
    controller.abort(new DOMException("timed out", "TimeoutError"));
    return new Response("late response");
  });
  await assert.rejects(carSearch({ site: { ...SITES["autovit.ro"], timeoutMs: 1234 } }), { name: "TimeoutError" });
  assert.equal(deadlines, 1);
});

test("per-site recommendations obey price ceilings while retaining comparison samples", () => {
  const sources = [1900, 2700].map((price, i) => ({
    ok: true, site: ["olx.ro", "publi24.ro"][i], query: "iphone 15",
    items: [{ title: "Apple iPhone 15 128GB", price: price + " lei", condition: "utilizat", url: "https://example.org/" + i }]
  }));
  const { results, bestOffer } = aggregateMarketplaceResults(sources, { maxPriceRon: 2000 });
  assert.equal(bestOffer.priceRon, 1900);
  assert.equal(results[0].bestOffer.url, bestOffer.url);
  assert.equal(results[1].bestOffer, null);
  assert.equal(results[1].items[0].priceRon, 2700);
});

test("direct provider pagination ignores replacement parts when filling the target", async t => {
  let pages = 0;
  t.mock.method(globalThis, "fetch", async () => {
    const title = ++pages === 1 ? "Corzi chitară electrică" : "Chitară electrică cu corzi incluse";
    return new Response('<div data-cy="l-card" data-testid="l-card"><a href="/d/oferta/rock-ID' + pages +
      '.html"><h4>' + title + '</h4></a><p data-testid="ad-price">750 lei</p></div>' + (pages === 1 ? '<a rel="next" href="?page=2">Next</a>' : ""));
  });
  const result = await runSearch({ query: "chitară electrică", provider: "direct",
    site: { ...SITES["olx.ro"], maxPages: 2, pageSize: 1 }, maxPages: 2, limit: 1 });
  assert.equal(pages, 2);
  assert.equal(result.eligibleItemCount, 1);
  assert.match(result.items[0].title, /^Chitară/);
});

test("model identity uses explicit title evidence and respects broad product queries", () => {
  const best = (query, title) => aggregateMarketplaceResults([{ ok: true, site: "olx.ro", query,
    items: [{ title, description: "Comparabil cu Pixel 7 Pro", price: "2200 lei", url: "https://olx.ro/x" }]
  }]).bestOffer;
  assert.equal(best("Pixel 7", "Google Pixel 7 Pro"), null);
  assert.ok(best("Pixel 7", "Google Pixel 7"));
  assert.equal(best("RTX 4070 Ti", "Nvidia RTX 4070"), null);
  assert.ok(best("RTX 4070 Ti", "Nvidia RTX4070Ti"));
  assert.ok(best("MacBook", "Apple MacBook Pro M1"));
  assert.equal(best("MacBook Air", "Apple MacBook Pro M1"), null);
  assert.equal(best("chitară electrică", "Set de corzi chitară electrică"), null);
  assert.ok(best("corzi chitară electrică", "Corzi chitară electrică"));
});
