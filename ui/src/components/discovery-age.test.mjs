import test from "node:test";
import assert from "node:assert/strict";
import { discoveryAge } from "./discovery-age.ts";

const now = Date.parse("2026-12-22T11:00:00Z");
test("historical checks include age and mark 30 days or older", () => {
  assert.match(discoveryAge("2026-09-28", now), /Verificare veche · acum 85 de zile/);
  assert.match(discoveryAge("2026-11-22", now), /veche/);
  assert.doesNotMatch(discoveryAge("2026-11-23", now), /veche/);
});
test("Bucharest midnight, invalid and future dates", () => {
  assert.match(discoveryAge("2026-12-21T22:00:00Z", now), /astăzi/);
  assert.match(discoveryAge("2026-12-21T21:59:59Z", now), /ieri/);
  for (const date of ["bad", "2027-01-01"]) assert.match(discoveryAge(date, now), /incertă/);
});
