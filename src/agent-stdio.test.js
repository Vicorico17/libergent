import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createStdioServer } from '../examples/agents/stdio-server.mjs';
import { API_SOURCES } from './developer-store.js';

test('local MCP uses stdio framing and only exposes read-only REST searches', async t => {
  const key = 'lg_test_' + 'a'.repeat(32) + '.' + 'b'.repeat(64);
  const env = { LIBERGENT_API_KEY: key };
  assert.throws(() => createStdioServer({}), /configuration/);
  assert.throws(() => createStdioServer({ ...env, LIBERGENT_API_ORIGIN: 'https://other.invalid' }), /configuration/);
  const input = new PassThrough(), output = new PassThrough();
  const server = createStdioServer(env);
  const client = new Client({ name: 'local-test', version: '1' });
  let transcript = '';
  output.on('data', chunk => { transcript += chunk; });
  t.after(async () => { await client.close(); await server.close(); });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init });
    switch (calls.length) {
      case 1: return Response.json({ mode: 'test', simulated: true, items: [], quota: { day: { remaining: 9 } } });
      case 2: return Response.json({ error: { code: 'quota_exceeded', message: 'do not echo' } },
        { status: 429, headers: { 'Retry-After': '8' } });
      case 3: return Response.json({ mode: 'live', items: [{ title: key }] });
      default: throw Error(key);
    }
  });
  await server.connect(new StdioServerTransport(input, output));
  await client.connect(new StdioServerTransport(output, input));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['list_sources', 'search_products']);
  assert.ok(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.destructiveHint));
  const sources = await client.callTool({ name: 'list_sources', arguments: {} });
  assert.deepEqual(sources.structuredContent.data.sources.map(site => site.id), API_SOURCES);
  const search = args => client.callTool({ name: 'search_products', arguments: { query: 'telefon', ...args } });
  assert.equal((await search({ sites: ['example.invalid'] })).isError, true);
  assert.equal(calls.length, 0);
  const response = await search({ sites: ['olx.ro', 'publi24.ro'], details: true, limit: 3 });
  assert.equal(response.structuredContent.data.quota.day.remaining, 9);
  const { url, init } = calls[0];
  assert.equal(url.origin + url.pathname, 'https://libergent.com/api/v1/search');
  assert.equal(url.searchParams.get('sites'), 'olx.ro,publi24.ro');
  assert.equal(url.searchParams.get('details'), 'true');
  assert.equal(url.href.includes(key), false);
  assert.equal(init.redirect, 'error');
  assert.equal(init.headers.Authorization, 'Bearer ' + key);
  const limited = await search({});
  assert.equal(limited.isError, true);
  assert.equal(limited.structuredContent.data.retryAfterSeconds, 8);
  assert.equal((await search({})).isError, true);
  assert.equal((await search({})).isError, true);
  assert.equal(transcript.includes(key), false);
  assert.equal(transcript.includes('do not echo'), false);
});
