import test from "node:test";
import assert from "node:assert/strict";
import { getPremiumSiteKeys, SITES } from "./sites.js";

test("model-only and Romanian plural queries reach specialist catalogs without duplicates", () => {
  for (const [query, expected] of [
    ["Sony Alpha A7 IV", "photosetup.ro"], ["Canon EOS R6", "f64.ro"],
    ["Nikon Z8", "f64.ro"], ["Fujifilm X-T5", "photosetup.ro"],
    ["Sennheiser HD 800 S", "thomann.de"], ["Yamaha P-45", "senia.ro"],
    ["Louis Vuitton Neverfull", "modivo.ro"], ["hrană câini", "animax.ro"],
    ["hrana pisici", "zooplus.ro"], ["Royal Canin", "petmart.ro"]
  ]) {
    const sites = getPremiumSiteKeys(query);
    assert.ok(sites.includes(expected), query);
    assert.ok(sites.every(site => SITES[site]));
    assert.equal(new Set(sites).size, sites.length);
    assert.ok(!sites.includes("musicshop.ro"));
  }
  assert.ok(!getPremiumSiteKeys("Sony PlayStation 5").includes("f64.ro"));
});

import { getFreeSearchSiteKeys } from "./free-search-policy.js";
import { parsePcHouseHtml } from "./parsers/retail.js";
import { classifyOfferKind } from "./market-segment.js";

test("computer, audio, fitness and component sources are query-specific", () => {
  assert.ok(getFreeSearchSiteKeys("all", "ThinkPad").includes("pchouse.ro"));
  assert.ok(!getFreeSearchSiteKeys("all", "iPhone").includes("pchouse.ro"));
  for (const [query, key] of [["whey", "gymbeam.ro"], ["boxe active", "electronic-star.ro"], ["SSD NVMe", "forit.ro"]]) {
    assert.ok(getPremiumSiteKeys(query).includes(key));
    assert.ok(!getPremiumSiteKeys("rochie").includes(key));
  }
});

test("PC House requires explicit refurbished stock and final prices", () => {
  const card = '<li class="item product product-item"><a class="product-item-link" href="https://www.pchouse.ro/thinkpad.html">ThinkPad refurbished</a><span data-price-amount="885" data-price-type="oldPrice"></span><span data-price-amount="708" data-price-type="finalPrice"></span></li>';
  const {items} = parsePcHouseHtml(card + card);
  assert.equal(items.length, 1);
  assert.equal(items[0].price, "708,00 lei");
  assert.equal(classifyOfferKind({...items[0], sourceType: "retailer"}), "used");
  for (const fragment of ["refurbished", "finalPrice", "www.pchouse.ro"]) {
    assert.equal(parsePcHouseHtml(card.replace(fragment, "")).items.length, 0);
  }
});

import { classifyCollectedListing } from "./aggregate.js";

test("bare drills remain products while spare batteries stay excluded", () => {
  const classify = title => classifyCollectedListing({title, price: "767 lei", condition: "Nou", sourceType: "retailer"}, "bormasina bosch").listingType;
  assert.equal(classify("Mașină de găurit (Bormașină) Bosch fără acumulator și încărcător incluse"), "main_product");
  assert.notEqual(classify("Acumulator pentru bormasina Bosch"), "main_product");
});
