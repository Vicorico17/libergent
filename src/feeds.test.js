import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseProductFeed, normalizeMerchantDomain, MAX_FEED_BYTES } from "./feeds.js";

function fixture(name, provider) {
  const text = readFileSync(new URL("./feeds/" + name, import.meta.url), "utf8");
  return parseProductFeed(text, { provider, merchant: "shop.example", fetchedAt: "2026-03-01T10:00:00Z" });
}

test("2Performant uses direct links, current price, preserved GTIN and explicit activation", () => {
  const result = fixture("2performant.csv", "2Performant");
  assert.equal(result.totalRows, 2);
  assert.equal(result.rejected, 1);
  assert.equal(result.items.length, 1);
  const [item] = result.items;
  assert.equal(item.title, "Telefon Demo, 128 GB");
  assert.equal(item.priceRon, 1199.9);
  assert.equal(item.fetchedAt, "2026-03-01T10:00:00.000Z");
  assert.equal(item.url, "https://shop.example/phone/128");
  assert.equal(item.affiliateUrl, "https://event.2performant.ro/events/demo");
  assert.equal(item.gtin, "4006381333931");
  assert.equal(item.availability, "unknown");
  assert.equal(item.shippingRon, null);
});

test("Profitshare fields preserve VAT-inclusive price, model, CDATA and delivery", () => {
  const [item] = fixture("profitshare.xml", "profitshare").items;
  assert.equal(item.model, "PC100");
  assert.equal(item.priceRon, 2499.95);
  assert.equal(item.title, 'Laptop Demo 14" 16 GB');
  assert.equal(item.url, "https://shop.example/pc?model=100&size=14");
  assert.equal(item.shippingRon, 0);
  assert.equal(item.availability, "in_stock");
});

test("Awin headers preserve the merchant deep link and leading-zero SKU", () => {
  const [item] = parseProductFeed("product_name|merchant_deep_link|search_price|delivery_cost|merchant_product_id|aw_deep_link\nDemo|https://shop.example/p|1,009.95|20|00010|https://www.awin1.com/demo",
    { provider: "awin" }).items;
  assert.equal(item.priceRon, 1009.95);
  assert.equal(item.shippingRon, 20);
  assert.equal(item.sku, "00010");
  assert.equal(item.site, "shop.example");
});

test("Admitad-style XML offers require available stock and RON", () => {
  const xml = '<offer id="D1" available="true"><name>Demo</name><url>https://shop.example/d</url><price>549</price><currencyId>RON</currencyId><vendorCode>A1</vendorCode></offer>';
  const result = parseProductFeed("<offers>" + xml + xml.replace("true", "false") + xml.replace("RON", "USD") + "</offers>", { provider: "admitad" });
  assert.equal(result.rejected, 2);
  assert.equal(result.items[0].mpn, "A1");
  assert.equal(result.items[0].sku, "D1");
});

test("CSV handles multiline quotes, accents, BOM and explicit headerless feeds", () => {
  const result = parseProductFeed('\ufeffNume produs;Preț;Link produs;Culoare;Stare\r\n"Monitor ""Demo""\r\n144 Hz";"1 099,50 lei";https://store.example/p;verde;refurbished');
  assert.equal(result.items[0].title, 'Monitor "Demo" 144 Hz');
  assert.equal(result.items[0].variant, "verde");
  assert.equal(result.items[0].priceRon, 1099.5);
  assert.equal(result.items[0].condition, "Recondiționat");
  assert.equal(parseProductFeed("Phone\t1799\thttps://shop.example/p", { columns: ["title", "price", "url"] }).items.length, 1);
});

test("a shipping price is never taken as the retail price", () => {
  const xml = '<rss><channel><item><title>X &amp; Y</title><link>https://shop.example/p</link><g:shipping><g:price>10 RON</g:price></g:shipping><g:price>150 RON</g:price><g:sale_price>125 RON</g:sale_price></item></channel></rss>';
  const [item] = parseProductFeed(xml).items;
  assert.equal(item.title, "X & Y");
  assert.equal(item.priceRon, 125);
  assert.equal(item.shippingRon, 10);
  assert.equal(parseProductFeed(xml.replace("<g:price>150 RON</g:price><g:sale_price>125 RON</g:sale_price>", "")).items.length, 0);
});

test("reject ambiguous or missing payable amounts and unavailable inventory", () => {
  const values = ["-19", "0", "19 EUR", "100-150", "10 lei/lună", "1.23.45", "1e2", ""];
  const rows = values.map(v => "Demo;" + v + ";https://shop.example/offer;in_stock");
  for (const stock of ["out of stock", "stoc epuizat", "preorder", "0", "nu"]) rows.push("Demo;9;https://shop.example/offer;" + stock);
  const result = parseProductFeed("title;price;url;availability\n" + rows.join("\n"));
  assert.equal(result.rejected, rows.length);
  assert.equal(result.items.length, 0);
});

test("product links are merchant-scoped, outbound links and metadata sanitized", () => {
  const bad = ["https://shop.example.fake.org/p", "http://shop.example/p", "https://one@shop.example/p", "https://shop.example:444/p",
    "https://127.0.0.1/p", "https://[::1]/p", "javascript:alert(1)", "file:///p", "https://localhost/p"];
  const result = parseProductFeed("title,price,url\n" + bad.map(url => "Title,10," + url).join("\n"), { merchant: "https://www.shop.example/" });
  assert.equal(result.rejected, bad.length);
  assert.equal(normalizeMerchantDomain("https://127.1"), "");
  const [item] = parseProductFeed("title,price,url,image,gtin,affiliate_url\nTitle,10,https://shop.example/p,javascript:test,4006381333932,https://bad.example/p").items;
  assert.equal(item.gtin, "");
  assert.equal(item.affiliateUrl, "");
  assert.equal(item.imageUrl, "");
});

test("deduplicate exact store offers, keep variants and other merchants", () => {
  const csv = "name|url|price|variant\nSpeaker|https://shop.example/a|180|Blue\nSpeaker|https://shop.example/a?utm_source=ads|150|Blue\nSpeaker|https://shop.example/a|190|Red\nSpeaker|https://other.example/a|129|Blue";
  const result = parseProductFeed(csv);
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.items.map(item => item.priceRon), [150, 190, 129]);
  const limited = parseProductFeed(csv, { limit: 2 });
  assert.equal(limited.truncated, true);
  assert.equal(limited.totalRows, 2);
});

test("reject externally resolved XML, malicious expansion, broken data and oversized input", () => {
  for (const text of ['<!DOCTYPE x [<!ENTITY x SYSTEM "file:///private">]><x/>', "<x>&custom;</x>", "<x><item></x>",
    "<x>".repeat(33), "name,price,url\n\"bad", "name,price,Price,url", "x".repeat(MAX_FEED_BYTES + 1)]) {
    assert.throws(() => parseProductFeed(text));
  }
  assert.throws(() => parseProductFeed("name,price,url", { limit: Infinity }));
  assert.throws(() => parseProductFeed("name,price,url", { provider: "other" }));
});
