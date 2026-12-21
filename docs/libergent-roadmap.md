# LiberGent delivery plan

The first release should let a buyer find a credible offer, understand why it ranks first, and open the correct listing. The second should let that buyer approve one message and see what happened. Keep manual contact available throughout.

This plan uses main at 6b36fb1. Targets and timing are proposals. Hosted features need fresh evidence. A passing local test alone never establishes production availability.

## Parallel delivery

Budget roughly 60% of engineering effort for search, 25% for contact and 15% for site reliability and account flows. The windows assume parallel owners and start after staffing. Hold each release until its checks pass.

| Window | Owner and task | Hand-off |
|---|---|---|
| Days 1–2 | QA owns the query set and stable snapshots. Platform owns staging and production smoke checks. Web first tests and isolates shared-browser seller contact data, labels simulated homepage metrics and records mobile journeys. Agent team traces one simulated seller conversation. | Publish baseline, top ten failures, and a list of working versus unavailable actions. |
| Days 3–7 | Source team fixes the highest-impact missing inventory. Ranking team works against frozen inputs. Web team builds honest progress, comparisons and recovery states against fixtures. Agent team tests duplicate prevention and reply handling. | Merge independent changes behind switches. Compare each change against the same baseline. |
| Week 2 | QA repeats the search benchmark. Platform checks latency and cost. Web tests sign-in, saved searches and alerts. Agent team connects a test inbox after isolation checks. | Release search independently. Demonstrate one complete approved conversation in a controlled environment. |
| Weeks 3–4 | Pilot owner reviews receipts and failures. Product and billing owners confirm entitlements, terms and support. Selling team verifies publication status. | Expand one verified channel at a time. Defer automated negotiation, calls and broader publishing until separately accepted. |

## First pull requests

1. **QA** adds pull-request checks for npm run check, npm run feedback:evaluate, UI lint and a test-configured UI build. The current [deploy workflow](../.github/workflows/deploy-cloudflare.yml) pushes main to production. Keep deployment credentials out of PR jobs.
2. **Search** records one anonymized run per query, source and tier. Capture elapsed time, candidate count, rejection reasons, duplicates, usable offers and failure class. Keep raw buyer queries, seller details and messages out of telemetry.
3. **Web** agrees with Search on response fields for partial results, last successful retrieval, source status and ranking reasons. Use fixtures for no matches, one failed source, total outage and stale results. Preserve the query and filters on retry.
4. **Agent** agrees with Web on listing identity, recipient, draft revision, approval and delivery states. Drafting must have no outbound effect. Use test doubles until a dedicated test destination is configured.
5. **Platform** verifies both hostnames through normal DNS and HTTPS, the search API and login return path. Track the observed local www resolution failure separately from Worker errors. Use the root URL for shared links during verification.

## Search release scorecard

Start with 60 Romanian queries across phones, vehicles, electronics, home, fashion and hobbies. Include diacritics, typos, accessories, exact variants, price limits and city filters. Label at least 600 query–listing pairs. Hold back 20 queries from tuning. Judge relevance independently of the ranker. Review disagreements. Keep the existing five passing feedback cases as regression checks.

| Measure | Proposed decision rule |
|---|---|
| First five results | Average at least 90% relevant among displayed top-five results on answerable queries. Count empty answers as zero and publish coverage separately. |
| Coverage | At least 90% of answerable queries return three distinct relevant offers when the fixture contains three. Zero fabricated offers on genuine empty cases. |
| Winner | No wrong-model, accessory-as-product or duplicate winner in the release set. Show an uncertain comparison when condition, currency or variant differs. |
| Speed and cost | Split warm and cold runs. Target p95 first usable results within five seconds on the agreed mobile profile. Record provider requests and cost per useful search. Require review for any increase over 10%. |
| Live reliability | Verify actual listing links and accepted inventory for the highest-volume sources. Separate blocked, timed out, stale and genuinely empty responses. Never label an outage as zero inventory. |

Use the [historical recovery report](scraping-recovery-2026-11-11.md) to seed probes, including iPhone 15 on OLX. Recheck before assigning fixes. Review failed searches weekly using the [feedback workflow](feedback-improvement-plan.md). Track listing opens and useful-result feedback alongside relevance.

## Release controls

- Use [isolated staging](../wrangler.staging.toml) with two test accounts. It omits scheduled jobs, browser rendering, billing secrets and outreach. Test those paths separately with dedicated test resources. Verify cross-account denial and expired access.
- Follow the [acceptance checklist](release-acceptance-checklist.md). Require a trace from signed-out search through login, saved alert, test notification and unsubscribe. Check [selling](selling-publishing-setup.md) with a test listing. Distinguish handoff, submitted and confirmed publication.
- Keep Premium search and Agent permissions separate. Confirm duration, seller limits, refunds, support and cancellation before enabling purchases. Test repeated billing events, failed payment and revocation without live charges.
- Release internally, then to a small opt-in cohort, then broadly. Record commit, previous Worker version, compatible schema, feature switches and test results. Stop on cross-account exposure, duplicate outreach, incorrect charging or a sustained search regression. Disable the affected feature, restore the previous compatible Worker if needed and reconcile pending work before resuming.

## Detailed work queues

- [Search quality and retrieval](plan-search.md)
- [Agent messaging and delivery](plan-messaging.md)
- [Website and customer journeys](plan-web.md)
