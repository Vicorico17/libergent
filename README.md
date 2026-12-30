# LiberGent

### Kitesurf for structured extraction

For the Node search provider, set `CLOUDFLARE_JSON_KITESURF_ENABLED=1` in
`.env.local` alongside `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.
Restart the server and select the `cloudflare` provider. Single-page JSON
extraction uses [Kitesurf](https://developers.cloudflare.com/browser-run/kitesurf/)
through your Cloudflare account and may incur Browser Run charges.
Set the flag to `0` and restart to restore the default engine.
Crawl jobs and the Premium Worker's separate fallback settings are unchanged.

See the [premium search pilot](docs/premium-search-release.md) for local setup, benchmark evidence, agent integration and release checks.

LiberGent is a Romanian product-search and deal-ranking application. A user enters one query, LiberGent searches several classified marketplaces and retail sources, normalizes their cards, rejects weak matches, and recommends a second-hand offer alongside a new-price benchmark.

Production: [libergent.com](https://libergent.com)

Project status: [remaining implementation work](docs/premium-alerts-todo.md) and
[test preparation, acceptance checks and completion criteria](docs/release-acceptance-checklist.md).

Feedback improvement: [implementation plan and offline triage workflow](docs/feedback-improvement-plan.md).
Run `npm run feedback:evaluate` to replay the reviewed matching regression baseline.

### ChatGPT and Claude connector prototype

For developer-key agent integrations, use the new opt-in `/api/v1/mcp` adapter
documented in [Agent integrations](docs/agent-integrations.md). It shares the
versioned API’s credentials, search quotas and cache. The older `/mcp` below
remains a separate prototype. Production enablement is unchanged; a scoped
[BLANĂ acceptance preview](docs/fau-blana-agent-handoff.md) is available.


The shared Streamable HTTP MCP endpoint is `/mcp`. It is disabled by default;
set `LIBERGENT_MCP_ENABLED=1` to enable it in a development environment.
The first milestone exposes three read-only tools: `search_products`,
`get_listing_details`, and `list_sources`. It is a transport for Libergent's
existing search and decision engine, not a separate shopping recommender.

Run locally with mock marketplace results:

```bash
LIBERGENT_MCP_ENABLED=1 LIBERGENT_MOCK_SEARCH=1 npm run dev:api
```

In a second terminal:

```bash
npm run test:mcp
npm run check:mcp
```

The HTTP smoke check initializes MCP, discovers tools, and reads the source
catalog; it does not run a live marketplace search. An alternate endpoint can
be passed with `npm run check:mcp -- https://your-test-host/mcp`.

`search_products` accepts `query`, `tier` (`free` only), `condition` (`any`, `used`, `new`),
`maxPriceRon`, optional `city`, and `limit` (1–20). Budget filtering applies to
known item prices in the shared Libergent engine before selecting recommendations;
delivery and other fees are not included. Both search APIs accept `maxPriceRon`,
and the website sends its maximum-price filter after a short debounce. Cache keys
include the budget. The new-price benchmark
is returned separately and can exceed the budget. City is a proximity preference,
not a strict location filter. Connector calls never infer user location from the
AI platform's IP address. Responses expose source coverage, cache status, and the
search timestamp. The connector passes through Libergent's best offer, best used
offer, closest used offer, retail benchmark, recommended alternatives, reasons,
risks, confidence, price intelligence, and Jev decisions. It never picks a fallback
winner or re-ranks results. The website also preserves the engine's selected cards;
local display filters may hide a selection but do not invent a replacement.

Free search is anonymous and never billable. The connector rejects explicit
Premium requests rather than silently substituting Free results. Premium remains
available through the website API, but is unavailable through MCP until customer
identity and per-call charging are implemented. Transport credentials are not
forwarded by this Free-only connector. OAuth account linking and refresh remain
unfinished; do not paste credentials in chat.

The endpoint is stateless and uses JSON responses. It rejects unexpected Origin
headers and bodies larger than 64 KiB. Additional exact browser origins can be
configured with `LIBERGENT_MCP_ALLOWED_ORIGINS`. An optional Cloudflare rate-limit
binding named `MCP_RATE_LIMITER` is supported; without that binding there is no
connector request quota. The isolated `LIBERGENT_MCP_TEST_MODE=1` deployment
requires both `MCP_RATE_LIMITER` and `MCP_SEARCH_LIMITER` and fails closed when
those bindings are missing or fail. An unlisted URL is not private access control.

Status: protocol integration, mock search, URL restrictions, cache reuse, and
Worker bundling are tested. Public enablement still needs bounded search latency,
configured quotas and cost controls, monitoring, and actual conversation tests
in ChatGPT and Claude using a reachable HTTPS test endpoint. Premium account
linking, interactive cards, and directory submission are later milestones.
Subscription checks are enforced by the existing API; OAuth account linking and
token lifecycle management remain prerequisites for the public authenticated beta.

References: [ChatGPT MCP setup](https://developers.openai.com/plugins/build/mcp-server)
and [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

### Developer API v1

The implementation merged from PR #38 is the canonical developer API. See
[Developer API setup](docs/developer-api.md) and [authenticated MCP](docs/agent-integrations.md).
Apply `supabase/developer-api.sql` (hyphenated filename); there is no second
underscore-named migration. Keys live in Supabase; shared quota counters and
search caches live in the `IntegrationGateway` Durable Object.

The portal checks `/api/developer/config` at runtime before showing key controls.
The public demo and integration reference stay accessible when self-service keys
are disabled. The legacy Free-only `/mcp` owner trial is separate from the
API-key-authenticated `/api/v1/mcp` integration.

Run `npm run check:integration-runtime` to verify authentication, persistent quotas
and cache restoration in local workerd. Run `npm run check:developer-api -- https://YOUR-STAGING-HOST`
with `LIBERGENT_ACCEPTANCE_SESSION_TOKEN` set to a verified test account's Supabase
session token to check real key creation, simulated search, usage and revocation.
Set `LIBERGENT_ACCEPTANCE_SECOND_SESSION_TOKEN` for another test account to verify
ownership isolation. The check creates one test key and revokes it in cleanup;
it never prints keys or contacts marketplaces. Use `wrangler.staging.toml` and
the [staging checklist](docs/developer-api.md#staging-account-acceptance-checklist)
when ready; the existing integration-only preview cannot test account management.

### Search healthcheck

Open `/health` (also linked as **Stare servicii** in the footer) and run a test query.
The page calls the public Free search API and shows source errors, parsed and accepted
listing counts, response time, and cache status. Checks are manual; cached responses
are explicitly labeled. Empty matches are not reported as proof of an outage.
This checks Free search only, not Premium, authentication, payments, or alert delivery.
For example, `chrome hearths` is normalized to `chrome hearts` before marketplace
fetching and listing classification.

## What the app currently does

- searches Romanian marketplaces through **Free** and **Premium test** modes
- shows progress per marketplace while slower sources continue loading
- separates second-hand offers from refurbished and new retail benchmarks
- requires exact model numbers and important variant/specification terms for technical products
- rejects accessories, parts, wanted ads, repair listings, damaged products, and unrelated variants when appropriate
- deduplicates equivalent listings within and across sources
- ranks offers using relevance, condition, price, freshness, seller evidence, and risk signals
- recommends a **Best Used Deal** and a separate **New Price Benchmark**
- exposes matched/missing keywords, price intelligence, risk flags, and recommendation reasons
- loads richer listing information only when **Analiză LiberGent** is opened
- supports authenticated favorites, offer feedback, seller contact, and private WhatsApp conversation history
- provides a public trends page based on recorded search activity

The search page keeps diagnostics collapsed under **Raport Căutare**. That panel contains agent notes, source distribution, marketplace coverage, provider names, result counts, and technical errors.

Public search queries are checked in `src/search-policy.js` before marketplace requests. Queries with a listed offensive word, an email address, a Romanian mobile number, a URL, or more than 120 characters receive a 400 response. The same policy filters the public history response, including older stored searches and trend labels. The word list uses whole-word matches so unrelated product names are not blocked. Existing Supabase aggregate counts may still include searches recorded before this policy; rebuilding those counts requires a separate data cleanup.

## Marketplace coverage

There are 117 registered adapters as of the September 13 code audit: 12 Free and 105 Premium/experimental. A source being registered does not guarantee that it will return listings for every query; marketplace availability, markup, and anti-bot behavior can change independently. The registry-backed public list is available at `/pricing#surse` and `/api/sources`.

The [September 28 Discovery audit](docs/source-availability-2026-09-28.md) checked every registered source with two live queries, checked the Free tier on the production Worker, and used local Cloudflare Browser Run to retest red sources. Discovery shows dated direct, production, or reviewed browser evidence and highlights sources without accepted offers in red.

### Free

| Source | Role | Routing | Default provider |
| --- | --- | --- | --- |
| OLX | Classified / second-hand | Every Free search | Direct |
| Vinted | Marketplace / second-hand | Every Free search | Direct |
| Lajumate | Classified / second-hand | Every Free search | Direct |
| Okazii | Marketplace / mixed inventory | Every Free search | Direct |
| Publi24 | Classified / second-hand | Every Free search | Direct |
| Anuntul | Classified / second-hand | Every Free search | Direct |
| Price.ro | New-price aggregator | Every Free search | Direct |
| ShopMania | New-price aggregator | Every Free search | Direct |
| Autovit | Vehicles | Car-like queries only | Direct |
| BestAuto | Vehicles | Car-like queries only | Direct |
| Flip | Refurbished technology | Relevant technology queries only | Direct |
| Klap | Refurbished technology | Relevant technology queries only | Direct |

Free API requests accept only `provider=auto` or `provider=direct`; both resolve
to direct access and never start automatic Browser Run sessions. Explicit paid
providers or non-Free source IDs return HTTP 400 before any cache or upstream
request. The Worker and Node development server share this policy. CLI and
authenticated administrative diagnostics retain their separate provider controls.

The production and staging Worker configurations enable Free search burst limits:
60 requests per minute per connecting IP and 300 per minute across clients, shared
by `/api/search` and `/api/search/free`, including cached searches and `refresh=1`.
Shared networks also share the IP allowance. These are approximate limits per
Cloudflare location, not a strict worldwide quota or spending cap
([Cloudflare documentation](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)).
Denied requests return 429; missing or failing enabled bindings return 503. Both
include `Retry-After: 60` and `Cache-Control: no-store`, before search work.
Staging uses separate namespaces. Local Node development has no edge limiter;
MCP and developer API routes retain their own controls. To disable this guard for
rollback, set `LIBERGENT_FREE_SEARCH_LIMITS_ENABLED=0` and redeploy; this removes
burst protection. Deployment and traffic tuning remain pending.

Website search snapshots last five minutes when complete, or one minute when a
source fails or later result pages cannot be retrieved. Empty and failed-only
searches are not cached. Snapshot age is checked on reads, so old partial results
and legacy entries without timestamps trigger a fresh search. This policy applies
to both Free and Premium; Premium authorization still runs before cache access.

### Premium test

Premium includes the query-routed Free sources, seven general retail/price-benchmark adapters, and seven fashion retailers for fashion-related searches:

| Source | Direct first | Automatic browser eligible | Current note |
| --- | --- | --- | --- |
| eMAG | Yes | No | Dedicated direct parser |
| evoMAG | Yes | No | Direct parser; coverage depends on the search route |
| CEL.ro | Yes | No | Direct connection can intermittently return 522/timeouts from Cloudflare infrastructure |
| Compari | Yes | Yes | Browser runs only after a failed or empty direct result |
| PC Garage | Yes | Yes | Browser runs only after a failed or empty direct result |
| Flanco | Yes | Yes | Browser runs only after a failed or empty direct result |
| Altex | Yes | Yes | Can parse useful DOM content even when navigation completion times out |

Fashion queries (for example sneakers, shoes, clothing, bags, or fashion brands) also search Sizeer, ePantofi, Fashion Days, Zalando, ABOUT YOU, Answear, and MODIVO as direct-first new-price benchmarks. They are intentionally skipped for unrelated searches.

Home/furniture searches also add IKEA, JYSK, and Mobexpert; DIY/tool searches add Dedeman, Leroy Merlin, and HORNBACH; sport/outdoor searches add Decathlon, Sport Vision, and INTERSPORT. These niche retailers are direct-first benchmarks and are only selected when the query matches their category.

Photo/video searches add F64 and Photosetup; music/audio searches add SoundCreation and M&C Musical Instruments; book/game/collectible searches add Cărturești and Libris.

Okazii is the only Free source eligible for the same conditional browser fallback during a Premium search. All eligible sources share one bounded browser session. Browser automation is never started when the direct result already contains usable cards.

CEL was tested with Browser Run after direct timeouts, but the browser timed out without extracting cards as well. It intentionally remains direct-only so it does not add browser cost and latency without improving coverage.

See [docs/marketplace-integration-todo.md](docs/marketplace-integration-todo.md) for live-source findings, candidate marketplaces, and integration priorities.
See [docs/niche-catalog.md](docs/niche-catalog.md) for the category-to-shop catalog and the contribution path for new shops.

## How search results are processed

The API and **Raport Căutare** distinguish the following stages:

1. **Carduri citite / `parsedListings`** — candidate cards parsed from marketplace pages.
2. **Potrivite cu termenii / `matchedListings`** — titles that pass the initial query-token filter.
3. **Nepotrivite cu termenii / `queryMismatchListings`** — parsed cards that do not contain enough required query evidence.
4. **Excluse / `excludedListings`** — matched cards later classified as accessories, parts/repair, wanted ads, or secondary/wrong variants.
5. **Duplicate / `duplicateListings`** — equivalent listings removed during cross-source normalization.
6. **Rezultate / `includedListings`** — normalized listings retained for ranking and display.

For a query such as `iphone 15`, the numeric token `15` is mandatory. More specific searches also preserve important variant and specification intent: `iphone 15` does not silently become `iphone 15 pro max`, while `iphone 15 pro 256gb` requires the requested model/variant/storage evidence.

A high “nepotrivite cu termenii” count usually means a marketplace page contained navigation cards, promotions, other catalog products, or loose search results. It does **not** mean that the same number of valid products was removed by the accessory/quality classifier.

## Query understanding and recommendation quality

Search begins with a lightweight, deterministic interpretation step in `src/query-understanding.js`. It produces a reusable profile containing the likely product category and entity, detected make/model, confidence, canonical marketplace path, comparable-product key, alternative interpretations, and useful refinement questions. Source routing, relevance filtering, ranking, the API summary, and the UI all use this same profile.

For example, a search for `mustang` is interpreted as **Ford Mustang**, routes to vehicle-capable marketplaces, uses the canonical Autovit make/model path, and rejects clothing, scale models, spare parts, and unrelated uses of the word. The interface keeps the single search box and shows a compact interpretation strip with alternatives such as `macheta mustang` or `haine mustang`; selecting one runs that explicit search. Ambiguous searches can also show a few optional refinements instead of forcing a multi-step form.

The implementation is product-agnostic rather than Mustang-specific:

1. `understandQuery()` identifies known product entities and broader families such as vehicles, phones, consoles, appliances, luggage, apparel, and collectibles.
2. `src/sites.js` uses the category to select marketplaces that can plausibly contain that product. Vehicle intent, for example, avoids fashion and generic retail price sources.
3. `src/relevance.js` requires category-appropriate evidence and applies hard exclusion gates before scoring.
4. `src/aggregate.js` ranks semantic match tiers before deal quality, so a cheap but weak match cannot outrank the requested product.
5. Price claims are calculated only inside a defensible comparable cohort. Vehicle comparisons require the same entity and, when years are available, a maximum four-year gap. If the evidence is insufficient, the API withholds price intelligence instead of presenting a misleading “deal.”

Unknown products still use the generic token-matching path, but a one-word unknown query cannot receive the same confidence as a recognized exact entity. To add another product family, extend the catalog and family rules in `src/query-understanding.js`, add its category-specific eligibility rules in `src/relevance.js` if needed, then cover the interpretation, routing, exclusions, and comparable cohort in the corresponding tests.

The search response exposes `summary.queryUnderstanding` and `summary.recommendationMode`. The UI labels a result **Best Used Deal** only when comparable price evidence supports that claim; otherwise it uses the more conservative **Top Match**. Feedback can include a structured reason, allowing search-quality failures such as wrong product, wrong variant, accessory/part, suspicious price, or stale listing to be measured separately.

### Closest relevant deal

On Cloudflare, LiberGent uses the request's coarse edge location to estimate the user's city. It never reads, returns, or stores the visitor's raw IP address. Recognized cities are reduced to fixed city-center coordinates before distance calculation, and listing locations are resolved locally from the marketplace's public city text.

Proximity does not change the main recommendation score. The API keeps **Best Used Deal** as the strongest overall offer and separately exposes `summary.closestUsedOffer`, chosen only from sufficiently relevant used offers with a resolvable city. The UI labels all distances as approximate and asks the buyer to confirm the exact location with the seller. Premium cache entries include only a normalized coarse-location key, preventing one city's closest result from being served to another city.

For local demonstrations, `npm run dev` uses București as the explicitly labeled demo city. Override it with `LIBERGENT_DEMO_CITY`, or append `near=<Romanian city>` to a search API/page URL. Production uses Cloudflare request metadata automatically and needs no geolocation API key.

## Ranking and price intelligence

Ranking is deterministic and runs locally after parsing. It considers:

- title and query-token coverage
- brand, model, variant, storage/size, and condition evidence
- negative intent such as `pentru piese`, `defect`, `spart`, or `nefuncțional`
- listing completeness and available seller/location metadata
- price position relative to comparable results
- suspiciously low prices that may indicate incomplete or damaged products
- recency when the marketplace exposes a usable date

Used and new inventory are analyzed separately. The response can include used/new medians, fair ranges, the lowest new price, and estimated savings of the recommended used offer versus the new benchmark.

## Listing analysis

Opening **Analiză LiberGent** calls:

```text
GET /api/marketplace/details?url=<supported-listing-url>
```

The request is lazy and direct-only; it does not start Browser Run. When the public listing page exposes the data, the drawer can show:

- full description
- precise location
- seller identity, type, rating, and review count
- product rating
- condition and structured specifications
- delivery price and timing
- buyer-protection fees and known payable total

Only allowlisted marketplace URLs and redirects are accepted. Responses are size-limited, and successful enrichment is cached for 30 minutes. Missing fields remain explicitly unavailable rather than being invented.

## Reliability and provider policy

The default policy is:

1. fetch the marketplace search page directly with browser-like request headers
2. parse and score HTML locally
3. retry a small set of transient transport failures with the alternate direct header profile
4. for Premium searches, try Kitesurf after a failed or empty direct result for every source selected by the query
5. if Kitesurf still has no usable data, use bounded Chromium recovery for selected JS-rendered sources; skip known 404/error-page redirects and detected challenges
6. never use either browser engine as a CAPTCHA or anti-bot bypass

Important source-specific behavior:

- successful Vinted catalog HTML is cached for five minutes per exact URL
- Vinted receives one delayed retry when its first response is an intermittent Cloudflare challenge; failed challenge pages are not cached
- direct Cloudflare origin errors `520`–`524` are retried with the alternate direct request profile
- Altex browser navigation timeouts are recoverable only when the already-loaded DOM contains real product cards
- identical Free and Premium Worker searches with useful results are cached for five minutes, separately by tier, query, filters, provider, and coarse location
- listing contact lookups are cached for 15 minutes

The main cost driver is processed pages/browser duration, not the number of JSON rows. New integrations should therefore prefer direct first-party HTML or public client data plus dedicated local parsers. Review each source's terms, robots policy, and permitted use before production activation.

Equal-score ranking uses a stable listing identity as its final tie-breaker.
Cloudflare cache entries are local to an edge location and may be evicted; they
are not durable, globally shared search snapshots. Cache expiry, new inventory,
and changing source availability can still change a later search. The local
Node development server does not use the Worker Cache API. See
[the launch audit](docs/launch-audit-2026-09-13.md) for the full remaining backlog.

## Architecture

- `src/worker.js` — Cloudflare Worker API and static-asset entry point
- `src/search.js` — provider execution, direct fetching, query filtering, and pagination
- `src/sites.js` — marketplace registry, Free/Premium tiers, and conditional routing
- `src/parsers/` — marketplace-specific and retail HTML parsers
- `src/aggregate.js` — normalization, classification, deduplication, ranking, and price intelligence
- `src/providers/cloudflare-browser.js` — Kitesurf and Chromium Browser Run fallback
- `src/listing-details.js` — on-demand detail extraction
- `ui/` — Next.js static frontend
- `supabase/` — search tracking, leads, and private conversation schema

## Local setup

Requirements: Node.js 22 or newer.

```bash
git clone <repository-url>
cd libergent
cp .env.example .env
npm install
npm --prefix ui install
```

Start the API and Next.js UI together:

```bash
npm run dev
```

- UI with hot reload: `http://localhost:3000`
- local API: `http://127.0.0.1:8787`

The example environment enables mock search/provider modes. Set these to `0` when intentionally running live marketplace requests:

```bash
LIBERGENT_MOCK_SEARCH=0
LIBERGENT_MOCK_PROVIDER=0
```

Direct scraping does not require Firecrawl credentials. Optional integrations use the variables documented in [.env.example](.env.example), including Cloudflare, Supabase, analytics, OpenClaw, and OpenAI Realtime configuration.

## Commands

```bash
# backend tests and CLI contract
npm run check

# deterministic UI lint
npm --prefix ui run lint:ci

# production UI build
npm run build:ui

# one live, readable all-source CLI report
npm run search:live -- --query "iphone 15"

# local Cloudflare Worker runtime
npm run dev:worker

# deploy the Worker and static UI
npm run deploy
```

CLI examples:

```bash
node src/cli.js search --site olx.ro --query "iphone 15 pro" --provider direct --limit 50 --pages 1

node src/cli.js search --site all --query "iphone 15 pro" --provider auto --limit 120 --pages 1 --pretty
```

## HTTP API

### Free search

```bash
curl "http://127.0.0.1:8787/api/search/free?q=iphone%2015&site=all&limit=30&pages=1"
```

`/api/search` remains a backward-compatible alias for `/api/search/free`.

### Premium search

```bash
curl -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "http://127.0.0.1:8787/api/search/premium?q=iphone%2015&site=all&limit=30&pages=1"
```

With `SEARCH_CREDITS_ENABLED=0`, Premium search requires a valid Supabase session and an active Premium entitlement. With credits enabled, use the paid POST flow described under Premium search credits below. Signed-out requests return `401`; signed-in Free accounts return `403` with `code: "premium_required"`. The UI keeps Premium visibly locked for those accounts and falls back to Free results instead of starting a Premium request. On the deployed Cloudflare Worker, Premium also requires the `BROWSER` binding. The local Node API supports direct-only Premium aggregation without Browser Run; it cannot provide the Worker's conditional browser fallback.

Kitesurf is enabled by default for the experiment. It is attempted for every failed or empty source selected for that Premium query, not every unrelated category on every search. Runtime controls are:

```bash
PREMIUM_KITESURF_ENABLED=1
PREMIUM_KITESURF_FALLBACK_LIMIT=100
PREMIUM_KITESURF_CONCURRENCY=4
PREMIUM_BROWSER_FALLBACK_LIMIT=8
PREMIUM_BROWSER_CONCURRENCY=3
```

The `PREMIUM_BROWSER_*` settings apply to the final Chromium recovery layer. Set `PREMIUM_KITESURF_ENABLED=0` for an immediate rollback. Premium response summaries expose attempted sites, successful Kitesurf counts, Chromium recoveries, session usage, durations, parsed counts, challenge signals, and errors in `summary.browserDiagnostics`.

Kitesurf still requires a deeper production review before it becomes a permanent default. Benchmark it per marketplace against direct access and Chromium, then record useful-result recovery, false success/empty-page rates, navigation failures, latency, browser duration, and cost. The review must also confirm that broad Kitesurf coverage does not spend browser time on sources that consistently remain blocked or irrelevant, and that the Chromium recovery allowlist and `PREMIUM_KITESURF_ENABLED=0` rollback continue to work as expected.

### Response summary

An aggregated response contains per-source results plus a summary similar to:

```json
{
  "searchTier": "premium",
  "summary": {
    "marketplaces": 17,
    "successfulMarketplaces": 15,
    "parsedListings": 311,
    "matchedListings": 20,
    "queryMismatchListings": 291,
    "includedListings": 20,
    "excludedListings": 0,
    "duplicateListings": 0,
    "queryUnderstanding": {
      "category": "phone",
      "confidence": "high"
    },
    "recommendationMode": "deal",
    "viewerLocation": {
      "city": "București",
      "source": "edge",
      "isApproximate": true
    },
    "bestUsedOffer": {},
    "closestUsedOffer": {},
    "bestNewBenchmark": {},
    "priceIntelligence": {}
  },
  "results": [
    {
      "site": "olx.ro",
      "provider": "direct",
      "ok": true,
      "parsedItemCount": 52,
      "matchedItemCount": 6,
      "includedItemCount": 6,
      "items": []
    }
  ]
}
```

Counts vary by query and source availability. Failed marketplaces remain represented with `ok: false`, their provider, and a technical error so partial searches stay auditable.

### Other endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health/sources` | Source health summary |
| `GET /api/history` | Aggregated search history and trends |
| `POST /api/leads` | Email lead capture |
| `POST /api/saved-searches` | Saved-search subscription data |
| `GET/POST /api/alerts` | Authenticated Premium alert profiles and inbox |
| `PATCH/DELETE /api/alerts/:id` | Pause, resume, or delete a Premium alert |
| `PATCH /api/alerts/events/:id` | Mark an in-account alert event as read |
| `GET /api/marketplace/details` | Lazy listing enrichment |
| `GET /api/marketplace/contact` | Supported listing contact lookup |
| `POST /api/feedback` | Authenticated structured offer feedback |
| `GET /api/conversations` | Authenticated conversation list |
| `POST /api/whatsapp/send` | Authenticated seller outreach through the configured bridge |
| `GET/POST /api/deals` | Premium buyer deal briefs and list |
| `GET/PATCH /api/deals/:id` | Premium deal details, approved stage changes, and seller-conversation context |
| `POST /api/deals/:id/suggest` | Optional server-side AI reply proposal for buyer review |

The protected `/api/admin/browser-benchmark` endpoint renders one supported marketplace at a time and requires `LIBERGENT_ADMIN_TOKEN` plus the `BROWSER` binding. It accepts `engine=kitesurf` or `engine=chromium`; Kitesurf is the default.

To test the complete marketplace registry with category-appropriate queries after deploying the Worker:

```bash
export LIBERGENT_ADMIN_TOKEN='YOUR_DEPLOYED_ADMIN_TOKEN'
npm run benchmark:kitesurf -- --base-url=https://libergent.com --state=all --concurrency=2
```

Use `--state=red --dry-run` to review the Discovery failures without a token or browser charge, then `--state=red --max-sites=10` for a bounded first live batch. Use `--sites=emag.ro,altex.ro` for a focused batch or `--engine=chromium` for a comparison run. The command returns JSON with `usableSites`, `challengedSites`, `failedSites`, relevant and rejected item counts, sample products, durations, and per-source errors. A rendered page without a usable title/URL/price sample is kept separate from a browser failure or challenge.

## Accounts, analytics, and Supabase

Supabase Auth supports Google and passwordless email when they are configured. `/confirm` completes OAuth/magic-link callbacks, while `/account` provides an account dashboard for liked listings, saved alerts, private seller conversations, LiberGent activity history, identity details, and logout. `/signup` plus `/reset` use the same passwordless account flow. Signed-out visitors can search, inspect **Analiză LiberGent**, and open original marketplace listings. Favorites, feedback, WhatsApp outreach, listing statuses, and private conversation history require authentication.

### Planned passkey authentication

Passkeys are planned as an optional beta login method alongside Google and email recovery. The installed `@supabase/supabase-js` version supports Supabase's experimental WebAuthn APIs, so passkey sign-in can issue the same Supabase session used by existing account, Premium, alert, feedback, and messaging authorization.

The intended rollout is:

1. enable Passkeys in Supabase Authentication with `libergent.com` as the permanent WebAuthn Relying Party ID and the exact production origins
2. opt in with `auth.experimental.passkey = true` in the browser client
3. add **Continuă cu passkey** on the login page
4. let a confirmed, signed-in user register, list, rename, and remove passkeys from Account security settings
5. keep Google and email login available for enrollment and account recovery
6. test unsupported browsers, cancelled ceremonies, multiple devices, lost authenticators, expired challenges, and passkey revocation before broad promotion

Do not change the Relying Party ID after enrollment begins because existing passkeys are cryptographically bound to it. Keep passkeys labeled beta while the Supabase API remains experimental.

### Search feedback loop

Signed-in users can mark an offer as useful or choose **Nu este ce căutam** and provide a structured reason: wrong product, accessory/part, wrong model, irrelevant price, duplicate, unavailable, or another reason. They can optionally explain what they actually wanted.

A dislike has an immediate session-only effect: LiberGent hides the selected listing, may hide closely matching siblings when the feedback supplies a safe accessory/product signature, and recomputes the visible recommendation from the remaining eligible results. The correction can be undone in the current session. It does not immediately rewrite global ranking rules.

The authenticated API stores the user, search/session identifiers, listing fingerprint, original rank, algorithm version, query interpretation, listing features, applied session action, and optional correction text. This provides enough evidence to aggregate feedback across distinct users and promote future global rules only after minimum-volume and offline quality checks.

Search analytics and email capture require:

```bash
SUPABASE_URL=...
SUPABASE_SECRET_KEY=...
SUPABASE_SEARCH_EVENTS_TABLE=search_events
SUPABASE_EMAIL_LEADS_TABLE=email_leads
SUPABASE_USER_ENTITLEMENTS_TABLE=user_entitlements
SUPABASE_ALERT_PROFILES_TABLE=alert_profiles
SUPABASE_ALERT_LISTING_STATE_TABLE=alert_listing_state
SUPABASE_ALERT_EVENTS_TABLE=alert_events
SUPABASE_NOTIFICATION_DELIVERIES_TABLE=notification_deliveries
```

Before enabling search credits, Premium search and alerts use the same server-side entitlement check. With credits enabled, search spends from the account wallet; alerts still require an active subscription. Access is read from `user_entitlements`; `LIBERGENT_PREMIUM_EMAILS` can allow selected beta testers before billing is connected. To grant or renew Premium for a Supabase Auth user, run:

```sql
insert into public.user_entitlements (user_id, plan, status, expires_at)
values ('USER_UUID_FROM_AUTH_USERS', 'premium', 'active', null)
on conflict (user_id) do update
set plan = 'premium', status = 'active', expires_at = excluded.expires_at, updated_at = now();
```

To revoke access, change the row to `plan = 'free'` or `status = 'cancelled'`. Premium alerts run from the hourly Cloudflare cron. A new alert's first scan creates its baseline without notifying for old inventory; later scans can produce `new_strong_match`, `price_drop`, and `better_than_shortlist` events. Events always appear in the account inbox. Email is additionally delivered when `ALERT_EMAIL_WEBHOOK_URL` is configured.

### Premium search credits

Premium costs **49 RON/week**, includes **40 search credits per paid billing period**, and retains the existing limit of five active alert profiles. One Premium search costs **1 credit**. Top-ups cost **19 RON for 10 credits** or **39 RON for 30 credits**, and work without a subscription. Weekly credits expire at the billing-period end and are spent first; purchased credits never expire. A successful search with no matching listings still costs one credit. Total provider failures are refunded; partial results count as a completed search.

Subscribers and accounts that have purchased credits default to Premium in the UI, including at a zero balance. There is no automatic downgrade to Free. The search button shows its cost, the wallet separates included and purchased credits, and the top-up dialog returns to the current page after checkout. Returning from checkout does not automatically spend credits. Filtering and restoring a saved result are free. A new search or explicit refresh spends one credit, including when the backend can reuse a cached result.

Activation is deliberately separate from deploying code:

1. Apply `supabase/billing.sql` after `supabase/search_tracking.sql`, then apply `supabase/search_credits.sql`.
2. Create Stripe test Prices in RON: weekly 4900 bani, one-time 1900 bani, and one-time 3900 bani. Configure `STRIPE_WEEKLY_PRICE_ID`, `STRIPE_CREDITS_10_PRICE_ID`, and `STRIPE_CREDITS_30_PRICE_ID`, alongside the existing secret key, webhook secret, public URL, and Supabase service credentials. The existing integration still accepts **test keys only**.
3. Subscribe `/api/billing/webhook` to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, subscription created/updated/deleted, `invoice.paid`, and `invoice.payment_failed`. Credit packs are granted only after a verified paid Checkout Session; weekly credits come from paid initial/renewal invoices, not from the return URL. New weekly subscriptions have no trial. Configure the Stripe Customer Portal for cancellation, with plan switching disabled until migration behavior is defined.
4. Before changing an existing deployment, migrate or explicitly grant credits to any legacy weekly/annual subscribers and beta accounts. An entitlement alone does not create credits. Existing legacy webhooks remain supported; only invoices matching the configured weekly Price grant credits. Never silently replace an existing recurring subscription.
5. Set `SEARCH_CREDITS_ENABLED=1` in the API runtime. Keep it `0` until the schema, Prices, webhook delivery, and legacy account transition are ready. When enabled, new checkout accepts only `weekly`, `credits10`, and `credits30`.

`GET /api/billing/credits` returns the authenticated owner's balance, included/purchased split, expiry, subscription access, and search cost. With credits enabled, `/api/search/premium` requires `POST`, a Supabase bearer token, and an `x-search-request-id` UUID. Reuse that ID for transport retries of the same operation. A different query with the same ID returns 409. Completed operations can replay their result for 24 hours without another debit; only an explicit new operation should use a new ID. Insufficient balance returns 402 with `code: insufficient_credits`.

Wallet mutations run in a service-only Postgres function under a per-owner lock. Each payment has a unique grant reference, and each search records its allocations and outcome. Interrupted reservations recover after ten minutes on the next wallet interaction. Response content is cleared after 24 hours on wallet access; run a scheduled purge if a strict physical retention deadline is needed. Search payment refunds/disputes require manual reconciliation before live billing is enabled. No real payments or database migrations are performed by the local implementation.

`node --test src/search-credits.test.js src/billing.test.js` tests grants, expiry, concurrent reservations, retries, refunds, price validation, paid invoice fulfillment, and access checks. The legacy weekly/annual trial flow remains available only while the credits flag is off. The public pricing UI advertises the new offers and shows checkout unavailable until configured.

The website and local/Worker API share `runCreditSearch` as their metering boundary. Existing developer API and MCP searches remain their separate basic-search product with existing quotas; they do not access this Premium pipeline. Paid MCP connector authorization, connector spend caps, and x402 settlement are not enabled by this change. Route future Premium operations through the same wallet boundary for account-funded calls, or a verified per-request payment for x402, without charging both.

Run the relevant SQL files in `supabase/` before enabling these features. Use the unqualified table name `email_leads`, not `public.email_leads`, in `SUPABASE_EMAIL_LEADS_TABLE`.

### Search-quality database migration

The feedback loop requires the expanded `public.offer_feedback` schema. For an existing Supabase project, run the complete, idempotent [supabase/search_tracking.sql](supabase/search_tracking.sql) file in the Supabase SQL editor. It creates missing tracking objects, adds all learning-context columns safely, enables RLS, restricts direct access to the service role, and asks PostgREST to reload its schema cache.

The minimal migration, if the rest of the tracking schema is already installed, is:

```sql
alter table public.offer_feedback
  add column if not exists reason text not null default '',
  add column if not exists user_id uuid,
  add column if not exists correction_text text not null default '',
  add column if not exists session_id text not null default '',
  add column if not exists search_id text not null default '',
  add column if not exists listing_fingerprint text not null default '',
  add column if not exists original_rank integer,
  add column if not exists algorithm_version text not null default '',
  add column if not exists applied_action text not null default '',
  add column if not exists query_understanding jsonb not null default '{}'::jsonb,
  add column if not exists listing_features jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
```

No destructive migration or manual backfill is required: existing rows receive safe empty defaults. Verify the feedback migration with:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'offer_feedback'
  and column_name in ('reason', 'user_id', 'correction_text', 'listing_features', 'algorithm_version')
order by column_name;
```

Client-side Google Analytics is enabled only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is present.

Seller conversation APIs validate the Supabase access token and filter history by account ID. Direct client access to WhatsApp message rows is disabled through RLS. Ambiguous inbound ownership is intentionally left unassigned rather than risking cross-account disclosure. Bridge setup is documented in [docs/openclaw-bridge.md](docs/openclaw-bridge.md).

The Premium deal pilot is implemented locally at `/deals`. Before using it against a Supabase project, apply [the deal schema](supabase/deals.sql) and configure the existing Supabase service credentials. The deal API checks Agent entitlement and account ownership. All WhatsApp sends require a UUID idempotency key and reserve an attempt before calling the bridge. Reapply `supabase/deals.sql` before deploying the matching Worker/UI; see [message retry and deployment details](docs/openclaw-bridge.md). The initial message is a draft for an allowed seller-contact route; autonomous negotiation, channel-permission review, provider receipts, and production acceptance remain open. See [the deal-agent plan](docs/premium-deal-agent.md).

Set `OPENAI_API_KEY` and `DEAL_AGENT_OPENAI_MODEL` to enable the optional reply proposal button. The server sends the buyer brief and the last six conversation messages to the configured OpenAI model with `store: false`, validates the structured result against the buyer's price ceiling, and returns an editable draft. It never sends the model proposal to the seller without buyer confirmation. The endpoint remains unavailable when either setting is absent.

## Cloudflare deployment

`wrangler.toml` configures the Worker, static assets from `ui/out`, Node compatibility, and the `BROWSER` binding.

```bash
npm run build:ui
npm run deploy
```

Production deployment is also automated by [.github/workflows/deploy-cloudflare.yml](.github/workflows/deploy-cloudflare.yml). UI lint/build validation runs through [.github/workflows/ui-lint.yml](.github/workflows/ui-lint.yml).

## Project documents

- [P0 implementation and validation evidence](docs/p0-progress-2026-09-15.md)
- [Premium, product, and launch TODO](docs/premium-alerts-todo.md)
- [Marketplace integration TODO](docs/marketplace-integration-todo.md)
- [Code audit and verified defect list, 2026-09-16](docs/audit-2026-09-16.md)
- [Classified marketplace feature plan](docs/classified-marketplace-feature-plan.md)
- [Search E2E QA](docs/lib-23-qa-website-search-e2e.md)
- [GitHub workflow](docs/github-workflow.md)
- [OpenClaw bridge](docs/openclaw-bridge.md)

## Current limitations

- Marketplace availability and anti-bot responses are inherently intermittent; a partial search can still be useful and is reported transparently.
- Vinted can challenge both controlled direct attempts when no successful cache entry exists.
- CEL.ro can time out from Cloudflare infrastructure even when it responds from other networks; browser fallback was tested and intentionally rejected because it added latency without cards.
- Some retail pages return promotional/navigation candidates that are correctly counted as parsed but rejected as query mismatches.
- Browser Run cannot solve CAPTCHA or override marketplace access policy.
- Kitesurf is a beta, non-pixel-perfect browser and cannot negotiate bot challenges with real Chromium TLS fingerprints; incompatible sources fall back only where Chromium is explicitly allowed.
- Search-by-image remains an unfinished integration and should not be advertised as active.

### Developer API

Open `/developers` to try a no-key demo, create test/live API keys, see usage,
and copy curl, JavaScript or Python requests. `GET /api/v1/search` is the general
product-search API; fur-coat filters are optional. BLANĂ is an example consumer.

- `GET /api/v1/demo` — simulated response, no account or marketplace requests
- `GET /api/v1/sources` — supported API sources
- `GET /api/v1/openapi.json` — downloadable OpenAPI 3.1 contract
- `GET /api/v1/search?q=iphone%2015` — scoped API key required
- `/api/v1/mcp` — authenticated Streamable HTTP tools for agent hosts, separately enabled

See [developer quickstart and setup](docs/developer-api.md) and the
[detailed listing/filter contract](docs/storefront-integration-v1.md).
Self-service needs the developer SQL migration and explicit feature flags; public
Free search and MCP enablement are unchanged. No personal session or admin key
should be shared with an API consumer.

### Marketplace health checks

Run a bounded direct audit locally. The first command contacts public stores. Add
`--site okazii.ro,price.ro` to check just those sources, or `--niche tech` for one category.

```sh
LIBERGENT_MOCK_SEARCH=0 LIBERGENT_MOCK_PROVIDER=0 node src/cli.js validate-shops --provider direct --limit 20 --out /tmp/libergent-shops.json
node scripts/source-health-report.js /tmp/libergent-shops.json > /tmp/libergent-health.md
```

Compare the [December audit](docs/source-health-2026-12-25.md) with the
[production probe results](https://libergent.com/api/discovery/probes). Probe
results cover a rotating subset of the registry. A local block alone cannot
establish production availability. Verify the same query on the deployed
service before changing routing. [Partner access requests](docs/marketplace-access-requests.md)
cover the two persistently blocked marketplace searches.
