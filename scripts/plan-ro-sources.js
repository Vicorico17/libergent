import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { buildSourceCatalog } from "../src/source-catalog.js";

const dir = new URL("../docs/benchmarks/", import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const audit = read("public-redirects-2026-12-28T15-58-59-379Z.json");
const probes = read("ro-offers.json");
const catalog = buildSourceCatalog();
const specific = {
  "epretz.ro":"Match in-stock seller price to the current new minimum, excluding used and historical lows.",
  "pretzi.ro":"Verify the current price on a third model, including FE and Ultra exclusions.",
  "vreaupret.ro":"Confirm stock on the merchant page before upgrading a starting price to an in-stock offer.",
  "automag.ro":"Verify OEM fitment and reject products priced on request.",
  "a2t.ro":"Verify camera model, resolution and kit size.",
  "bebetei.ro":"Verify child seat group and stroller variant on the Romanian store.",
  "sizeer.ro":"Verify exact size on the Nike and Adidas category pages.",
  "bike24.ro":"Hold until the storefront reopens and actual product pages are available.",
  "hervis.ro":"Confirm ownership and listing host before adding a replacement retailer.",
  "f64.ro":"Check camera generation and kit options. Separate consignment from new stock.",
  "mezoni.ro":"Check mapped dimensions against the product page and expand categories.",
  "jdsports.ro":"Verify shoe size and colour before ranking the cheapest variant.",
  "ccc.eu":"Validate specific shoe models and available sizes on the Romanian storefront.",
  "deichmann.com":"Check brand pages for size availability and expand mapped categories.",
  "4fstore.ro":"Obtain rendered product cards or a permitted sportswear export.",
  "fashionhouse.ro":"Verify whether the outlet directory offers saleable products before adding prices.",
  "autodoc.ro":"Confirm the auto-doc.ro migration and Romanian part compatibility.",
  "pieseauto.ro":"Keep the sorry page excluded and request a parts inventory export.",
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
  "altex.ro":"Check S26 variant, stock and price. S24 previously returned accessories only.",
  "mediagalaxy.ro":"Verify the public HTML catalog against a second stock cycle.",
  "bricodepot.ro":"Verify regional stock and pack prices on Bricostore.",
  "dedeman.ro":"Seek approved store-specific prices after access denial.",
  "ambient.ro":"Keep unit prices separate. Verify pack coverage and quantity before computing totals.",
  "nichiduta.ro":"Measure detail request costs and cache verified SKU prices.",
  "evomag.ro":"Verify product availability against the search page and distinguish a JS shell from zero results.",
  "jysk.ro":"Check Romanian category links and match dimensions on visible product cards.",

  "sportano.ro":"Test stock by size and reject unrelated sports on broad brand searches.",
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
  "it-sh.ro":"Check CPU generation and RAM on laptops marked used by category.",
  "itgalaxy.ro":"Verify the 512 GB variant against current stock.",
  "lajumate.ro":"Retest S24 when inventory returns. Reject mixed-model ads.",
  "mobexpert.ro":"Verify dining tags against dimensions and exclude chairs sold separately.",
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
const additions = catalog.filter(s=>!audit.rows.some(a=>a.domain===s.domain))
  .map(({domain})=>({domain,outcome:"added after audit"}));
const rows = [...audit.rows,...additions].map(a => {
  const d = a.domain;
  const category = catalog.find(s => s.domain === d).sourceCategory;
  const checks = probes[d]?.checks || [];
  const n = checks.filter(pass).length;
  const priority = /^(epretz|pretzi|vreaupret|olx|publi24|vinted|flip|emag|altex|compari|price|shopmania|pricehunter|istoric-preturi|pcgarage|flanco|evomag|dedeman)\./.test(d) ? 0 : n===2 || ["skipped","dns_error"].includes(a.outcome) ? 2 : 1;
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
  "The original audit tried "+audit.attempted+" of "+audit.rows.length+" domains. The registry now contains "+rows.length+". "+audit.counts.blocked+" blocked that check. The initial page yielded candidates on "+audit.counts.eligible+" domains.",
  "", "All 23 originally blocked sources now have a buyer-triggered link in the applicable market view on failure. Links do not supply automatic prices.", "", "Direct search ran on "+Object.keys(probes).length+" selected domains. "+count(2)+" produced priced offers for both queries, "+count(1)+" for one, and "+(Object.keys(probes).length-count(1)-count(2))+" for neither. The other "+(rows.length-Object.keys(probes).length)+" domains did not receive a direct search follow-up. Queries changed for some domains. These samples do not measure market share or guarantee availability.",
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
