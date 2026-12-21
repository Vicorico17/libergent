import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";
import { sendWhatsAppViaOpenClaw } from "./openclaw.js";

test("provider cannot send directly with a bridge token", async t => {
  const env = { OPENCLAW_BRIDGE_URL: "https://bridge.example", OPENCLAW_BRIDGE_TOKEN: "test" };
  const input = { target: "0722 123 456", message: "Salut", env };
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected network call"));
  await assert.rejects(sendWhatsAppViaOpenClaw(input), /access token/);
  const route = t.mock.method(worker, "fetch", async request => {
    assert.equal(new URL(request.url).pathname, "/api/whatsapp/send");
    assert.equal(request.headers.get("authorization"), "Bearer user");
    assert.equal((await request.json()).idempotencyKey, "test-key");
    return Response.json({ error: "Send blocked." }, { status: 409 });
  });
  await assert.rejects(sendWhatsAppViaOpenClaw({ ...input, accessToken: "user", idempotencyKey: "test-key" }), /blocked/);
  assert.equal(route.mock.callCount(), 1);
});
