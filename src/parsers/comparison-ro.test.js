import test from "node:test";
import assert from "node:assert/strict";
import { parseComparisonRo, parseAutomag } from "./comparison-ro.js";
import { classifyListingIntent } from "../relevance.js";

test("ePretz requires the new minimum on a stocked listing, even across streamed frames", () => {
  const product = {id:"127ce8e3-03b4-486c-a8f0-584fe3ce1739",canonicalName:"Telefon [Apple]",minUsedPrice:99,
    minCurrentPrice:2500,listings:[{store:{name:"Shop"},currentPrice:2500,inStock:true}]};
  const parse = () => {
    const data = JSON.stringify({initialData:{items:[product]}});
    const html = [data.slice(0,20),data.slice(20)].map(s=>"<script>self.__next_f.push("+JSON.stringify([1,s])+")</script>").join("");
    return parseComparisonRo("epretz.ro",html).items;
  };
  assert.equal(parse()[0].priceRon,2500);
  product.listings[0].inStock=false;
  assert.equal(parse().length,0);
  product.listings[0].inStock=true;
  product.minCurrentPrice=99;
  assert.equal(parse().length,0);
});

test("Pretzi ignores old prices, stockouts and duplicates", () => {
  const card = '<a href="/product/abc/telefon"><h3>Telefon</h3><p>in stoc</p><p>200 RON</p><span class="text-xl font-bold">159</span><sup>,<!-- -->99</sup><span>Lei</span></a>';
  const parse = html => parseComparisonRo("pretzi.ro",html).items;
  assert.deepEqual(parse(card+card).map(i=>i.priceRon),[159.99]);
  assert.equal(parse(card.replace("in stoc","stoc epuizat")).length,0);
});

test("Vreaupret counts a starting price once and keeps stock unknown", () => {
  const card = '<a class="prod" href="/produs/123-telefon/"><h3>Telefon</h3><span class="pr">de la 3.199,00 lei</span><small>2 magazine</small></a>';
  const parse = html => parseComparisonRo("vreaupret.ro",html).items;
  assert.equal(parse(card)[0].availability,"unknown");
  assert.equal(parse(card)[0].priceRon,3199);
  assert.equal(parse(card.replace("2 magazine","0 magazine")).length,0);
});

test("Automag excludes quote-only items and additives from engine oil", () => {
  const card = '<div class="products-list__item"><div class="product-card__name"><a href="https://www.automag.ro/aditiv/x">ADITIV ULEI MOTOR</a><div class="product-card__price--new">47.06 RON</div><div class="status-badge--style--success product__stock">';
  assert.equal(parseAutomag(card).items[0].priceRon,47.06);
  assert.equal(parseAutomag(card,5,"ulei motor").items.length,0);
  assert.equal(parseAutomag(card.replace("47.06 RON","La cerere")).items.length,0);
});

test("exact search keeps Galaxy editions and Bosch families distinct", () => {
  const mismatch = (title,q) => classifyListingIntent({title,priceRon:2000},q).keywordSignals.variantMismatch;
  assert.equal(mismatch("Samsung Galaxy S24 FE 128GB","samsung galaxy s24"),"extra_fe");
  assert.equal(mismatch("Samsung Galaxy S24 128GB","samsung galaxy s24 fe"),"missing_fe");
  assert.equal(mismatch("Ruleta Bosch","bosch gsb"),"bosch_family_mismatch");
  assert.equal(mismatch("Bosch GSB600","bosch gsb"),null);
});
