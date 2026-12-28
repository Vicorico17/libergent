import test from "node:test";
import assert from "node:assert/strict";
import { buildPriceInsights, dailyPriceRows, dedupeOffers, productKey, sameProduct } from "./price-intelligence.js";

const now = new Date("2026-12-28T15:00:00Z");
const phone = { title: "Apple iPhone 15 Pro 128GB", site: "olx.ro", sourceType: "classifieds", condition: "Folosit", priceRon: 1950, url: "https://olx.ro/item1" };
const newPhone = { ...phone, site: "emag.ro", sourceType: "retailer", condition: "Nou", priceRon: 3499, url: "https://www.emag.ro/phone" };

test("price matching checks standard GTIN checksum, MPN owner and phone configuration", () => {
  const gtinItem = { title: "Coffee maker", gtin: "4006381333931" };
  assert.equal(productKey(gtinItem), "gtin:04006381333931");
  assert.equal(productKey({ ...gtinItem, gtin: "4006381333932" }), null);
  assert.ok(sameProduct(gtinItem, { title: "Espressor automat", ean: "04006381333931" }));
  assert.ok(!sameProduct({ ...phone, gtin: gtinItem.gtin }, { ...newPhone, gtin: "5901234123457" }));
  assert.ok(sameProduct({ ...phone, brand: "Apple", mpn: "MX-1234" }, { ...newPhone, brand: "APPLE", mpn: "MX-1234" }));
  assert.ok(!sameProduct({ ...phone, variant: "blue" }, { ...newPhone, variant: "red" }));
  assert.ok(sameProduct(phone, { ...newPhone, gtin: gtinItem.gtin }));
  for (const title of ["iPhone 15 Pro", "iPhone 15 Pro Max 128GB", "iPhone 15 Pro 256GB", "Husa iPhone 15 Pro 128GB"]) {
    assert.ok(!sameProduct(phone, { ...newPhone, title }), title);
  }
});

test("merchant syndication collapses without merging individual listings", () => {
  const syndicated = { ...newPhone, site: "compari.ro", merchant: "www.emag.ro", url: "https://compari.ro/item", sourceType: "price_aggregator" };
  const second = { ...phone, url: "https://olx.ro/item2" };
  assert.deepEqual(dedupeOffers([syndicated, newPhone, phone, { ...phone, url: phone.url + "?utm_campaign=c" }, second]), [newPhone, phone, second]);
});

test("price insights separate conditions, reject risky and unavailable records, preserve unknown shipping", () => {
  const items = [phone, newPhone, { ...phone, url: "https://olx.ro/item3", priceRon: 2750 },
    { ...newPhone, priceRon: 2699, condition: "Recondiționat", url: "https://flip.ro/item" },
    { ...newPhone, priceRon: 1, availability: "out_of_stock" }, { ...newPhone, priceRon: 1, riskFlags: [{ severity: "bad" }] },
    { ...newPhone, priceRon: 1, condition: "Resigilat" }, { ...newPhone, priceRon: 1, title: "iPhone 15 Pro 256GB" }];
  const insights = buildPriceInsights(phone, items);
  assert.equal(insights.used.count, 2);
  assert.equal(insights.used.averageRon, 2350);
  assert.equal(insights.savingsRon, 1549);
  assert.equal(insights.savingsPct, 44);
  assert.equal(insights.belowUsedAveragePct, 17);
  assert.equal(insights.refurbished.lowestRon, 2699);
  assert.equal(insights.retail.shippingRon, null);
  assert.equal(buildPriceInsights(phone, [phone]).savingsPct, null);
});

test("historical lows only use matching, prior, real UTC days within the rolling window", () => {
  const rows = dailyPriceRows([phone, newPhone, { ...newPhone, priceRon: 3580, site: "altex.ro", url: "https://altex.ro/p" }], now);
  const key = productKey(phone);
  assert.deepEqual(rows, [{ productKey: key, date: "2026-12-28", retailRon: 3499 }]);
  const point = (date, retailRon, productKey = key) => ({ date, retailRon, productKey });
  const history = buildPriceInsights(phone, [phone, newPhone], [
    ...rows, point("2026-12-26", 3300), point("2026-12-26", 3299), point("2026-11-31", 1),
    point("2026-12-29", 1), point("2026-12-24", 1, "other"), point("2025-12-21", 1), point("2026-12-27", 0)
  ], now).history;
  assert.equal(history.lowestRon, 3299);
  assert.equal(history.days, 1);
  assert.equal(history.lowestDate, "2026-12-26");
});

test("merchant aliases deduplicate title-only listings and feed cards without merging distinct GTINs", () => {
  const feed = { ...newPhone, merchant: "emag.ro", gtin: "4006381333931", fetchedAt: now.toISOString() };
  const comparison = { ...newPhone, sourceType: "price_aggregator", site: "compari.ro", merchant: "eMAG",
    url: "https://compari.ro/item", sourceAgeLabel: "acum 1 zi" };
  assert.deepEqual(dedupeOffers([comparison, feed]), [feed]);
  assert.deepEqual(dedupeOffers([feed, comparison]), [feed]);
  assert.equal(dedupeOffers([feed, { ...feed, gtin: "5901234123457", url: "https://emag.ro/phone2" }]).length, 2);
  assert.equal(buildPriceInsights(phone, [feed, comparison]).retail.count, 1);
  assert.equal(buildPriceInsights(phone, [comparison]).retail.sourceAgeLabel, "acum 1 zi");
});

test("daily snapshots link exact feeds with phone configurations and reject relative ages and unit prices", () => {
  const feed = { ...newPhone, gtin: "4006381333931", fetchedAt: "2026-12-27T09:30:00Z" };
  const rows = dailyPriceRows([feed, { ...feed, priceRon: 1, sourceAgeLabel: "acum 1 zi" },
    { ...feed, priceRon: 2, priceUnit: "kg" }, { ...feed, priceRon: 3500, fetchedAt: now.toISOString() }], now);
  assert.equal(rows.length, 4);
  assert.equal(buildPriceInsights(phone, [phone], rows, now).history.lowestRon, 3499);
  assert.equal(buildPriceInsights(feed, [feed], rows, now).history.lowestRon, 3499);
  assert.equal(buildPriceInsights({ ...feed, gtin: "5901234123457" }, [], rows, now).history.days, 0);
});

test("known delivered minimum can differ from the lowest sticker price", () => {
  const cheaper = {...newPhone, priceRon: 3500, shippingRon: 0, site:"other.ro", url:"https://other.ro/p"};
  const third = {...newPhone, priceRon: 3490, shippingRon: 55, site:"third.ro", url:"https://third.ro/p"};
  const retail = buildPriceInsights(phone,[newPhone,cheaper,third]).retail;
  assert.equal(retail.lowestRon,3490);
  assert.deepEqual(retail.delivered,{count:2,totalRon:3500,url:cheaper.url,site:"other.ro"});
  assert.equal(buildPriceInsights(phone,[newPhone]).retail.delivered,null);
});
