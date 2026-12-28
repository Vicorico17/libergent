import { samePhoneEdition } from "./major-routes.js";
import { productCondition } from "../product-condition.js";
import { normalizeListing } from "../normalize.js";
import { extractImageCandidate } from "./image.js";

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

function stripTags(value = "") {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function cleanText(value = "") {
  return decodeHtmlEntities(String(value || "").replace(/\s+/g, " ").trim());
}

function toAbsoluteUrl(url = "", origin) {
  const value = cleanText(url);
  if (!value || value.startsWith("#") || /^javascript:/i.test(value) || /^mailto:/i.test(value)) {
    return "";
  }
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  if (value.startsWith("//")) {
    return `https:${value}`;
  }
  if (value.startsWith("/")) {
    return `${origin}${value}`;
  }
  return `${origin}/${value.replace(/^\/+/, "")}`;
}

function parseJsonLdScripts(html) {
  return [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => {
      try {
        const parsed = JSON.parse(match[1].trim());
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [];
      }
    });
}

function flattenJsonLd(value) {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.flatMap(flattenJsonLd);
  }
  if (typeof value === "object") {
    return [value, ...flattenJsonLd(value["@graph"]), ...flattenJsonLd(value.itemListElement)];
  }
  return [];
}

function normalizeJsonLdProduct(entry, origin) {
  const product = entry?.item && typeof entry.item === "object" ? entry.item : entry;
  const type = Array.isArray(product?.["@type"]) ? product["@type"].join(" ") : product?.["@type"];
  if (!/Product|Offer/i.test(String(type || ""))) {
    return null;
  }

  const offers = Array.isArray(product.offers) ? product.offers : [product.offers || product];
  const offer = offers.find(candidate => candidate && typeof candidate === "object" &&
    !/OutOfStock|SoldOut|Discontinued/i.test(String(candidate.availability || product.availability || "")) &&
    !/DamagedCondition/i.test(String(candidate.itemCondition || product.itemCondition || "")) &&
    Number(candidate.price ?? candidate.lowPrice ?? product.price ?? product.lowPrice) > 0);
  if (!offer) return null;
  const imageValue = Array.isArray(product.image) ? product.image[0] : product.image;
  const title = cleanText(product.name || offer.name || "");
  const url = toAbsoluteUrl(product.url || product["@id"] || offer.url || "", origin);
  const priceValue = offer.price ?? offer.lowPrice ?? product.price ?? product.lowPrice ?? "";
  const currency = cleanText(offer.priceCurrency || product.priceCurrency || "");

  if (!title || !url || !Number.isFinite(Number(priceValue)) || Number(priceValue) <= 0) {
    return null;
  }

  return {
    title,
    price: priceValue ? `${priceValue} ${currency}`.trim() : "",
    currency,
    location: "",
    postedAt: "",
    condition: productCondition(offer.itemCondition || product.itemCondition) === "used" ? "Recondiționat / folosit" : "Nou",
    sellerType: cleanText(offer.seller?.name || ""),
    url,
    imageUrl: toAbsoluteUrl(typeof imageValue === "object" ? imageValue?.url || "" : imageValue || "", origin)
  };
}

function parseJsonLdProducts(html, origin, limit) {
  return parseJsonLdScripts(html)
    .flatMap(flattenJsonLd)
    .map((entry) => normalizeJsonLdProduct(entry, origin))
    .filter(Boolean)
    .slice(0, limit);
}

// Balanced ranges keep neighboring product prices and images out of a card.
function elementRanges(html) {
  const stack = [];
  const ranges = [];
  const voidTags = new Set(["img", "input", "meta", "link", "br", "hr", "source", "area", "wbr"]);
  for (const match of html.matchAll(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi)) {
    const tag = match[1].toLowerCase();
    if (match[0].startsWith("</")) {
      const index = stack.findLastIndex(entry => entry.tag === tag);
      if (index < 0) continue;
      for (const entry of stack.splice(index)) ranges.push({ ...entry, end: match.index + match[0].length });
    } else if (!voidTags.has(tag) && !match[0].endsWith("/>")) {
      stack.push({ tag, start: match.index, open: match[0], contentStart: match.index + match[0].length });
    }
  }
  return ranges;
}

function cardForAnchor(html, match, matches, ranges) {
  const containing = ranges.filter(range => range.start <= match.index && range.end >= match.index + match[0].length &&
    (["article", "li"].includes(range.tag) || (["div", "section"].includes(range.tag) &&
      (range.open.match(/class=["']([^"']*)/i)?.[1] || "").split(/\s+/).some(name => ["product", "product-card", "product-item", "produs-lista", "card-v2"].includes(name)))));
  const card = containing.sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
  if (card) return html.slice(card.start, card.end);
  // Unstructured fallback starts at this product and stops at the next URL.
  const next = matches.find(candidate => candidate.index > match.index && candidate[1] !== match[1]);
  return html.slice(match.index, Math.min(next?.index ?? html.length, match.index + match[0].length + 1200));
}

function findPrice(block) {
  const excluded = /(?:old|regular|original|rrp|installment|monthly|shipping|delivery|transport|rate|rata|bonus|voucher)/i;
  const ranges = elementRanges(block);
  const ignored = ranges.filter(range => ["del", "s", "script", "style"].includes(range.tag) ||
    excluded.test(range.open.match(/class=["']([^"']*)/i)?.[1] || ""));
  const priceRanges = ranges.filter(range => /(?:itemprop=["']price["']|class=["'][^"']*(?:price|pret))/i.test(range.open) &&
    !ignored.some(other => range.start >= other.start && range.end <= other.end));
  let priceBlock = block;
  for (const range of ignored) priceBlock = priceBlock.slice(0, range.start) + " ".repeat(range.end - range.start) + priceBlock.slice(range.end);
  const leafPrices = priceRanges.filter(range => !priceRanges.some(child => child.start > range.start && child.end < range.end));
  const candidates = leafPrices.length ? leafPrices.map(range => priceBlock.slice(range.start, range.end)) : [priceBlock];
  for (const candidate of candidates) {
    // Remove crossed-out amounts even inside a price wrapper.
    const cleaned = candidate.replace(/<(del|s|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
    const text = stripTags(cleaned).replace(/(\d)\s+([,.])\s*(\d{2})\b/g, "$1$2$3");
    const pattern = /(\d{1,3}(?:(?:[.\s]\d{3})+|(?:,\d{3})+)(?:[,.]\d{2})?|\d+(?:[,.]\d{2})?)\s*(lei|ron|€|eur)(?=\W|$)/gi;
    for (const match of text.matchAll(pattern)) {
      const before = text.slice(Math.max(0, match.index - 35), match.index);
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 25);
      if (/(?:transport|livrare|rata|rate|lunar|bonus|voucher|economis|pret vechi)[^.!;:]*:?\s*$/i.test(before) || /^\s*(?:\/\s*luna|pe luna|lunar|bonus|cashback|voucher)\b/i.test(after)) continue;
      const price = `${match[1].trim()} ${match[2]}`;
      if (normalizeListing({ price }).numericPrice > 0) return price;
    }
  }
  return "";
}

function normalizeTitle(rawTitle = "") {
  return stripTags(rawTitle)
    .replace(/\b(adauga in cos|vezi oferta|compara preturi|detalii|favorite)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyProductUrl(url, origin) {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== origin) {
      return false;
    }
    const path = parsed.pathname.toLowerCase();
    return ![
      "/",
      "/login",
      "/account",
      "/cart",
      "/checkout",
      "/contact",
      "/privacy"
    ].includes(path) && !/\/(?:blog|review|reviews|forum|help|customer|account|login|cart|checkout)(?:\/|$)/i.test(path);
  } catch {
    return false;
  }
}

function parseAnchorProducts(html, origin, limit) {
  const matches = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  const items = [];
  const seen = new Set();
  const ranges = elementRanges(html);

  for (const match of matches) {
    if (items.length >= limit) {
      break;
    }

    const url = toAbsoluteUrl(match[1], origin);
    if (!url || seen.has(url) || !isLikelyProductUrl(url, origin)) {
      continue;
    }

    const block = cardForAnchor(html, match, matches, ranges);
    const title =
      normalizeTitle(match[0].match(/\b(?:title|aria-label)=["']([^"']+)["']/i)?.[1] || "") ||
      normalizeTitle(match[2].match(/\balt=["']([^"']+)["']/i)?.[1] || "") ||
      normalizeTitle(match[2]);
    const price = findPrice(block);

    if (!title || title.length < 3 || !price) {
      continue;
    }

    seen.add(url);
    items.push({
      title,
      price,
      currency: /\b(?:lei|ron)\b/i.test(price) ? "RON" : /€|eur/i.test(price) ? "EUR" : "",
      location: "",
      postedAt: "",
      condition: productCondition(title) === "used" ? "Recondiționat / folosit" : "Nou",
      sellerType: "",
      url,
      imageUrl: toAbsoluteUrl(extractImageCandidate(block), origin)
    });
  }

  return items;
}

function splitClassBlocks(html, className) {
  const pattern = /<[^>]+class=["']([^"']*)["'][^>]*>/gi;
  const matches = [...html.matchAll(pattern)].filter((match) =>
    match[1].split(/\s+/).includes(className)
  );
  return matches.map((match, index) => {
    const start = match.index;
    const end = matches[index + 1]?.index ?? html.length;
    return html.slice(start, end);
  });
}

function parseProductListBlock(block, origin) {
  const title =
    normalizeTitle(block.match(/<b[^>]+class=["'][^"']*\btitlu\b[^"']*["'][^>]*>([\s\S]*?)<\/b>/i)?.[1] || "") ||
    normalizeTitle(block.match(/\balt=["']([^"']+)["']/i)?.[1] || "");
  const url = toAbsoluteUrl(block.match(/<a\b[^>]+href=["']([^"']+)["'][^>]*>/i)?.[1] || "", origin);
  const price = findPrice(block);

  if (!title || !url || !price) {
    return null;
  }

  return {
    title,
    price,
    currency: /\b(?:lei|ron)\b/i.test(price) ? "RON" : /€|eur/i.test(price) ? "EUR" : "",
    location: "",
    postedAt: "",
    condition: productCondition(title) === "used" ? "Recondiționat / folosit" : "Nou",
    sellerType: "",
    url,
    imageUrl: toAbsoluteUrl(extractImageCandidate(block), origin)
  };
}

function parseProductListBlocks(html, origin, limit) {
  return splitClassBlocks(html, "produs-lista")
    .map((block) => parseProductListBlock(block, origin))
    .filter(Boolean)
    .slice(0, limit);
}

function parseDataProductJson(value = "") {
  const decoded = decodeHtmlEntities(value);
  try {
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function parseEmagProductBlock(block, origin) {
  const product = parseDataProductJson(block.match(/data-product=["']([^"']+)["']/i)?.[1] || "");
  const title =
    cleanText(product?.product_name || "") ||
    normalizeTitle(block.match(/class=["'][^"']*card-v2-title[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)?.[1] || "") ||
    normalizeTitle(block.match(/aria-label=["']([^"']+)["']/i)?.[1] || "");
  const url = toAbsoluteUrl(
    block.match(/<a\b[^>]+class=["'][^"']*js-product-url[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1] ||
    block.match(/<a\b[^>]+href=["']([^"']+)["'][^>]+class=["'][^"']*js-product-url/i)?.[1] ||
    "",
    origin
  );
  const numericPrice = Number(product?.price);
  const currency = cleanText(product?.currency || "RON");
  const price = Number.isFinite(numericPrice) && numericPrice > 0 ? String(numericPrice) + " " + currency : findPrice(block);

  if (!title || !url || !price) {
    return null;
  }

  return {
    title,
    price,
    currency,
    location: "",
    postedAt: "",
    condition: productCondition(title) === "used" ? "Recondiționat / folosit" : "Nou",
    sellerType: "Retailer / marketplace",
    url,
    imageUrl: toAbsoluteUrl(block.match(/<img\b[^>]+src=["']([^"']+)["']/i)?.[1] || "", origin)
  };
}

function parseEmagBlocks(html, origin, limit) {
  return splitClassBlocks(html, "card-v2")
    .map((block) => parseEmagProductBlock(block, origin))
    .filter(Boolean)
    .slice(0, limit);
}

function parseEvomagProducts(html, origin, limit) {
  // Search pages include navigation promotions before the actual result list.
  // Never let those unrelated offers consume the result limit or supply prices.
  const pageRanges = elementRanges(html);
  const results = pageRanges.find(range =>
    (range.open.match(/class=["']([^"']*)/i)?.[1] || "").split(/\s+/).includes("produse_liste_filter"));
  if (results) html = html.slice(results.start, results.end);
  else if (/class=["'][^"']*\bindex-category-menu\b/i.test(html)) return [];
  const matches = [...html.matchAll(/<a\b[^>]*href=["']([^"']+\.html)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  const items = [];
  const seen = new Set();
  const ranges = elementRanges(html);

  for (const match of matches) {
    if (items.length >= limit) break;
    const url = toAbsoluteUrl(match[1], origin);
    if (!url || seen.has(url) || !isLikelyProductUrl(url, origin)) continue;

    const block = cardForAnchor(html, match, matches, ranges);
    const title =
      normalizeTitle(match[0].match(/\btitle=["']([^"']+)["']/i)?.[1] || "") ||
      normalizeTitle(match[2].match(/\balt=["']([^"']+)["']/i)?.[1] || "") ||
      normalizeTitle(match[2]);
    const price = findPrice(block);

    if (!title || title.length < 8 || !price) continue;

    seen.add(url);
    items.push({
      title,
      price,
      currency: /\b(?:lei|ron)\b/i.test(price) ? "RON" : /€|eur/i.test(price) ? "EUR" : "",
      location: "",
      postedAt: "",
      condition: productCondition(title) === "used" ? "Recondiționat / folosit" : "Nou",
      sellerType: "Retailer",
      url,
      imageUrl: toAbsoluteUrl(extractImageCandidate(block), origin)
    });
  }

  return items;
}

export function parseEmagHtml(html, limit, { origin }) {
  const items = dedupeItems(parseEmagBlocks(html, origin, limit)).slice(0, limit);
  return {
    items,
    totalResults: null,
    rawItemCount: items.length,
    hasNextPage: null
  };
}

export function parseEvomagHtml(html, limit, { origin }) {
  // The retailer sometimes explicitly reports zero results even for common
  // terms. Never fill these pages from the menu, promotions or footer.
  if (/<div\b[^>]*class=["']noResults["'][^>]*>\s*CRITERIILE DE FILTRARE SELECTATE DE DUMNEAVOASTRA NU AU RETURNAT NICI UN REZULTAT!\s*<\/div>\s*<div\b[^>]*class=["']product_grid\b[^>]*>\s*<\/div>/i.test(html)) {
    return { items: [], totalResults: 0, rawItemCount: 0, hasNextPage: false };
  }
  // Structured prices are indexed by product URL. Confirm each card's own
  // stock because evoMAG keeps sold-out products in the same ItemList.
  const cards = html.split(/<div class="nice_product_item\b/).slice(1);
  const list = cards.length && parseJsonLdScripts(html).find(entry =>
    entry?.["@type"] === "ItemList" && Array.isArray(entry.itemListElement));
  if (list) {
    const prices = new Map();
    for (const entry of list.itemListElement) {
      const item = normalizeJsonLdProduct(entry, origin);
      if (item?.currency === "RON" && item.url.startsWith(origin + "/") &&
          item.url === entry?.item?.offers?.url) prices.set(item.url, item);
    }
    const items = [];
    for (const card of cards) {
      if (items.length >= limit) break;
      const path = card.match(/href="(\/[^"]+\.html)"/)?.[1];
      const item = prices.get(origin + path);
      if (!item) continue;
      const stock = stripTags(card.match(/class="npi_stock">([\s\S]*?)<\/div>/)?.[1] || "");
      if (!/^in stoc (?:magazin|depozit|furnizor)$/i.test(stock)) continue;
      prices.delete(item.url);
      items.push({ ...item, sellerType: "Retailer", availability: "in_stock",
        imageUrl: toAbsoluteUrl(extractImageCandidate(card), origin) });
    }
    return { items, rawItemCount: cards.length, hasNextPage: null, totalResults: null };
  }
  const items = dedupeItems(parseEvomagProducts(html, origin, limit)).slice(0, limit);
  return {
    items,
    totalResults: null,
    rawItemCount: items.length,
    hasNextPage: null
  };
}

export function parseAltexSearchJson(raw, limit, { origin = "https://altex.ro", query = "", sellerName = "Altex" } = {}) {
  const products = Array.isArray(raw?.products) ? raw.products : [];
  const items = products.flatMap((product) => {
    const title = cleanText(product?.name || "");
    if (product?.stock_status === 0 || product?.status === 0 || product?.preorder_status === 1) return [];
    const sku = cleanText(product?.sku || "");
    const slug = cleanText(product?.url_key || "");
    const numericPrice = Number(product?.price);
    if (!title || !sku || !slug || !Number.isFinite(numericPrice) || numericPrice <= 0) return [];

    return [{
      title,
      price: `${numericPrice} RON`,
      currency: "RON",
      location: "",
      postedAt: "",
      condition: "Nou",
      sellerType: cleanText(product.price_seller_name || sellerName),
      ...(product.stock_status === 1 ? { availability: "in_stock" } : {}),
      url: toAbsoluteUrl(`/${slug}/cpd/${encodeURIComponent(sku)}/`, origin),
      imageUrl: toAbsoluteUrl(product.thumbnail || product.small_image || product.image || "", origin)
    }];
  });

  const dedupedItems = dedupeItems(items);
  const modelVariants = new Set(["pro", "max", "ultra", "plus", "mini", "fe", "lite", "fold", "flip"]);
  const requiredVariants = String(query).toLowerCase().split(/[^a-z0-9]+/).filter((token) => modelVariants.has(token));
  const relevantItems = dedupedItems.filter((item) => {
    const titleTokens = new Set(item.title.toLowerCase().split(/[^a-z0-9]+/));
    return samePhoneEdition(query, item.title) && requiredVariants.every((token) => titleTokens.has(token));
  }).slice(0, limit);
  return {
    items: relevantItems,
    totalResults: Number.isFinite(Number(raw?.meta?.items)) ? Number(raw.meta.items) : null,
    rawItemCount: dedupedItems.length,
    hasNextPage: Number(raw?.meta?.page || 1) < Number(raw?.meta?.total_pages || 1)
  };
}

function dedupeItems(items) {
  const seen = new Set();
  const output = [];

  for (const item of items) {
    const key = item.url || `${item.title}::${item.price}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(item);
  }

  return output;
}

// ShopMania uses script-driven merchant redirects. Link the visible result
// card by its real DOM id instead of constructing a merchant destination.
export function parseShopManiaHtml(html, limit, { url }) {
  const opening = /<ul\b[^>]*class=["']prod-list\b[^"']*["'][^>]*>/i.exec(html);
  if (!opening) return parseRetailHtml(html, limit, { origin: new URL(url).origin });
  const list = html.slice(opening.index + opening[0].length).split(/<\/ul>/i, 1)[0];
  const items = [];
  const detailCards = [];
  let rawItemCount = 0;
  for (const match of list.matchAll(/<li\b[^>]*\bid=["'](p-\d+)["'][^>]*>([\s\S]*?)<\/li>/gi)) {
    const [, id, card] = match;
    rawItemCount++;
    const title = stripTags(card.match(/<(?:span|a)\b[^>]*class=["']prod-item-name\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:span|a)>/i)?.[1] || "");
    const amount = card.match(/<span\b[^>]*class=["']prod-price["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] || "";
    const price = stripTags(amount.replace(/<\/?sup>/gi, ""));
    const detailUrl = card.match(/<a\b[^>]*class="prod-item-name"[^>]*href="(https:\/\/www\.shopmania\.ro\/[\w-]+\/p-[\w-]+-\d+)"/i)?.[1];
    if (title && detailUrl?.endsWith("-" + id.slice(2)) && card.includes("prod-interval")) {
      detailCards.push({ title, url: detailUrl, sku: id.slice(2) });
      continue;
    }
    const availability = stripTags(card.match(/class=["']prod-item-shipping["'][^>]*>([^<]*)/i)?.[1] || "");
    if (!title || !/^[\d.\s]+(?:,\d{1,2})?\s*(?:ron|lei)$/i.test(price) ||
        !/^[i\u00ee]n stoc\b/i.test(availability.trim())) continue;
    const image = card.match(/<img\b[^>]*\bdata-src=["'](https:\/\/[^"']+)["']/i)?.[1];
    const merchant = card.match(/class=["']prod-item-merchant-link\b[^"']*["'][^>]*\btitle=["']([^"']+)["']/i)?.[1];
    items.push({ title, price, url: new URL("#" + id, url).href,
      imageUrl: cleanText(image), sellerName: cleanText(merchant) });
  }
  return { items: dedupeItems(items).slice(0, limit), detailCards, rawItemCount, totalResults: null, hasNextPage: null };
}

export function shopManiaBenchmark(html, card) {
  for (const data of parseJsonLdScripts(html)) {
    const product = data?.product;
    const offers = product?.offers;
    if (product?.["@type"] !== "ProductModel" || String(product.sku) !== card.sku ||
        offers?.["@type"] !== "AggregateOffer" || offers.priceCurrency !== "RON" ||
        !/^https?:\/\/schema\.org\/InStock$/.test(offers.availability) ||
        !Number.isInteger(offers.offerCount) || offers.offerCount < 1 ||
        !Number.isFinite(offers.lowPrice) || offers.lowPrice <= 0 ||
        !product.name || cleanText(product.name) !== card.title) continue;
    return { title: card.title, url: card.url, priceRon: offers.lowPrice, price: offers.lowPrice + " RON",
      currency: "RON", condition: "Nou", availability: "in_stock", isAggregatePrice: true,
      offerCount: offers.offerCount, brand: product.brand?.name,
      imageUrl: /^https:\/\/s\.cdnshm\.com\//.test(product.image) ? product.image : "" };
  }
  return null;
}

export function parseRetailHtml(html, limit, { origin }) {
  const unavailableUrls = new Set(parseJsonLdScripts(html).flatMap(flattenJsonLd).flatMap(entry => {
    const product = entry?.item || entry;
    const offers = Array.isArray(product?.offers) ? product.offers : [product?.offers || product];
    return offers.length && offers.every(offer => /OutOfStock|SoldOut|Discontinued/i.test(String(offer?.availability || product?.availability || "")) || /DamagedCondition/i.test(String(offer?.itemCondition || product?.itemCondition || "")))
      ? [toAbsoluteUrl(product.url || offers[0]?.url || "", origin)] : [];
  }));
  const items = dedupeItems([
    ...parseJsonLdProducts(html, origin, limit),
    ...parseProductListBlocks(html, origin, limit),
    ...parseAnchorProducts(html, origin, limit)
  ]).filter(item => !unavailableUrls.has(item.url)).slice(0, limit);

  return {
    items,
    totalResults: null,
    rawItemCount: items.length,
    hasNextPage: null
  };
}

export function parseF64Html(html, limit, { origin }) {
  const items = dedupeItems(parseJsonLdProducts(html, origin, limit * 2))
    .filter((item) => new URL(item.url).pathname.endsWith("/p"))
    .slice(0, limit);
  return { items, totalResults: null, rawItemCount: items.length, hasNextPage: null };
}


// Shopify search grids also contain unit prices and page-level recommendations.
// Read only the explicit selling price inside a closed product card.
export function parseAnimaxHtml(html, limit = 20) {
  const items = [];
  const seen = new Set();
  const gridOpen = /<div\b[^>]*\sid=["']product-grid["'][^>]*>/i.exec(html);
  let grid = "";
  if (gridOpen) {
    const rest = html.slice(gridOpen.index + gridOpen[0].length);
    let depth = 1;
    for (const tag of rest.matchAll(/<\/?div\b[^>]*>/gi)) {
      depth += tag[0].startsWith("</") ? -1 : 1;
      if (!depth) { grid = rest.slice(0, tag.index); break; }
    }
  }
  for (const match of grid.matchAll(/<product-card\b[^>]*>([\s\S]*?)<\/product-card>/gi)) {
    if (items.length >= limit) break;
    const block = match[1];
    if (/<product-card\b/i.test(block)) continue;
    const titleSection = block.split(/class=["']title-price-wrap["']/i)[1];
    const anchor = titleSection?.match(/<a\b[^>]*\bhref=["'](\/products\/[\w-]+)(?:[?#][^"']*)?["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor || seen.has(anchor[1])) continue;
    const title = stripTags(anchor[2]);
    const priceText = titleSection.match(/<span\b[^>]*class=["'][^"']*\bprice-item--sale\b[^"']*["'][^>]*>\s*(?:<span\b[^>]*>\s*)?([\d., ]+\s*(?:lei|RON))\s*<\/span>/i)?.[1];
    if (!title || !priceText || !/[1-9]/.test(priceText)) continue;
    const image = block.match(/<img\b[^>]*\ssrc=["']((?:https:)?\/\/(?:animax\.ro|cdn\.shopify\.com)\/[^"']+)["']/i)?.[1];
    items.push({ title, price: cleanText(priceText), currency: "RON", condition: "Nou", sellerType: "Retailer",
      url: "https://animax.ro" + anchor[1], imageUrl: toAbsoluteUrl(image, "https://animax.ro") });
    seen.add(anchor[1]);
  }
  return { items, rawItemCount: items.length, totalResults: null, hasNextPage: null };
}

export function parsePcHouseHtml(html, limit = 30) {
  const items = [];
  const seen = new Set();
  for (const card of html.split('<li class="item product product-item">').slice(1)) {
    if (items.length >= limit) break;
    const block = card.split("</li>", 1)[0];
    const link = block.match(/<a class="product-item-link" href="(https:\/\/www\.pchouse\.ro\/[\w-]+\.html)">([^<]+)<\/a>/i);
    const price = Number(block.match(/data-price-amount="(\d+(?:\.\d+)?)" data-price-type="finalPrice"/)?.[1]);
    if (!link || seen.has(link[1]) || !(price > 0) || !/\brefurbished\b/i.test(link[2])) continue;
    const imageUrl = block.match(/<img class="product-image-photo\s*" src="(https:\/\/www\.pchouse\.ro\/media\/[^"]+)"/)?.[1];
    items.push({ title: stripTags(link[2]), url: link[1], imageUrl, price: price.toFixed(2).replace(".", ",") + " lei",
      currency: "RON", condition: "Recondiționat", sellerType: "Retailer" });
    seen.add(link[1]);
  }
  return { items, rawItemCount: items.length };
}
