import test from "node:test";
import assert from "node:assert/strict";
import { parseAutovitHtml } from "./autovit.js";

const article = (url, title, price = '') => `<article><a href="${url}"><h2>${title}</h2></a>${price}</article>`;
const schema = offers => `<script type="application/ld+json">${JSON.stringify({ mainEntity: { itemListElement: offers } })}</script>`;
const offer = (name, price, url = '') => ({ itemOffered: { name, url }, priceSpecification: { price, priceCurrency: 'EUR' } });

test("Autovit fills missing prices by identity despite dropped cards and shuffled JSON-LD", () => {
  const html = article('/autoturisme/bmw', 'BMW') + article('/autoturisme/anunt/bmw-a.html', 'BMW X5') + article('/autoturisme/anunt/bmw-b.html', 'BMW X3') +
    schema([offer('BMW X3', 20000, '/autoturisme/anunt/bmw-b.html'), offer('BMW X5', 30000, '/autoturisme/anunt/bmw-a.html')]);
  assert.deepEqual(parseAutovitHtml(html, 10).items.map(item => item.price), ['30000 EUR', '20000 EUR']);
});

test("Autovit accepts unique title evidence but does not guess among duplicate models", () => {
  const html = article('/autoturisme/anunt/a.html', 'BMW X5') + article('/autoturisme/anunt/b.html', 'BMW X3') +
    schema([offer('BMW X5', 10000), offer('BMW X5', 20000), offer('BMW X3', 25000)]);
  assert.deepEqual(parseAutovitHtml(html, 10).items.map(item => item.price), ['', '25000 EUR']);
});

test("Autovit keeps displayed prices and ignores prices outside the article", () => {
  const html = article('/autoturisme/anunt/a.html', 'BMW X5', '35000 EUR') + article('/autoturisme/anunt/b.html', 'BMW X3') + '<footer>Oferta 500 EUR</footer>' + schema([offer('BMW X5', 10000)]);
  assert.deepEqual(parseAutovitHtml(html, 10).items.map(item => item.price), ['35000 EUR', '']);
});

const car = (id, mileage) => article('/autoturisme/anunt/' + id + '.html', 'BMW X5',
  'Garanție 50 000 km <dd data-parameter="mileage">' + mileage + ' km</dd>');
const carOffer = (km, price, unitCode = 'KMT') => ({
  ...offer('BMW X5', price),
  itemOffered: { name: 'BMW X5', mileageFromOdometer: { value: String(km), unitCode } }
});

test('Autovit pairs repeated model names with unique labeled odometers independently of schema order', () => {
  const html = car('first', '32&nbsp;825') + car('second', '114000') +
    schema([carOffer(114000, '31000'), carOffer(32825, '72500')]);
  const { items } = parseAutovitHtml(html, 10);
  assert.deepEqual(items.map(item => item.price), ['72500 EUR', '31000 EUR']);
  assert.deepEqual(items.map(item => item.currency), ['EUR', 'EUR']);
  assert.equal(items[0].condition, '32 825 km');
});

test('Autovit leaves ambiguous vehicles, unlabelled distances and conflicting units unpriced', () => {
  const same = car('a', '1') + car('b', '1');
  for (const html of [
    same + schema([carOffer(1, 20000)]),
    same + schema([offer('BMW X5', 20000)]),
    car('a', '1') + schema([carOffer(1, 20000), carOffer(1, 45000)]),
    car('a', '1') + schema([carOffer(1, 20000, 'SMI')]),
    car('a', '1') + schema([carOffer(50000, 20000)]),
    article('/autoturisme/anunt/a.html', 'BMW X5', 'Garanție 50 000 km') + schema([carOffer(50000, 20000)]),
    car('a', '1') + schema([carOffer(1, 'negociabil')]),
    car('a', '1') + schema([{ ...carOffer(1, 20000), priceSpecification: { price: 20000 } }])
  ]) {
    const { items } = parseAutovitHtml(html, 10);
    assert.ok(items.length);
    assert.ok(items.every(item => !item.price && !item.currency));
  }
});

test('Autovit derives displayed currency from the actual price, independently of other text', () => {
  const html = article('/autoturisme/anunt/a.html', 'BMW X5 Euro 6', '123 000 RON');
  assert.equal(parseAutovitHtml(html, 10).items[0].currency, 'RON');
});
