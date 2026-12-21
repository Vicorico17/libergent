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
