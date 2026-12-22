import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';
import { buildSandboxSearch, parseIntegrationQuery } from './integration.js';

const call = (path, env = {}, options) => worker.fetch(new Request('https://fixture.invalid' + path, options), env, {});
test('public demo counts simulated sources separately from successful marketplace requests', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network'));
  const demo = await (await call('/api/v1/demo')).json();
  const schema = await (await call('/api/v1/openapi.json')).json();
  const ids = (await (await call('/api/v1/sources')).json()).sources.map(s => s.id);
  assert.ok(ids.length > 1);
  const filtered = buildSandboxSearch({query:'chair', sites:ids, category:'full_fur_coat', material:'any'});
  for (const data of [demo, filtered]) {
    const c = data.coverage;
    assert.equal(data.mode, 'test');
    assert.equal(data.simulated && c.simulated, true);
    assert.equal(data.partial, false);
    assert.equal(c.succeeded, 0);
    assert.deepEqual(c.failed, []);
    assert.equal(c.simulatedCount, data.sources.filter(s => s.simulated && s.status === 'ok').length);
    assert.equal(c.requested, c.simulatedCount);
    assert.equal(c.returned, data.items.length);
    for (const field of schema.components.schemas.SearchResponse.required) assert.ok(field in data);
  }
  assert.equal(demo.coverage.returned, 1);
  assert.equal(filtered.coverage.returned, 0);
  assert.equal(schema.components.schemas.SearchResponse.properties.coverage.properties.simulatedCount.type, 'integer');
  assert.equal(globalThis.fetch.mock.callCount(), 0);
});

test('public discovery distinguishes API, key management and hosted authentication', async () => {
  const env = { LIBERGENT_INTEGRATIONS_ENABLED:'1', INTEGRATION_GATEWAY:{} };
  const discover = async () => (await call('/.well-known/agent.json', env)).json();
  const config = async () => (await (await call('/api/developer/config', env)).json()).available;
  assert.equal(await config(), false);
  assert.equal((await discover()).capabilities.find(c => c.id === 'mcp').configured, false);
  assert.equal((await call('/api/v1/mcp', env, {method:'POST'})).status, 404);
  env.LIBERGENT_AGENT_MCP_ENABLED = '1';
  const info = await discover();
  assert.ok(info.unsupportedAgentActions.includes('hosted_oauth'));
  const mcp = info.capabilities.find(c => c.id === 'mcp');
  assert.equal(mcp.configured, true);
  assert.equal(mcp.authentication, 'developer_bearer_key');
  assert.equal(await config(), false);
  for (const path of [mcp.path, '/api/v1/search?q=chair']) {
    const res = await call(path, env, {method:path === mcp.path ? 'POST' : 'GET'});
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, 'invalid_credentials');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
});

test('REST requires an explicit site when the default is outside the allowlist', () => {
  const config = { sites: ['publi24.ro'], scopes: ['search:read'] };
  const url = new URL('https://fixture.invalid/api/v1/search?q=chair');
  assert.throws(() => parseIntegrationQuery(url, config), /invalid_parameters/);
  url.searchParams.set('sites', 'publi24.ro');
  assert.deepEqual(parseIntegrationQuery(url, config).sites, config.sites);
  url.searchParams.set('sites', 'olx.ro');
  assert.throws(() => parseIntegrationQuery(url, config), /invalid_parameters/);
});
