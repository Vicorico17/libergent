import assert from "node:assert/strict";
import test from "node:test";
import { parsers, searchUrls, supportsCategoryRoute } from "./ro-categories.js";

test("Romanian routes scope category-only catalogs and encode search parameters", () => {
  assert.equal(searchUrls["bebetei.ro"]("Cărucior 2 în 1"), "https://comenzi.bebetei.ro/transport-bebe/carucioare-landouri-si-sisteme-modulare/carucioare-sisteme-2-in-1/");
  assert.equal(searchUrls["jysk.ro"]("canapea extensibilă"), "https://jysk.ro/sufragerie/canapele-extensibile");
  assert.equal(searchUrls["sizeer.ro"]("nike dunk"), "https://sizeer.ro/branduri/nike");
  assert.equal(searchUrls["elefant.ro"]("a & b"), "https://www.elefant.ro/search?SearchTerm=a%20%26%20b");
  assert.equal(supportsCategoryRoute("jysk.ro", "telefon"), false);
  assert.equal(supportsCategoryRoute("sizeer.ro", "new balance"), false);
  assert.equal(supportsCategoryRoute("olx.ro", "telefon"), true);
});

test("Sportano ignores coupon-only prices and enforces product identity", () => {
  const html = '<li key="hit-123"><a href="https://sportano.ro/p/123/bicicleta" class="product-card__name" data-objectid="123">Bicicleta de munte 27&quot;</a>' +
    '<div class="c-price__current c-price__current--has-discount">450,00 Lei</div><div class="c-price__current">1.234,56 Lei</div></li>';
  const parse = h => parsers["sportano.ro"](h, 5, "bicicleta mtb").items;
  assert.equal(parse(html + html).length, 1);
  assert.equal(parse(html)[0].priceRon, 1234.56);
  assert.equal(parse(html)[0].title, 'Bicicleta de munte 27"');
  for (const bad of [html.replace("/123/", "/456/"),html.replace("de munte", "de oras"),html.replace("1.234,56 Lei", "120 EUR")]) assert.deepEqual(parse(bad), []);
});

test("Bebe Tei requires enabled add-to-cart, matching displayed price and listing ID", () => {
  const html = '<article class="product-item product-details"><a class="item-title h4"\n href="https://comenzi.bebetei.ro/test/scaun-p122">Scaun auto...</a>' +
    '<span class="price">990,00 LEI</span><button class="btn cd-add-to-cart" data-price="990" data-pid="122" data-product-name="Scaun auto verde"></button></article>';
  const parse = h => parsers["bebetei.ro"](h, 5, "scaun auto").items;
  assert.equal(parse(html)[0].title, "Scaun auto verde");
  for (const bad of [html.replace("p122", "p13"),html.replace("990,00","200,00"),html.replace("<button","<button disabled"),html.replace("Scaun auto verde", "Reductor scaun auto")]) assert.deepEqual(parse(bad), []);
});

test("Sizeer matches model before truncation and ignores crossed out prices", () => {
  const card = '<div data-offer-id="1" data-name="ADIDAS SAMBA" data-price="359.99"><a href="/samba-1" class="title ui-link">Samba</a>' +
    '<span aria-label="359,99 RON Preț actual" class="main-price is-medium">359,99 RON</span><span class="old-price">720,00 RON</span></div>';
  const parse = h => parsers["sizeer.ro"](h, 1, "adidas samba").items;
  assert.equal(parse(card.replace("SAMBA","GAZELLE").replace("/samba-1","/gazelle")+card)[0].priceRon,359.99);
  for (const bad of [card.replace("359.99", "100"),card.replace("/samba-1","//evil")]) assert.deepEqual(parse(bad), []);
});

test("JYSK accepts local online pieces at current price, ignoring store-only inventory and unit quotes", () => {
  const product = { title:"Perna alba", url:"/dormitor/perne/alba", price:{text:"99 Lei",unit:"/buc",beforePrice:"129 Lei"}, onlineSales:true };
  const payload = JSON.stringify({ catalog:"PC_COM_RO", groups:[{products:[product]}] }).replaceAll('"',"&quot;");
  const html = '<div data-jysk-react-component="PLPContainer" data-jysk-react-properties="' + payload + '">';
  const parse = h => parsers["jysk.ro"](h).items;
  assert.equal(parse(html)[0].priceRon,99);
  for (const bad of [html.replace("true","false"),html.replace("/buc","/kg"),html.replace("PC_COM_RO","PC_COM_BG"),html.replace("{","")]) assert.deepEqual(parse(bad),[]);
});

test("Elefant joins prices to exact product IDs without asserting unverified stock", () => {
  const id = "95ec70c8-99d7-4369-8390-ac489581c588";
  const product = {id,name:"Dune",price:"44.99",list:"Product Search Results"};
  const html = '<a href="https://www.elefant.ro/dune_'+id+'"></a><script>window.ish.GTMproducts.push(\n'+JSON.stringify(product)+'\n);</script>';
  const parse = h => parsers["elefant.ro"](h).items;
  assert.equal(parse(html)[0].priceRon,44.99);
  assert.equal(parse(html)[0].availability,"unknown");
  for (const bad of [html.replace(id, "wrong-id"),html.replace("Product Search Results","Suggestions"),html.replace("44.99","0"),html.replace("{","")]) assert.deepEqual(parse(bad),[]);
});

test("JD Sports shares Spark pricing but only returns the selected product family and the JD domain", () => {
  const card = '<div data-offer-id="1" data-name="NIKE AIR FORCE" data-price="299.99"><a href="/copii/sneakers/nike-air-force-123" class="title spark-link">Nike</a>' +
    '<div aria-label="299,99 RON Pret actual" class="main-price is-medium">299,99 RON</div>';
  assert.equal(parsers["jdsports.ro"](card, 5, "nike air force").items[0].url, "https://www.jdsports.ro/copii/sneakers/nike-air-force-123");
  assert.deepEqual(parsers["jdsports.ro"](card, 5, "nike dunk").items, []);
});

test("Deichmann takes the model and selling price from a single product tile", () => {
  const card = '<deich-lib-product-tile><a href="/ro-ro/p/adidas-sneaker-128946"></a><span data-id="selling-price" class="price text-price-sale"><!----> 279,99 lei </span>' +
    '<span data-id="cross-price">399,99 lei</span><h2 class="brandname"> adidas </h2><h3 class="taglist"> VL COURT BOLD Sneaker </h3></deich-lib-product-tile>';
  const parse = h => parsers["deichmann.com"](h, 5, "adidas").items;
  assert.equal(parse(card)[0].title, "adidas VL COURT BOLD Sneaker");
  assert.equal(parse(card)[0].priceRon, 279.99);
  assert.deepEqual(parse(card.replace("selling-price", "other")), []);
});

test("CCC verifies image and product identifiers and ignores unavailable stock and the original price", () => {
  const card = '<o-product-box><a href="/ro/ro/p/adidas-shoe-5906751534083"><img src="https://necom-cdn.ccc.eu/photos/5906751534083_1-mobile" alt="adidas VL Black"></a>' +
    '<span data-testid="product-discounted-price"> 129,90&nbsp;lei </span><span data-testid="product-original-price"> 200,00&nbsp;lei </span></o-product-box>';
  const parse = h => parsers["ccc.eu"](h, 5, "adidas").items;
  assert.equal(parse(card)[0].priceRon,129.90);
  for (const bad of [card.replace("5906751534083","5906751534084"),card.replace("<a ", '<a id="sold-out-sticker" '),card.replace("discounted-price","bogus")]) assert.deepEqual(parse(bad),[]);
});

test("Mezoni requires a matching add-to-cart ID and ignores minimum prices", () => {
  const card = '<li class="products-list__item example"><a class="products-list__item-a" href="https://www.mezoni.ro/sofa-123">' +
    '<h2 class="products-list__item-headline-name">Canapea extensibila</h2><p class="products-list__item-price-minimum">1.600 Lei</p>' +
    '<p class="products-list__item-price">1.200 Lei</p></a><button class="products-list__item-add-to-cart example" data-product="123">Cart</button></li>';
  const parse = h => parsers["mezoni.ro"](h, 5, "canapea").items;
  assert.equal(parse(card)[0].priceRon,1200);
  assert.deepEqual(parse(card.replace("sofa-123","sofa-125")),[]);
});
