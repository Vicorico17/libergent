import test from "node:test";
import assert from "node:assert/strict";
import { parseVintedHtml } from "./vinted.js";

test("Vinted overlay links use image metadata and the price before buyer fees", () => {
  const card = (href, alt) => `<div data-testid="grid-item">
    <img alt="${alt}"><a aria-labelledby="product" href="${href}" target="_self"></a></div>`;
  const label = "Telefon iPhone 15, brand: Apple, stare: Foarte bună, 1.500,00 lei, 1.580,00 lei";
  const { items } = parseVintedHtml(card("/items/123-telefon", label) +
    card("https://example.test/items/123", label) + card("/items/456", "No price"), 10);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://www.vinted.ro/items/123-telefon");
  assert.equal(items[0].condition, "Foarte bună");
  assert.equal(items[0].price, "1.500,00 lei");
  assert.equal(items[0].title, "Telefon iPhone 15");
});
