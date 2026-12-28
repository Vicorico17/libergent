import test from "node:test";
import assert from "node:assert/strict";
import { ikeaSearchUrl, parseIkeaHtml } from "./ikea.js";
import { bookzoneSearchUrl, parseBookzoneHtml } from "./bookzone.js";
import { parseRegatulJocurilorHtml } from "./regatuljocurilor.js";

test("Romanian catalog routes prefer specific matches and retain general search", () => {
  assert.match(ikeaSearchUrl("Canapea extensibil\u0103"), /canapele-extensibile-10663/);
  assert.match(ikeaSearchUrl("scaun de birou"), /scaune-de-birou/);
  assert.match(ikeaSearchUrl("A & B"), /search\/\?q=A%20%26%20B$/);
  assert.match(bookzoneSearchUrl("Harry Potter 2"), /autor\/j-k-rowling$/);
  assert.match(bookzoneSearchUrl("Dune"), /autor\/frank-herbert$/);
  assert.match(bookzoneSearchUrl("Dunedin"), /cautare\?term=Dunedin$/);
});

test("IKEA counts every card and excludes non-RON prices", () => {
  const card = '<div data-testid="plp-product-card" data-price="300" data-currency="RON"><a class="plp-product__image-link" href="https://www.ikea.com/ro/ro/p/birou"><img alt="Birou"></a></div>';
  const result = parseIkeaHtml(card.replace("RON", "EUR") + card, 3);
  assert.equal(result.rawItemCount, 2);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].availability, "unknown");
});

test("Bookzone author pages exclude notification-only cards and old prices", () => {
  const card = '<div class="author__main-item"><a class="pi-a-img" href="/carte/image"></a><a class="pi-a" href="/carte/dune" title="Dune"></a><span class="pi-price-old">60</span><span class="pi-price">45,90 Lei</span><button title="Adauga in cos"></button></div>';
  const result = parseBookzoneHtml('<h1 class="author__main-title">Carti scrise de Frank Herbert</h1>' +
    card.replace("Adauga in cos", "Alerta").replace("/dune", "/other") + card, 3, { origin: "https://bookzone.ro" });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].url, "https://bookzone.ro/carte/dune");
  assert.equal(result.items[0].title, "Dune \u2013 Frank Herbert");
  assert.equal(result.items[0].price, "45.9 Lei");
});

test("Regatul ignores sold-out games and unrelated cards on empty pages", () => {
  const card = '<div class="product-miniature js-product-miniature"><h3 class="product-title"><a href="/ro/catan">Catan</a></h3><span class="price">200 RON</span><div class="stock">In stoc</div></div>';
  const empty = '<div id="js-product-list"><section id="content" class="page-content page-not-found"><p>Cauta din nou</p></section></div>';
  assert.equal(parseRegatulJocurilorHtml(card + empty).totalResults, 0);
  assert.equal(parseRegatulJocurilorHtml(card + empty).items.length, 0);
  assert.equal(parseRegatulJocurilorHtml(card.replace("In stoc", "Stoc epuizat")).items.length, 0);
  assert.equal(parseRegatulJocurilorHtml(card).items[0].availability, "in_stock");
});
