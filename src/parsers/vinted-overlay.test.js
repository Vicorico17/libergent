import test from "node:test";
import assert from "node:assert/strict";
import { parseVintedHtml } from "./vinted.js";

test("Vinted overlay reads the base price from image alt, preserves card identity and ignores fees", () => {
  const html = '<div data-testid="grid-item"><img alt="Sony A7 IV, brand: Sony, stare: Bună, 6200.00 lei, 6500.00 lei"><a href="/items/123-sony?ref=grid" aria-labelledby="card"></a></div>';
  const { items } = parseVintedHtml(html, 10);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://www.vinted.ro/items/123-sony");
  assert.equal(items[0].price, "6200.00 lei");
  assert.equal(items[0].title, "Sony A7 IV");
  assert.equal(items[0].condition, "Bună");
  for (const invalid of ["https://unrelated.example/items/123", "/items/123/../login", "/items/999-evil\\path"]) {
    assert.equal(parseVintedHtml(html.replace("/items/123-sony", invalid), 10).items.length, 0);
  }
});
