import test from "node:test";
import assert from "node:assert/strict";
import { aggregateMarketplaceResults } from "../aggregate.js";
import { runSearch } from "../search.js";
import { SITES } from "../sites.js";
import { parseSiteHtml } from "../site-html-parser.js";
import { listingIdentity } from "../listing-identity.js";
import { extractionOutcome } from "../scrape-outcome.js";

const site = SITES["shopmania.ro"];
const query = "MacBook Pro M3";
const url = site.searchUrl(query);
const card = (id, title, amount, availability = "In stoc") =>
  '<li class="prod-item" id="p-' + id + '"><a href="#0">Favorite</a>' +
  '<img data-src="https://s.cdnshm.com/catalog/sample.jpg"><h2><span class="prod-item-name gtm-click">' + title + '</span></h2>' +
  '<span class="prod-price">' + amount + '</span><div class="prod-item-shipping">' + availability + '<span>|</span>19,99 RON</div>' +
  '<span class="prod-item-merchant-link link-dotted" title="shop.example"></span></li>';
const list = (...cards) => '<ul class="prod-list prod-card-grid">' + cards.join("") + '</ul>';

test("ShopMania keeps card anchors distinct and separates product prices from shipping", async t => {
  const html = list(card(12, "Husa MacBook Pro M3", "120,<sup>99</sup>&nbsp;RON"),
    card(13, "MacBook Pro M3 14&quot;", "8.999,<sup>90</sup> RON"),
    card(14, "MacBook Pro M3 ieftin", "5.000 RON", "Stoc epuizat"),
    card(15, "MacBook Pro M3", ""));
  t.mock.method(globalThis, "fetch", async () => new Response(html));
  const result = await runSearch({ query, site, provider: "direct", limit: 10 });
  assert.equal(result.rawItemCount, 4);
  assert.equal(result.eligibleItemCount, 1);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].url, url + "#p-13");
  assert.equal(result.items[0].title, 'MacBook Pro M3 14"');
  assert.equal(result.items[0].sellerName, "shop.example");
  assert.equal(result.items[0].price, "8.999,90 RON");
  assert.equal(result.items[1].price, "120,99 RON");
  assert.notEqual(...result.items.map(item => listingIdentity(item)));
});

test("unknown ShopMania markup does not count as a confirmed empty search", () => {
  const parsed = parseSiteHtml({ site, url, query, html: list("<li>Loading</li>"), limit: 5 });
  assert.equal(extractionOutcome(parsed), "parser_failure");
});


test("different ShopMania anchors survive downstream ranking and ambiguous stock is excluded", () => {
  const html = list(card(101, "MacBook Pro M3 512GB", "8.999 RON"),
    card(102, "MacBook Pro M3 1TB", "9.999 RON"),
    card(103, "MacBook Pro M3", "7.999 RON", "La comanda"));
  const parsed = parseSiteHtml({ site, url, query, html, limit: 5 });
  const result = aggregateMarketplaceResults([{ ...parsed, site: site.key, query, ok: true }]);
  assert.deepEqual(result.summary.rankedOffers.map(item => item.url).sort(), [url + "#p-101", url + "#p-102"]);
});

test("ShopMania grouped cards require matching available structured prices", async t => {
  const product = "https://www.shopmania.ro/telefoane/p-iphone-15-123";
  const page = list('<li id="p-123"><a class="prod-item-name" href="' + product + '">iPhone 15</a><div class="prod-interval">de la 1 leu</div></li>');
  const offers = { "@type":"AggregateOffer", priceCurrency:"RON", lowPrice:3100, offerCount:2, availability:"https://schema.org/InStock" };
  t.mock.method(globalThis, "fetch", async address => new Response(String(address) === product
    ? '<script type="application/ld+json">' + JSON.stringify({ product: { "@type":"ProductModel", sku:123, name:"iPhone 15", offers } }) + '</script>'
    : page));
  const result = await runSearch({ query:"iphone 15", site, provider:"direct", limit:5 });
  assert.equal(result.items[0].priceRon, 3100);
  assert.equal(result.items[0].offerCount, 2);
  offers.availability = "https://schema.org/OutOfStock";
  await assert.rejects(runSearch({ query:"iphone 15", site, provider:"direct", limit:5 }), { outcome: "parser_failure" });
});
