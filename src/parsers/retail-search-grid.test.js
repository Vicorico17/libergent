import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSiteHtml } from '../site-html-parser.js';
import { getSite } from '../sites.js';

function parse(domain, html, limit = 20) {
  const site = getSite(domain);
  const query = 'hrana caine';
  return parseSiteHtml({ site, query, html, limit, url: site.searchUrl(query) });
}

const card = (slug, amount = '192,99 lei') => '<product-card><div class="product-card-wrapper">' +
  '<img src="//animax.ro/cdn/shop/products/dog.png">' +
  '<div class="title-price-wrap"><a href="/products/' + slug + '?_sid=private&amp;_pos=1">' +
  'Hrana <strong>pentru caini</strong> 5 kg</a>' +
  '<del>249,90 lei</del><div class="price__sale flex">' +
  '<span class="price-item price-item--sale price-item--last"><span class="text-blue">' +
  amount + '</span></span></div><small class="unit-price">38,59 lei</small></div></div></product-card>';

test('Animax scopes prices to grid cards, strips tracking and ignores recommendations', () => {
  const html = card('banner') + '<div class="collection" id="product-grid">' +
    card('malformed', '') + card('dog-food') + card('dog-food') + card('other','30 lei') + '</div>' + card('footer');
  const { items } = parse('animax.ro', html);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Hrana pentru caini 5 kg');
  assert.equal(items[0].url, 'https://animax.ro/products/dog-food');
  assert.equal(items[0].imageUrl, 'https://animax.ro/cdn/shop/products/dog.png');
  assert.deepEqual(items.map(item => item.price), ['192,99 lei', '30 lei']);
  assert.equal(parse('animax.ro', html, 1).items.length, 1);
  assert.equal(parse('animax.ro', card('navigation')).totalResults, null);
});

test('explicit empty grids stay empty despite navigation prices', () => {
  const menu = '<a href="/some-iphone-phone-12345.html">Smartphone iPhone</a><span>1999 lei</span>';
  const empty = '<div class="noResults" style="margin:10px">CRITERIILE DE FILTRARE SELECTATE DE DUMNEAVOASTRA NU AU RETURNAT NICI UN REZULTAT!</div><div class="product_grid tw-grid"></div>';
  for (const [site, state] of [['evomag.ro', empty], ['autohut.ro', '<div class="gol"><h2>Nimic gasit in depozit pentru „anvelope”</h2></div>']]) {
    const result = parse(site, menu + state);
    assert.deepEqual(result.items, []);
    assert.equal(result.totalResults, 0);
    assert.equal(result.hasNextPage, false);
    assert.equal(parse(site, '<div class="product_grid"></div>').totalResults, null);
  }
});

test('retailer shells and sidebar cards do not imply successful inventory', () => {
  for (const [site, html] of [
    ['regatuljocurilor.ro', '<div class="product-item"><span class="price">99 RON</span></div><div id="js-product-list"><section class="page-not-found"></section></div>'],
    ['ikea.com', '<main data-namespace="search-results"></main>'],
    ['bookzone.ro', '<div class="cat-content__container"></div>'],
    ['aboutyou.ro', '<script>{"searchResults":["/search/:term"]}</script>']
  ]) {
    assert.equal(parse(site, html).totalResults, null);
    assert.deepEqual(parse(site, html).items, []);
  }
});
