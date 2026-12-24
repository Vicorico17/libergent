import { readFileSync } from "node:fs";

const report = JSON.parse(readFileSync(process.argv[2], "utf8"));
const checks = report.sources.flatMap(source => source.checks);
if (report.provider !== "direct" || !checks.length || checks.some(check => !Number.isInteger(check.usableItemCount))) {
  throw new Error("Run validate-shops with --provider direct and the current validator first.");
}

function result(check) {
  if (check.usableItemCount) return "Offers";
  if (/\b404\b|redirected to|pagina nu a fost gasita/i.test(check.error)) return "Search URL";
  if (/size limit/i.test(check.error)) return "Size limit";
  return ({
    blocked: "Blocked", rate_limited: "Rate limit", parser_failure: "Parser",
    filtered: "Filtered", missing_price_or_link: "Missing fields", empty: "Empty",
    timeout: "Timeout", fetch_error: "Request failed", invalid_response: "Unexpected page",
  })[check.outcome] || "Review";
}

const groups = new Map();
for (const source of report.sources) {
  const wins = source.checks.filter(row => row.usableItemCount > 0).length;
  const label = wins === 2 ? "Both queries" : wins ? "One query" : result(source.checks[0]);
  groups.set(label, 1 + (groups.get(label) || 0));
}

console.log(`# Direct marketplace checks

Checked ${report.sources.length} sources with ${checks.length} category-specific searches at ${report.checkedAt} UTC (local Node runtime).

Each check covers one page. Counts include matches with a positive RON price and an HTTP(S) link after filtering. The same offer may appear in multiple searches. Prices, stock and link destinations still need manual verification. Production and browser results can differ.

## Source counts

For sources without usable offers the first check determines the group. The table below includes both outcomes. Access refusals and rate limits stop further checks for that source.
`);
for (const [label, count] of [...groups].sort((a, b) => b[1] - a[1])) console.log(`- ${label} — ${count}`);

console.log(`
## Review order

1. Recheck live customer searches with zero offers against the deployed service. Prioritize high-demand products that have no working alternative.
2. Check missing or redirected search URLs, then inspect extraction failures against saved public examples. Keep a test for each repaired layout.
3. For filtered inventory, review a sample of rejected listings before changing relevance criteria. Verify price, model, condition and destination for successful queries.
4. For access refusals, verify partner permissions and supported data feeds. Keep the manual link available. Only count recovery after a fresh query returns relevant offers.

## Checks by category

Each result shows usable offers / parsed cards and elapsed milliseconds. A dash means the second check was skipped.

| Category | Source | First query | Result | Second query | Result |
| --- | --- | --- | --- | --- | --- |`);
const describe = row => row ? `${result(row)} · ${row.usableItemCount}/${row.rawItemCount} · ${row.durationMs} ms` : "—";
for (const source of report.sources) {
  const [a, b] = source.checks;
  console.log(`| ${source.niche} | ${source.site} | ${a.query} | ${describe(a)} | ${b?.query || "—"} | ${describe(b)} |`);
}
