import test from "node:test";
import assert from "node:assert/strict";
import { retailHomepages, resalePermalink, resaleSearches, retailSearches } from "./resale-fallback.js";
import { SITES } from "./sites.js";
import { parseOkaziiHtml } from "./parsers/okazii.js";

test("retail fallback links use registered storefronts, never JSON APIs or arbitrary failure URLs", () => {
  const q = "iphone 15";
  const results = [...Object.keys(SITES), "unknown.ro"].map(site => ({site, ok:false, url:"https://example.org"}));
  const links = retailSearches(q, results);
  assert.ok(links.some(link => link.site === "compari.ro"));
  assert.ok(links.some(link => link.site === "altex.ro"));
  for (const link of links) {
    const site = SITES[link.site];
    assert.equal(link.url, site.searchPageUrl?.(q) ?? site.searchUrl(q));
  }
  assert.deepEqual(retailSearches(q, [{site:"compari.ro",ok:true},{site:"price.ro",ok:false,provider:"feed"}]), []);
  assert.deepEqual(retailSearches("..", results), []);
});

test("manual searches match the registered marketplaces and exclude healthy sources and feeds", () => {
  const q = "iphone 15";
  const failures = ["vinted.ro", "publi24.ro", "okazii.ro", "lajumate.ro", "olx.ro"];
  const results = failures.map(site => ({ site, ok: false }));
  const links = resaleSearches(q, [...results, ...results, {site:"example.org",ok:false}]);
  assert.deepEqual(links.map(l => l.url), failures.map(site => SITES[site].searchUrl(q)));
  assert.deepEqual(resaleSearches(q, [{site:"olx.ro",ok:true},{site:"vinted.ro",ok:false,provider:"feed"}]), []);
  assert.equal(resaleSearches("c++ & #", [{site:"vinted.ro",ok:true,pageError:"timeout"}])[0].url,
    "https://www.vinted.ro/catalog?search_text=c%2B%2B%20%26%20%23&order=newest_first");
});

test("manual notes accept only named listing paths, strip tracking and reject lookalikes", () => {
  const paths = {
    "publi24.ro": "/anunturi/telefoane/anunt/iphone/abcdefgh.html",
    "vinted.ro": "/items/123-iphone", "okazii.ro": "/iphone-a12345",
    "olx.ro": "/d/oferta/iphone-IDabc.html", "lajumate.ro": "/ad/iphone-123"
  };
  for (const [site,path] of Object.entries(paths)) {
    const url = "https://" + site + path;
    assert.equal(new URL(resalePermalink(url + "?track=a#b", [site]).url).pathname, path);
    assert.equal(resalePermalink(url, []), null);
    assert.equal(resalePermalink(url.replace(site, site + ".example.org"), [site]), null);
    assert.equal(resalePermalink("https://" + site + "/search", [site]), null);
  }
});

test("Okazii reads item lists, ignores aggregate lows, auctions, external URLs and unavailable stock", () => {
  const offers = [
    { availability:"https://schema.org/OutOfStock" }, { businessFunction:"Auction" },
    { price:"contact" }, { "@type":"AggregateOffer", lowPrice:15 }, {url:"https://example.com/offer"},
    { availability:"https://schema.org/InStock" }, { url:"/oferta/5" }
  ];
  const data = { "@type":"ItemList", itemListElement:offers.map((offer,i) => ({
    item: { "@type":"Product", name:"iPhone", image:{url:"/img.jpg"},
      offers: { price:"1999.99", priceCurrency:"RON", url:"/oferta/" + i, ...offer }}
  })) };
  const parsed = parseOkaziiHtml("<script id='test' type='application/ld+json'>" + JSON.stringify(data) + "</script>", 10);
  assert.equal(parsed.rawItemCount, 7);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].price, "1999.99 RON");
  assert.equal(parsed.items[0].availability, "in_stock");
  assert.equal(parsed.items[0].imageUrl, "https://www.okazii.ro/img.jpg");
});

test("every access denial in the December audit has a manual store or marketplace route", async () => {
  const {readFileSync} = await import("node:fs");
  const audit = JSON.parse(readFileSync(new URL("../docs/benchmarks/public-redirects-2026-12-28T15-58-59-379Z.json",import.meta.url),"utf8"));
  for (const {domain,query} of audit.rows.filter(row=>row.outcome==="blocked")) {
    const results = [{site:domain,ok:false}];
    const links = [retailHomepages,retailSearches,resaleSearches].flatMap(fn=>fn(query,results));
    assert.equal(links.length,1,domain);
    assert.equal(new URL(links[0].url).hostname.replace(/^www\./,""),domain);
  }
});
