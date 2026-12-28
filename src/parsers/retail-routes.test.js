import test from "node:test";
import assert from "node:assert/strict";
import { parsers, searchUrls, supportsRetailRoute } from "./retail-routes.js";

test("retail routes normalize Romanian queries and scope category-only sources", () => {
  assert.equal(searchUrls["esteto.ro"](" Parfum  dama "), "https://www.esteto.ro/cauta/parfum_dama");
  assert.equal(searchUrls["dormeo.ro"]("Pernă memory"), "https://www.dormeo.ro/perne");
  assert.equal(searchUrls["zeedo.ro"]("Chitară acustică"), "https://www.zeedoshop.ro/categorie_chitare-acustice_427");
  for (const domain of ["dormeo.ro", "zeedo.ro"]) assert.equal(supportsRetailRoute(domain, "iphone"), false);
});

test("Esteto requires a purchasable product and rejects samples, duplicates and foreign URLs", () => {
  const card = '<div class="listaprod"><a href="/produse-23-lucky" title="Lucky &amp; Blue"><p>Pret redus: 23,50 Lei</p><a class="btn_cos">Adauga in cos</a>';
  const { items, rawItemCount } = parsers["esteto.ro"](
    card.replace("Lucky", "Tester") + card.replace("Adauga", "Epuizat") +
    card.replace("/produse", "//example.org/produse") + card + card);
  assert.equal(rawItemCount, 5);
  assert.deepEqual(items.map(i => [i.title, i.priceRon]), [["Lucky & Blue", 23.5]]);
});

test("Dormeo uses only the available card's current price", () => {
  const card = '<article class="product-card-ssr" data-stock-status="IN_STOCK"><a href="/essential" class="product-card-ssr__link"><h3 class="product-card-ssr__name">Essential</h3><span class="product-card-ssr__price">1399.99 LEI</span></article>';
  const { items } = parsers["dormeo.ro"](card.replace("IN_STOCK", "OUT_OF_STOCK").replace("1399", "10") + card.replace("__price", "__old-price") + card);
  assert.deepEqual(items.map(i => i.priceRon), [1399.99]);
});

test("Zeedo parses grouped prices and excludes unavailable and open-box offers", () => {
  const card = '<div class="product-container" itemscope><a class="product-name" href="https://www.zeedoshop.ro/produs_jet_40954_0"><b>Chitara electrica</b> Jet</a><span>IN STOC</span><span  class="price product-price "> 1,389 Lei </span>';
  const { items } = parsers["zeedo.ro"](card.replace("IN STOC", "INDISPONIBIL").replace("40954", "85") + card.replace("Jet", "resigilat").replace("40954", "98") + card);
  assert.deepEqual(items.map(i => [i.title, i.priceRon]), [["Chitara electrica Jet", 1389]]);
});
