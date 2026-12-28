import { csvRows, xmlRows, key } from "./feeds/readers.js";
import { productCondition } from "./product-condition.js";

export const FEED_PROVIDERS = ["generic", "2performant", "profitshare", "awin", "admitad"];
export const MAX_FEED_BYTES = 16 * 1024 * 1024;
const MAX_ROWS = 50000;

const tracking = {
  "2performant": ["event.2performant.com", "event.2performant.ro"],
  profitshare: ["profitshare.ro", "l.profitshare.ro"],
  awin: ["www.awin1.com", "awin1.com"],
  admitad: ["ad.admitad.com", "admitad.com"],
  generic: []
};
const networks = new Set(Object.values(tracking).flat());
const clean = value => String(value ?? "").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
  .replace(/\s+/g, " ").trim();
const short = value => clean(value).slice(0, 180);

function publicUrl(input) {
  if (!input || input.length > 4096 || /[\s\\\u0000-\u001f\u007f]/.test(input)) return null;
  try {
    const url = new URL(input.startsWith("//") ? "https:" + input : input);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    const host = url.hostname;
    if (host.length > 253 || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$/.test(host)
      || host.split(".").some(part => part.length > 63 || /^-|-$/.test(part))
      || /\.(?:localhost|local|internal|lan|home|invalid|onion|arpa)$/.test(host)) return null;
    return url;
  } catch {
    return null;
  }
}

export function normalizeMerchantDomain(value) {
  const raw = String(value || "").trim();
  const url = publicUrl(/^https:\/\//i.test(raw) ? raw : "https://" + raw);
  if (!url || url.pathname !== "/" || url.search || url.hash) return "";
  return url.hostname.replace(/^www\./, "");
}

// Reject ranges, monthly rates, negative amounts, malformed grouping and
// foreign currencies rather than silently treating their first number as lei.
function money(value) {
  const str = clean(value).replace(/^(?:RON|LEI|LEU)\s*|\s*(?:RON|LEI|LEU)$/gi, "");
  if (!str || str.length > 26) return null;
  if (!/^(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,2})?$/.test(str)
    && !/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(str)
    && !/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(str)) return null;
  const normalized = str.replace(/([.,])(\d{1,2})$/, ":$2").replace(/[ ,.]/g, "").replace(":", ".");
  const number = Number(normalized);
  return Number.isFinite(number) && number <= 100000000 ? number : null;
}

function gtin(value) {
  const digits = clean(value).replace(/[ -]/g, "");
  if (!/^(?:\d{8}|\d{12,14})$/.test(digits) || /^0+$/.test(digits)) return "";
  const checksum = [...digits].reverse().reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0);
  return checksum % 10 === 0 ? digits : "";
}

function conditionOf(raw, title) {
  const combined = clean(raw + " " + title).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(?:resigilat\w*|open[ -]?box)\b/i.test(combined)) return "Resigilat";
  if (/\b(?:refurbished|refurbishedcondition|reconditionat\w*|renewed)\b/i.test(combined)) return "Recondiționat";
  if (productCondition(combined) === "used") return "Folosit";
  return productCondition(raw) === "new" ? "Nou" : "";
}

function offer(row, { provider, merchant, fetchedAt }) {
  if (!row) return null;
  const title = clean(row.producttitle || row.productname || row.title || row.name || row.numeprodus || row.denumire || row.nume);
  if (title.length < 2 || title.length > 512 || /[<>]/.test(title)) return null;
  const link = publicUrl(row.producturl || row.merchantdeeplink || row.productlink || row.linkprodus || row.urlprodus || row.link || row.url);
  if (!link || networks.has(link.hostname) || (link.pathname === "/" && !link.search)) return null;
  const domain = merchant || (row.merchanturl ? normalizeMerchantDomain(row.merchanturl) : link.hostname.replace(/^www\./, ""));
  if (!domain || networks.has(domain)) return null;
  if (link.hostname !== domain && !link.hostname.endsWith("." + domain)) return null;
  const currency = row.currency || row.currencyid || row.currencycode || row.moneda;
  if (currency && !/^(?:ron|lei|leu)$/i.test(currency)) return null;
  const regular = row.searchprice || row.pretcutva || row.pricewithvat || row.price || row.productprice || row.pret;
  const sale = row.saleprice || row.discountedprice || row.finalprice || row.pretredus || row.pretcudiscountcutva || row.discountedpricewithvat;
  const priceRon = money(sale || regular);
  if (!priceRon || (sale && money(regular) && priceRon > money(regular))) return null;
  const inactive = value => /^(?:0|false|off|disabled|inactive|inactiv|no|nu|deleted|unavailable|outofstock|stocepuizat|soldout|preorder|discontinued)$/.test(key(value || ""));
  if ([row.active, row.isactive, row.status].some(inactive)) return null;
  const stock = row.availability || row.disponibilitate || row.instock || row.available || row.stockstatus || row.stock || row.stoc;
  const stocked = stock && (/^(?:instock|instoc|disponibil|available|availableinstock|yes|da|true|stock|https?schemaorginstock)$/.test(key(stock))
    || (/^\d+$/.test(stock) && Number(stock) > 0));
  if ((stock && !stocked) || [row.availability, row.disponibilitate, row.instock, row.available, row.stockstatus, row.stock, row.stoc].some(inactive)) return null;
  const affiliate = publicUrl(row.marketerlink || row.affiliatelink || row.affiliateurl || row.awdeeplink || row.affcode);
  const image = (row.imageurl || row.imageurls || row.imagelink || row.merchantimageurl || row.picture || row.imagineprodus || row.imagine || row.image || "")
    .split(/[|;\s]|,(?=https?:)/, 1)[0];
  const shipping = row.shippingron || row.shippingprice || row.shippingcost || row.deliverycost || row.costlivrare || row.shipping;
  const free = /^(?:1|true|yes|da)$/i.test(row.freeshipping || row.livraregratuita);
  const shippingRon = money(shipping) ?? (free ? 0 : null);
  const variant = row.variant || [row.color || row.colour || row.culoare, row.size || row.marime, row.storage].filter(Boolean).join(" ");
  return {
    site: domain, merchant: domain, sourceType: "retailer", sellerType: "Retailer", provider, fetchedAt,
    title, url: link.href, imageUrl: publicUrl(image)?.href || "",
    affiliateUrl: affiliate && tracking[provider].includes(affiliate.hostname) ? affiliate.href : "",
    currency: "RON", priceRon, numericPrice: priceRon, price: priceRon.toFixed(2) + " RON", shippingRon,
    availability: stocked ? "in_stock" : "unknown", condition: conditionOf(row.condition || row.stare || "", title),
    gtin: gtin(row.gtin || row.ean || row.ean13 || row.barcode || row.upc),
    mpn: short(row.mpn || row.manufacturerpartnumber || row.vendorcode),
    sku: short(row.sku || row.merchantproductid || row.productid || row.codprodus || row.id),
    brand: short(row.brand || row.brandname || row.vendor || row.manufacturer || row.producator),
    model: short(row.model || row.modelnumber), variant: short(variant), warranty: short(row.warranty || row.garantie)
  };
}

function identity(item) {
  const url = new URL(item.url);
  for (const name of [...url.searchParams.keys()]) {
    if (/^(?:utm_.+|gclid|fbclid|msclkid)$/i.test(name)) url.searchParams.delete(name);
  }
  url.searchParams.sort();
  return JSON.stringify([item.merchant, item.gtin || item.sku || url.href, item.variant, item.condition]);
}

/** Parse a single already-authorized feed. No I/O and no credential handling. */
export function parseProductFeed(text, options = {}) {
  if (typeof text !== "string" || !text.trim() || text.includes("\0")) throw new Error("Expected UTF-8 product feed text");
  if (text.length > MAX_FEED_BYTES || new TextEncoder().encode(text).length > MAX_FEED_BYTES)
    throw new Error("Feed exceeds 16 MiB");
  const provider = String(options.provider ?? "generic").toLowerCase();
  if (!FEED_PROVIDERS.includes(provider)) throw new Error("Unsupported feed provider");
  const merchant = normalizeMerchantDomain(options.merchant);
  if (options.merchant && !merchant) throw new Error("Invalid feed merchant domain");
  // For licensed comparison exports, merchant identifies the publisher.
  // Each row must instead point directly to an approved seller.
  let sellers;
  if (options.merchants !== undefined) {
    if (!merchant || !Array.isArray(options.merchants) || !options.merchants.length)
      throw new Error("Missing comparison feed publisher or sellers");
    sellers = new Set(options.merchants.map(normalizeMerchantDomain));
    if (sellers.has("") || sellers.has(merchant) || sellers.size > 500)
      throw new Error("Invalid comparison feed sellers");
  }
  const fetchedAt = new Date(options.fetchedAt ?? Date.now()).toISOString();
  const limit = options.limit ?? MAX_ROWS;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ROWS) throw new Error("Invalid feed row limit");
  const data = text.trimStart();
  let format = String(options.format ?? "auto").toLowerCase();
  if (format === "auto") format = data[0] === "<" ? "xml" : "csv";
  if (!["csv", "xml"].includes(format)) throw new Error("Unsupported feed format");
  const rows = format === "xml" ? xmlRows(data) : csvRows(data, options);
  const offers = new Map();
  let totalRows = 0, rejected = 0, duplicates = 0, truncated = false;
  for (const row of rows) {
    if (totalRows === limit) {
      truncated = true;
      break;
    }
    totalRows++;
    const item = offer(row, { provider, merchant: sellers ? "" : merchant, fetchedAt });
    if (!item) {
      rejected++;
      continue;
    }
    if (sellers) {
      const observed = row.observedat || row.lastchecked || row.updatedat || "";
      const age = Date.parse(fetchedAt) - Date.parse(observed);
      if (!sellers.has(item.site) || item.availability !== "in_stock" ||
          !/^(?:ron|lei)$/i.test(row.currency || row.moneda || row.currencycode || "") ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(observed) ||
          !Number.isFinite(age) || age < 0 || age > 86400000) {
        rejected++;
        continue;
      }
      item.fetchedAt = new Date(observed).toISOString();
      item.comparisonSource = merchant;
    }
    const id = identity(item);
    if (offers.has(id)) {
      duplicates++;
      if (sellers && offers.get(id).fetchedAt > item.fetchedAt) continue;
    }
    offers.set(id, item);
  }
  return { items: [...offers.values()], rejected, duplicates, truncated, totalRows };
}
