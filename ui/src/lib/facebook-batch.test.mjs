import test from "node:test"
import assert from "node:assert/strict"
import { parseFacebookBatch } from "./facebook-comparison.ts"

test("manual comparisons accept explicit local currency and strip tracking without merging conflicting prices", () => {
  const url = "https://www.facebook.com/marketplace/item/123/"
  const result = parseFacebookBatch([
    "Sony A7 | 8100,99 lei | " + url + "?tracking=yes",
    "Sony | 1 RON | " + url,
    "Fake | 400 EUR | " + url + "4",
    "Fake | 3500 RON | https://www.facebook.com.evil.example/marketplace/item/52",
    "Fake | 1.200 RON | " + url.replace("123", "331"),
  ].join("\n"))
  assert.deepEqual(result, { notes: [{ url, title: "Sony A7", price: 8100.99 }], skipped: 4 })
})

test("batch ignores overflow", () => {
  const rows = Array.from({ length: 22 }, (_, i) => "Sony | 1 RON | https://facebook.com/marketplace/item/" + (100 + i))
  assert.equal(parseFacebookBatch(rows.join("\n")).skipped, 2)
})
