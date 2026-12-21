import worker from "../worker.js";

// Legacy callers must go through the same authenticated reservation as the UI.
// A bridge token alone never authorizes an application send.
export async function sendWhatsAppViaOpenClaw({ accessToken, env = process.env, ...body } = {}) {
  if (!accessToken) throw new Error("Agent access token is required.");
  const response = await worker.fetch(new Request("https://libergent.com/api/whatsapp/send", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({
      target: body.target, message: body.message, listing: body.listing, conversationId: body.conversationId,
      dealId: body.dealId, idempotencyKey: body.idempotencyKey
    })
  }), env);
  const payload = await response.json();
  if (!response.ok || !payload.ok) throw new Error(payload.error || "Send blocked.");
  return payload;
}
