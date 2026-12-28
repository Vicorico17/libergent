import test from "node:test";
import assert from "node:assert/strict";
import { evomagSearchUrl, parseA2tHtml, samePhoneEdition } from "./major-routes.js";
import { parseAltexSearchJson, parseEvomagHtml } from "./retail.js";

test("evoMAG routes model queries to public filters and keeps accessories separate", () => {
  assert.ok(evomagSearchUrl("iPhone 15 Pro Max 128GB").endsWith("apple/filtru/model:apple+iphone+15+pro+max"));
  assert.ok(evomagSearchUrl("Samsung Galaxy S26+").endsWith("samsung/filtru/model:samsung+galaxy+s26%2b"));
  assert.ok(evomagSearchUrl("husa iPhone 16").includes("cautare:"));
});

test("evoMAG joins structured prices to visible stock by URL", () => {
  const origin = "https://www.evomag.ro";
  const list = ["sold", "available", "wrong"].map(id => {
    const url = origin + "/" + id + ".html";
    return { item: { "@type":"Product", name:"iPhone 16 " + id, url,
      offers:{ priceCurrency:"RON", price:4230, url:id === "wrong" ? origin + "/other.html" : url } } };
  });
  const script = '<script type="application/ld+json">' + JSON.stringify({ "@type": "ItemList", itemListElement:list }) + '</script>';
  const cards = ["available", "sold", "wrong"].map(id => '<div class="nice_product_item"><a href="/' + id +
    '.html"></a><div class="npi_stock"><a>' + (id === "sold" ? "Stoc epuizat" : "In stoc depozit") + '</a></div></div>');
  const parsed = parseEvomagHtml(script + cards.join(""), 20, { origin });
  assert.deepEqual(parsed.items.map(i => i.url), [origin + "/available.html"]);
  assert.equal(parsed.items[0].availability, "in_stock");
});

test("Altex skips sold-out, preorder and different editions", () => {
  const phone = { name:"Telefon Samsung Galaxy S26 5G", sku:"A", url_key:"s26", price:4400, stock_status:1 };
  const products = [phone, {...phone,sku:"B",stock_status:0}, {...phone,sku:"C",preorder_status:1},
    {...phone,sku:"D",name:"Telefon Samsung Galaxy S26 FE 128GB"}];
  const result = parseAltexSearchJson({products}, 20, {query:"galaxy s26"});
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].availability, "in_stock");
  assert.equal(samePhoneEdition("iphone 16", "Telefon Apple iPhone 16e"), false);
  assert.equal(samePhoneEdition("Samsung S26+", "Telefon Samsung Galaxy S26 Plus"), true);
});

test("A2T uses the bold selling price and requires an in-stock matching store card", () => {
  const card = '<li class="product-item col-xl-3"><a href="/ip/cam.html" data-testid="productLink" class="product-item-link">Camera IP</a>' +
    '<span class="discounted-price">999 Lei</span><span class="price weight-700"><span> 58 <span class="comma">,</span> <sup> 99</sup> Lei </span></span>' +
    '<div class="availability cl-success"><div> In stoc </div></div><button data-testid="addToCart"></button></li>';
  const parsed = parseA2tHtml(card + card.replace("/ip/", "//evil.com/") + card.replace("cam.html","sold.html").replace("In stoc","Stoc epuizat"));
  assert.deepEqual(parsed.items.map(i=>i.priceRon), [58.99]);
});
