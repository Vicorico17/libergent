import test from "node:test";
import assert from "node:assert/strict";
import { createListingClassifier, classifyListingIntent } from "./relevance.js";
import { createCollectionPredicate, aggregateMarketplaceResults } from "./aggregate.js";
import { createScrapeTransport } from "./scrape-transport.js";

const phone = {title:"Apple iPhone 15 128GB", condition:"folosit", price:"2100 lei", priceRon:2100};
test("prepared query retains no mutable output and isolates interleaved categories", () => {
  const batches = ["iPhone 15 128GB", "mustang", "Sony A7 IV"].map(q => [q, createListingClassifier(q)]);
  for (const title of [phone.title, "Ford Mustang GT 2019", "Sony A7 IV", phone.title]) {
    for (const [query, classify] of batches) {
      const row = {...phone, title};
      const result = classify(row);
      assert.deepEqual(result, classifyListingIntent(row, query));
      for (const array of [result.anchorTerms, result.brandTerms, result.keywordSignals.queryKeywords,
        result.keywordSignals.expandedKeywords, result.keywordSignals.brandKeywords]) array.push("unrelated");
    }
  }
});

test("battery health and accessory titles stay distinct across repeated uses", () => {
  const classify = createListingClassifier("iPhone 15");
  const check = title => classify({...phone, title}).listingType;
  assert.equal(check("Husă pentru iPhone 15"), "accessory");
  assert.equal(check("iPhone 15 baterie 91%"), "main_product");
  assert.equal(check("Husă iPhone 15"), "accessory");
  assert.equal(check("iPhone 15 baterie 91%"), "main_product");
});

test("collection condition and blocked descriptions never leak across batches", () => {
  const used = createCollectionPredicate("iPhone 15", "used");
  const fresh = createCollectionPredicate("iPhone 15", "new");
  assert.equal(used(phone), true);
  assert.equal(fresh(phone), false);
  assert.equal(used({...phone, description:"video porno"}), false);
  assert.equal(used(phone), true);
});

test("aggregation retains each source query even in a mixed batch", () => {
  const input = [["iPhone 15", phone], ["mustang", {title:"Ford Mustang GT 2019",price:"150000 lei"}]]
    .map(([query,item],i) => ({site:["olx.ro","publi24.ro"][i],query,ok:true,items:[{...item,url:"https://example.test/"+i}]}));
  const result = aggregateMarketplaceResults(input);
  assert.equal(result.results[0].items[0].queryCategory,"phone");
  assert.equal(result.results[1].items[0].queryCategory,"vehicle");
});

test("coalesced response streams remain independent after direct chunk mutation", async () => {
  let calls = 0;
  const fetchLocal = createScrapeTransport({fetchImpl:async () => {
    calls++;
    return new Response(new Uint8Array([7,8,9]));
  }});
  const [a,b] = await Promise.all([1,2].map(() => fetchLocal("https://example.test/search")));
  const first = await a.body.getReader().read();
  first.value[0] = 0;
  assert.deepEqual([...new Uint8Array(await b.arrayBuffer())],[7,8,9]);
  assert.equal(calls,1);
});
