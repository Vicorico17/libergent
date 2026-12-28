import test from "node:test";
import assert from "node:assert/strict";
import { parseCatalog } from "./catalogs.js";

test("Zalando takes the current price, never the average", () => {
  const card = '<article><a href="https://www.zalando.ro/samba.html"></a><header><h3><span>Adidas</span><span>Samba</span></h3><p>344,00&nbsp;lei</p><p>459,00 lei</p></header></article>';
  const { items } = parseCatalog("zalando.ro", card + card);
  assert.equal(items.length, 1);
  assert.equal(items[0].price, "344,00 lei");
  assert.equal(items[0].title, "Adidas Samba");
});

test("ITGalaxy requires matching price ID and available stock", () => {
  const card = '<form id="add_main_product_1"><a href="https://www.itgalaxy.ro/laptop/" aria-describedby="price-1">Lenovo V15</a><div class="instock"></div><span id="price-1">2.699,99 lei</span></form>';
  assert.equal(parseCatalog("itgalaxy.ro", card).items.length, 1);
  for (const token of ["instock", "price-1"]) assert.equal(parseCatalog("itgalaxy.ro", card.replace(token, "other")).items.length, 0);
});

test("Librarie cart IDs must match product URLs", () => {
  const card = '<div class="css_product_grid active" onclick="location.href=\'https://www.librarie.net/p/12/book\'"><a data-idc="12" data-title="Book" data-price-value="19.90"></a></div>';
  assert.equal(parseCatalog("librarie.net", card).items[0].price, "19,90 lei");
  assert.equal(parseCatalog("librarie.net", card.replace("/12/", "/23/")).items.length, 0);
});

test("computer stores require explicit condition and preserve fractional prices", () => {
  const card = '<div class="item product-layout"><div class="name"><a href="https://www.interlink.ro/laptop-p12">ThinkPad Second Hand</a></div><span>1.149<sup>50</sup> Lei</span></div>';
  assert.equal(parseCatalog("interlink.ro", card).items[0].price, "1.149,50 lei");
  assert.equal(parseCatalog("interlink.ro", card.replace("Second Hand", "Nou")).items.length, 0);
  const article = '<article><a href="/magazin/laptop/">ThinkPad refurbished</a><span class="font-semibold tracking-tight">740 lei</span></article>';
  assert.equal(parseCatalog("it-sh.ro", article).items[0].condition, "Recondiționat");
});

test("IT-SH second hand category provides condition when omitted from title", () => {
  const card = '<article><a href="/magazin/laptop-second-hand/latitude/">Dell Latitude</a><span class="font-semibold tracking-tight">1.398 lei</span></article>';
  assert.equal(parseCatalog("it-sh.ro",card).items[0].condition,"Folosit");
  assert.equal(parseCatalog("it-sh.ro",card.replace("-second-hand","")).items.length,0);
});

test("Petmart requires a named product with its own price, never a review link", () => {
  const card = '<div class="item-inner"><h3 class="product-name"><a href="https://www.petmart.ro/hrana.html">Hrana pisici</a></h3><span class="regular-price"><span class="price">372,94\u00a0lei</span></span><div class="actions">';
  assert.equal(parseCatalog("petmart.ro",card).items[0].price,"372,94 lei");
  assert.equal(parseCatalog("petmart.ro",card.replace("regular-price","old-price")).items.length,0);
});
