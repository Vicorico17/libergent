import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { aggregateMarketplaceResults } from "../src/aggregate.js";

// node scripts/evaluate-search.js [development|holdout|premium]
// Fixed synthetic rows: query, price, two matching titles, three hard negatives,
// optional constraint. Add five distinct same-category distractors from peers.
// The original holdout has been reviewed and is now a regression set.
const split = process.argv[2] ?? "development";
assert.ok(["development", "holdout", "premium"].includes(split));
const data = JSON.parse(readFileSync(new URL("../test/fixtures/search-" + split + ".json", import.meta.url)));
const queries = new Set();
const metrics = () => ({ queries: 0, pairs: 0, positives: 0, hits: 0, precision: 0, falseWinners: 0, failures: 0 });
const overall = metrics();
const rows = [];
for (const [category, cases] of Object.entries(data)) {
  const stats = metrics();
  for (const [index, [query, price, a, b, x, y, z, mode]] of cases.entries()) {
    assert.ok(!queries.has(query));
    queries.add(query);
    const options = {};
    if (mode === "budget") options.maxPriceRon = price;
    if (["used", "new"].includes(mode)) options.condition = mode;
    const peers = cases.filter((_, n) => n !== index);
    const distractors = peers.flatMap(row => [row[2], row[4], row[5], row[6], ...(split === "premium" ? [row[3]] : [])]);
    const titles = mode === "none" ? [x, y, z] : [a, b, x, y, z];
    titles.push(...distractors.slice(0, 10 - titles.length));
    assert.equal(new Set(titles).size, 10);
    const labels = new Set();
    const sites = ["olx.ro", "publi24.ro"];
    const sources = sites.map(site => ({ site, query, ok: true, items: [] }));
    titles.forEach((title, i) => {
      const source = sources[i % sites.length];
      const url = "https://" + source.site + "/listing/" + i;
      const condition = options.condition === "new" ? (i === 1 ? "utilizat" : "nou")
        : (mode === "used" && i === 1 ? "nou" : "utilizat");
      const ron = i === 0 ? price : i === 1 ? Math.ceil(price * 1.15) : Math.round(price * (0.5 + i / 25));
      if (mode !== "none" && (i === 0 || (i === 1 && !mode))) labels.add(url);
      source.items.unshift({ title, url, condition, price: ron + " lei" });
    });
    const { bestOffer, summary } = aggregateMarketplaceResults(sources, options);
    const top = summary.rankedOffers.slice(0, 5);
    const hits = top.filter(item => labels.has(item.url)).length;
    const wrong = Boolean(bestOffer && !labels.has(bestOffer.url));
    const failed = wrong || hits !== top.length || Boolean(labels.size) !== Boolean(bestOffer);
    for (const m of [stats, overall]) {
      m.queries++;
      m.pairs += titles.length;
      m.falseWinners += Number(wrong);
      m.failures += Number(failed);
      if (labels.size) {
        m.positives++;
        m.hits += Number(hits > 0);
        m.precision += hits / Math.max(1, top.length);
      }
    }
    if (failed) console.error(JSON.stringify({ category, query, winner: bestOffer?.title ?? null, wrong,
      unexpected: top.filter(item => !labels.has(item.url)).map(item => item.title) }));
  }
  rows.push([category, stats]);
}
assert.equal(queries.size, { development: 40, holdout: 20, premium: 10 }[split]);
console.table([...rows, [split, overall]].map(([category, m]) => ({
  category, queries: m.queries, pairs: m.pairs, positives: m.positives,
  precisionAt5: +(m.precision / m.positives).toFixed(3), coverage: +(m.hits / m.positives).toFixed(3),
  falseWinners: m.falseWinners, failures: m.failures
})));
if (overall.failures) process.exitCode = 1;
