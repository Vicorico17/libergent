import test from "node:test";
import assert from "node:assert/strict";
import { scrapeWithCloudflare, crawlWithCloudflare } from "./cloudflare.js";

test("Kitesurf opt-in only affects single-page JSON extraction", async (t) => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = {
    ...original, CLOUDFLARE_ACCOUNT_ID: "test", CLOUDFLARE_API_TOKEN: "token",
    LIBERGENT_MOCK_PROVIDER: "0", CLOUDFLARE_JSON_KITESURF_ENABLED: "0"
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (endpoint, options) => {
    calls.push({ endpoint, body: JSON.parse(options.body) });
    return Response.json({ success: true, result: { items: [] } });
  });
  const url = "https://example.org/";
  const schema = { type: "object", properties: { items: { type: "array" } } };
  const input = { url, schema, prompt: "Extract listings" };
  await scrapeWithCloudflare(input);
  process.env.CLOUDFLARE_JSON_KITESURF_ENABLED = "1";
  assert.deepEqual(await scrapeWithCloudflare(input), { items: [] });
  await crawlWithCloudflare({ crawlConfig: { url }, schema });
  const base = "https://api.cloudflare.com/client/v4/accounts/test/";
  assert.deepEqual(calls.map(call => call.endpoint), [
    base + "browser-rendering/json",
    base + "browser-run/json?browser=kitesurf",
    base + "browser-rendering/crawl"
  ]);
  assert.deepEqual(calls[1].body, {
    ...calls[0].body, response_format: { type: "json_schema", json_schema: schema }
  });
});
