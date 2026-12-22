import { test } from "node:test"
import assert from "node:assert/strict"
import { readSearchResponse, hasPartialCoverage } from "./search-recovery.ts"

test("edge and invalid bodies show a retry hint without echoing content", async () => {
  for (const body of ["<title>private</title>1102", "", "null", "[]", "{"]) {
    await assert.rejects(readSearchResponse(new Response(body, { status: 503 })),
      /^Error: Serviciul de căutare nu a răspuns corect \(HTTP 503\). Reîncearcă mai târziu\.$/)
  }
})
test("preserves structured failures for credit and account recovery", async () => {
  const error = { code: "search_refunded", error: "retry" }
  assert.deepEqual(await readSearchResponse(Response.json(error, { status: 503 })), error)
})
test("partial includes missing names and incomplete pages, but excludes outage", () => {
  assert.equal(hasPartialCoverage(8, 10, []), true)
  assert.equal(hasPartialCoverage(2, 2, ["A"]), true)
  assert.equal(hasPartialCoverage(2, 2, []), false)
  assert.equal(hasPartialCoverage(0, 2, ["A"]), false)
})
