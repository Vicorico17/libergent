// evoMAG publishes model facets even when the text search reports zero hits.
// Retain the query for local capacity, version and colour filtering.
export function evomagSearchUrl(query) {
  const root = "https://www.evomag.ro/";
  const phone = root + "telefoane-tablete-accesorii-telefoane/";
  const q = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ");
  const apple = q.match(/\biphone\s*(\d{2}e?)(?: (pro max|pro|plus|mini))?\b/);
  const samsung = q.match(/\b(?:samsung |galaxy )(?:galaxy )?([as]\d{2})(?: (ultra|fe|edge|plus)|(\+))?(?=\s|$)/);
  if (!/\b(?:husa|folie|incarcator|cablu|carcasa|case|cover|display)\b/.test(q)) {
    if (apple) return phone + "apple/filtru/model:apple+iphone+" + apple[1] +
      (apple[2] ? "+" + apple[2].replace(" ", "+") : "");
    if (samsung) return phone + "samsung/filtru/model:samsung+galaxy+" + samsung[1] +
      (samsung[3] || samsung[2] === "plus" ? "%2b" : samsung[2] ? "+" + samsung[2] : "");
    if (/\biphone\b/.test(q)) return phone + "apple/";
    if (/\b(?:laptop|notebook|thinkpad|ideapad|vivobook|lenovo v\d+)\b/.test(q)) {
      const brand = q.match(/\b(lenovo|asus|dell|gigabyte)\b/)?.[1];
      return root + "portabile-laptopuri-notebook/" + (brand ? brand + "/" : "");
    }
    if (/\bssd\b/.test(q)) return root + "componente-pc-gaming-solid-state-drive-ssd/";
    if (/\b(?:rtx|radeon)\b/.test(q)) return root + "componente-pc-gaming-placi-video/";
  }
  return root + "produse/filtru/cautare:" + encodeURIComponent(query);
}

export function a2tSearchUrl(query) {
  const wireless = /\b(?:wi-?fi|wireless|ezviz)\b/i.test(query);
  return "https://www.a2t.ro/camere-ip" + (wireless ? "-wireless" : "");
}

export function parseA2tHtml(html, limit = 30) {
  const items = [];
  const seen = new Set();
  const cards = html.matchAll(/<li class="product-item\b[^"]*"[^>]*>([\s\S]*?)<\/li>/g);
  let rawItemCount = 0;
  for (const [, card] of cards) {
    rawItemCount++;
    if (items.length >= limit) continue;
    const link = card.match(/<a href="(\/[\w/-]+\.html)" data-testid="productLink" class="product-item-link[^"]*"[^>]*>([^<]+)<\/a>/);
    if (!link || link[1].startsWith("//") || seen.has(link[1])) continue;
    if (!/class="availability cl-success"[^>]*>\s*<div[^>]*>\s*In stoc\s*<\/div>/i.test(card) ||
        !card.includes('data-testid="addToCart"')) continue;
    // The bold price is current, despite the oldPrice wrapper on this storefront.
    const bold = card.match(/class="price weight-700"[^>]*><span[^>]*>\s*([\d. ]+)<span class="comma"[^>]*>,<\/span>\s*<sup[^>]*>\s*(\d{2})<\/sup>\s*Lei/i);
    if (!bold) continue;
    const priceRon = Number(bold[1].replace(/[. ]/g, "") + "." + bold[2]);
    if (!(priceRon > 0) || !Number.isFinite(priceRon)) continue;
    seen.add(link[1]);
    items.push({ title: link[2].trim().replace(/&amp;/g, "&").replace(/&quot;/g, '"'),
      priceRon, price: priceRon.toFixed(2).replace(".", ",") + " lei", currency: "RON",
      condition: "Nou", sellerType: "Retailer", availability: "in_stock",
      url: "https://www.a2t.ro" + link[1],
      imageUrl: card.match(/src="(https:\/\/www\.a2t\.ro\/img\/[^"]+)"/)?.[1] });
  }
  return { items, rawItemCount, hasNextPage: false };
}

// Require the same edition for explicitly identified handset models. A cheaper
// S26 FE or a 16e is not evidence for the standard S26 or iPhone 16 price.
export function samePhoneEdition(query, title) {
  function model(text) {
    const m = text.toLowerCase().replace(/(\d)\+/g, "$1 plus").match(/\b(iphone|galaxy|samsung(?:\s+galaxy)?)\s*([as]?\d{2})(?:\s*(pro\s*max|ultra|plus|mini|pro|fe|edge|e))?\b/);
    return m && [m[1] === "iphone" ? "apple" : "samsung", m[2], (m[3] || "").replace(/\s/g, "")].join("-");
  }
  const requested = model(query || "");
  const offered = model(title);
  return !requested || !offered || requested === offered;
}

export function parseMajorRetailHtml(html, limit = 30, { origin, query = "" }) {
  const items = [];
  const seen = new Set();
  const cards = html.matchAll(/<cx-altex-product-grid-item\b[^>]*>([\s\S]*?)<\/cx-altex-product-grid-item>/g);
  let rawItemCount = 0;
  for (const [, card] of cards) {
    rawItemCount++;
    if (items.length >= limit ||
        !/class="stock-status in-stock">\s*In stoc\s*</i.test(card) ||
        !card.includes('aria-label="Adauga in cos,')) continue;
    const link = card.match(/class="product-card-link" href="(\/ro\/[\w/-]+\/p\/[\w.-]+)"/);
    const title = card.match(/class="product-title">([^<]+)<\/h3>/)?.[1]?.trim()
      .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    if (!link || seen.has(link[1]) || !title || !samePhoneEdition(query, title)) continue;
    const section = card.match(/class="product-price-section" aria-label="Pret produs nou">([\s\S]*?)<\/cx-(?:altex|bricodepot)-product-price>/)?.[1];
    const current = section?.match(/class="current-price">([\s\S]*?)<\/div>/)?.[1];
    const price = current?.replace(/<[^>]*>|&nbsp;|\s/g, "").match(/^(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})lei$/i);
    if (!price) continue;
    const priceRon = Number(price[1].replace(/\./g, "") + "." + price[2]);
    if (!Number.isFinite(priceRon) || priceRon <= 0) continue;
    seen.add(link[1]);
    items.push({ title, priceRon, price: priceRon.toFixed(2).replace(".", ",") + " lei",
      currency: "RON", condition: "Nou", sellerType: "Retailer", availability: "in_stock",
      url: origin + link[1],
      imageUrl: card.match(/src="(https:\/\/media-cdn\.(?:mediagalaxy|bricostore)\.ro\/medias\/[^"]+)"/)?.[1] });
  }
  return { items, rawItemCount, hasNextPage: false };
}
