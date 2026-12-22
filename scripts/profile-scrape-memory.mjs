// Isolate response-copy costs. Samples include source chunks and unconsumed bodies.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
const { createScrapeTransport } = await import(pathToFileURL(resolve("src/scrape-transport.js")));
const size = 1024 * 1024;
const rows = [];
// One sample per process. Buffer reclamation can lag an explicit GC.
{
  let calls = 0;
  const transport = createScrapeTransport({fetchImpl:async () => {
    calls++;
    let remaining = size;
    return new Response(new ReadableStream({pull(controller) {
      if (!remaining) return controller.close();
      controller.enqueue(new Uint8Array(32768).fill(97));
      remaining -= 32768;
    }}));
  }});
  global.gc();
  const pre = process.memoryUsage();
  const original = Uint8Array.prototype.slice;
  let slicedBytes = 0, responses;
  try {
    Uint8Array.prototype.slice = function(...args) {
      const copy = original.apply(this, args);
      if (this.byteLength === size) slicedBytes += copy.byteLength;
      return copy;
    };
    responses = await Promise.all(["a","b","c"].flatMap(host =>
      [0,1].map(() => transport("https://" + host + ".test/search"))));
  } finally { Uint8Array.prototype.slice = original; }
  const pending = process.memoryUsage();
  assert.equal(calls,3);
  for (const response of responses) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    assert.equal(bytes.length,size);
    assert.equal(bytes[0],97);
    bytes[0] = 0;
  }
  rows.push({calls,slicedBytes,pre,pending,consumed:process.memoryUsage(),maxRSSKiB:process.resourceUsage().maxRSS});
}
writeFileSync(process.argv[2], JSON.stringify(rows,null,2), {flag:"wx"});
