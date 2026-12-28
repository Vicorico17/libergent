import test from "node:test";
import assert from "node:assert/strict";
import { parsers, searchUrls } from "./ro-recovery.js";

test("Romanian search routes encode user terms and stay on the selected domain", () => {
  for (const [site, build] of Object.entries(searchUrls)) {
    const url = new URL(build("gresie / albă & disponibilă"));
    assert.equal(url.hostname.replace(/^www\./, ""), site);
    assert.match(url.href, /gresie%20%2F%20alb%C4%83%20%26/);
    assert.throws(() => build(".."));
  }
});

test("Micul Mester ignores old prices, unavailable products and duplicate cards", () => {
  const card = '<article><a href="https://www.miculmester.ro/agrotextil" class="line-clamp-2">Agrotextil<span>60 cm</span></a><del>99 Lei</del><span class="font-display font-extrabold">79,99 Lei</span>În stoc<button x-data="mmCardAdd(10, 1)"></button></article>';
  const parse = parsers["miculmester.ro"];
  const result = parse(card + card);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].price, "79,99 Lei");
  assert.equal(parse(card.replace("În stoc", "Indisponibil")).items.length, 0);
  assert.equal(parse(card.replace("www.miculmester.ro", "other.example")).items.length, 0);
});

test("Ambient labels units and quote-only prices instead of treating units as a pack", () => {
  const card = '<div class="row mx-0 prod-item"><a class="prod-item-link" href="https://www.ambient.ro/gresie-alba" title="Gresie &amp; faianță"><p class="prod-item-price py-2"><strong>49,90 Lei</strong><span>/MP</span><small>59,90 Lei</small></p></div>';
  const [item] = parsers["ambient.ro"](card).items;
  assert.equal(item.price, "49,90 Lei");
  assert.equal(item.priceUnit, "MP");
  assert.equal(item.availability, "unknown");
  assert.match(item.title, /Gresie & faianță · preț pe MP \(cerere ofertă\)/);
});

test("Prăvălia cu Cărți requires the current price and explicit stock on each article", () => {
  const card = '<article data-analytics-item-name="Book"><a href="https://pravaliacucarti.ro/produs/book"></a><p data-stock="in_stock"></p><strong class="bd-price">71,91 lei</strong><s>89,89 lei</s></article>';
  const parse = parsers["pravaliacucarti.ro"];
  assert.equal(parse(card).items[0].price, "71,91 lei");
  assert.equal(parse(card.replace("in_stock", "out_of_stock") + card.replace("bd-price", "old-price")).items.length, 0);
});
