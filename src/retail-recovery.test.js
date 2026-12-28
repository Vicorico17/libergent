import test from 'node:test';
import assert from 'node:assert/strict';
import { runSearch } from './search.js';
import { SITES } from './sites.js';
import worker from './worker.js';

function gridCard(tag, name, path) {
  return '<cx-altex-product-grid-item><a class="product-card-link" href="' + path + '">' +
    '<h3 class="product-title">' + name + '</h3><div class="stock-status in-stock"> In stoc <!----></div>' +
    '<cx-' + tag + '-product-price><div class="product-price-section" aria-label="Pret produs nou">' +
    '<span class="lowest-installment-price">100 lei / luna</span><span class="old-price">5600 lei</span>' +
    '<div class="current-price"><!----><span class="price-main"> 4.499 </span>' +
    '<span class="price-decimal"> ,99&nbsp;lei </span></div></div></cx-' + tag + '-product-price></a>' +
    '<button aria-label="Adauga in cos, ' + name + '"></button></cx-altex-product-grid-item>';
}

test('MediaGalaxy reads the current price from in-stock cards of the exact phone edition', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), 'https://mediagalaxy.ro/ro/cauta/iphone%2016');
    const card = gridCard('altex', 'Telefon Apple iPhone 16 128GB', '/ro/iphone-16/p/PHONE');
    return new Response(card + card.replace('/PHONE', '/SOLD').replace('in-stock', 'out-of-stock')
      + card.replace('/PHONE', '/PRO').replace('16 128GB', '16 Pro 128GB'));
  });
  const r = await runSearch({ site: SITES['mediagalaxy.ro'], provider: 'direct', query: 'iphone 16', limit: 5, maxPages: 1 });
  assert.equal(r.eligibleItemCount, 1);
  assert.equal(r.items[0].url, 'https://mediagalaxy.ro/ro/iphone-16/p/PHONE');
  assert.equal(r.items[0].priceRon, 4499.99);
  assert.equal(r.items[0].availability, 'in_stock');
});

test('listing enrichment accepts the registered Romanian Thomann domain but rejects lookalikes', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return new Response('<script type="application/ld+json">{"@type":"Product","name":"Yamaha P-45","offers":{"price":1599,"priceCurrency":"RON"}}</script>');
  });
  const request = host => worker.fetch(new Request(`https://libergent.test/api/marketplace/details?url=${encodeURIComponent(`https://${host}/yamaha_p_45_b.htm`)}`), {});
  assert.equal((await request('www.thomann.ro')).status, 200);
  assert.equal((await request('www.thomann.ro.evil.test')).status, 400);
  assert.equal((await request('bricostore.ro')).status, 200);
  assert.equal((await request('bricostore.ro.evil.test')).status, 400);
  assert.equal(calls, 2);
});

test('Bricodepot follows the verified Bricostore migration for search and product URLs', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), 'https://bricostore.ro/ro/cauta/bormasina%20bosch');
    const card = gridCard('bricodepot', 'Bormasina Bosch GSB 600', '/ro/scule/bormasina-bosch/p/DRILL');
    return new Response(card + card.replace('/DRILL', '/UNIT').replace('99&nbsp;lei', '99&nbsp;lei / mp')
      + card.replace('/DRILL', '/OPEN').replace('Pret produs nou', 'Pret resigilat'));
  });
  const r = await runSearch({ site: SITES['bricodepot.ro'], provider: 'direct', query: 'bormasina bosch', limit: 5, maxPages: 1 });
  assert.equal(r.eligibleItemCount, 1);
  assert.equal(r.items[0].url, 'https://bricostore.ro/ro/scule/bormasina-bosch/p/DRILL');
  assert.equal(r.items[0].priceRon, 4499.99);
});
