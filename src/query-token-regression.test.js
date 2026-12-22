import test from "node:test";
import assert from "node:assert/strict";
import { isCollectionCandidate } from "./aggregate.js";

test("constructor is an ordinary Romanian search term during ranking", () => {
  const item = { title: "Constructor Lego", price: "100 lei" };
  assert.equal(isCollectionCandidate(item, "constructor"), true);
});
