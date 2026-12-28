import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auditHealth, searchHealth } from "./source-health.js";

test("reported offers use post-deduplication counts, including true zero", () => {
  const report = searchHealth({
    summary: { searchedAt: "2026-12-28T13:00:00Z", cacheHit: true },
    credits: { spent: 0 },
    results: [
      { ok: true, site: "Retail", eligibleItemCount: 6, includedItemCount: 0, parsedItemCount: 20 },
      { ok: true, site: "www.A.ro", includedItemCount: 2, rawItemCount: 10, pageError: "timeout", durationMs: 530 },
      { ok: true, site: "b.ro", itemCount: 0, outcome: "empty", durationMs: 0 },
    ],
  });
  assert.equal(report.productive, 1);
  assert.equal(report.issues, 1);
  assert.equal(report.cached, true);
  assert.equal(report.credits, 0);
  assert.equal(report.observedAt, Date.parse("2026-12-28T13:00:00Z"));
  assert.deepEqual(report.rows[0], { site: "a.ro", offers: 2, parsed: 10, duration: 530, issue: true, state: "partial", query: "" });
  assert.equal(report.rows[1].state, "empty");
  assert.equal(report.rows[1].duration, 0);
  assert.equal(report.rows[2].state, "unmatched");
});

test("failed sources never become empty inventory or expose raw errors and provider credits", () => {
  const report = searchHealth({
    summary: { blockedMarketplaces: ["Test.RO"], creditsUsed: 4, searchedAt: "invalid" },
    results: [
      { ok: false, site: "test.ro", itemCount: 0, rawItemCount: 0, error: "secret", creditsUsed: 4 },
      { ok: false, site: "z.ro", error: "HTTP 429 secret" },
      { ok: false, site: "a.ro", outcome: "parser_failure" },
      { ok: false, site: "b.ro", error: "timeout" },
    ],
  });
  assert.deepEqual(report.rows.map(row => row.state), ["unreadable", "timeout", "blocked", "limited"]);
  assert.ok(report.rows.every(row => row.parsed === null && row.offers === null && row.duration === null));
  assert.equal(report.credits, null);
  assert.equal(report.observedAt, null);
  assert.ok(!JSON.stringify(report).includes("secret"));
  assert.equal(searchHealth(null).rows.length, 0);
});

test("published audit excludes skipped sources and keeps historical evidence separate", () => {
  const audit = JSON.parse(readFileSync(new URL("../docs/benchmarks/public-redirects-2026-12-28T15-58-59-379Z.json", import.meta.url), "utf8"));
  const report = auditHealth(audit);
  assert.equal(report.rows.length, audit.attempted);
  assert.equal(report.productive, audit.counts.eligible);
  assert.equal(report.rows.filter(row => row.state === "blocked").length, audit.counts.blocked);
  assert.equal(report.rows.find(row => row.site === "olx.ro").query, "iphone 15 pro");
  assert.ok(!report.rows.some(row => row.site === "musicshop.ro"));
  assert.equal(searchHealth({ results: [{ ok: false, site: "olx.ro" }] }).rows[0].offers, null);
});
