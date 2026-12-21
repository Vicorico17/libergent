# Website and account workstream

These are proposed release criteria based on code review. Verify them in staging with two synthetic accounts, mock marketplaces and test billing. No live purchases or publications are required. Paths below start at `ui/src`.

## P0 · Protect seller drafts before growing traffic

`components/SellPublishing.tsx:14,47,74` reads and writes a shared browser key containing contact name, phone, draft ID and OLX settings. A second account on the same browser could inherit the previous seller's details.

1. Keep contact details in memory until a signed-in user explicitly saves a draft. Restore them from an ownership-checked server response. Discard legacy unscoped contact data and reset state on sign-out or account change.
2. Use one status mapper for publication and manual fallback. Lines 34 and 78 treat `error` differently. Show confirmed, pending, failed and unknown outcomes separately. Reconcile unknown submissions before permitting a retry.
3. Test account A → logout → B → reload, storage unavailable, and a partial OLX/Okazii failure. B sees no A data. Retrying one failed platform never resubmits a successful listing.

## P0 · Make the homepage credible

`components/sections/Hero.tsx:319` displays 297 results and `HowItWorks.tsx:291` displays 99.98% uptime as constants. Label demonstrations “Exemplu” and remove live badges on simulations. Only show current status with measured data, a timestamp and an unavailable state. Replace the `#` cookie link in `components/Footer.tsx:22` with working information and preferences.

**Acceptance** — Disable the status source. No sample count appears as a live measurement. All footer links lead to usable content. Check each testimonial against permission and source records before retaining it.

## P1 · Make the first search easy on mobile

The fixed navigation and ticker in `components/Navbar.tsx` compete with the hero. Prioritize a concise Romanian heading, query field, photo action and submit button. Move secondary navigation into the menu. Localize “Toggle menu”, restore focus on Escape and respect reduced motion. Keep the query, filters and scroll position when returning from offers or sign-in.

**Acceptance** — At 360 × 800, 390 × 844 and desktop widths, a visitor can start a search without scrolling. Test keyboard navigation, 200% zoom, denied camera permission, slow responses and back navigation. No obscured focus, horizontal page overflow or duplicate submissions. Track first search completion and time to first useful offer separately by device, excluding raw queries and contact details.

## P1 · Give returning buyers a clear reason to sign in

Connect search results, `components/AccountDashboard.tsx` and alerts. Preview the saved query, filters and notification channel before confirmation. Return to that search after authentication. Show last check, next expected check, pause, edit and delete. Explain the five-alert limit and link to management.

**Acceptance** — Exercise signed-out creation, interrupted sign-in, duplicate saves, sixth alert, paused alert and expired listing. Verify an alert never appears for another account and a paused alert sends no test notification.

## P1 · Verify pricing and credit fulfillment

`lib/pricing.ts` defines 49 RON weekly and 40 credits. `components/PricingCards.tsx` repeats the credit count and advertises a separate 999 RON agent service marked coming soon. Derive all labels from shared values. Keep agent checkout disabled until the messaging pilot passes and service terms are defined. Explain renewal, remaining balance, cancellation and what spends a credit before checkout.

**Acceptance** — In test mode compare UI values with the server price check in `src/billing.js` at repository root. Exercise cancel, delayed confirmation, duplicate webhook, refresh and account switching. The URL alone never grants credits. One confirmed weekly purchase adds exactly 40 credits once. Show a recovery action if confirmation remains pending. Track confirmed purchases and failed fulfillment separately.

## Parallel delivery

Assign seller safety, homepage/mobile, account retention and billing to separate owners. Agree on shared session reset behavior before integrating. Add browser journeys to CI alongside existing data tests. Require screenshots at mobile and desktop widths plus test receipts for the two account-isolation checks before rollout. Roll back each affected surface independently if isolation, credit accounting or submission integrity fails.
