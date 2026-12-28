import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { buildSourceCatalog } from "../src/source-catalog.js";

const dir = new URL("../docs/benchmarks/", import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const audit = read("public-redirects-2026-12-28T15-58-59-379Z.json");
const probes = read("ro-offers.json");
const catalog = buildSourceCatalog();
const specific = {
  "price.ro":"Request licensed merchant prices with merchant URL, EAN and observation time.",
  "compari.ro":"Request offer-level access. Resolve merchant links and deduplicate against direct shops.",
  "shopmania.ro":"Validate the cheapest merchant link against its checkout price.",
  "pricehunter.ro":"Compare the current seller price with the price chart and exclude historical lows.",
  "istoric-preturi.info":"Confirm current seller, stock and timestamp before using a history page.",
  "bestauto.ro":"Seek approved vehicle inventory with mileage, year and currency.",
  "okazii.ro":"Request a seller export with condition and fixed prices. Exclude bids.",
  "olx.ro":"Check city, duplicates and deposits. Compare against new stock of the same variant.",
  "flip.ro":"Match storage and grade separately. Check warranty on the cheapest variant.",
  "klap.ro":"Confirm grade, colour and capacity on the linked variant.",
  "anuntul.ro":"Reject exchanges and verify storage on single-model ads.",
  "altex.ro":"Check S24 model availability and isolate slow detail lookups from the search deadline.",
  "mediagalaxy.ro":"Confirm the catalog endpoint with the retailer or request a priced export.",
  "bricodepot.ro":"Verify the current shop and obtain a store-specific catalog with stock.",
  "dedeman.ro":"Review store selection and allowed search parameters before accepting redirects.",
  "ambient.ro":"Keep unit prices separate. Verify pack coverage and quantity before computing totals.",
  "nichiduta.ro":"Measure detail request costs and cache verified SKU prices.",
  "evomag.ro":"Verify product availability against the search page and distinguish a JS shell from zero results.",
  "jysk.ro":"Check Romanian category links and match dimensions on visible product cards.",
  "mezoni.ro":"Obtain rendered product cards or a catalog export. Ignore empty Vue templates.",
  "sportano.ro":"Compare card markup against the audit fixture and test stock by size.",
  "farmec.ro":"Request a catalog export or verify rendered cards on the JS storefront.",
  "unixauto.ro":"Locate a parts catalog with OEM numbers. Ignore promotional tiles.",
  "ferex.ro":"Confirm a Romanian shop exists before sourcing from article pages.",
  "ikea.com":"Expand mapped categories and verify dimensions and local stock.",
  "bookzone.ro":"Map further title and author pages. Verify edition by ISBN.",
  "dormeo.ro":"Extend category mappings and verify mattress dimensions.",
  "zeedo.ro":"Verify instrument model links on the mapped Zeedo Shop categories.",
  "regatuljocurilor.ro":"Check language and edition. Exclude sidebar recommendations.",
  "esteto.ro":"Verify bottle volume and exclude testers.",
  "soundcreation.ro":"Compare displayed price with cart price and stock on another instrument family.",
  "footshop.ro":"Check the new search path with a specific shoe size.",
  "it-sh.ro":"Capture a Latitude fixture and check CPU generation and RAM.",
  "itgalaxy.ro":"Verify the 512 GB variant against current stock.",
  "lajumate.ro":"Review S24 ads for mixed models and accessory-only listings.",
  "mobexpert.ro":"Try Romanian dining table synonyms and check dimensions.",
  "makeup.ro":"Check fragrance gender categories and volume-specific stock.",
  "playbike.ro":"Check cross bikes by frame size and model.",
  "petmart.ro":"Check cat food category, pack weight and species.",
  "springfarma.com":"Use another personal care query and verify pack volume."
};
const fallback = {
  skipped:"Keep parked domain excluded until ownership and catalog are verified.",
  dns_error:"Hold requests until DNS, TLS and merchant identity are verified.",
  transport_error:"Check TLS chain and connection from the deployment region.",
  timeout:"Measure first byte and body size on one permitted request. Seek a feed if slow.",
  invalid_response:"Inspect content type and body limits before updating the parser.",
  parser_failure:"Capture a permitted product card fixture and test price and stock.",
  http_error:"Confirm the Romanian search form action and replace the missing path.",
  redirect_declined:"Verify the canonical Romanian host and search path before allowing it."
};
const pass = c => c.offers > 0 && c.routed;
const rows = audit.rows.map(a => {
  const d = a.domain;
  const category = catalog.find(s => s.domain === d).sourceCategory;
  const checks = probes[d]?.checks || [];
  const n = checks.filter(pass).length;
  const priority = /^(olx|publi24|vinted|flip|emag|altex|compari|price|shopmania|pricehunter|istoric-preturi|pcgarage|flanco|evomag|dedeman)\./.test(d) ? 0 : n===2 || ["skipped","dns_error"].includes(a.outcome) ? 2 : 1;
  let task = specific[d];
  if (!task && a.outcome==="blocked") {
    const field = /drmax|helpnet/.test(d) ? "non-prescription personal care and pack size" :
      /answear|intersport|decathlon|sportisimo/.test(d) ? "size and colour stock" :
      /notino|douglas|sephora/.test(d) ? "volume and concentration" :
      /mathaus|arabesque|leroymerlin|xxxlutz/.test(d) ? "pack units and delivery region" :
      /carturesti/.test(d) ? "ISBN and edition" : /noriel/.test(d) ? "set number and edition" : "EAN, model and stock";
    task = "Request an approved export with "+field+".";
  }
  if (checks.some(c=>c.state==="rate_limited")) task="Respect cooldown, cache repeated queries and seek approved access if limits persist.";
  if (!task && a.http>=500) task="Check service recovery before retesting the search route.";
  task ||= fallback[a.outcome] || (category==="second_hand" ? "Verify condition, location and duplicate ads." : "Check the cheapest matching SKU against seller stock and delivery.");
  const evidence = checks.map(c=>c.query+" ("+(c.offers || c.state)+(c.routed?"":", unrouted")+")").join(", ") || a.query || "held";
  return {d,priority,n,category,evidence,task,baseline:[a.outcome,a.http,a.reason].filter(Boolean).join(" ")};
}).sort((a,b)=>a.priority-b.priority || a.n-b.n || a.d.localeCompare(b.d));
assert.deepEqual(rows.map(r=>r.d).sort(),catalog.map(s=>s.domain).sort());
assert.ok(Object.keys(probes).every(d=>rows.some(r=>r.d===d)));
const count = n=>rows.filter(r=>r.n===n).length;
const lines = [
  "# Romania sourcing plan | 28 December 2026", "",
  "Of "+rows.length+" registered domains, "+audit.attempted+" received a public check. "+audit.counts.blocked+" blocked that check. The initial page yielded candidates on "+audit.counts.eligible+" domains.",
  "", "Direct search ran on "+Object.keys(probes).length+" selected domains. "+count(2)+" produced priced offers for both queries, "+count(1)+" for one, and "+(Object.keys(probes).length-count(1)-count(2))+" for neither. The other "+(rows.length-Object.keys(probes).length)+" domains did not receive a direct search follow-up. These samples do not measure market share or guarantee availability.",
  "", "## Order of work", "",
  "1. P0, partnerships and engineering. Prioritize comparison data, major retailers and high-volume classifieds. Seek approved exports through merchants, 2Performant, Profitshare, Awin or Admitad. Confirm rights and coverage before enabling imports in D1. Keep Facebook Marketplace manual until approved inventory access exists. Treat Pricy as a prospective partner. Neither counts toward registry coverage.",
  "2. P1, engineering. Resolve each access, routing or extraction failure below. For blocked pages use authorized feeds. Keep unresolved redirects and parked hosts out of automatic recovery.",
  "3. P2, quality. Recheck successful sources weekly. Keep domains with unresolved ownership on hold.",
  "", "## Acceptance for every row", "",
  "Run the listed query and a second distinct in-stock product through the buyer route twice on separate days. Require a relevant HTTPS offer with a positive RON price each time. Verify the cheapest result on its seller page for the same variant, condition and stock. Record delivery separately when unknown. Reject accessories, deposits and unit quotes from whole-product comparisons. For feeds verify refresh, expiry and merchant deduplication before rollout.",
  "", "The first check predates repairs. Parentheses show ranked first-page offers up to 30 per direct query or a failure state. Routing was evaluated separately after fixes. A bare query has no follow-up result. Offers may overlap across queries. Stock can be unknown. See [probe data](ro-offers.json) for explicit stock and timings."
];
for (const [heading,types] of [["Second-hand and refurbished",["second_hand","refurbished"]],["Retail comparison",["price_comparison"]],["Retail and mixed sellers",["retail","mixed"]]]) {
  const group=rows.filter(r=>types.includes(r.category));
  lines.push("", "## "+heading+" ("+group.length+")", "", "| Priority | Domain | First check | Query and follow-up | Next step |","|---|---|---|---|---|");
  for (const r of group) lines.push(["","P"+r.priority,r.d,r.baseline,r.evidence,r.task,""].join(" | ").trim());
}
assert.equal(lines.filter(l=>l.startsWith("| P") && !l.startsWith("| Priority")).length,rows.length);
writeFileSync(new URL("romania-source-plan.md",dir),lines.join("\n")+"\n");
