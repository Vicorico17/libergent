import assert from "node:assert/strict";
import test from "node:test";
import { parsePriceHunterHtml, priceHunterSearchUrl } from "./pricehunter.js";

const card = '<article class="ph-9ebc11-product-card">' +
  '<img src="https://www.pricehunter.ro/media/products/18054-55cb62e2.webp">' +
  '<div class="ph-9ebc11-title"><a href="https://www.pricehunter.ro/p/samsung-televizor-18054">' +
  '<mark>Televizor Samsung</mark> UE32F6002F — Recenzie, caracteristici și performanță</a></div>' +
  '<span class="ph-9ebc11-price">1.499,99 lei</span>' +
  '<span class="ph-9ebc11-price-old">1.799,99 lei</span></article>';

test("PriceHunter uses the public search URL and the card's current RON price", () => {
  assert.equal(priceHunterSearchUrl(" A & B "), "https://www.pricehunter.ro/cautare?q=A%20%26%20B");
  const { items, rawItemCount } = parsePriceHunterHtml(card + card.replaceAll("9ebc11", "b123cd"));
  assert.equal(rawItemCount, 2);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Televizor Samsung UE32F6002F");
  assert.equal(items[0].price, "1.499,99 lei");
  assert.equal(items[0].sourceType, "price_aggregator");
  assert.ok(items[0].imageUrl.endsWith(".webp"));
  assert.equal(parsePriceHunterHtml(card, 0).items.length, 0);
});

test("PriceHunter does not infer a price from a previous maximum, another card or a failed page", () => {
  for (const invalid of [
    card.replace("-price\"", "-price-old\""),
    card.replace("-price-old\"", "-price\""),
    card.replace("1.499,99 lei", "149,99 lei / lună"),
    card.replace("1.499,99 lei", "0,00 lei"),
    card.replace("1.499,99 lei", "1.499,99 EUR"),
    card.replace("Televizor", "Resigilat"),
    card.replace("Televizor", "Stoc epuizat"),
    card.replaceAll("pricehunter.ro", "pricehunter.ro.invalid"),
    card.split("<span")[0] + card.replace("-title", "-missing"),
    "<title>Just a moment...</title>",
  ]) assert.equal(parsePriceHunterHtml(invalid).items.length, 0);
  assert.equal(parsePriceHunterHtml(card.replace("18054-", "123-")).items[0].imageUrl, "");
});
