import { aggregateMarketplaceResults } from "../src/aggregate.js";
import { readFileSync } from "node:fs";

// Synthetic labels are fixed independently of the ranking implementation.
// A query without a positive example must produce no ranked offers.
const cases = JSON.parse(readFileSync(new URL("../test/fixtures/search-ranking.json", import.meta.url)));
let precision = 0, positives = 0, covered = 0, failures = 0;
for (const { query, candidates, options } of cases) {
  const relevant = new Set();
  const sources = new Map();
  candidates.forEach(([title, price, match, condition = "utilizat", site = "olx.ro"], i) => {
    const url = "https://" + site + "/listing/" + i;
    if (match) relevant.add(url);
    if (!sources.has(site)) sources.set(site, { ok: true, site, query, items: [] });
    sources.get(site).items.push({ title, price: price + " lei", condition, url });
  });
  const { bestOffer, summary, results } = aggregateMarketplaceResults([...sources.values()], options);
  const top = summary.rankedOffers.slice(0, 5);
  const hits = top.filter(item => relevant.has(item.url)).length;
  if (relevant.size) {
    positives++;
    precision += hits / Math.max(1, top.length);
    if (hits) covered++;
  }
  const badWinner = [bestOffer, ...results.map(r => r.bestOffer)].some(item => item && !relevant.has(item.url));
  if (badWinner || hits !== top.length || (!!relevant.size !== !!bestOffer) ||
      new Set(top.map(item => item.url)).size !== top.length) {
    failures++;
    console.error(JSON.stringify({ query, options, winner: bestOffer?.title, ranked: top.map(item => item.title) }));
  }
}
console.log(JSON.stringify({ queries: cases.length, positives, covered, precisionAt5: precision / positives, failures }));
if (failures || !positives || positives === cases.length) process.exitCode = 1;
