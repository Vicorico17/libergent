import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { openCatalog } from "./catalog-local.js";
import { publishFeed, catalogResults, enrichPrices, scheduledCatalog } from "./catalog-store.js";
import { runCatalog } from "../scripts/catalog.js";

const config = { merchant: "shop.example" };
const now = new Date("2026-12-28T15:00:00Z");
const plus = ms => new Date(+now + ms);
const day = 86_400_000;
const csv = price => "title,url,price,availability,condition,gtin,sku,affiliate_url\n" +
  "Apple iPhone 15 128GB,https://shop.example/phone," + price +
  ",in_stock,new,4006381333931,AB-12,https://event.2performant.ro/events/private";

function memory(t) {
  const db = openCatalog(":memory:");
  t.after(() => db.close());
  return db;
}

test("D1-style bind is immutable, batch preserves order and errors roll back the entire transaction", async t => {
  const db = memory(t);
  const statement = db.prepare("SELECT ? AS value");
  const a = statement.bind(1);
  const b = statement.bind(2);
  assert.equal(await a.first("value"), 1);
  assert.deepEqual(await b.first(), { value: 2 });
  const batch = await db.batch([a, b]);
  assert.deepEqual(batch.map(response => response.results), [[{ value: 1 }], [{ value: 2 }]]);
  const add = db.prepare("INSERT INTO retail_history VALUES('item','2026-12-28',?)");
  await assert.rejects(db.batch([add.bind(15), add.bind(-1)]));
  assert.equal(await db.prepare("SELECT * FROM retail_history").first(), null);
  await add.bind(20).run();
  assert.deepEqual((await db.prepare("SELECT retailRon FROM retail_history").all()).results, [{ retailRon: 20 }]);
  await assert.rejects(db.batch([memory(t).prepare("SELECT 1")]), /different catalog/);
});

test("CSV and XML imports survive close and reopen, indexed by name, GTIN and SKU", async () => {
  const directory = mkdtempSync(join(tmpdir(), "libergent-catalog-"));
  const filename = join(directory, "nested", "catalog.sqlite");
  const fixture = name => fileURLToPath(new URL("./feeds/" + name, import.meta.url));
  try {
    const writer = openCatalog(filename);
    try {
      await runCatalog(writer, ["import", config.merchant, fixture("2performant.csv"), "2performant"]);
      await runCatalog(writer, ["import", config.merchant, fixture("profitshare.xml"), "profitshare"]);
    } finally { writer.close(); }
    const reader = openCatalog(filename);
    try {
      assert.equal((await runCatalog(reader, ["status"])).feeds.length, 2);
      assert.equal((await runCatalog(reader, ["search", "Laptop", "Demo"]))[0].items[0].priceRon, 2499.95);
      assert.equal((await catalogResults(reader, "PC100"))[0].items[0].availability, "in_stock");
      const [phones] = await catalogResults(reader, "4006381333931");
      assert.equal(phones.items[0].priceRon, 1199.9);
      assert.ok(!("affiliateUrl" in phones.items[0]));
      assert.deepEqual(await catalogResults(reader, "' OR 1=1 --"), []);
    } finally { reader.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("failed, older and racing snapshots leave a complete version and only fresh offers are served", async t => {
  const db = memory(t);
  await publishFeed(db, csv(3000), config, now);
  await assert.rejects(publishFeed(db, csv(0), config, plus(100)), /Insufficient/);
  await assert.rejects(publishFeed(db, csv(2000), config, plus(-1)), /already refreshed/);
  const [result] = await catalogResults(db, "AB-12", 10, plus(101));
  assert.equal(result.items[0].priceRon, 3000);
  const outcome = await Promise.allSettled([2800, 2700].map(price => publishFeed(db, csv(price), config, plus(200))));
  assert.equal(outcome.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(await db.prepare("SELECT count(*) AS n FROM catalog").first("n"), 1);
  assert.deepEqual(await catalogResults(db, "iphone", 10, plus(-1)), []);
  assert.deepEqual(await catalogResults(db, "iphone", 10, plus(day + 201)), []);
});

test("in-stock daily minima survive replacement, show up in D1 batch reads, and expire after 90 days", async t => {
  const db = memory(t);
  await publishFeed(db, csv(2600), config, now);
  await publishFeed(db, csv(2900), config, plus(1));
  await publishFeed(db, csv(2700), config, plus(day));
  const results = await catalogResults(db, "iphone 15", 10, plus(day));
  const payload = { results, summary: { bestOffer: results[0].items[0] } };
  await enrichPrices(payload, db, plus(day));
  const insights = payload.summary.dealInsights;
  assert.equal(insights.retail.lowestRon, 2700);
  assert.deepEqual(insights.history.series, [{ date: "2026-12-28", retailRon: 2600 }]);
  await scheduledCatalog({ RETAIL_DB: db }, new Date("2027-04-15T00:00:00Z"));
  assert.equal((await runCatalog(db, ["status"])).historyRows, 0);
});

test("sync isolates failed downloads and never prints credentials or affiliate URLs", async t => {
  const db = memory(t);
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.redirect, "error");
    if (url.pathname === "/failed") throw new Error("private download token");
    return new Response(csv(2450));
  });
  const env = { LIBERGENT_FEEDS: JSON.stringify(["failed", "ok"].map(id => ({
    ...config, id, provider: "2performant", url: "https://download.example/" + id + "?token=private",
  }))) };
  const sync = await runCatalog(db, ["sync"], env);
  assert.deepEqual(sync.results.map(row => row.ok), [false, true]);
  assert.equal(sync.ok, false);
  const results = await runCatalog(db, ["search", "iphone", "15"]);
  assert.equal(results[0].items[0].priceRon, 2450);
  assert.doesNotMatch(JSON.stringify([sync, results, await runCatalog(db, ["status"])]), /private|download\.example|affiliateUrl/);
});

import { aggregateMarketplaceResults } from "./aggregate.js";

test("exact catalog IDs survive ranking without changing the displayed product title", async t => {
  const db = memory(t);
  await publishFeed(db, csv(2000), config, now);
  for (const q of ["4006381333931", "AB-12", "iphone 15 128 gb"]) {
    const payload = aggregateMarketplaceResults(await catalogResults(db, q, 30, now));
    assert.equal(payload.summary.rankedOffers[0]?.title, "Apple iPhone 15 128GB", q);
  }
});

test("one merchant syndicated through two feeds is counted once, a competing seller is retained", async t => {
  const db = memory(t);
  await publishFeed(db, csv(2000), config, now);
  await publishFeed(db, csv(2000), { ...config, id: "another" }, now);
  await publishFeed(db, csv(2200).replace("shop.example", "other.example"), { merchant:"other.example" }, now);
  const payload = aggregateMarketplaceResults(await catalogResults(db, "iphone 15", 10, now));
  await enrichPrices(payload, db, now);
  assert.equal(payload.summary.rankedOffers.length, 2);
  assert.equal(payload.summary.dealInsights.retail.count, 2);
  assert.equal(payload.summary.dealInsights.retail.averageRon, 2100);
});

test("free Worker includes catalog on broad search, isolates site searches and hides credentials", async t => {
  const { default: worker } = await import("./worker.js");
  const db = memory(t);
  const original = { ...process.env };
  t.after(() => {
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
  });
  t.mock.method(globalThis, "fetch", async () => new Response("<html>No matching products</html>"));
  const current = new Date();
  await publishFeed(db, csv(2700), config, new Date(+current - day));
  await publishFeed(db, csv(2200), config, current);
  const search = async site => {
    const response = await worker.fetch(new Request("https://libergent.test/api/search/free?q=iphone+15&refresh=1&site=" + site),
      { RETAIL_DB: db, LIBERGENT_MOCK_SEARCH: "0" }, { waitUntil: () => {} });
    assert.equal(response.status, 200);
    return response.json();
  };
  const all = await search("all");
  assert.equal(all.summary.dealInsights?.retail?.lowestRon, 2200);
  assert.equal(all.summary.dealInsights?.history?.lowestRon, 2700);
  assert.ok(all.results.some(r => r.provider === "feed" && r.site === "shop.example"));
  assert.doesNotMatch(JSON.stringify(all), /affiliateUrl|events\/private/);
  const olx = await search("olx.ro");
  assert.ok(!olx.results.some(r => r.provider === "feed"));
});

test("a matching URL from the same store keeps the actual winning row", () => {
  const item = { title:"Apple iPhone 15 128GB", condition:"Nou", sourceType:"retailer", url:"https://shop.example/phone" };
  const make = (provider, price) => ({ site:"shop.example", query:"iphone 15", provider, ok:true, items:[{...item, price}] });
  const result = aggregateMarketplaceResults([make("direct", "2400 lei"), make("feed", "2100 lei")]);
  assert.equal(result.summary.duplicateListings, 1);
  assert.equal(result.summary.rankedOffers[0].priceRon, 2100);
  assert.equal(result.results.find(r => r.provider === "direct").lowest, null);
});

test("licensed comparisons require approved in-stock links and expire from the seller observation", async t => {
  const db = memory(t);
  const publisher = { merchant:"comparison.example", merchants:["a.example","b.example"] };
  const header = "title,url,price,currency,availability,observed_at,shipping_ron";
  const row = (shop,age,amount=1500) => ["Apple iPhone 15 128GB","https://"+shop+".example/phone",amount,"RON","in_stock",plus(-age).toISOString(),15].join(",");
  const input = [header,row("a",day-1000),row("b",0),row("b",2000,1100),row("other",0),row("a",day+1),
    row("a",-100),row("a",0).replace("in_stock","out_of_stock"),row("a",0).replace("RON","EUR")].join("\n");
  const stats = await publishFeed(db,input,publisher,now);
  assert.equal(stats.accepted,2);
  assert.equal(stats.rejected,5);
  const results = await catalogResults(db,"iphone 15",10,now);
  assert.deepEqual(results.map(r=>r.site).sort(),["a.example","b.example"]);
  assert.ok(results.every(r=>r.items[0].comparisonSource===publisher.merchant && r.items[0].priceRon===1500));
  await assert.rejects(publishFeed(db,input,{...publisher,merchants:[]},plus(1)));
  assert.deepEqual((await catalogResults(db,"iphone 15",10,plus(2000))).map(r=>r.site),["b.example"]);
});
