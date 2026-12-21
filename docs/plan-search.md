# Search quality delivery plan

The primary question is whether a buyer can find a real, relevant offer quickly. All thresholds below are proposed launch gates. Production performance has not been measured in this audit.

## 1. Establish a replayable baseline first

The offline feedback replay passed 5/5 cases locally, covering only phone, vehicle and toy intent. This measures individual match decisions. It cannot establish the quality of the top results across sources.

- **QA and product** assemble 60 Romanian queries across phones, vehicles, electronics, home, fashion and hobbies. Include diacritics, misspellings, exact variants, price caps, used versus new, accessories and impossible combinations. Example pair — “iPhone 13 128 GB” and “husă iPhone 13”. Freeze sanitized candidate sets from multiple sources and label at least 600 query–listing pairs. Reserve 20 queries for final evaluation. Exclude seller contact data.
- **Search engineering** keep individual regressions in `test/fixtures/feedback-regressions.json`. Add a separate ranked replay under `scripts/` that compares the current and proposed ordering on identical inputs. Report each category separately. Run both replays in CI alongside `npm run check`. Review disagreements manually before changing labels.
- **Gate** report mean precision among up to five displayed offers for queries with eligible inventory, counting an empty result as zero. Target ≥90% overall, ≥80% per category and no decline from baseline. Report coverage separately to catch a system returning just one result. Require zero recommendations on the known no-match cases.

## 2. Protect the recommendation and the handoff to messaging

`src/search.js` lines 440–445 restore raw Autovit items after zero filtered matches. Lines 571–594 retain secondary candidates and may report results even with zero eligible items. This is a risk at the provider boundary. It does not prove that rejected offers reach the UI.

- Trace a wrong-model-only response through `src/search-response.test.js`, the Worker, Node and the UI before changing fallback behavior. Test direct and premium browser paths separately. The latter counts eligible items independently in `src/providers/cloudflare-browser.js`.
- Share a decision for each listing with match class, reason codes and stable listing identity. Apply hard constraints before scoring value. Group duplicate listings, preserve alternative links and keep new retail benchmarks separate from used offers. Show uncertain alternatives only in a clearly labeled section. Require a deliberate buyer selection and fresh listing check before proposing contact.
- **Gate** zero wrong-model, accessory-only, condition-mismatched or unavailable winners in the labeled suite. No duplicate top-five identities. No automatic seller selection from alternatives. Cover the inverse case where the accessory itself is the requested product.

## 3. Return useful results despite slow sources

In parallel with labeling, instrument provider timings, eligible counts, outcomes, retries and cache age. Use aggregate metrics and opaque request IDs. Direct helpers default to 15 seconds before overrides. Premium browser workers join via `Promise.all`. Measure actual end-to-end wait before tuning.

- Agree on statuses with UI owners for success, genuine zero matches, partial coverage and all sources unavailable. Expose which sources failed and when cached results were collected. Preserve filters on retry. Make retry idempotent for premium credits.
- In staging, inject a timeout, challenge, malformed response and stale cache into `src/search-retries.test.js` and browser-provider tests. Keep healthy results, cancel unfinished work at the request deadline and prevent older responses replacing newer searches.
- **Gate** compare at least 100 free searches under the same cache and source mix. Target p95 first usable results ≤5 seconds with no coverage regression. Report warm and cold separately. Track premium latency separately. Require no double charge, no failed source labeled as empty and no increase in browser time per search without explicit cost review.

## 4. Roll out and learn

Ship diagnostics first. Compare ranking changes offline, then behind a reversible flag for 5%, 25% and 100% of searches. Keep cache keys versioned by ranking policy. Review at least 100 eligible searches per cohort before advancing. Revert on a confirmed hard-constraint winner, duplicate debit, or a >10% increase in p95. Review false matches and missed matches weekly using the existing [feedback workflow](feedback-improvement-plan.md). Verify reviewer access and account isolation before using real reports. Add reviewed failures to the next replay, keeping the holdout independent.
