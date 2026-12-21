import { test } from "node:test";
import assert from "node:assert/strict";
import { sellerCacheKey, holdsPublication } from "./selling-scope.ts";

test("drafts, publication identifiers, queue progress and photos are isolated by seller", () => {
  const keys = new Set();
  for (const owner of ["guest-a", "guest-b", "a", "b", "a:x"]) {
    for (const field of ["draft", "publication", "progress", "photos"]) {
      const key = sellerCacheKey(owner, field);
      assert.equal(keys.has(key), false);
      assert.equal(key, sellerCacheKey(owner, field));
      keys.add(key);
    }
  }
  assert.throws(() => sellerCacheKey("", "draft"));
  assert.notEqual(sellerCacheKey("a:x", "draft"), sellerCacheKey("a", "x:draft"));
});

test("only failed submissions can return to the manual queue or retry automatically", () => {
  for (const status of ["unknown", "sending", "pending", "feed_ready", "published", "inactive", "rejected", "future"]) {
    assert.equal(holdsPublication(status), true);
  }
  assert.equal(holdsPublication("failed"), false);
  assert.equal(holdsPublication("error"), true);
});
