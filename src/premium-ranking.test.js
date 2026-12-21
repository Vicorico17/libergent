import test from "node:test";
import assert from "node:assert/strict";
import { aggregateMarketplaceResults, classifyCollectedListing } from "./aggregate.js";

const offer = (title, description = "", price = 12000) => ({
  title, description, price: price + " lei", condition: "utilizat",
  url: "https://olx.ro/listing/" + encodeURIComponent(title)
});

for (const [query, match, alternatives] of [
  ["MacBook Pro M3", "Apple MacBook Pro M3 cu încărcător și cutie", ["MacBook Pro M2", "Display MacBook Pro M3"]],
  ["MacBook Air 2024", "MacBook Air 2024 512GB", ["MacBook Air 2022", "MacBook Pro 2024"]],
  ["Rolex Submariner", "Rolex Submariner original cu cutie și acte", ["Rolex Submariner doar cutia", "Rolex Submariner replica 1:1", "Curea Rolex Submariner", "Rolex Datejust"]],
  ["geantă Louis Vuitton Neverfull", "Geantă Louis Vuitton Neverfull cu dustbag", ["Geantă Louis Vuitton Neverfull fake", "Bareta geanta Louis Vuitton Neverfull", "Geantă Louis Vuitton Speedy"]],
  ["Canon EOS R6 Mark II", "Canon EOS R6 Mark II cu obiectiv", ["Canon EOS R6 Mark III", "Obiectiv Canon EOS R6 Mark II", "Canon EOS R5 Mark II"]],
  ["Sony A7 IV", "Sony A7 IV cu obiectiv 50mm", ["Sony A7 III", "Obiectiv Sony A7 IV"]],
  ["Sennheiser HD 800 S", "Căști Sennheiser HD 800 S", ["Pernițe Sennheiser HD 800 S", "Earpads Sennheiser HD 800 S"]],
  ["iphone 15 Pro 1TB", "iPhone 15 Pro 1TB cu husă și cutie", ["Apple iPhone 15 Pro 512GB", "iPhone 15 Pro Max 1TB", "iPhone 15 Pro 1TB box only"]]
]) {
  test("premium results keep bundles and exclude misleading bargains for " + query, () => {
    const items = [...alternatives.map(title => offer(title, "", 4100)), offer(match)];
    const { bestOffer, summary } = aggregateMarketplaceResults([{ ok: true, site: "olx.ro", query, items }]);
    assert.deepEqual(summary.rankedOffers.map(item => item.title), [match]);
    assert.equal(bestOffer.title, match);
  });
}

test("preserves explicit parts, equivalent capacities, negated replica claims and unrelated warranty dates", () => {
  for (const [query, title] of [
    ["curea Rolex Submariner", "Curea Rolex Submariner"],
    ["Pernițe Sennheiser HD 800 S", "Pernițe Sennheiser HD 800 S"],
    ["iPhone 15 Pro 1TB", "iPhone 15 Pro 1024 GB"],
    ["Rolex Submariner", "Rolex Submariner original nu este replica"],
    ["Rolex Submariner", "Rolex Submariner lipsește doar cutia"],
    ["MacBook Air 2024", "MacBook Air 2024 garanție 2026"]
  ]) assert.equal(classifyCollectedListing(offer(title), query).isRecommendedCandidate, true, title);
});

test("explicit description disclosures override a product-only title", () => {
  for (const description of ["Ceasul este replica 1:1", "Vând doar cutia"]) {
    assert.equal(classifyCollectedListing(offer("Rolex Submariner", description), "Rolex Submariner").isRecommendedCandidate, false);
  }
});
