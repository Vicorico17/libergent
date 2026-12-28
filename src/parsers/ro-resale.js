// Hope's search screen is rendered client-side. Its public category page
// publishes an ItemList of available phones, filtered locally by search.js.
export const searchUrls = {
  "totalconvert.ro": query => "https://totalconvert.ro/index.php?route=product/search&search=" + encodeURIComponent(query.trim()),
  "hopeamanet.ro": () => "https://www.hopeamanet.ro/shop/categorie/telefoane"
};

function clean(value = "") {
  return value.replace(/&quot;/gi, '"').replace(/&amp;/gi, "&")
    .replace(/&#39;/gi, "'").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function readCards(cards, limit) {
  const items = [];
  const seen = new Set();
  let rawItemCount = 0;
  for (const card of cards) {
    if (items.length >= limit) break;
    rawItemCount++;
    if (!card || !card.title || !card.url || !(card.priceRon > 0) || !Number.isFinite(card.priceRon) || seen.has(card.url)) continue;
    // Both stores can also list sealed inventory. A used-only lane must not
    // silently relabel those offers, or broken stock, as ordinary used devices.
    if (/\b(?:nou[ăa]?|sigilat[ăa]?|defect\w*|spart\w*|piese|bloc[aă]t\w*)\b/i.test(card.title.replace(/\bca nou\b/gi, ""))) continue;
    seen.add(card.url);
    items.push({ ...card, price: card.priceRon.toFixed(2).replace(".", ",") + " lei",
      currency: "RON", sourceType: "retailer", sellerType: "Retailer", condition: "Folosit", availability: "in_stock" });
  }
  return { items, rawItemCount, totalResults: null, hasNextPage: null };
}

function* totalConvert(html) {
  for (const block of html.split('<div class="product-box"').slice(1)) {
    const card = block.split('<div class="add-to-cart">', 2);
    if (!card[1]?.match(/<button[^>]*onclick="cart\.add\(\d+\)"/)) continue;
    const link = card[0].match(/<a href="(https:\/\/totalconvert\.ro\/[\w-]+-\d+)"[^>]*class="title"/);
    const price = card[0].match(/class="price-new">\s*<span class="currency-custom-format">([\d.]+(?:,\d{1,2})?)<\/span>\s*Lei/i);
    if (!link || !price) continue;
    const name = card[0].match(/class="device-name">([^<]+)</)?.[1];
    if (!name) continue;
    const specs = card[0].match(/class="device-details">([^<]+)</)?.[1];
    const health = card[0].match(/Baterie:\s*\d{1,3}%/i)?.[0];
    yield {
      title: clean([name, specs, health].filter(Boolean).join(", ")),
      url: link[1], priceRon: Number(price[1].replace(/\./g, "").replace(",", ".")),
      warranty: card[0].match(/Garanție\s+(\d+\s+luni)/i)?.[1] || "",
      imageUrl: card[0].match(/data-src="(https:\/\/totalconvert\.ro\/image\/[^"]+)"/)?.[1] || ""
    };
  }
}

function* hopeAmanet(html) {
  for (const [, body] of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    let graph;
    try { graph = JSON.parse(body)?.["@graph"]; } catch { continue; }
    if (!Array.isArray(graph)) continue;
    for (const page of graph) {
      const list = page?.mainEntity;
      if (page?.["@type"] !== "CollectionPage" || list?.["@type"] !== "ItemList" || !Array.isArray(list.itemListElement)) continue;
      for (const entry of list.itemListElement) {
        const product = entry?.item;
        const offer = product?.offers;
        if (product?.["@type"] !== "Product" || offer?.["@type"] !== "Offer" || offer.priceCurrency !== "RON" ||
            offer.availability !== "https://schema.org/InStock" || typeof product.name !== "string" ||
            !/^https:\/\/(?:www\.)?hopeamanet\.ro\/product\/[\w-]+$/.test(product.url) || offer.url !== product.url) continue;
        yield {
          title: clean(product.name.replace(/^Hope Amanet P\d+\s*[-/]?\s*/i, "")),
          url: product.url, priceRon: Number(offer.price),
          imageUrl: /^https:\/\/[\w.-]+\/[^\s]+$/.test(product.image) ? product.image : ""
        };
      }
    }
  }
}

export const parsers = {
  "totalconvert.ro": (html, limit = 30) => readCards(totalConvert(html), limit),
  "hopeamanet.ro": (html, limit = 30) => readCards(hopeAmanet(html), limit)
};
