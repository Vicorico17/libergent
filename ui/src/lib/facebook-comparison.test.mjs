import { test } from "node:test";
import assert from "node:assert/strict";
import { marketplaceItem, marketplaceSearch, museShoppingPrompt, parseManualPrice } from "./facebook-comparison.ts";

test("Muse prompt quotes the query and limits the requested output to public listing facts", () => {
  const query = 'Sony "Alpha"\nA7 IV';
  const prompt = museShoppingPrompt(query);
  assert.equal(prompt.split("\n")[1], JSON.stringify(query));
  assert.match(prompt, /Nu contacta vânzători.*nu cumpăra.*informații personale/);
  assert.match(prompt, /Nu ghici.*link direct verificat/);
  assert(prompt.endsWith("Titlu | 1200 RON | https://www.facebook.com/marketplace/item/123..."));
});

test("Facebook handoff sends only the exact trimmed query", () => {
  const query = "mașină + obiectiv & #1 ? 256 GB";
  const url = new URL(marketplaceSearch("  " + query + "  "));
  assert.equal(url.origin + url.pathname, "https://www.facebook.com/marketplace/search/");
  assert.deepEqual([...url.searchParams], [["query", query]]);
  assert.equal(url.hash, "");
});

test("Facebook comparison strips trackers and rejects redirects, lookalikes and credentials", () => {
  const clean = "https://www.facebook.com/marketplace/item/93821/";
  for (const host of ["m.facebook.com", "www.facebook.com", "facebook.com"]) {
    assert.equal(marketplaceItem("https://" + host + "/marketplace/item/93821?fbclid=abc#x"), clean);
  }
  for (const bad of ["http://facebook.com", "https://facebook.com.example.org", "https://facebook.com@evil.example", "https://user@facebook.com", "javascript:alert(1)", "https://l.facebook.com"]) {
    assert.equal(marketplaceItem(bad + "/marketplace/item/93821/"), null);
  }
  for (const bad of ["https://facebook.com/share/1", clean + "../123", clean + "%2f", "", "https://facebook.com/marketplace/item/abc"]) {
    assert.equal(marketplaceItem(bad), null);
  }
});

test("RON prices reject ambiguous thousands separators and invalid values", () => {
  assert.equal(parseManualPrice("4500,50"), 4500.5);
  assert.equal(parseManualPrice(" 4000.99 "), 4000.99);
  for (const text of ["-1", "0", "1e2", "2.500", "1,000", "Infinity", "", "20 EUR"]) {
    assert.equal(parseManualPrice(text), null);
  }
});
