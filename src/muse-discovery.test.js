import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import { discoverMuse, extractMuseLinks } from "./muse-discovery.js";

const request = new Request("https://libergent.com/api/muse/discover", { method: "POST" });
const user = async () => ({ user: { id: "buyer" } });
const input = async () => ({ data: { query: "Sony A7 IV", confirm: true } });
const env = { LIBERGENT_MUSE_PILOT: "1", MUSE_PILOT_USERS: "buyer", MODEL_API_KEY: "test",
  MUSE_LIMITER: { limit: async () => ({ success: true }) } };
const payload = { output: [
  { type: "web_search_call", status: "completed" },
  { type: "message", role: "assistant", status: "completed", content: [{
    type: "output_text", text: "https://www.facebook.com/marketplace/item/666/ 10 lei",
    annotations: ["https://m.facebook.com/marketplace/item/12/?tracking=yes", "https://facebook.com/marketplace/item/12",
      "https://facebook.com.evil.example/marketplace/item/3", "https://facebook.com/login", "https://facebook.com/marketplace/item/55/extra"]
      .map(url => ({ type: "url_citation", url }))
  }] }
] };
test("Muse discovery requires an explicit allowlisted session, consent, valid query and available limiter", async () => {
  assert.equal((await worker.fetch(request, {}, {})).status, 503);
  let sent = 0;
  for (const [override, auth, read, status] of [
    [{ MUSE_LIMITER: null }, user, input, 503],
    [{}, async () => ({ status: 401 }), input, 401],
    [{ MUSE_PILOT_USERS: "other" }, user, input, 403],
    [{}, user, async () => ({ data: { query: "iphone" } }), 400],
    [{}, user, async () => ({ data: { query: "07 12345678", confirm: true } }), 400],
    [{ MUSE_LIMITER: { limit: async () => ({ success: false }) } }, user, input, 429]
  ]) {
    const response = await discoverMuse(request, { ...env, ...override }, auth, read, () => { sent++; });
    assert.equal(response.status, status);
  }
  assert.equal(sent, 0);
});
test("only completed search citations produce unverified permalinks, never model text or seller details", async () => {
  assert.deepEqual(extractMuseLinks({ output: payload.output.slice(1) }), []);
  const response = await discoverMuse(request, env, user, input, async (url, opts) => {
    assert.equal(url, "https://api.meta.ai/v1/responses");
    assert.equal(opts.redirect, "error");
    assert.deepEqual(JSON.parse(opts.body).tools, [{ type: "web_search" }]);
    return Response.json(payload);
  });
  assert.deepEqual(await response.json(), { status: "citations", verified: false, links: ["https://www.facebook.com/marketplace/item/12/"] });
  const failure = await discoverMuse(request, env, user, input, async () => { throw Error("secret"); });
  assert.equal(failure.status, 502);
  assert.doesNotMatch(await failure.text(), /secret/);
});
