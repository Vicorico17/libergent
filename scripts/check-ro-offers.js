import { readFile, writeFile } from "node:fs/promises";
import { SITES, getPremiumSiteKeys, getSiteKeysForAllSearch } from "../src/sites.js";
import { SOURCE_VALIDATION_SNAPSHOT } from "../src/source-validation-snapshot.js";
import { RO_VALIDATION } from "../src/ro-validation.js";
import { runSearch } from "../src/search.js";
import { aggregateMarketplaceResults } from "../src/aggregate.js";

const dir = new URL("../docs/benchmarks/", import.meta.url);
const audit = JSON.parse(await readFile(new URL("public-redirects-2026-12-28T15-58-59-379Z.json", dir), "utf8"));
const output = new URL("ro-offers.json", dir);
const only = process.argv.find(arg => arg.startsWith("--only="))?.slice(7).split(",");
const data = only ? JSON.parse(await readFile(output, "utf8")) : {};
const extra = {
  "f64.ro":["sony a7","canon eos r6"],
  "mezoni.ro":["canapea extensibila","noptiera"], "jdsports.ro":["adidas samba","nike air force"],
  "ccc.eu":["adidas","puma"], "deichmann.com":["adidas","nike"],
  "mediagalaxy.ro":["iphone 16","samsung galaxy s26"], "bricodepot.ro":["bosch gsb","bormasina bosch"],
  "jysk.ro":["canapea extensibila","perna"], "sportano.ro":["bicicleta mtb","minge fotbal"],
  "bebetei.ro":["carucior sport","scaun auto"], "sizeer.ro":["adidas samba","nike air force"],
  "elefant.ro":["harry potter","dune"],
  "epretz.ro":["iphone 15","samsung galaxy s24"], "pretzi.ro":["iphone 15 128gb","samsung galaxy s24 128gb"],
  "vreaupret.ro":["iphone 15 pro max","samsung galaxy s24"], "automag.ro":["aditiv ulei motor","antigel"],
  "a2t.ro":["camera hikvision","camera supraveghere"],
  "footshop.ro": ["adidas samba","nike air force"], "regatuljocurilor.ro": ["catan","puzzle"],
  "ikea.com": ["canapea extensibila","noptiera"], "bookzone.ro": ["harry potter","dune"],
  "dormeo.ro": ["saltea","perna"], "esteto.ro": ["parfum dama","sampon"],
  "zeedo.ro": ["chitara electrica","microfon"], "anuntul.ro": ["iphone 15 pro max","iphone 15 pro max 256gb"],
  "klap.ro": ["iphone 15 pro 128gb","iphone 15 pro 256gb"], "altex.ro": ["iphone 16","samsung galaxy s26"],
  "evomag.ro":["iphone 15 pro","samsung galaxy s26"], "lajumate.ro":["iphone 13","playstation 5"]
};
const plan = [];
for (const row of [...audit.rows, ...Object.keys(extra).filter(domain=>!audit.rows.some(r=>r.domain===domain)).map(domain=>({domain}))]) {
  const name = row.domain;
  if (only && !only.includes(name)) continue;
  if (!["eligible","no_eligible","empty","price_requires_second_request"].includes(row.outcome) && !extra[name]) continue;
  const snapshot = RO_VALIDATION[name] || SOURCE_VALIDATION_SNAPSHOT[name];
  const queries = extra[name] || [row.query, snapshot?.queries[1]?.query];
  plan.push([name,[...new Set(queries.filter(Boolean))]]);
}
const queue = plan.values();
async function probe() {
  for (const [site, queries] of queue) {
    const checks = [];
    for (const query of queries) {
      const start = Date.now();
      const routed = [...getSiteKeysForAllSearch(query), ...getPremiumSiteKeys(query)].includes(site);
      try {
        const r = await runSearch({site:SITES[site], query, provider:"direct", limit:30, maxPages:1, signal:AbortSignal.timeout(19000)});
        const ranked = aggregateMarketplaceResults([{...r,ok:true}]).summary.rankedOffers;
        const priced = ranked.filter(i => Number.isFinite(i.priceRon) && i.priceRon > 0 && i.url?.startsWith("https://"));
        const offers = priced.filter(i => !i.priceUnit);
        if (process.argv.includes("--inspect")) console.log(site,offers.slice(0,5).map(o=>o.title));
        checks.push({query,routed,raw:r.rawItemCount,offers:offers.length,unitQuotes:priced.length-offers.length,
          explicitStock:offers.filter(i => i.availability === "in_stock").length,ms:Date.now()-start,
          state:offers.length ? "priced" : priced.length ? "quote" : r.outcome === "empty" ? "empty" : "unmatched"});
      } catch (e) {
        const state = e.outcome || (e.name === "TimeoutError" ? "timeout" : "unavailable");
        checks.push({query,routed,state,ms:Date.now()-start});
        if (["blocked","rate_limited"].includes(state)) break;
      }
    }
    data[site] = {observedAt:new Date().toISOString(),checks};
    console.log(site, checks.map(c=>[c.query,c.offers ?? c.state,c.routed]));
  }
}
if (process.argv.includes("--live")) {
  await Promise.all([probe(),probe(),probe()]);
  for (const [site, result] of Object.entries(data)) for (const c of result.checks) {
    c.routedAtCheck ??= c.routed;
    c.routed = [...getSiteKeysForAllSearch(c.query), ...getPremiumSiteKeys(c.query)].includes(site);
  }
  await writeFile(output,JSON.stringify(Object.fromEntries(Object.keys(data).sort().map(k=>[k,data[k]])),null,2)+"\n");
} else console.log(plan);
