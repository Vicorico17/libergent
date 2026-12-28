import { productCondition } from "./product-condition.js";

const RETAIL_SOURCE_TYPES = new Set(["price_aggregator", "retailer"]);

function normalized(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Classify the transaction market, not just the website.
 *
 * retail    = business/new inventory or a price benchmark
 * secondary = person-to-person/used inventory
 * mixed     = marketplace source with no reliable seller classification
 */
export function classifyMarketSegment(item = {}) {
  const sourceType = normalized(item.sourceType || "classifieds");
  const sellerType = normalized(item.sellerType);

  if (productCondition(item.condition) === "used") return "secondary";
  if (RETAIL_SOURCE_TYPES.has(sourceType)) return "retail";

  if (sourceType === "retailer_marketplace") {
    if (/persoana|privat|individual|private|user/.test(sellerType)) return "secondary";
    if (/magazin|profesionist|business|retailer|comerci|commerci|company|firma|store/.test(sellerType)) return "retail";
    return "mixed";
  }

  if (sourceType === "classifieds" || sourceType === "marketplace" || sourceType === "automotive") {
    return "secondary";
  }

  return sellerType && /persoana|privat|individual|private|user/.test(sellerType)
    ? "secondary"
    : "mixed";
}

export function isRetailMarket(item) {
  return classifyMarketSegment(item) === "retail";
}

export function isSecondaryMarket(item) {
  return classifyMarketSegment(item) === "secondary";
}

/**
 * Source ownership and product condition are separate: a shop can sell used stock.
 * @param {{sourceType?: string|null, sellerType?: string|null, marketType?: string|null, condition?: string, title?: string}} item
 * @returns {"new" | "used" | "mixed"}
 */
export function classifyOfferKind(item = {}) {
  const text = normalized(`${item.condition || ""} ${item.title || ""}`);
  if (/\b(refurbished|reconditionat\w*|resigilat\w*|renewed|used|utilizat\w*|folosit\w*|second[ -]?hand|ca nou|like new|open[ -]?box|pre[ -]?owned)\b/.test(text)) return "used";
  const market = item.marketType || classifyMarketSegment(item);
  return market === "retail" ? "new" : market === "secondary" ? "used" : "mixed";
}

// Undefined means ordinary product matching applies. Null means this
// category needs stronger evidence and the listing did not provide it.
export function configurationKey(item) {
  const text = normalized(item?.title).replace(/(s\d{2})\+/g, "$1 plus");
  const watch = text.match(/\b(rolex|omega|patek philippe|audemars piguet|breitling|tudor|cartier)\b/);
  if (watch && !/\b(?:geanta|parfum|ochelari|inel|poseta)\b/.test(text)) {
    const withoutPrice = text.replace(/\b\d+\s*(?:ron|lei|eur|euro|usd)\b|\b\d+\s*[€$]/g, "");
    const references = [...withoutPrice.matchAll(/\b(?:[a-z]{0,3}\d{5,6}[a-z]{0,5}|\d{3}(?:\.\d{2}){4}\.\d{3})\b/g)];
    return references.length === 1 ? "watch:" + watch[1] + ":" + references[0][0] : null;
  }
  if (/\b(?:laptop|notebook|macbook|thinkpad|zenbook|elitebook|vivobook|xps)\b/.test(text)) {
    // Conservatively require a full, identical configuration for laptops.
    const ram = /\b(?:\d+\s*gb\s*ram|ram\s*\d+\s*gb)\b/.test(text);
    const storage = /\b(?:\d+\s*[gt]b\s*ssd|ssd\s*\d+\s*[gt]b)\b/.test(text);
    const cpu = /\b(?:m[1-9]|i[3579][ -]?\d{4,5}[a-z]*|ryzen\s*[3579]\s*\d{4}[a-z]*)\b/.test(text);
    return ram && storage && cpu ? "laptop:" + text : null;
  }
  const phones = [...text.matchAll(/\b(iphone|samsung\s+(?:galaxy\s+)?|galaxy\s+|pixel\s*)\s*((?:[sa])?\d{1,2})(?:\s*(pro\s*max|pro\s*xl|pro|plus|mini|max|ultra|fe|edge|e|a))?\b/g)];
  if (phones.length || item?.queryCategory === "phone") {
    if (phones.length !== 1) return null;
    const [, family, model, variant = ""] = phones[0];
    const capacities = new Set([...text.matchAll(/\b(64|128|256|512|1024|2048)\s*gb\b|\b(1|2)\s*tb\b/g)]
      .map(m => Number(m[1]) || Number(m[2]) * 1024));
    if (capacities.size !== 1 || /\b(?:64|128|256|512|1024)\s*[/|,]\s*\d+/.test(text)) return null;
    const brand = family.startsWith("iphone") ? "apple" : family.startsWith("pixel") ? "google" : "samsung";
    return "phone:" + brand + ":" + model + ":" + variant.replace(/\s/g, "") + ":" + [...capacities][0];
  }
  return undefined;
}

export function canCompareRetailOffers(left, right) {
  if (!left?.title || !right?.title) return false;
  const identity = item => {
    const config = configurationKey(item);
    if (config !== undefined) return config;
    const key = normalized(item.title).replace(/\b(nou|noua|new|sigilat|folosit|utilizat|second[ -]?hand)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
    return key.length >= 8 && /\b(?:[a-z]+\d+[a-z0-9]*|\d+[a-z]+[a-z0-9]*)\b/.test(key) ? "title:" + key : null;
  };
  const key = identity(left);
  return Boolean(key && key === identity(right));
}
