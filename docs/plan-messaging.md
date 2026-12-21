# Seller messaging pilot

The first release should let a buyer select one search result, review a Romanian draft, approve one WhatsApp message and see the seller's reply in the correct deal. Keep autonomous negotiation, voice calls and bulk outreach outside this pilot.

## What exists

At commit 6b36fb1, [search](../ui/src/app/search/page.tsx#L1600) and [deals](../ui/src/app/deals/page.tsx#L188) already call [the Worker](../src/worker.js#L1757). It checks agent access, normalizes Romanian mobile numbers and reserves send attempts. [Inbound handling](../src/worker.js#L1114) processes stop requests before matching owners. [Bridge notes](openclaw-bridge.md) describe unresolved production receipt and forwarding checks. Search persists attempt IDs per tab. Deal replies keep them in memory. A reload or another tab can therefore create a second ID for the same intent. Production readiness remains unverified.

## Local implementation and release order

1. Set `LIBERGENT_WHATSAPP_DISABLED=1` on the updated Worker to pause new WhatsApp sends. It leaves inbound processing and separate call flows unchanged. Set `LIBERGENT_WHATSAPP_ALLOWLIST` to comma-separated controlled Romanian mobile numbers before lifting the pause. An absent or empty list leaves destination filtering off.
2. Reapply [deals.sql](../supabase/deals.sql) before deploying the Worker. The reservation includes guard_version, so a missing column blocks new sends. Confirm the trigger is enabled on the actual ledger table. Use the default table or apply the equivalent migration to any customized table.
3. The database serializes each buyer's attempts. A pending, unknown or accepted-but-unsaved attempt blocks further sends to that seller until manually reconciled. The pilot also caps each buyer at 20 reservations per rolling 24 hours, with 30 seconds between attempts to one number and no exact repeat to that number for 24 hours. An existing accepted UUID can still retrieve its receipt. These proposed limits need pilot review.
4. The deals page now persists retry keys in session storage, as search already did. Both require a receipt ID before treating a send as accepted. Confirm the phone, listing and text in the browser. Server-owned draft approvals, automatic receipt reconciliation and production testing remain outstanding.

## Parallel work

| Owner | Deliverable | Acceptance test |
|---|---|---|
| Platform | Set up isolated staging with agent entitlements, deals and WhatsApp SQL, authenticated bridge, inbound forwarder and a test-recipient allowlist. Add independent switches for new sends and reply suggestions. Keep opt-outs running when sends are disabled. | Non-entitled users, unapproved destinations, missing stop storage and disabled sends produce zero provider calls. No credentials in the client. |
| API and database | Create a persistent server-side draft ID shared by search and deals. Bind approval to account, listing, destination, exact text and revision. Atomically claim a send once. Return the prior attempt on retry. Enforce seller cooldowns and daily account caps. | Concurrent tabs, reloads and double clicks produce one bridge invocation. Editing an approved draft invalidates approval. A second intentional send requires fresh confirmation. |
| Messaging operations | Reconcile unknown attempts against provider IDs and repair missing history without resending. Verify signed or authenticated receipt events and retain an operator review queue for missing evidence. | Simulate timeout after acceptance, duplicate and reordered receipts, forwarder restart and database failure. No automatic resend. Show delivered only with provider evidence. |
| Product and UI | Add a seller-contact action to eligible cards. Show the listing, destination, agent identity and editable draft. Link to the deal inbox after approval. Offer copy-only text if no supported destination exists. | On mobile and desktop, cancellation sends nothing. Pending, accepted, unknown and failed states each explain the next action. A seller reply can suggest a response but cannot authorize a purchase or send. |

## Integration and rollout

1. Agree on the draft and receipt contract before parallel implementation. Run existing message-idempotency, forwarder, outreach and UI attempt tests alongside new two-account browser tests with a simulated bridge.
2. With explicit authorization, use controlled test numbers to verify actual receipt IDs, quoted replies, ambiguous unquoted replies and Romanian stop phrases. Two buyers contacting one number must never see each other's messages. Quarantine ambiguous replies. A stop must block further sends across accounts and listings.
3. Before inviting pilot users, confirm channel permissions and seller consent requirements. Require 20 controlled end-to-end trials with zero unauthorized sends, duplicates, misrouted replies or ignored stops. Record time to first reply appearing in the inbox from provider receipt, unknown attempts and history repairs without logging message bodies or phone numbers.
4. Roll out to invited accounts only. On any safety failure, disable outbound sends, preserve inbound processing and investigate existing attempts. Keep public agent pricing marked as upcoming until the pilot passes and support can reconcile uncertain deliveries.

## Recovery drill

Run `node --test src/message-idempotency.test.js src/providers/openclaw.test.js` locally. PGlite runs the actual SQL migrations twice, tests limits, checks ownership and exercises receipt recovery. Also test concurrent sessions in staging because the in-process database serializes queries.

Configure the pause and allowlist on **both** the Worker and bridge. Deploy the bridge with its relative dependency `src/phone-numbers.js`. The bridge requires UUIDs and the legacy provider helper requires a user access token. Keep bridge credentials private to the Worker. A compromised bridge credential can still invoke the transport independently of database checks.

If a ledger update failed after history persisted, pause sends, drain active requests, and review [the recovery query](../scripts/reconcile-whatsapp.sql) under an operator account. Execute it against the default tables after both SQL migrations. It marks matching pending or unknown attempts older than two minutes accepted, preserving the receipt status. It never sends a message. The query requires a new-format attempt key, owner, listing, number, exact text and provider ID. Older records, missing history or absent receipts require manual provider review. Never clear a pending row to force a retry.
