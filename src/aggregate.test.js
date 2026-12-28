import test from "node:test";
import assert from "node:assert/strict";
import { aggregateMarketplaceResults } from "./aggregate.js";

function makeResult(site, query, items) {
  return {
    ok: true,
    site,
    query,
    itemCount: items.length,
    items
  };
}

test("equal-score recommendations keep their rank when source and listing order changes", () => {
  const listing = (url) => ({
    title: "Apple iPhone 15 Pro 128GB", price: "2500 lei", condition: "utilizat",
    postedAt: "Azi", location: "București", url
  });
  const sources = [
    makeResult("olx.ro", "iphone 15 pro", [listing("https://olx.ro/b"), listing("https://olx.ro/a")]),
    makeResult("publi24.ro", "iphone 15 pro", [listing("https://publi24.ro/c")])
  ];
  const first = aggregateMarketplaceResults(sources);
  const second = aggregateMarketplaceResults([...sources].reverse().map((source) => ({
    ...source, items: [...source.items].reverse()
  })));
  const ranks = (payload) => payload.results.flatMap((source) => source.items)
    .sort((a, b) => a.rank - b.rank).map((item) => item.url);
  assert.equal(ranks(first).length, 3);
  assert.deepEqual(ranks(first), ranks(second));
  assert.equal(first.summary.bestUsedOffer.url, second.summary.bestUsedOffer.url);
  assert.deepEqual(first.summary.recommendedOffers.map((item) => item.url), second.summary.recommendedOffers.map((item) => item.url));
});

test("Mustang recommendations contain vehicles and avoid false cross-generation deal claims", () => {
  const query = "mustang";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      { title: "Ford Mustang GT 5.0 V8 2019", price: "150000 lei", postedAt: "Azi", url: "https://olx.ro/mustang-car" },
      { title: "Macheta Ford Mustang 1967 1:24", price: "120 lei", postedAt: "Azi", url: "https://olx.ro/mustang-toy" },
      { title: "Tricou Mustang", price: "50 lei", postedAt: "Azi", url: "https://olx.ro/mustang-shirt" }
    ]),
    makeResult("autovit.ro", query, [
      { title: "Ford Mustang 2.3 EcoBoost 2020", price: "165000 lei", postedAt: "Ieri", url: "https://autovit.ro/mustang-2020" },
      { title: "Ford Mustang Fastback 1967", price: "240000 lei", postedAt: "Ieri", url: "https://autovit.ro/mustang-1967" }
    ])
  ]);

  const urls = aggregated.results.flatMap((result) => result.items.map((item) => item.url));
  assert.equal(urls.includes("https://olx.ro/mustang-toy"), false);
  assert.equal(urls.includes("https://olx.ro/mustang-shirt"), false);
  assert.equal(urls.includes("https://olx.ro/mustang-car"), true);
  assert.equal(aggregated.summary.queryUnderstanding.entityId, "ford_mustang");
  assert.equal(aggregated.summary.bestUsedOffer.recommendation.comparedListings, 2);
  assert.equal(aggregated.results.flatMap((result) => result.items).find((item) => item.url.endsWith("1967")).recommendation.comparedListings, 1);
});

test("prefers trusted complete offer over suspiciously cheap defective listing", () => {
  const query = "iPhone 14 Pro";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "iPhone 14 Pro defect pentru piese",
        price: "600 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/defect"
      },
      {
        title: "Apple iPhone 14 Pro 128GB impecabil",
        price: "2900 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/good"
      }
    ]),
    makeResult("publi24.ro", query, [
      {
        title: "Apple iPhone 14 Pro 128GB",
        price: "2800 lei",
        condition: "folosit",
        postedAt: "Ieri",
        url: "https://publi24.ro/pro"
      }
    ])
  ]);

  assert.notEqual(aggregated.bestOffer?.url, "https://olx.ro/defect");
  assert.ok(
    ["https://olx.ro/good", "https://publi24.ro/pro"].includes(aggregated.bestOffer?.url),
    "best offer should be a complete non-defective listing"
  );
  assert.ok(aggregated.bestOffer?.recommendationScore > 0);

  const topOlxRecommendation = aggregated.summary.recommendedOffers.find((offer) => offer.site === "olx.ro");
  assert.equal(topOlxRecommendation?.url, "https://olx.ro/good");
});

test("prefers a verifiable balanced offer over a slightly cheaper thin listing", () => {
  const query = "iPhone 15 Pro";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Apple iPhone 15 Pro 128GB",
        price: "1900 lei",
        url: "https://olx.ro/thin"
      },
      {
        title: "Apple iPhone 15 Pro 128GB impecabil",
        price: "2200 lei",
        condition: "folosit",
        postedAt: "Azi",
        location: "București",
        sellerType: "Persoană fizică",
        image: "https://example.test/complete.jpg",
        url: "https://olx.ro/complete"
      }
    ]),
    makeResult("publi24.ro", query, [
      {
        title: "Apple iPhone 15 Pro 128GB",
        price: "2400 lei",
        condition: "folosit",
        postedAt: "Ieri",
        location: "Cluj-Napoca",
        image: "https://example.test/market.jpg",
        url: "https://publi24.ro/market"
      }
    ])
  ]);

  assert.equal(aggregated.bestOffer?.url, "https://olx.ro/complete");
  assert.ok(aggregated.bestOffer.evidenceConfidence.score > 70);
  assert.equal(aggregated.bestOffer.recommendation.strong, true);
  assert.ok(aggregated.bestOffer.recommendation.reasons.some((reason) => reason.includes("3 oferte comparabile")));

  const thin = aggregated.results[0].items.find((item) => item.url === "https://olx.ro/thin");
  assert.ok(thin.evidenceConfidence.score < aggregated.bestOffer.evidenceConfidence.score);
});

test("labels a recommendation as limited when the available evidence is thin", () => {
  const query = "Bialetti Venus";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Bialetti Venus 2 cești",
        price: "100 lei",
        url: "https://olx.ro/bialetti"
      }
    ])
  ]);

  assert.equal(aggregated.bestOffer?.recommendation.strong, false);
  assert.equal(aggregated.bestOffer?.recommendation.confidenceLabel, "încredere limitată");
  assert.ok(aggregated.bestOffer?.recommendationScore <= 79);
  assert.equal(aggregated.bestOffer?.dealQuality.label, "date insuficiente");
  assert.equal(aggregated.bestOffer?.priceInsight.label, "eșantion insuficient");
  assert.ok(aggregated.bestOffer?.recommendation.cautions.some((reason) => reason.includes("Date încă lipsă")));
});

test("keeps exact tech product matches ahead of accessories and wrong variants", () => {
  const query = "iphone 15 pro";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Husa iPhone 15 Pro Max silicon",
        price: "35 lei",
        condition: "nou",
        postedAt: "Azi",
        url: "https://olx.ro/case"
      },
      {
        title: "Apple iPhone 15 Pro 128GB impecabil",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/exact"
      },
      {
        title: "Apple iPhone 15 Pro Max 256GB",
        price: "3300 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/pro-max"
      }
    ])
  ]);

  const [result] = aggregated.results;

  assert.deepEqual(result.items.map((item) => item.url), ["https://olx.ro/exact"]);
  assert.equal(result.relatedAccessories.length, 1);
  assert.equal(result.secondaryMatches.length, 1);
  assert.equal(aggregated.bestOffer?.url, "https://olx.ro/exact");
  assert.ok(result.items[0].keywordSignals.matchedKeywords.includes("iphone"));
  assert.equal(result.secondaryMatches[0].keywordSignals.variantMismatch, "pro_vs_pro_max");
});

test("adds deal quality, risk flags, and price intelligence to returned listings", () => {
  const query = "Samsung Galaxy S23";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Samsung Galaxy S23 128GB",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/s23.jpg",
        url: "https://olx.ro/s23"
      },
      {
        title: "Samsung Galaxy S23 128GB sigilat",
        price: "4200 lei",
        condition: "nou",
        postedAt: "Azi",
        image: "https://example.test/s23-new.jpg",
        url: "https://olx.ro/s23-new"
      }
    ])
  ]);

  const [result] = aggregated.results;
  const [first] = result.items;

  assert.ok(Number.isFinite(first.dealQuality.score));
  assert.ok(first.dealQuality.reasons.some((reason) => reason.includes("potrivire produs")));
  assert.equal(first.priceInsight.marketMedianRon, aggregated.summary.priceIntelligence.medianRon);
  assert.equal(aggregated.summary.priceIntelligence.pricedListingsRon, 2);
  assert.ok(aggregated.summary.priceIntelligence.fairLowRon < aggregated.summary.priceIntelligence.fairHighRon);
  assert.ok(result.items.some((item) => item.priceInsight.label === "peste medie" || item.priceInsight.label === "scump"));
});

test("flags suspiciously cheap listings even when they match the product", () => {
  const query = "iPhone 14 Pro";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Apple iPhone 14 Pro 128GB impecabil",
        price: "2900 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/good.jpg",
        url: "https://olx.ro/good"
      },
      {
        title: "Apple iPhone 14 Pro 128GB",
        price: "700 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/cheap.jpg",
        url: "https://olx.ro/cheap"
      }
    ])
  ]);

  const cheap = aggregated.results[0].items.find((item) => item.url === "https://olx.ro/cheap");

  assert.ok(cheap.riskFlags.some((flag) => flag.code === "very_low_price"));
  assert.equal(cheap.priceInsight.severity, "warning");
  assert.ok(cheap.dealQuality.risk < 100);
});

test("extracts phone-specific signals and why-this-deal explanations", () => {
  const query = "iPhone 15 Pro";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "iPhone 15 Pro 256GB neverlocked baterie 91% factura garantie",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/iphone.jpg",
        url: "https://olx.ro/iphone"
      },
      {
        title: "iPhone 15 Pro 128GB iCloud blocat display spart",
        price: "1200 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/locked.jpg",
        url: "https://olx.ro/locked"
      },
      {
        title: "iPhone 15 Pro 128GB baterie 77%",
        price: "2300 lei",
        condition: "folosit",
        postedAt: "Azi",
        image: "https://example.test/battery.jpg",
        url: "https://olx.ro/battery"
      }
    ])
  ]);

  const good = aggregated.results[0].items.find((item) => item.url === "https://olx.ro/iphone");
  const lowBattery = aggregated.results[0].items.find((item) => item.url === "https://olx.ro/battery");
  const locked = aggregated.results[0].partsAndRepair.find((item) => item.url === "https://olx.ro/locked");

  assert.equal(good.phoneSpecs.brand, "Apple");
  assert.equal(good.phoneSpecs.storageGb, 256);
  assert.equal(good.phoneSpecs.batteryHealthPct, 91);
  assert.equal(good.phoneSpecs.invoice, true);
  assert.equal(good.phoneSpecs.warranty, true);
  assert.ok(good.whyThisDeal.some((reason) => reason.includes("Se potrivește prin")));
  assert.ok(good.whyThisDeal.some((reason) => reason.includes("Condiție declarată")));
  assert.ok(good.whyThisDeal.some((reason) => reason.includes("Battery health")));
  assert.ok(lowBattery.riskFlags.some((flag) => flag.code === "low_battery_health"));
  assert.equal(locked.listingType, "broken_or_for_parts");
});


test("keeps listings with missing optional metadata in recommendation output", () => {
  const query = "Samsung Galaxy S23";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Samsung Galaxy S23 128GB",
        price: "",
        condition: "folosit",
        postedAt: "",
        url: "https://olx.ro/no-price"
      }
    ]),
    makeResult("vinted.ro", query, [
      {
        title: "Samsung Galaxy S23 128GB",
        price: "2600 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://vinted.ro/priced"
      }
    ])
  ]);

  const noPriceOffer = aggregated.summary.recommendedOffers.find((offer) => offer.url === "https://olx.ro/no-price");
  assert.ok(noPriceOffer, "expected no-price listing to still be scored and surfaced");
  assert.ok(Number.isFinite(noPriceOffer.recommendationScore));
});

test("scores freshness from parsed relative dates instead of fixed calendar strings", () => {
  const query = "Samsung Galaxy S23";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Samsung Galaxy S23 128GB",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "acum 120 zile",
        url: "https://olx.ro/stale"
      },
      {
        title: "Samsung Galaxy S23 128GB",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "acum 2 zile",
        url: "https://olx.ro/recent"
      }
    ])
  ]);

  assert.equal(aggregated.bestOffer?.url, "https://olx.ro/recent");
});

test("does not surface recommendations when critical random tokens are missing", () => {
  const query = "asdf iphone 14";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Apple iPhone 14 128GB impecabil",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/iphone14"
      }
    ])
  ]);

  assert.equal(aggregated.results[0].itemCount, 0);
  assert.equal(aggregated.summary.recommendedOffers.length, 0);
  assert.equal(aggregated.bestOffer, null);
});

test("preserves parsed and filtered listing counts after aggregation", () => {
  const query = "bmw";
  const aggregated = aggregateMarketplaceResults([
    {
      ...makeResult("olx.ro", query, [
        {
          title: "BMW Seria 3 320d 2015",
          price: "35000 lei",
          condition: "folosit",
          postedAt: "Azi",
          url: "https://olx.ro/bmw-car"
        },
        {
          title: "Caseta Directie Bmw E65/E66 Volan Stanga",
          price: "800 lei",
          condition: "folosit",
          postedAt: "Azi",
          url: "https://olx.ro/bmw-part"
        }
      ]),
      rawItemCount: 8
    }
  ]);

  const [result] = aggregated.results;
  assert.equal(result.rawItemCount, 8);
  assert.equal(result.parsedItemCount, 8);
  assert.equal(result.matchedItemCount, 2);
  assert.equal(result.queryMismatchItemCount, 6);
  assert.equal(result.includedItemCount, 1);
  assert.equal(result.excludedItemCount, 1);
  assert.equal(aggregated.summary.parsedListings, 8);
  assert.equal(aggregated.summary.matchedListings, 2);
  assert.equal(aggregated.summary.queryMismatchListings, 6);
  assert.equal(aggregated.summary.includedListings, 1);
  assert.equal(aggregated.summary.excludedListings, 1);
  assert.equal(aggregated.summary.totalListings, 1);
});

test("surfaces matching accessories for accessory searches", () => {
  const query = "husa iphone";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Husa iPhone 15 Pro Max",
        price: "30 lei",
        condition: "nou",
        postedAt: "Azi",
        url: "https://olx.ro/husa"
      },
      {
        title: "Apple iPhone 14 Pro 128GB",
        price: "2500 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/iphone"
      }
    ]),
    makeResult("vinted.ro", query, [
      {
        title: "Huse iPhone 14 Pro Max",
        price: "45 lei",
        condition: "nou",
        postedAt: "Azi",
        url: "https://vinted.ro/huse"
      }
    ])
  ]);

  const urls = aggregated.results.flatMap((result) => result.items.map((item) => item.url));

  assert.deepEqual(urls.sort(), ["https://olx.ro/husa", "https://vinted.ro/huse"].sort());
  assert.equal(aggregated.summary.totalListings, 2);
  assert.equal(aggregated.summary.recommendedOffers.length, 2);
});

test("generic car make search surfaces vehicles instead of parts and branded goods", () => {
  const query = "bmw";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "BMW Seria 3 320d 2015",
        price: "35000 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/bmw-car"
      },
      {
        title: "Caseta Directie Bmw E65/E66 Volan Stanga",
        price: "800 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/bmw-part"
      },
      {
        title: "Fata completa / bot complet bmw x6 f16 pachet M",
        price: "23427 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/bmw-front"
      }
    ]),
    makeResult("vinted.ro", query, [
      {
        title: "Sneakersy Puma BMW Motorsport r 36",
        price: "36105 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://vinted.ro/bmw-puma"
      }
    ]),
    makeResult("okazii.ro", query, [
      {
        title: "Macheta BMW seria 5 F10 Welly 1/36",
        price: "70 lei",
        condition: "nou",
        postedAt: "Azi",
        url: "https://okazii.ro/bmw-model"
      }
    ])
  ]);

  const urls = aggregated.results.flatMap((result) => result.items.map((item) => item.url));

  assert.deepEqual(urls, ["https://olx.ro/bmw-car"]);
  assert.equal(aggregated.bestOffer?.url, "https://olx.ro/bmw-car");
  assert.equal(aggregated.summary.totalListings, 1);
});

test("Passat CC search surfaces cars and excludes marketplace accessories", () => {
  const query = "PASSAT CC";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Carenaj roata mic stanga fata Volkswagen Passat CC facelift 3C8805911D",
        price: "99 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/passat-part"
      },
      {
        title: "Vw Passat cc R line 2010 dsg",
        price: "35 913 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://olx.ro/passat-car"
      }
    ]),
    makeResult("vinted.ro", query, [
      {
        title: "Presuri Passat CC",
        price: "70 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://vinted.ro/passat-mats"
      }
    ]),
    makeResult("autovit.ro", query, [
      {
        title: "Volkswagen Passat CC 2.0 TDI DSG",
        price: "7 500 EUR",
        currency: "EUR",
        condition: "diesel • 2011",
        postedAt: "Azi",
        url: "https://autovit.ro/passat-car"
      }
    ])
  ]);

  const urls = aggregated.results.flatMap((result) => result.items.map((item) => item.url));
  const autovitListing = aggregated.results
    .find((result) => result.site === "autovit.ro")
    ?.items.find((item) => item.url === "https://autovit.ro/passat-car");

  assert.deepEqual(urls.sort(), ["https://autovit.ro/passat-car", "https://olx.ro/passat-car"].sort());
  assert.notEqual(aggregated.bestOffer?.url, "https://olx.ro/passat-part");
  assert.notEqual(aggregated.bestOffer?.url, "https://vinted.ro/passat-mats");
  assert.equal(autovitListing?.price, "7 500 EUR");
  assert.equal(autovitListing?.priceRon, 37500);
  assert.equal(aggregated.summary.totalListings, 2);
});

test("vehicle part search surfaces tire listings instead of complete vehicles", () => {
  const query = "anvelope audi";
  const aggregated = aggregateMarketplaceResults([
    makeResult("publi24.ro", query, [
      {
        title: "Audi A7 50 TDI quattro Tiptronic MHEV",
        price: "258933 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://publi24.ro/audi-car"
      },
      {
        title: "Set 4 Jante Aliaj cu Anvelope Iarna 245/45 R18 Audi",
        price: "2084 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://publi24.ro/audi-tires"
      },
      {
        title: "Roti Audi jante anvelope complete",
        price: "781 lei",
        condition: "folosit",
        postedAt: "Azi",
        url: "https://publi24.ro/audi-wheels"
      }
    ])
  ]);

  const urls = aggregated.results.flatMap((result) => result.items.map((item) => item.url));

  assert.deepEqual(urls.sort(), ["https://publi24.ro/audi-tires", "https://publi24.ro/audi-wheels"].sort());
  assert.equal(aggregated.summary.totalListings, 2);
});


test("separates used price intelligence from new retail benchmarks", () => {
  const query = "iphone 15";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Apple iPhone 15 128GB impecabil",
        price: "2500 lei",
        condition: "folosit",
        sourceType: "classifieds",
        postedAt: "Azi",
        url: "https://olx.ro/iphone-15-used"
      },
      {
        title: "Apple iPhone 15 128GB ca nou",
        price: "2600 lei",
        condition: "folosit",
        sourceType: "classifieds",
        postedAt: "Azi",
        url: "https://olx.ro/iphone-15-used-2"
      }
    ]),
    makeResult("price.ro", query, [
      {
        title: "Apple iPhone 15 128GB Black",
        price: "4000 lei",
        condition: "Nou",
        sourceType: "price_aggregator",
        postedAt: "",
        url: "https://price.ro/iphone-15-new"
      }
    ])
  ]);

  const used = aggregated.results.find((result) => result.site === "olx.ro").items[0];
  const retail = aggregated.results.find((result) => result.site === "price.ro").items[0];

  assert.equal(used.priceInsight.marketMedianRon, 2550);
  assert.equal(retail.priceInsight.marketMedianRon, 4000);
  assert.equal(aggregated.summary.priceIntelligence.usedMedianRon, 2550);
  assert.equal(aggregated.summary.priceIntelligence.newLowestRon, 4000);
  assert.equal(aggregated.summary.priceIntelligence.savingsVsNewPct, 38);
  assert.equal(aggregated.summary.bestUsedOffer.sourceType, "classifieds");
  assert.equal(aggregated.summary.bestNewBenchmark.sourceType, "price_aggregator");
});

test("dedupes equivalent anonymous benchmarks and retains competing direct merchants", () => {
  const query = "iphone 15";
  const aggregated = aggregateMarketplaceResults([
    makeResult("price.ro", query, [
      { title: "Apple iPhone 15 128GB", price: "3300 lei", condition: "Nou", sourceType: "price_aggregator", url: "https://price.ro/a" }
    ]),
    makeResult("shopmania.ro", query, [
      { title: "iPhone 15 128GB", price: "3200 lei", condition: "Nou", sourceType: "price_aggregator", url: "https://shopmania.ro/a" }
    ]),
    makeResult("cel.ro", query, [
      { title: "Apple iPhone 15 128GB", price: "3400 lei", condition: "Nou", sourceType: "retailer", url: "https://cel.ro/a" }
    ])
  ]);

  assert.equal(aggregated.summary.totalListings, 2);
  assert.equal(aggregated.summary.duplicateListings, 1);
  assert.equal(aggregated.summary.bestNewBenchmark.url, "https://shopmania.ro/a");
  assert.equal(aggregated.summary.priceIntelligence.newLowestRon, 3200);
});

test("rejects phone variants when the query asks for the base model", () => {
  const query = "iphone 15 128GB";
  const aggregated = aggregateMarketplaceResults([
    makeResult("price.ro", query, [
      { title: "Apple iPhone 15 Pro 128GB", price: "4500 lei", condition: "Nou", sourceType: "price_aggregator", url: "https://price.ro/pro" },
      { title: "Apple iPhone 15 128GB", price: "3500 lei", condition: "Nou", sourceType: "price_aggregator", url: "https://price.ro/base" }
    ])
  ]);

  const urls = aggregated.results[0].items.map((item) => item.url);

  assert.deepEqual(urls, ["https://price.ro/base"]);
  assert.equal(aggregated.results[0].secondaryMatches[0].keywordSignals.variantMismatch, "extra_pro");
});

test("keeps the best overall offer separate from the closest strong match", () => {
  const query = "iphone 15 128GB";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "Apple iPhone 15 128GB impecabil cu garanție",
        price: "2500 lei",
        condition: "folosit",
        location: "Cluj-Napoca",
        postedAt: "Azi",
        url: "https://olx.ro/iphone-cluj"
      },
      {
        title: "Apple iPhone 15 128GB stare bună",
        price: "2700 lei",
        condition: "folosit",
        location: "Voluntari (Ilfov)",
        postedAt: "Azi",
        url: "https://olx.ro/iphone-voluntari"
      }
    ])
  ], {
    viewerLocation: {
      city: "București",
      countryCode: "RO",
      latitude: 44.4268,
      longitude: 26.1025,
      source: "edge",
      isApproximate: true
    }
  });

  assert.equal(aggregated.summary.viewerLocation.city, "București");
  assert.equal(aggregated.summary.closestUsedOffer.url, "https://olx.ro/iphone-voluntari");
  assert.ok(aggregated.summary.closestUsedOffer.proximity.distanceKm < 20);
  assert.ok(aggregated.summary.bestUsedOffer);
});

test("used filtering retains grades, ungraded classifieds and new retail reference", () => {
  const result = aggregateMarketplaceResults([
    makeResult('olx.ro', 'iphone 15', ['', 'Ca nou', 'Foarte bun', 'Excelent', 'Recondiționat'].map((condition, index) => ({ title: 'iPhone 15 128GB', condition, price: `${2000 + index * 100} lei`, sourceType: 'classifieds', url: `https://olx.ro/${index}` }))),
    makeResult('retail.ro', 'iphone 15', [{ title: 'iPhone 15 128GB', condition: 'Nou', price: '4000 lei', sourceType: 'retailer', url: 'https://retail.ro/new' }])
  ], { condition: 'used' });
  assert.equal(result.results[0].items.length, 5);
  assert.equal(result.summary.bestNewBenchmark.priceRon, 4000);
  assert.notEqual(result.summary.bestUsedOffer.url, 'https://retail.ro/new');
});

test("new filter excludes like-new, refurbished and unspecified conditions", () => {
  const result = aggregateMarketplaceResults([makeResult('olx.ro', 'iphone 15', ['', 'Ca nou', 'Refurbished', 'Nou'].map((condition, index) => ({ title: 'iPhone 15 128GB', condition, price: '2000 lei', url: `https://olx.ro/${index}` })))], { condition: 'new' });
  assert.deepEqual(result.results[0].items.map(item => item.condition), ['Nou']);
});

test("refurbished retailer inventory cannot become the new benchmark", () => {
  const result = aggregateMarketplaceResults([
    makeResult('retail.ro', 'iphone 15', [
      { title: 'iPhone 15 128GB', condition: 'Ca nou', price: '2000 lei', sourceType: 'retailer', url: 'https://retail.ro/used' },
      { title: 'iPhone 15 128GB', condition: 'Nou', price: '4000 lei', sourceType: 'retailer', url: 'https://retail.ro/new' }
    ])
  ]);
  assert.equal(result.summary.bestUsedOffer.url, 'https://retail.ro/used');
  assert.equal(result.summary.bestNewBenchmark.url, 'https://retail.ro/new');
  assert.equal(result.summary.priceIntelligence.savingsVsNewPct, 50);
});

test("phone savings require matching model and known capacity in retail and used offers", () => {
  for (const retailTitle of ['iPhone 15 128GB', 'iPhone 15']) {
    const result = aggregateMarketplaceResults([
      makeResult('olx.ro', 'iphone 15', [{ title: 'iPhone 15 256GB', condition: 'Folosit', price: '2000 lei', sourceType: 'classifieds', url: 'https://olx.ro/used' }]),
      makeResult('retail.ro', 'iphone 15', [{ title: retailTitle, condition: 'Nou', price: '3000 lei', sourceType: 'retailer', url: 'https://retail.ro/new' }])
    ]);
    assert.ok(result.summary.bestNewBenchmark, "A different retail configuration remains a reference, never a savings claim");
    assert.equal(result.summary.priceIntelligence.savingsVsNewPct, null);
    assert.equal(result.results[1].items.length, 1, 'Other retail configurations remain browsable');
    assert.equal(result.results[1].items[0].isComparableNewBenchmark, false);
  }
});

test("ranks recommendations closer to requester location when listing quality is similar", () => {
  const query = "MacBook Air M1";
  const aggregated = aggregateMarketplaceResults([
    makeResult("olx.ro", query, [
      {
        title: "MacBook Air M1 8GB 256GB",
        price: "2900 lei",
        condition: "folosit",
        location: "Bucuresti",
        postedAt: "Azi",
        url: "https://olx.ro/bucuresti"
      }
    ]),
    makeResult("vinted.ro", query, [
      {
        title: "MacBook Air M1 8GB 256GB",
        price: "2920 lei",
        condition: "folosit",
        location: "Cluj-Napoca",
        postedAt: "Azi",
        url: "https://vinted.ro/cluj"
      }
    ])
  ], {
    requesterLocation: "Cluj-Napoca"
  });

  assert.equal(aggregated.bestOffer?.url, "https://vinted.ro/cluj");
});

test("refurbished shop stock cannot set the new retail price or savings benchmark", () => {
  const result = aggregateMarketplaceResults([
    makeResult("olx.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "2500 lei", condition: "Folosit", url: "https://olx.ro/used" }]),
    makeResult("altex.ro", "iphone 15 pro", [
      { title: "iPhone 15 Pro 256GB", price: "2000 lei", condition: "Recondiționat", sourceType: "retailer", url: "https://altex.ro/refurb" },
      { title: "iPhone 15 Pro 256GB", price: "4000 lei", condition: "Nou", sourceType: "retailer", url: "https://altex.ro/new" }
    ])
  ]);
  assert.equal(result.summary.bestNewBenchmark.url, "https://altex.ro/new");
  assert.equal(result.summary.priceIntelligence.newLowestRon, 4000);
  assert.equal(result.summary.priceIntelligence.newPricedListingsRon, 1);
});

test("a retail price for different storage cannot produce a savings claim", () => {
  const result = aggregateMarketplaceResults([
    makeResult("olx.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "2500 lei", condition: "Folosit", url: "https://olx.ro/used" }]),
    makeResult("altex.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 128GB", price: "4000 lei", condition: "Nou", sourceType: "retailer", url: "https://altex.ro/new" }])
  ]);
  assert.ok(result.summary.bestNewBenchmark);
  assert.equal(result.summary.priceIntelligence.savingsVsNewPct, null);
});

test("a used-condition search retains a separate new retail comparison", () => {
  const result = aggregateMarketplaceResults([
    makeResult("olx.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "2500 lei", condition: "Folosit", url: "https://olx.ro/used" }]),
    makeResult("altex.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "4000 lei", condition: "Nou", sourceType: "retailer", url: "https://altex.ro/new" }])
  ], { condition: "used" });
  assert.equal(result.summary.bestUsedOffer.url, "https://olx.ro/used");
  assert.equal(result.summary.bestNewBenchmark.url, "https://altex.ro/new");
  assert.equal(result.summary.priceIntelligence.savingsVsNewPct, 38);
});

test("deduplication keeps the lower price for equivalent new retail products", () => {
  const result = aggregateMarketplaceResults([
    makeResult("altex.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "4000 lei", condition: "Nou", sourceType: "retailer", postedAt: "Azi", imageUrl: "https://altex.ro/photo.jpg", url: "https://altex.ro/new" }]),
    makeResult("evomag.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "3500 lei", condition: "Nou", sourceType: "retailer", url: "https://evomag.ro/new" }])
  ]);
  assert.equal(result.summary.bestNewBenchmark.priceRon, 3500);
  assert.equal(result.summary.priceIntelligence.newLowestRon, 3500);
});

test("shared search decisions enforce budget without biasing market comparisons", () => {
  const sources = [
    makeResult("olx.ro", "iphone 15 pro", [
      { title: "iPhone 15 Pro 256GB", price: "2500 lei", condition: "Folosit", url: "https://olx.ro/affordable" },
      { title: "iPhone 15 Pro 256GB", price: "3000 lei", condition: "Folosit", url: "https://olx.ro/expensive" },
      { title: "iPhone 15 Pro 256GB", condition: "Folosit", url: "https://olx.ro/unknown" }
    ]),
    makeResult("altex.ro", "iphone 15 pro", [{ title: "iPhone 15 Pro 256GB", price: "4000 lei", condition: "Nou", sourceType: "retailer", url: "https://altex.ro/new" }])
  ];
  const unbounded = aggregateMarketplaceResults(sources, { condition: "used" });
  const bounded = aggregateMarketplaceResults(sources, { condition: "used", maxPriceRon: 2600 });
  assert.equal(bounded.summary.bestOffer.url, "https://olx.ro/affordable");
  assert.equal(bounded.summary.bestUsedOffer.url, "https://olx.ro/affordable");
  assert.deepEqual(bounded.summary.rankedOffers.map((item) => item.url), ["https://olx.ro/affordable"]);
  assert.ok(bounded.summary.recommendedOffers.every((item) => item.priceRon <= 2600));
  assert.equal(bounded.summary.bestNewBenchmark.priceRon, 4000);
  assert.equal(bounded.summary.priceIntelligence.usedMedianRon, unbounded.summary.priceIntelligence.usedMedianRon);
  const empty = aggregateMarketplaceResults(sources, { condition: "used", maxPriceRon: 1 });
  assert.equal(empty.bestOffer, null);
  assert.equal(empty.summary.bestUsedOffer, null);
  assert.equal(empty.summary.closestUsedOffer, null);
  assert.deepEqual(empty.summary.rankedOffers, []);
  assert.deepEqual(empty.summary.recommendedOffers, []);
  assert.equal(empty.summary.bestNewBenchmark.priceRon, 4000);
});

test("Apple TV result grid excludes Apple keyword noise before recommendation ranking", () => {
  const titles = ["Apple TV 4K 64GB", "Apple parfum", "Apple carte biografie", "Apple iPhone 13", "Samsung TV compatibil Apple TV"];
  const payload = aggregateMarketplaceResults([makeResult("olx.ro", "apple tv", titles.map((title, index) => ({
    title, price: "500 lei", url: `https://olx.ro/apple-test-${index}`, condition: "utilizat"
  })))]);
  assert.deepEqual(payload.results.flatMap(source => source.items).map(item => item.title), [titles[0]]);
});
