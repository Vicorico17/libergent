import test from "node:test";
import assert from "node:assert/strict";
import { getPremiumSiteKeys, isCarQuery } from "./sites.js";
import { parseSoundCreation } from "./parsers/soundcreation.js";

test("Romanian searches reach the specialist retailers", () => {
  for (const [q, key] of Object.entries({
    "lenovo v15":"itgalaxy.ro", dune:"bookzone.ro", "bosch gsb":"scule.ro",
    "scaun auto":"nichiduta.ro", "\u0219ampon":"esteto.ro", "pern\u0103":"dormeo.ro",
    catan:"regatuljocurilor.ro", adidas:"sportvision.ro", "pl\u0103cu\u021be fr\u00e2n\u0103":"epiesa.ro"
  })) assert.ok(getPremiumSiteKeys(q).includes(key), q);
  assert.equal(isCarQuery("scaun auto"), false);
  assert.ok(!getPremiumSiteKeys("canapea").includes("dormeo.ro"));
});

test("SoundCreation requires a matching cart, price and stock", () => {
  const card = '<div class="product productLeadOuterContainer"><a class="product-link" href="pian-id123.html" title="Detalii Pian &amp; stand">' +
    '<span class="stock-badge">\u00cen stoc</span><a href="adauga-in-cos.html" data-product-id="123"\n data-product-price="1200.50">' +
    '<span class="new-price">1.200<sup>50</sup><span class="currency">Lei';
  assert.equal(parseSoundCreation(card+card).items.length, 1);
  assert.equal(parseSoundCreation(card).items[0].priceRon, 1200.5);
  for (const bad of [card.replace("1200","1250"), card.replace("id123","id1"), card.replace("\u00cen stoc","Comanda")])
    assert.equal(parseSoundCreation(bad).items.length, 0);
});
