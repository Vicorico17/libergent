# Romanian premium search pilot

This branch targets buyers comparing expensive products while preserving general Romanian search. A recommendation ranks advertised offers. It cannot certify authenticity, ownership, availability or the price a seller will accept.

## Reproduce the local checks

Use Node 22.13 or newer and installed Chrome. From the repository root run the following in order.

```sh
npm ci
npm --prefix ui ci
npm run check
npm run check:integration-runtime
npm --prefix ui run lint:ci
npm --prefix ui run build
npm run test:browser
```

The browser suite uses the production export with intercepted network requests. It covers the homepage at five widths and search at three. It checks query navigation, partial results, failed refresh, successful retry, sorting, buyer guidance and cancellation of a guest draft. The local Worker emulator covers persisted quotas and cache behavior using fixtures.

For manual review run `npm run dev`. The UI uses port 3000 and the API uses 8787 by default. Override with `UI_PORT` and `PORT`. Set `LIBERGENT_MOCK_SEARCH=1` for offline results. For public searches use direct providers and leave credentials unset. Local Node and the production Worker have different bindings.

## Search evidence

The 12 smoke queries and 70 larger synthetic cases are regression suites. The latter contain 700 labeled query–listing pairs. The development, original holdout and premium splits have all been reviewed during development. Their passing scores cannot estimate real-world accuracy. Use newly collected, independently judged listings for the launch decision.

Run the following separately from CI. It makes six direct public searches and stores the report outside the tracked source files.

```sh
node scripts/benchmark-scraping.js --cases scripts/premium-scrape-cases.json --local --out .git/premium-probe.json
```

| Probe | Observed | Interpretation |
|---|---|---|
| iPhone 15 Pro 256 GB, OLX and Publi24 | 12 and 4 priced results | One title advertised two capacities. Avoid assigning the price to one variant. |
| MacBook Pro M3, OLX and LaJumate | 8 and 0 | A successful page fetch can still yield no eligible offers. |
| Sony A7 IV, Publi24 | 1 | Check the included lens before comparing with a body-only listing. |
| Rolex Submariner, OLX | 20 | Reference and generation vary. Require independent inspection. |

These are per-source counts, not deduplicated across sites. The slowest of the six requests took 9.5 seconds. A separate ten-source MacBook search returned eight listings in 4.9 seconds. Vinted, Okazii and Price.ro blocked requests and ShopMania initially failed extraction. Keep blocked sources visible as unavailable. Use authorized feeds or marketplace partnerships for persistent access problems.

After correcting ShopMania extraction, a repeat through the local UI API parsed ten cards for MacBook Pro M3. All were excluded as accessories. Links point to the visible result cards on ShopMania. They are not direct merchant links.

Before shortening the deadline, compare at least 100 equivalent cold and warm runs with and without the staging Worker variable `LIBERGENT_FREE_SOURCE_BUDGET_MS`. It accepts 1000–60000 ms and defaults to 60000. This controls source retrieval only. Measure total latency, missed inventory, accepted matches, partial responses and cost. Retain the default until the shorter budget meets the [scorecard](libergent-roadmap.md).

## Release sequence

1. Push a review branch, then run CI. A push to main deploys production. Verify both domains and callback URLs on a staging configuration before merging.
2. Follow the [messaging release order](plan-messaging.md). Back up the database, test the deals migration with two accounts, verify the guard trigger and keep sends disabled until an allowlisted pilot is ready. Test simultaneous tabs, a lost receipt, opt-out and a late reply. Only contact consenting test recipients with explicit authorization.
3. Use a separate staging project for two-account seller drafts, alert delivery, publication recovery and payment sandbox replay. Guest and signed-in drafts remain separate. Legacy unscoped drafts are intentionally ignored. Verify cancellations and repeated webhook deliveries before enabling a paid offer.
4. Validate [REST and MCP](agent-integrations.md) using a revocable test key, then verify hosted account linking for each assistant. The local stdio adapter and HTTP tools are read-only. No assistant listing, OAuth flow, paid agent plan or automatic purchasing is enabled by this work.
5. Before charging agents, define the billable event and policy for cache hits, partial results, retries and refunds. Record deduplicated usage in an immutable per-account ledger and reconcile it against sandbox invoices. Enforce spend caps and obtain explicit purchase authorization. Existing rate-limit counters cannot serve as invoices.
6. On unexpected sends, account leakage, duplicate charges or a serious ranking regression, pause affected features and restore the previous compatible Worker. Keep attempt records for reconciliation. Never retry an unknown seller send automatically.
