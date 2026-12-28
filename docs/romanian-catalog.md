# Romanian product sourcing

LiberGent searches Romanian classifieds and retailer pages in parallel with approved product feeds. Product feeds are optional. Browser fallback stays separate from feed downloads. No feed URL comes from the public search API.

## Buyer experience

The default search combines results. Second-hand and refurbished deals have their own view, and retail prices have another. Each source minimum opens the original listing details. Check the exact model comparison for savings because different variants may set different source minima.

- PriceHunter quotes an observed price without confirming stock. Istoric Prețuri cards must carry a recent age label, up to one reported day. Their age stays visible and those observations do not populate daily lows.
- ShopMania grouped cards require a matching product name and ID, a positive RON price, a positive offer count and explicit in-stock structured data on the product page. Up to three product pages are checked per search. A comparison minimum is one benchmark, regardless of how many underlying offers are mentioned.
- TotalConvert and Hope Amanet are phone sources. Hope Amanet filters the first public category page locally. PC House, Interlink and IT-SH provide additional computer results.
- Unit prices that require a quote remain visible with their unit. They do not set the retail benchmark or exact-model savings.
- Product matching uses validated GTIN, manufacturer part code with brand, and model or configuration evidence. Different retailers can compete on the same product. Unknown delivery costs stay unknown. A displayed savings amount compares item prices before shipping.
- The source report distinguishes a blocked response, an unreadable page, and a successful search with no matching stock. Its historical audit is separate from the current search.

## Enable approved feeds locally

Use Node 22.13 or newer with SQLite FTS5 support. Review the [field mappings and sample exports](../src/feeds/README.md). Each ordinary feed covers one merchant. Licensed comparison exports can cover an explicit list of sellers. For 2Performant request the direct Product URL column. Use only a feed that permits price comparison and public display. Profitshare, 2Performant, Awin and Admitad require applicable partner access. The importer accepts files exported by those services. It does not sign up for programs or obtain API permissions.

Run from the repository root. This example keeps synthetic inventory in a separate database.

```powershell
$env:LIBERGENT_CATALOG_PATH = "data/catalog-demo.sqlite"
node scripts/catalog.js import shop.example src/feeds/2performant.csv 2performant
node scripts/catalog.js import shop.example src/feeds/profitshare.xml profitshare
node scripts/catalog.js status
node scripts/catalog.js search "Laptop Demo"
Remove-Item Env:LIBERGENT_CATALOG_PATH
```

The local API and CLI default to data/retail.sqlite. Set LIBERGENT_CATALOG_PATH to a different file for isolation or off on the local server to disable catalog storage. Set LIBERGENT_FEEDS in the process environment to a JSON array, then run `node scripts/catalog.js sync`. The examples below use nonfunctional placeholder URLs. Never commit signed URLs.

```json
[
  {"provider":"2performant","merchant":"store.example","id":"electronics","minProducts":50,"url":"https://feeds.example/approved.csv"},
  {"provider":"profitshare","merchant":"other.example","format":"xml","minProducts":10,"url":"https://feeds.example/approved.xml"}
]
```

An ID identifies a particular catalog within a provider and merchant. Keep it stable. A new accepted import replaces that feed atomically. Set minProducts to reject implausibly small files. A failed refresh leaves the previous snapshot intact. Results older than 24 hours stop appearing automatically. Feed delivery must use a final HTTPS URL with no redirects and a UTF-8 body. Search responses contain direct product links, excluding affiliate tracking links and feed credentials.

## Licensed comparison exports

Use the existing sync command or Worker scheduler. Set merchant to the licensed publisher domain, and merchants to the approved seller domains. This example describes a normalized export and does not imply access to any provider.

    [{"merchant":"comparison.example","merchants":["a.example","b.example"],"id":"phones","minProducts":50,"url":"https://feeds.example/approved.csv"}]

Require title, direct merchant product URL, price, currency (RON or lei), in-stock availability and observed_at (ISO timestamp with timezone). Include GTIN, shipping_ron and condition when available. Use merchant_url for the merchant root if the product is on a subdomain. Observations expire after 24 hours even if the same export is downloaded again. The latest observation wins for duplicate seller products. Keep separate feed IDs for distinct publisher exports.

## Worker activation

1. Create a dedicated D1 database for the deployment environment. Bind it as RETAIL_DB in the Worker environment. Initialize it using [catalog-schema.sql](../scripts/catalog-schema.sql). Confirm the FTS5 table and two ordinary tables exist before enabling synchronization.
2. Store LIBERGENT_FEEDS as a Worker secret. Use different signed feeds for test and production if the provider requires it. The existing minute schedule selects one configured feed per tick, roughly every six hours for up to 360 feeds. The first entry runs at 00:00, 06:00, 12:00 and 18:00 UTC. Midnight UTC also prunes historical prices older than 90 days.
3. Start with one small approved feed. Verify feed_versions size and observed, then compare model, RON price, stock and final merchant URL against the shop. Test a malformed import and confirm the good version remains. Split large feeds by product category with unique IDs to stay within the deployment's memory, CPU and D1 query budgets. The local parser ceiling of 16 MiB and 50,000 rows is not a guaranteed Worker capacity.
4. Confirm a broad free search includes the merchant, a single-site search stays isolated, and a later daily observation shows earlier lows. Existing account alerts can include matching feed products. Daily history records observed prices only. No prices are interpolated for days without evidence.

Without RETAIL_DB the live sources and current comparisons still work. Feed inventory and persistent history require that binding. To stop refreshes, remove the feed secret. To disable stored results immediately, remove the binding and allow existing search caches to expire.

## Reproduce quality checks

Run `node scripts/validate-ro-catalog.js` to preview queries. Pass `--live` for direct requests and a refreshed [evidence snapshot](../src/ro-validation.js). The December 28 run checked two queries per source across 13 sources. Of 26 searches, 25 yielded at least one priced HTTPS match. The 298 matches include repeated products, comparison references and 57 Ambient unit quotes. IT-SH returned no readable result for Latitude. These checks do not certify seller trust or stock at checkout.

Run `node --test src/catalog-store.test.js src/feeds.test.js src/price-intelligence.test.js src/source-health.test.js` for offline regression checks.
