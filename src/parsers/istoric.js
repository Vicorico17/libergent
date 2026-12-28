const ORIGIN = "https://www.istoric-preturi.info";

// Follow the site's public search form's canonical redirect, including its
// percent-encoded '+' separators. /search?search=... only returns the form.
export function istoricSearchUrl(query) {
  const phrase = String(query).trim().replace(/\s+/g, "+");
  return ORIGIN + "/search/" + encodeURIComponent(phrase === "." || phrase === ".." ? "" : phrase);
}

function plain(value) {
  return value.replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

function recentAge(text) {
  const match = text.match(/\(acum (\d+) (minute?|ore|oră|ora|zi|zile)\)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const minutes = amount * (unit.startsWith("z") ? 1440 : unit.startsWith("o") ? 60 : 1);
  return minutes <= 1440 ? match[0].slice(1, -1) : null;
}

export function parseIstoricHtml(html, limit = 30) {
  const seen = new Set();
  const items = [];
  let rawItemCount = 0;
  for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    if (items.length >= limit) break;
    const column = row.split(/<font class=['"]productPrice['"]>/i)[1];
    if (!column) continue;
    rawItemCount++;
    // Historical records include discontinued offers from many years ago.
    // Require a recent explicit age. Never replace an unknown age with "now".
    const sourceAgeLabel = recentAge(plain(column));
    const price = column.match(/^\s*(\d+(?:[.,]\d{1,2})?)\s*RON\s*<\/font>/i)?.[1];
    if (!sourceAgeLabel || !price || !/[1-9]/.test(price)) continue;
    const anchor = row.match(/<a\b[^>]*\bid=['"]product_[^'"]+['"][^>]*\bhref=['"](\/pd\/(\d+)\/[^'"\s?#]+)(?:\?[^'"]*)?['"][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor || seen.has(anchor[2])) continue;
    const url = new URL(anchor[1], ORIGIN);
    if (!url.pathname.startsWith("/pd/" + anchor[2] + "/")) continue;
    const title = plain(anchor[3]);
    if (!title) continue;
    const stores = [...column.matchAll(/data-mdl-for=['"]tooltip_[\w-]+['"]\s*>([^<]+)<\/div>/gi)].map(m => plain(m[1]));
    const image = row.match(/\bdata-screenshot=['"](https:\/\/[^'"\s]+)['"]/i)?.[1];
    seen.add(anchor[2]);
    // One amount may be displayed alongside several stores. Do not assign
    // that amount to a specific retailer without unambiguous attribution.
    items.push({
      title, url: url.href, price: price.replace(".", ",") + " RON", currency: "RON",
      sourceType: "price_aggregator", sellerType: "Istoric Prețuri · " + sourceAgeLabel,
      sourceAgeLabel, availability: "unknown", imageUrl: image ? plain(image) : "",
      merchant: stores.length === 1 ? stores[0] : ""
    });
  }
  return { items, rawItemCount, totalResults: null, hasNextPage: false };
}
