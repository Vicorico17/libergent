import test from "node:test";
import assert from "node:assert/strict";
import { filterRelevantItems } from "./search.js";
import { isCollectionCandidate, aggregateMarketplaceResults } from "./aggregate.js";

for (const [query, match, opposite] of [
  ["hrana caine", "Hrană uscată pentru câini adulți", "Hrană pentru pisici"],
  ["hrană câini", "Hrana caine junior", "Hrana pisica junior"],
  ["hrană pisică", "Hrana umeda pentru pisici", "Hrana pentru caini"],
  ["hrana pisici", "Hrană pisică sterilizată", "Hrană câine sterilizat"]
]) {
  test("pet food species across retrieval and ranking for " + query, () => {
    const items = [match, opposite].map((title, index) => ({
      title, condition: "Nou", sourceType: "retailer", price: index ? "10 lei" : "59 lei",
      url: "https://animax.ro/products/" + index,
      description: "Alte produse pentru câini și pisici"
    }));
    assert.deepEqual(filterRelevantItems(items, query), [items[0]]);
    assert.ok(isCollectionCandidate({ ...items[0], description: "" }, query));
    assert.equal(isCollectionCandidate(items[1], query), false);
    const result = aggregateMarketplaceResults([{ ok: true, site: "animax.ro", query, items }]);
    assert.deepEqual(result.summary.rankedOffers.map(item => item.title), [match]);
  });
}

test("single pet terms and mixed-species offers keep exact species boundaries", () => {
  const items = ["Câini", "Pisică", "Caini si pisici", "Cainii", "Cainesti"].map(title => ({ title }));
  assert.deepEqual(filterRelevantItems(items, "câine"), [items[0], items[2], items[3]]);
  assert.deepEqual(filterRelevantItems(items, "pisici"), [items[1], items[2]]);
  assert.ok(filterRelevantItems(items, "câine pisică").includes(items[2]));
});
