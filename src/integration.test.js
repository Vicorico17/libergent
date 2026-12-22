import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticateIntegration, keyHash, parseIntegrationQuery, handleIntegration, IntegrationGateway, searchIntegration, fetchIntegrationDetail } from './integration.js';
import { classifyFur, normalizeIntegrationListing } from './integration-listings.js';
import worker from './worker.js';
const token = 'lg_blana0001.' + 'a'.repeat(43);
const config = { id: 'blana', scopes: ['search:read', 'listings:details'], sites: ['olx.ro', 'publi24.ro'], perMinute: 10, perDay: 100, expiresAt: '2099-01-01T00:00:00Z' };
const request = (query = 'q=haina+blana&details=false', credential = token) => new Request(`https://example.test/api/integrations/v1/search?${query}`, { headers: { authorization: `Bearer ${credential}` } });
async function env(overrides = {}) { return { LIBERGENT_INTEGRATIONS_ENABLED: '1', LIBERGENT_INTEGRATION_KEYS: JSON.stringify([{ ...config, keyHash: await keyHash(token), ...overrides }]) }; }
function storage() {
  const data = new Map(); let tail = Promise.resolve();
  const store = { get: async k => structuredClone(data.get(k)), put: async (k,v) => data.set(k, structuredClone(v)), delete: async keys => { for (const k of Array.isArray(keys) ? keys : [keys]) data.delete(k); }, list: async ({ prefix }) => new Map([...data].filter(([k]) => k.startsWith(prefix))), transaction: fn => { const result = tail.then(() => fn(store)); tail = result.catch(() => {}); return result; } };
  return store;
}
test('credentials fail closed: absent, malformed, revoked, expired, scopes, config', async () => {
  assert.equal((await handleIntegration(request(), {})).status, 404);
  for (const bad of ['', 'session-token', token + 'x']) assert.equal((await authenticateIntegration(request(undefined, bad), await env())).response.status, 401);
  for (const change of [{ revoked: true }, { expiresAt: '2000-01-01' }, { expiresAt: 'invalid' }]) assert.equal((await authenticateIntegration(request(), await env(change))).response.status, 401);
  assert.equal((await authenticateIntegration(request(), await env({ scopes: [] }))).response.status, 403);
  assert.equal((await authenticateIntegration(request(), await env({ perDay: 0 }))).response.status, 503);
  assert.equal((await handleIntegration(request(), await env())).status, 503);
});
test('versioned Worker routing stays gated and MCP remains disabled', async () => {
  assert.equal((await worker.fetch(request(), {}, {})).status, 404);
  assert.equal((await worker.fetch(new Request('https://example.test/mcp'), {}, {})).status, 404);
});
test('strict parameters and source/detail scopes', () => {
  for (const q of ['q=x&limit=21', 'q=x&limit=1.5', 'q=x&sites=evil.test', 'q=x&sites=okazii.ro', 'q=x&refresh=1', 'q=x&q=y', 'q=x&material=genuine', 'q=x&category=coat', 'q=x&details=yes', 'q=']) {
    assert.throws(() => parseIntegrationQuery(new URL(request(q).url), config));
  }
  assert.throws(() => parseIntegrationQuery(new URL(request('q=x').url), { ...config, scopes: ['search:read'] }), /insufficient_scope/);
});
test('multilingual coat/material evidence, conservative exclusions and claims', () => {
  for (const title of ['Haina de blana naturala', 'Real fur coat', 'Manteau en fourrure naturelle']) {
    const c = classifyFur({ title }); assert.equal(c.category, 'full_fur_coat'); assert.equal(c.material, 'natural'); assert.ok(c.evidence.length); assert.equal(c.independentlyVerified, false); assert.equal(c.authenticity, null);
  }
  assert.equal(classifyFur({ title: 'Faux fur coat' }).material, 'synthetic');
  assert.equal(classifyFur({ title: 'Palton cu guler de blana naturala' }).category, 'fur_trim_only_or_ambiguous');
  assert.equal(classifyFur({ title: 'Caciula de blana' }).category, 'accessory');
  assert.equal(classifyFur({ title: 'Haina de blana' }).material, 'unknown');
  assert.equal(classifyFur({ title: 'Not real fur coat' }).material, 'unknown');
  assert.equal(classifyFur({ title: 'Faux mink fur coat' }).material, 'unknown');
  assert.equal(classifyFur({ title: 'Cumpar haina de blana naturala' }).category, 'unknown');
  assert.equal(classifyFur({ title: 'Telefon', imageUrl: 'https://test/fur-coat.jpg' }).category, 'unknown');
});
test('missing fields explicit, original images preserved, no invented availability', () => {
  const item = normalizeIntegrationListing({ title: 'Haina', url: 'https://www.olx.ro/item', imageUrl: 'https://cdn.test/1' }, 'olx.ro');
  for (const k of ['price', 'currency', 'location', 'description', 'size', 'measurements', 'material', 'lastVerifiedAt']) assert.equal(item[k], null);
  assert.deepEqual(item.galleryImages, []); assert.equal(item.availability, 'unknown'); assert.equal(item.mainImage.sourceUrl, item.url);
  assert.equal(normalizeIntegrationListing({}, 'olx.ro', { availability: 'InStock' }, '2026-01-01').availability, 'active');
  assert.equal(normalizeIntegrationListing({}, 'olx.ro', { availability: 'removed' }, '2026-01-01').availability, 'removed');
});
test('partial sources, detail failures, and filtering after enrichment', async () => {
  const p = { query: 'haina blana', sites: ['olx.ro', 'publi24.ro'], details: true, category: 'full_fur_coat', material: 'natural', limit: 20 };
  const result = await searchIntegration(p, { search: async ({ site }) => {
    if (site === undefined || site.key === 'bad') throw Error('bad');
    if (site === (await import('./sites.js')).getSite('publi24.ro')) throw Error('source failure with secret');
    return { items: [{ title: 'Haina de blana', url: 'https://www.olx.ro/item' }, { title: 'Palton cu guler blana', url: 'https://www.olx.ro/other' }] };
  }, details: async url => { if (url.endsWith('other')) throw Error('fail'); return { description: 'Blana naturala', status: 'verified' }; } });
  assert.equal(result.items.length, 1); assert.equal(result.partial, true); assert.equal(result.sources[1].error, 'source_unavailable');
});
test('timeouts bound even a noncooperative source', async () => {
  const result = await searchIntegration({ query: 'x', sites: ['olx.ro'], details: false, category: 'any', material: 'any', limit: 20 }, { search: () => new Promise(() => {}), searchTimeoutMs: 5 });
  assert.equal(result.sources[0].error, 'timeout'); assert.equal(result.partial, true);
});
test('details reject SSRF and redirects, distinguish gone and malformed/challenge HTML', async () => {
  for (const url of ['http://www.olx.ro/a', 'https://olx.ro.evil.test/a', 'https://user@olx.ro/a', 'https://127.0.0.1/a']) await assert.rejects(fetchIntegrationDetail(url, undefined, () => { throw Error('must not fetch'); }), /unsupported_url/);
  assert.equal((await fetchIntegrationDetail('https://olx.ro/a', undefined, async () => new Response('', { status: 410 }))).availability, 'removed');
  await assert.rejects(fetchIntegrationDetail('https://olx.ro/a', undefined, async () => new Response('', { status: 302 })), /detail_unavailable/);
  await assert.rejects(fetchIntegrationDetail('https://olx.ro/a', undefined, async () => new Response('<html>challenge</html>')), /detail_unverified/);
});
test('persistent quota applies atomically including cache hits across restarts', async () => {
  const state = { storage: storage() }; const e = await env({ perMinute: 2 });
  let calls = 0;
  const search = async () => { calls++; return { searchedAt: new Date().toISOString(), expiresAt: new Date(Date.now()+900000).toISOString(), sources: [{ status: 'ok' }], items: [] }; };
  const gateway = new IntegrationGateway(state, e); gateway.search = search;
  const responses = await Promise.all([gateway.fetch(request()), gateway.fetch(request()), gateway.fetch(request())]);
  assert.deepEqual(responses.map(r => r.status).sort((a, b) => a - b), [200,200,429]); assert.equal(calls, 1);
  const restarted = new IntegrationGateway(state, e); restarted.search = search;
  assert.equal((await restarted.fetch(request())).status, 429);
});
test('cache survives restart; revocation is checked before cache; daily quota independent', async () => {
  const state = { storage: storage() }; const e = await env(); let calls = 0;
  const g = new IntegrationGateway(state, e); g.search = async () => { calls++; return { searchedAt: new Date().toISOString(), expiresAt: new Date(Date.now()+900000).toISOString(), sources: [{ status: 'ok' }], items: [] }; };
  await g.fetch(request());
  const next = new IntegrationGateway(state, e);
  assert.equal((await (await next.fetch(request())).json()).cache.status, 'hit'); assert.equal(calls, 1);
  assert.equal((await new IntegrationGateway(state, await env({ revoked: true })).fetch(request())).status, 401);
  await state.storage.put('usage', { minute: 0, minuteCount: 0, day: Math.floor(Date.now()/86400000), dayCount: 100 });
  assert.equal((await next.fetch(request())).status, 429);
});
test('expired entries refresh and all-source failures never become cache hits', async () => {
  const state = { storage: storage() }; const g = new IntegrationGateway(state, await env()); let calls = 0;
  const params = parseIntegrationQuery(new URL(request().url), config);
  const key = `cache:${await keyHash(JSON.stringify(params))}`;
  await state.storage.put(key, { expiresAt: '2000-01-01T00:00:00Z' });
  g.search = async () => { calls++; return { searchedAt: new Date().toISOString(), expiresAt: new Date(Date.now()+900000).toISOString(), sources: [{ status: 'failed' }], items: [], partial: true }; };
  assert.equal((await g.fetch(request())).status, 502); assert.equal((await g.fetch(request())).status, 502); assert.equal(calls, 2);
});
test('rotation shares integration quota and changed source scopes reject cached queries', async () => {
  const state = { storage: storage() }; const rotated = 'lg_blana0002.' + 'b'.repeat(43);
  const e = await env({ perDay: 1 });
  const records = JSON.parse(e.LIBERGENT_INTEGRATION_KEYS);
  records.push({ ...records[0], keyHash: await keyHash(rotated) });
  e.LIBERGENT_INTEGRATION_KEYS = JSON.stringify(records);
  const g = new IntegrationGateway(state, e);
  g.search = async () => ({ searchedAt: new Date().toISOString(), expiresAt: new Date(Date.now()+900000).toISOString(), sources: [{ status: 'ok' }], items: [] });
  assert.equal((await g.fetch(request())).status, 200);
  assert.equal((await g.fetch(request(undefined, rotated))).status, 429);
  assert.equal((await handleIntegration(request(), await env({ sites: ['publi24.ro'] }))).status, 400);
});
test('structured detail exposes gallery, size, material, and labeled measurements', async () => {
  const html = '<script type="application/ld+json">' + JSON.stringify({ '@type': 'Product', name: 'Haina de blana', size: 'M', material: 'blana naturala', image: ['https://cdn.test/a', 'https://cdn.test/b'], additionalProperty: [{ name: 'Measurements', value: 'chest 90 cm' }], offers: { price: 120, priceCurrency: 'RON', availability: 'https://schema.org/InStock' } }) + '</script>';
  const detail = await fetchIntegrationDetail('https://olx.ro/item', undefined, async () => new Response(html));
  const listing = normalizeIntegrationListing({ url: 'https://olx.ro/item' }, 'olx.ro', detail, new Date().toISOString());
  assert.equal(listing.size, 'M'); assert.equal(listing.material, 'blana naturala'); assert.equal(listing.measurements, 'chest 90 cm'); assert.equal(listing.galleryImages.length, 1); assert.equal(listing.price, 120); assert.equal(listing.currency, 'RON');
});
test('BLANĂ adapter owns the query, keeps key server-side, hides removed listings and bounds CDN age', async () => {
  const { default: handler } = await import('../examples/blana/api/catalog.mjs');
  const previousFetch = globalThis.fetch;
  const previousOrigin = process.env.LIBERGENT_API_ORIGIN;
  const previousKey = process.env.LIBERGENT_INTEGRATION_KEY;
  process.env.LIBERGENT_API_ORIGIN = 'https://api.example.test'; process.env.LIBERGENT_INTEGRATION_KEY = token;
  const headers = {}; let code, body;
  const res = { setHeader: (k,v) => { headers[k] = v; }, status: n => { code = n; return res; }, json: data => { body = data; } };
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url.hostname, 'api.example.test'); assert.equal(url.searchParams.get('category'), 'full_fur_coat');
      assert.equal(options.headers.Authorization, `Bearer ${token}`);
      return Response.json({ apiVersion: '1', partial: false, expiresAt: new Date(Date.now()+60000).toISOString(), items: [{ availability: 'removed' }, { availability: 'unknown' }] });
    };
    await handler({ method: 'GET', url: '/api/catalog?q=evil' }, res);
    assert.equal(code, 200); assert.equal(body.items.length, 1); assert.ok(!JSON.stringify(body).includes(token));
    assert.match(headers['Vercel-CDN-Cache-Control'], /s-maxage=(59|60)$/);
    globalThis.fetch = async () => new Response('', { status: 429, headers: { 'retry-after': '20' } });
    await handler({ method: 'GET' }, res); assert.equal(code, 503); assert.equal(headers['Cache-Control'], 'no-store'); assert.equal(headers['Retry-After'], '20');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousOrigin === undefined) delete process.env.LIBERGENT_API_ORIGIN; else process.env.LIBERGENT_API_ORIGIN = previousOrigin;
    if (previousKey === undefined) delete process.env.LIBERGENT_INTEGRATION_KEY; else process.env.LIBERGENT_INTEGRATION_KEY = previousKey;
  }
});

test('multi-source sampling shares the 20-item budget instead of starving later sources', async () => {
  const params = { query: 'iphone', sites: ['olx.ro', 'publi24.ro', 'okazii.ro'], details: false, category: 'any', material: 'any', limit: 20 };
  const result = await searchIntegration(params, { search: async ({ site }) => ({ items: Array.from({ length: 20 }, (_, index) => ({ title: `iphone ${index}`, url: `https://${site.key}/item-${index}` })) }) });
  assert.equal(result.inspectedCount, 20);
  assert.deepEqual(result.items.slice(0, 3).map(item => item.source), params.sites);
  assert.deepEqual(params.sites.map(source => result.items.filter(item => item.source === source).length), [7, 7, 6]);
  for (const source of params.sites) {
    assert.deepEqual(result.items.filter(item => item.source === source).map(item => +item.title.split(' ')[1]), Array.from({ length: result.items.filter(item => item.source === source).length }, (_, index) => index));
  }
  assert.equal(Date.parse(result.expiresAt) - Date.parse(result.searchedAt), 900000);
});

test('duplicate URLs consume one detail request and do not waste the candidate budget', async () => {
  const urls = [];
  const result = await searchIntegration({ query: 'phone', sites: ['olx.ro'], details: true, category: 'any', material: 'any', limit: 20 }, {
    search: async () => ({ items: [null, { title: 'phone', url: 'https://olx.ro/item#photo1' }, { title: 'phone', url: 'https://olx.ro/item#photo2' },
      { title: 'phone', url: 'https://olx.ro/item?id=2' }, { title: 'phone', url: 'https://olx.ro/item?id=3' }] }),
    details: async url => { urls.push(url); return { status: 'verified' }; }
  });
  assert.equal(result.items.length, 3); assert.equal(result.inspectedCount, 3); assert.equal(urls.length, 3);
  assert.ok(urls.includes('https://olx.ro/item?id=2')); assert.ok(urls.includes('https://olx.ro/item?id=3'));
});

test('empty, blocked and malformed sources do not suppress a working source', async () => {
  const params = { query: 'iphone', sites: ['olx.ro', 'publi24.ro', 'okazii.ro'], details: false, category: 'any', material: 'any', limit: 20 };
  const result = await searchIntegration(params, { search: async ({ site }) => {
    if (site.key === 'olx.ro') return { items: [] };
    if (site.key === 'okazii.ro') return { items: { error: 'private response' } };
    return { items: [{ title: 'iphone', url: 'https://publi24.ro/item' }] };
  } });
  assert.equal(result.items.length, 1); assert.equal(result.partial, true);
  assert.equal(result.sources[0].status, 'ok'); assert.equal(result.sources[2].status, 'failed');
  assert.equal(result.sources[2].error, 'source_unavailable');
  assert.equal(Date.parse(result.expiresAt) - Date.parse(result.searchedAt), 60000);
});

test('detail failures shorten freshness even when every search source succeeds', async () => {
  const result = await searchIntegration({ query: 'phone', sites: ['olx.ro'], details: true, category: 'any', material: 'any', limit: 20 }, {
    search: async () => ({ items: [{ title: 'phone', url: 'https://olx.ro/item' }] }), details: async () => { throw Error('unavailable'); }
  });
  assert.equal(result.partial, true); assert.equal(result.items[0].detailStatus, 'unavailable');
  assert.equal(Date.parse(result.expiresAt) - Date.parse(result.searchedAt), 60000);
});

test('partial cache refreshes after a minute, including snapshots written before the shorter TTL', async t => {
  const start = Date.parse('2026-10-30T12:00:00Z'); let now = start;
  t.mock.method(Date, 'now', () => now);
  const state = { storage: storage() }; const gateway = new IntegrationGateway(state, await env()); let calls = 0;
  const params = parseIntegrationQuery(new URL(request().url), config);
  const key = `cache:${await keyHash(JSON.stringify(params))}`;
  await state.storage.put(key, { searchedAt: new Date(start).toISOString(), expiresAt: new Date(start + 900000).toISOString(), partial: true, sources: [{ status: 'ok' }, { status: 'failed' }], items: [] });
  gateway.search = async () => { calls++; return { searchedAt: new Date(now).toISOString(), expiresAt: new Date(now + 900000).toISOString(), partial: false, sources: [{ status: 'ok' }], items: [] }; };
  const cached = await (await gateway.fetch(request())).json();
  assert.equal(cached.cache.status, 'hit'); assert.equal(Date.parse(cached.expiresAt), start + 60000);
  now += 60001;
  const recovered = await (await gateway.fetch(request())).json();
  assert.equal(recovered.cache.status, 'miss'); assert.equal(recovered.partial, false); assert.equal(calls, 1);
  now += 60001;
  assert.equal((await (await gateway.fetch(request())).json()).cache.status, 'hit'); assert.equal(calls, 1);
});

test('agent offers preserve price evidence without inventing currency, totals or trusted links', async () => {
  const item = { url: 'https://www.olx.ro/item', title: 'Telefon', price: '1.299,90 lei', currency: 'lei' };
  const normalize = (overrides = {}, detail) => normalizeIntegrationListing({ ...item, ...overrides }, 'olx.ro', detail);
  assert.deepEqual(normalize().offer, { amount: 1299.9, currency: 'RON', basis: 'search_card',
    sourceUrl: item.url, uncertainties: ['availability_unknown'] });
  assert.equal(normalize({ price: '49 €', currency: 'EUR' }).offer.currency, 'EUR');
  assert.equal(normalize({ price: '49 €' }).offer.currency, null);
  assert.equal(normalize({ price: '100 - 200 lei' }).offer.amount, null);
  assert.equal(normalize({ price: '20 lei / lună' }).offer.amount, null);
  const detail = normalize({}, { pricing: { itemPrice: 70 } });
  assert.equal(detail.offer.basis, 'listing_detail');
  assert.equal(detail.offer.currency, null);
  for (const url of ['javascript:alert(1)', 'https://olx.ro.attacker.test/item', 'https://user@olx.ro/item', 'https://publi24.ro/item']) {
    assert.equal(normalize({ url }).offer.sourceUrl, null);
  }
  let details = 0;
  const result = await searchIntegration({ query: 'Telefon', sites: ['olx.ro','publi24.ro'], details: true,
    material: 'any', category: 'any', limit: 3 }, {
    search: async ({ site }) => {
      if (site.key === 'publi24.ro') throw Error('offline');
      return { items: [item, { ...item, url: 'https://other.invalid' }] };
    },
    details: async () => { details++; throw Error('offline'); }
  });
  assert.equal(details, 1);
  assert.deepEqual(result.coverage, { requested: 2, succeeded: 1, failed: ['publi24.ro'], detailFailures: 1, returned: 2 });
  assert.ok(result.items[0].offer.uncertainties.includes('detail_unavailable'));
});

test('explicit invalid modes fail closed and legacy keys report their existing live behavior', async () => {
  for (const mode of ['Test', '', null]) {
    const auth = await authenticateIntegration(request(), await env({ mode }));
    assert.equal(auth.response?.status, 503);
  }
  assert.equal((await authenticateIntegration(request(), await env())).config.mode, 'live');
});

test('changing mode for one static ID never serves opposite-mode snapshots', async () => {
  const state = { storage: storage() };
  const sandbox = new IntegrationGateway(state, await env({ mode: 'test' }));
  const live = new IntegrationGateway(state, await env({ mode: 'live' }));
  live.search = async () => ({ mode: 'live', searchedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 900000).toISOString(), sources: [{ status: 'ok' }], items: [] });
  const params = parseIntegrationQuery(new URL(request().url), config);
  const oldKey = `cache:${await keyHash(JSON.stringify(params))}`;
  const simulated = await (await sandbox.fetch(request())).json();
  assert.equal(simulated.simulated, true);
  await state.storage.put(oldKey, simulated);
  const firstLive = await (await live.fetch(request())).json();
  assert.equal(firstLive.mode, 'live');
  assert.equal(firstLive.cache.status, 'miss');
  const nextSandbox = await (await sandbox.fetch(request())).json();
  assert.equal(nextSandbox.mode, 'test');
  assert.equal(nextSandbox.cache.status, 'hit');
  assert.equal(nextSandbox.quota.day.remaining, 97);
});

test('UTC quota rollover and protocol metering are independent of rejected search inputs', async t => {
  const state = { storage: storage() };
  let now = Date.parse('2026-10-30T23:59:58Z');
  t.mock.method(Date, 'now', () => now);
  const gateway = new IntegrationGateway(state, await env({ mode: 'test', perDay: 1 }));
  const admission = () => gateway.fetch(new Request('https://gateway.internal/internal/mcp-admission', { method: 'POST' }));
  assert.equal((await gateway.fetch(request('q='))).status, 400);
  assert.equal((await gateway.fetch(request(undefined, 'invalid'))).status, 401);
  assert.equal((await admission()).status, 200);
  assert.equal(await state.storage.get('usage'), undefined);
  assert.equal((await gateway.fetch(request())).status, 200);
  const denied = await gateway.fetch(request());
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get('retry-after'), '2');
  assert.equal((await state.storage.get('usage')).dayCount, 1);
  assert.equal((await state.storage.get('mcp-usage')).dayCount, 1);
  now += 2000;
  assert.equal((await gateway.fetch(request())).status, 200);
  assert.equal((await state.storage.get('usage')).dayCount, 1);
});
