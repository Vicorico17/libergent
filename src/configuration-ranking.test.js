import test from "node:test";
import assert from "node:assert/strict";
import { canCompareRetailOffers } from "./market-segment.js";
import { aggregateMarketplaceResults } from "./aggregate.js";

for (const [query, a, b] of [
  ["Rolex Submariner", "Rolex Submariner 16610", "Rolex Submariner 126610LN"],
  ["Rolex Submariner", "Rolex Submariner", "Rolex Submariner fără referință"],
  ["MacBook Pro M3", "MacBook Pro M3", "MacBook Pro M3 512GB"],
  ["iphone 15", "iPhone 15 128GB / 256GB", "iPhone 15 128GB"],
  ["iphone 15", "iPhone 15 128/256 GB", "iPhone 15 256GB"]
]) {
  test("incomparable listings retain visibility without fabricated savings: " + a, () => {
    const source = (title, i) => ({
      site: ["olx.ro", "publi24.ro", "emag.ro"][i], query, ok: true,
      items: [{ title, url: "https://example.org/" + i, price: (8000 + i * 3000) + " lei",
        condition: i === 2 ? "Nou" : "Folosit", sourceType: i === 2 ? "retailer" : "classifieds" }]
    });
    const result = aggregateMarketplaceResults([source(a, 0), source(b, 1)]);
    assert.equal(result.summary.rankedOffers.length, 2);
    for (const offer of result.summary.rankedOffers) {
      assert.equal(offer.recommendation.comparedListings, 1);
      assert.equal(offer.priceInsight.priceDeltaPct, null);
    }
    assert.equal(result.summary.priceIntelligence.usedMedianRon, null);
    const cross = aggregateMarketplaceResults([source(a, 0), source(b, 2)]);
    assert.equal(cross.summary.priceIntelligence.savingsVsNewPct, null);
    assert.equal(cross.summary.bestNewBenchmark.isComparableNewBenchmark, false);
  });
}

test("reference-specific comparisons preserve configurations with explicit evidence", () => {
  const match = (a, b) => canCompareRetailOffers({ title: a }, { title: b });
  assert.ok(match("Rolex Submariner 126610LN", "Rolex Submariner ref 126610LN"));
  assert.ok(match("MacBook Pro M3 16GB RAM 512GB SSD", "MacBook Pro M3 16GB RAM 512GB SSD"));
  assert.equal(match("MacBook Pro M3", "MacBook Pro M3"), false);
  assert.equal(match("iPhone 15 128 GB 256 GB", "iPhone 15 128 GB 256 GB"), false);
});
