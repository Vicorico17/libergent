import http from "node:http";
import { spawn } from "node:child_process";
import { normalizeRomanianMobilePhone } from "../src/phone-numbers.js";

const HOST = process.env.OPENCLAW_BRIDGE_HOST || "127.0.0.1";
const PORT = Number.parseInt(process.env.OPENCLAW_BRIDGE_PORT || "8788", 10);
const BRIDGE_TOKEN = process.env.OPENCLAW_BRIDGE_TOKEN || "";
const CONTAINER = process.env.OPENCLAW_DOCKER_CONTAINER || "";
const MAX_BODY_BYTES = 32_000;

function json(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function authorized(req) {
  const value = String(req.headers.authorization || "");
  return Boolean(BRIDGE_TOKEN) && value === `Bearer ${BRIDGE_TOKEN}`;
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = "";
    let bytes = 0;
    req.on("data", (chunk) => {
      bytes += chunk.byteLength;
      if (bytes <= MAX_BODY_BYTES) raw += chunk;
    });
    req.on("end", () => {
      if (bytes > MAX_BODY_BYTES) return resolve({ error: "Request body is too large." });
      try {
        resolve({ data: raw ? JSON.parse(raw) : null });
      } catch {
        resolve({ error: "Request body is not valid JSON." });
      }
    });
    req.on("error", () => resolve({ error: "Request body could not be read." }));
  });
}

function runOpenClawMessage({ target, message, media, replyTo, idempotencyKey }) {
  const args = CONTAINER
    ? ["exec", CONTAINER, "openclaw", "gateway", "call", "send"]
    : ["gateway", "call", "send"];
  const params = {
    idempotencyKey,
    channel: "whatsapp",
    to: target,
    message
  };
  if (media) params.mediaUrl = media;
  if (replyTo) params.replyTo = replyTo;
  args.push("--json", "--timeout", "30000", "--params", JSON.stringify(params));
  return new Promise((resolve, reject) => {
    const child = spawn(CONTAINER ? "docker" : (process.env.OPENCLAW_BIN || "openclaw"), args, {
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `OpenClaw exited with code ${code}`));
        return;
      }
      try {
        resolve(stdout.trim() ? JSON.parse(stdout) : { ok: true });
      } catch {
        resolve({ ok: true, output: stdout.trim() });
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    json(res, 200, { ok: true, service: "openclaw-bridge" });
    return;
  }

  if (req.method !== "POST" || req.url !== "/whatsapp/send") {
    json(res, 404, { error: "Not found" });
    return;
  }
  if (!authorized(req)) {
    json(res, 401, { error: "Unauthorized" });
    return;
  }

  const parsed = await readJson(req);
  if (parsed.error) {
    json(res, 400, { error: parsed.error });
    return;
  }

  const body = parsed.data || {};
  const target = String(body.target || "").trim();
  const message = String(body.message || "").trim();
  const media = String(body.media || "").trim();
  const replyTo = String(body.replyTo || "").trim();
  const idempotencyKey = String(body.idempotencyKey || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    json(res, 400, { error: "Invalid idempotency key." });
    return;
  }
  const recipients = String(process.env.LIBERGENT_WHATSAPP_ALLOWLIST || "").trim();
  if (process.env.LIBERGENT_WHATSAPP_DISABLED === "1" ||
      (recipients && !recipients.split(",").some(value => normalizeRomanianMobilePhone(value) === target))) {
    json(res, 403, { error: "Sending restricted." });
    return;
  }
  if (normalizeRomanianMobilePhone(target) !== target || !message || message.length > 2000) {
    json(res, 400, { error: "Expected an E.164 target and a non-empty message." });
    return;
  }

  try {
    json(res, 200, { ok: true, result: await runOpenClawMessage({ target, message, media, replyTo, idempotencyKey }) });
  } catch (error) {
    json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`OpenClaw bridge listening at http://${HOST}:${PORT}`);
});
