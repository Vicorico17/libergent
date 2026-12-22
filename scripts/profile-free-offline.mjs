// Run from the revision under test. No network, billing, cache or persistence.
import assert from "node:assert/strict";
import { Session } from "node:inspector/promises";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const scenarios = {
  compact: [12, 32, "Sony A7 IV"],
  mixed: [48, 256, "iPhone 16 Pro 256 GB"],
  partial: [80, 1024, "iPhone 16 Pro 256 GB"],
};
const name = process.argv[2] || "mixed";
assert(Object.hasOwn(scenarios, name));
const [count, kib, query] = scenarios[name];
const profile = process.argv.includes("--profile");
const sites = ["olx.ro", "publi24.ro", "vinted.ro"];
const pages = new Map();
for (const site of sites) {
  const cards = Array.from({ length: count }, (_, i) => {
    const title = [query, query + " sigilat", "Husă " + query, query + " defect",
      "Samsung Galaxy S21", query + " cu cutie"][i % 6];
    const price = 2400 + 11 * i;
    const id = 100000 + i;
    if (site === "olx.ro") return `<div data-cy="l-card" data-testid="l-card"><a href="/d/oferta/produs-ID${id}.html"><h4>${title}</h4></a><p data-testid="ad-price">${price} lei</p></div>`;
    if (site === "vinted.ro") return `<div data-testid="grid-item"><img alt="${title}, brand: Apple, stare: Bună, ${price}.00 lei"><a href="/items/${id}-produs" aria-labelledby="card"></a></div>`;
    return `<div class="article-item"><div class="article-txt-wrap"><h2 class="article-title"><a href="/anunturi/electronice/anunt/produs/${id}.html">${title}</a></h2><span class="article-price"><span class="new-price">${price} lei</span></span><img src="/images/${id}.jpg" alt="Produs"><p class="article-location"><span>București</span></p></div></div>`;
  }).join("\n");
  const shell = '<script type="application/json">[' + '{"asset":"static/media/product-thumbnail.webp"},'.repeat(Math.floor(kib * 1024 / 48)) + 'null]</script>';
  pages.set(site, Buffer.from(name === "partial" && site === "vinted.ro" ? "Unavailable" : shell + cards));
}
let calls = [], unexpected = [];
process.env.LIBERGENT_MOCK_SEARCH = "0";
process.env.LIBERGENT_MOCK_PROVIDER = "0";
globalThis.fetch = async input => {
  const host = new URL(input.url ?? input).hostname.replace(/^www\./, "");
  if (!pages.has(host)) { unexpected.push(host); throw Error("offline"); }
  calls.push(host);
  const bytes = pages.get(host);
  let offset = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(Uint8Array.from(bytes.subarray(offset, offset + 32768)));
      offset += 32768;
    }
  }), { status: bytes.length === 11 ? 503 : 200, headers: { "content-type": "text/html" } });
};
const { searchAcrossSites } = await import(pathToFileURL(resolve("src/app.js")));
const session = new Session();
if (profile) {
  session.connect();
  await session.post("Profiler.enable");
  await session.post("Profiler.start");
}
const rows = [];
for (let run = 0; run < (profile ? 3 : 5); run++) {
  calls = [];
  global.gc();
  const pre = process.memoryUsage();
  const start = performance.now(), cpu = process.cpuUsage();
  const result = await searchAcrossSites({ query, provider: "direct", siteKeys: sites, limit: 20, maxPages: 1 });
  const body = JSON.stringify(result);
  const { user, system } = process.cpuUsage(cpu);
  const wallMs = performance.now() - start;
  const post = process.memoryUsage();
  const counts = result.results.map(r => [r.site, r.ok, r.rawItemCount, r.items?.length, r.error]);
  assert.deepEqual(unexpected, []);
  assert.equal(result.results.length, 3);
  assert.equal(result.results.filter(r => r.ok && r.rawItemCount > 0).length, name === "partial" ? 2 : 3, JSON.stringify(counts));
  assert.equal(new Set(calls).size, 3);
  const stable = JSON.stringify(result, (k, v) => ["durationMs", "searchedAt"].includes(k) ? undefined : v);
  const digest = createHash("sha256").update(stable).digest("hex");
  const maxRSSKiB = process.resourceUsage().maxRSS;
  global.gc();
  rows.push({run, user, system, wallMs, pre, post, maxRSSKiB, afterGC:process.memoryUsage(), calls, counts, digest, bodyBytes:Buffer.byteLength(body)});
}
let hotspots;
if (profile) {
  const {profile: {nodes, samples}} = await session.post("Profiler.stop");
  session.disconnect();
  const byId = new Map(nodes.map(n => [n.id, n]));
  const parents = new Map(nodes.flatMap(n => (n.children || []).map(c => [c,n.id])));
  const hits = new Map();
  for (let id of samples) {
    const stack = new Set();
    while (id) {
      const {functionName, url} = byId.get(id).callFrame;
      if (url.includes("/src/")) stack.add(url.split("/").pop() + ":" + functionName);
      id = parents.get(id);
    }
    for (const key of stack) hits.set(key, (hits.get(key) || 0) + 1);
  }
  hotspots = { samples:samples.length, inclusive:Object.fromEntries([...hits].sort((a,b)=>b[1]-a[1]).slice(0,40)) };
}
const report = {name, node:process.version, platform:process.platform, bytes:[...pages.values()].map(b=>b.length), rows, hotspots};
if (process.argv[3]?.endsWith(".json")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(process.argv[3], JSON.stringify(report, null, 2), {flag:"wx"});
  console.log(rows[0].counts, hotspots?.inclusive);
} else console.log(JSON.stringify(report));
