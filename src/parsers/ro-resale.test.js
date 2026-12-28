import assert from "node:assert/strict";
import test from "node:test";
import { parsers, searchUrls } from "./ro-resale.js";

test("TotalConvert uses the payable amount, exact device configuration and battery", () => {
  const html = '<div class="product-box" title="Apple"><a href="https://totalconvert.ro/apple-iphone-15-123" class="title">' +
    '<b class="device-name">Apple iPhone 15</b><span class="device-details">128GB, Black</span>' +
    'Baterie: 85%</a><div>Garanție 24 luni</div><span class="price-old">3.299 Lei</span>' +
    '<span class="price-new"><span class="currency-custom-format">2.969</span> Lei</span>' +
    '<div class="add-to-cart"><button onclick="cart.add(127)">Adaugă</button></div></div>';
  assert.ok(searchUrls["totalconvert.ro"]("iphone 15&sorted").endsWith("search=iphone%2015%26sorted"));
  const parse = parsers["totalconvert.ro"];
  const { items } = parse(html + html);
  assert.equal(items.length, 1);
  assert.equal(items[0].priceRon, 2969);
  assert.equal(items[0].condition, "Folosit");
  assert.equal(items[0].title, "Apple iPhone 15, 128GB, Black, Baterie: 85%");
  assert.equal(items[0].warranty, "24 luni");
  for (const fragment of ["price-new", "totalconvert.ro", "cart.add"]) {
    assert.equal(parse(html.replace(fragment, "other")).items.length, 0);
  }
});

test("Hope reads in-stock RON product offers from the public category list", () => {
  const url = "https://hopeamanet.ro/product/iphone-15-lcypk";
  const offer = { "@type": "Offer", url, price: 2500, priceCurrency: "RON", availability: "https://schema.org/InStock" };
  const product = { "@type": "Product", name: "Hope Amanet P3 iPhone 15 128GB", url, offers: offer };
  const doc = { "@graph": [{ "@type": "CollectionPage", mainEntity: { "@type": "ItemList", itemListElement: [{ item: product }] } }] };
  const html = '<script type="application/ld+json">broken</script><script type="application/ld+json">' + JSON.stringify(doc) + '</script>';
  const parse = parsers["hopeamanet.ro"];
  const { items } = parse(html);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "iPhone 15 128GB");
  assert.equal(items[0].priceRon, 2500);
  assert.equal(items[0].url, url);
  for (const fragment of ["InStock", "hopeamanet.ro", "RON"]) {
    assert.equal(parse(html.replace(fragment, "other")).items.length, 0);
  }
  for (const condition of ["spart", "sigilat", "defect", "NOU"]) {
    assert.equal(parse(html.replace("128GB", "128GB " + condition)).items.length, 0);
  }
});
