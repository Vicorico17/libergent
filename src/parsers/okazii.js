import { hasForwardPage } from "./pagination.js";
import { extractImageCandidate } from "./image.js";

function cleanText(value = "") {
  return decodeHtmlEntities(
    value
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function decodeHtmlEntities(value = "") {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number.parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

function toAbsoluteUrl(url = "") {
  const value = cleanText(url);
  if (!value) {
    return "";
  }
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  if (value.startsWith("//")) {
    return `https:${value}`;
  }
  if (value.startsWith("/")) {
    return `https://www.okazii.ro${value}`;
  }
  return value;
}

function parseJsonLdScripts(html) {
  return [...html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => {
      try {
        return JSON.parse(match[1]);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function normalizeCondition(conditionUrl = "") {
  if (typeof conditionUrl !== "string") return "";
  if (conditionUrl.includes("NewCondition")) {
    return "Nou";
  }
  if (conditionUrl.includes("UsedCondition")) {
    return "Utilizat";
  }
  return "";
}

function normalizeOfferPrice(offer) {
  const raw = String(offer.price ?? "").trim();
  if (!/^\d{1,10}(?:[.,]\d{1,2})?$/.test(raw) || !Number(raw.replace(",", "."))) return "";
  const currency = cleanText(String(offer.priceCurrency || ""));
  return `${raw} ${currency}`.trim();
}

function normalizeOfferImages(offer) {
  const raw = offer?.image;
  const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const imageUrls = [...new Set(entries.map(value => typeof value === "string" ? value : value?.url)
    .filter(value => typeof value === "string").map(toAbsoluteUrl).filter(Boolean))];
  return {
    imageUrl: imageUrls[0] || "",
    imageUrls
  };
}

const LISTING_BLOCK_PATTERN = /<div class="lising-old-li\b[^>]*>/gi;

function collectListingBlocks(html, limit = Number.POSITIVE_INFINITY) {
  const matches = [];
  let match;

  LISTING_BLOCK_PATTERN.lastIndex = 0;
  while ((match = LISTING_BLOCK_PATTERN.exec(html)) !== null) {
    matches.push(match);
    if (matches.length > limit) {
      break;
    }
  }

  return matches.slice(0, limit).map((match, index) => {
    const start = match.index;
    const end = matches[index + 1]?.index ?? html.length;
    return html.slice(start, end);
  }).filter((block) => block.includes('class="list-item'));
}

function countListingBlocks(html) {
  return html.match(/<div class="lising-old-li\b[^>]*>/gi)?.length || 0;
}

function parseListingCard(block) {
  const titleMatch =
    block.match(/<div class="item-title"[\s\S]*?<a[^>]+href="([^"]+)"[^>]*title="([^"]*)"[^>]*>/i) ||
    block.match(/<div class="item-title"[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
  const imageUrl = extractImageCandidate(block);
  const priceMatches = [...cleanText(block).matchAll(/\d[\d.\s]*,\s*\d{2}\s*Lei/gi)];
  const title = cleanText(titleMatch?.[2] || "");
  const url = toAbsoluteUrl(titleMatch?.[1] || "");
  const price = priceMatches.length
    ? cleanText(priceMatches.at(-1)?.[0] || "").replace(/\s*,\s*/g, ",")
    : "";

  if (!title || !url) {
    return null;
  }

  return {
    title,
    price,
    currency: /\blei\b/i.test(price) ? "Lei" : "",
    location: "",
    postedAt: "",
    condition: "",
    sellerType: "",
    url,
    imageUrl: toAbsoluteUrl(imageUrl)
  };
}

function parseSearchListingItems(html, limit) {
  const items = collectListingBlocks(html, limit)
    .map(parseListingCard)
    .filter(Boolean);

  return items;
}

function parseSearchTotalResults(html) {
  const metaCountMatch =
    html.match(/content="(\d+)\s+oferte\b[^"]*"/i) ||
    html.match(/>\s*(\d+)\s+oferte\b/i);
  if (metaCountMatch) {
    const value = Number.parseInt(metaCountMatch[1], 10);
    return Number.isFinite(value) ? value : null;
  }

  if (/rel="next"/i.test(html) || /[?&]page=2\b/i.test(html)) {
    return null;
  }

  return null;
}


function parseJsonLdOffers(html, limit) {
  const products = parseJsonLdScripts(html).flat()
    .flatMap(entry => entry?.["@graph"] || entry)
    .flatMap(entry => entry?.["@type"] === "ItemList" && Array.isArray(entry.itemListElement)
      ? entry.itemListElement.map(row => row?.item ?? row) : entry)
    .filter(entry => entry?.["@type"] === "Product" && entry.offers);
  const items = [];
  const seen = new Set();
  let rawItemCount = 0;
  for (const product of products) {
    const offers = [product.offers.offers ?? product.offers].flat(2);
    rawItemCount += offers.length;
    for (const offer of offers) {
      if (items.length >= limit) break;
      if (!offer || offer["@type"] === "AggregateOffer" ||
          /(?:OutOfStock|SoldOut|Discontinued|PreOrder|BackOrder)$/i.test(offer.availability) ||
          /(?:Auction|Bid)$/i.test(offer.businessFunction)) continue;
      const price = normalizeOfferPrice(offer);
      const title = cleanText(String(offer.name || product.name || ""));
      const url = toAbsoluteUrl(String(offer.url || (offers.length === 1 && product.url) || ""));
      if (!price || !title || !/^https:\/\/(?:www\.)?okazii\.ro\//i.test(url) || seen.has(url)) continue;
      seen.add(url);
      items.push({
        title, price, currency: cleanText(String(offer.priceCurrency || "")),
        location: "", postedAt: "", condition: normalizeCondition(offer.itemCondition || product.itemCondition),
        sellerType: cleanText(String(offer.seller?.name || "")), url,
        ...normalizeOfferImages(offer.image ? offer : product),
        ...(/(?:^|\/)InStock$/i.test(offer.availability) ? { availability: "in_stock" } : {})
      });
    }
  }
  const count = products.length === 1 && products[0].offers.offerCount;
  return { items, rawItemCount, totalResults: Number.isFinite(count) ? count : rawItemCount };
}

export function parseOkaziiHtml(html, limit, { url = "" } = {}) {
  const searchItems = parseSearchListingItems(html, limit);
  if (searchItems.length) {
    return {
      items: searchItems,
      totalResults: parseSearchTotalResults(html),
      rawItemCount: countListingBlocks(html),
      hasNextPage: hasForwardPage(html, url)
    };
  }

  const parsed = parseJsonLdOffers(html, limit);
  return {
    ...parsed,
    hasNextPage: hasForwardPage(html, url)
  };
}
