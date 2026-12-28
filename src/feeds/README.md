# Importing product feeds

Use the approved export for a single merchant. Keep signed feed URLs and API credentials outside the repository. This parser consumes text and makes no network requests. Importers should download only configured sources and enforce the byte limit while reading the response, including after decompression.

Run this example from the repository root with Node.js 22 or newer.

```js
import { readFileSync } from "node:fs";
import { parseProductFeed } from "./src/feeds.js";

const csv = readFileSync("src/feeds/2performant.csv", "utf8");
const result = parseProductFeed(csv, {
  provider: "2performant",
  merchant: "shop.example",
  fetchedAt: new Date().toISOString()
});
if (result.truncated || !result.items.length) throw new Error("Keep the last good feed");
console.log(result.totalRows, result.rejected, result.duplicates, result.items.length);
```

The examples in this directory contain synthetic data. Live exports depend on account approval, advertiser settings and chosen columns. Check the first import against actual product pages before publishing. The importer accepts these profiles.

| Provider | Recommended selection |
|---|---|
| [2performant](https://support.2performant.com/how-to-add-product-feeds-to-your-website) | Select Product title, Sale price, Product URL, Merchant URL, Active, Brand, GTIN, Image URLs and Product ID. Include the optional direct Product URL even when Marketer Link is provided. |
| [profitshare](https://app.profitshare.ro/affiliate/resources) | Use the direct link and current consumer price including VAT. Named Romanian columns include Nume, Link produs, Preț cu TVA, Monedă, Disponibilitate, Livrare gratuită and Cod produs. |
| [awin](https://help.awin.com/developers/docs/product-feed-publisher-guide-intro) | Use product_name, merchant_deep_link, search_price, currency, merchant_product_id, merchant_image_url, in_stock and delivery_cost. |
| [admitad](https://admitad.useresponse.com/ua/knowledge-base/article/product-feed-what-it-is-and-how-to-export-it-for-your-website) | Use direct merchant links in CSV or XML. Offer-style XML can supply id and available attributes together with name, url, price, currencyId, vendor, vendorCode and picture. |
| generic | Supply title, url and price. Optional fields include sale_price, currency, availability, shipping_cost, condition, sku, gtin, mpn, brand, model, variant, warranty and image_url. |

Headers are case-insensitive and ignore accents and punctuation. Headerless CSV requires an explicit ordered `columns` array matching the export. CSV supports comma, semicolon, tab and pipe delimiters, with an optional `delimiter` override. Set `format` to `csv`, `xml` or `auto`. XML accepts product, item, entry, offer or produs records with flat fields, XML namespaces, escaped entities and CDATA. Schema references, external entities and DTDs are unsupported.

### Publication rules

- Feed text is limited to 16 MiB and 50,000 rows. Lower `limit` to constrain processing. A truncated result contains only the processed prefix. Reject truncated, empty, errored or unexpectedly small snapshots before replacing a live catalog.
- Require HTTPS product links on the configured merchant domain or its subdomains. The parser derives a domain from the product link when no merchant is configured. Only listed network tracking hosts can populate `affiliateUrl`. The primary URL stays a merchant link.
- Supply RON prices, inclusive of VAT. Missing currency defaults to RON. Numeric values accept Romanian or English grouping with up to two decimals. Sale price takes precedence. Out-of-stock, unrecognized availability, preorder and inactive rows are rejected. Missing stock is marked unknown. Unknown shipping is null.
- Duplicate offers use the last valid row for the same merchant, identifier, variant and condition. GTIN must pass its checksum. A missing GTIN falls back to merchant SKU and then to a tracking-normalized URL.
- Test locally with `node --test src/feeds.test.js`.
