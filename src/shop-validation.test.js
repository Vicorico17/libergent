import test from "node:test";
import assert from "node:assert/strict";
import { runShopValidation } from "./shop-validation.js";

test("source validation counts final accepted offers instead of preliminary accessory matches", async () => {
  const queries = [];
  const report = await runShopValidation({ siteKeys: ["olx.ro"], search: async ({ query }) => {
    queries.push(query);
    return { rawItemCount: 1, itemCount: 1, items: [{ title: `Husa ${query}`, price: "30 lei", url: "https://www.olx.ro/d/oferta/test.html" }] };
  }});
  assert.equal(new Set(queries).size, 2);
  assert.equal(report.sources[0].repeatedNoUsefulResults, true);
  assert.equal(report.sources[0].verdict, "needs_query_or_parser");
  assert.ok(report.sources[0].checks.every(check => check.includedItemCount === 0 && check.rawItemCount === 1));
});

test("source validation chooses vehicles for car marketplaces and parts for automotive retailers", async () => {
  const report = await runShopValidation({ siteKeys: ["autovit.ro", "epiesa.ro"], search: async () => ({ items: [] }) });
  assert.equal(report.sources.find(s => s.site === "autovit.ro").checks[0].query, "bmw x5");
  assert.equal(report.sources.find(s => s.site === "epiesa.ro").checks[0].query, "filtru ulei");
});

test("access refusals stop checks for that host and do not count as repeated failures", async () => {
  for (const [status, outcome] of [[403, "blocked"], [429, "rate_limited"]]) {
    const report = await runShopValidation({ siteKeys: ["price.ro"], search: async () => {
      throw Object.assign(new Error("denied"), { upstreamStatus: status });
    } });
    assert.equal(report.sources[0].checks.length, 1);
    assert.equal(report.sources[0].checks[0].outcome, outcome);
    assert.equal(report.sources[0].repeatedNoUsefulResults, false);
  }
});

test("validation only counts matches with a usable price and link", async () => {
  const report = await runShopValidation({ siteKeys: ["olx.ro"], search: async ({query}) => ({
    rawItemCount: 2, items: [
      { title: query, price: "2300 lei", condition: "Utilizat", url: "https://www.olx.ro/d/oferta/a.html" },
      { title: query, price: "", url: "https://www.olx.ro/d/oferta/b.html" }
    ]
  }) });
  for (const check of report.sources[0].checks) {
    assert.equal(check.usableItemCount, 1);
    assert.equal(check.knownConditionCount, 1);
  }
});
