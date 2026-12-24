import test from "node:test"
import assert from "node:assert/strict"
import { normalizeCondition } from "./search-data.ts"

test("distinguishes new, used, graded and unspecified listings", () => {
  for (const [raw, expected] of [
    ["Nouă", "nou"], ["Like new", "ca nou"], ["Second-hand", "folosit"],
    ["Neutilizat", "nou"], ["UsedCondition", "folosit"], ["Foarte bună", "folosit"],
    ["79 000 km • Benzina • 2019", "necunoscut"], ["", "necunoscut"],
  ]) assert.equal(normalizeCondition(raw), expected, raw)
  assert.equal(normalizeCondition("Nou", "Telefon resigilat"), "resigilat")
  assert.equal(normalizeCondition("", "iPhone 15 sigilat"), "nou")
  assert.equal(normalizeCondition("Excelent", "iPhone", "flip.ro"), "recondiționat")
})
