// PriceHunter search cards link to a comparison page. They report one
// observed price, not merchant inventory, delivery fees or a checkout price.
export function priceHunterSearchUrl(query) {
  return "https://www.pricehunter.ro/cautare?q=" + encodeURIComponent(query.trim());
}

function text(value = "") {
  return value.replace(/<\/?mark>/gi, "").replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

export function parsePriceHunterHtml(html, limit = 24) {
  const items = [];
  const seen = new Set();
  // The stylesheet hash changes across builds. Bind each field to the
  // same product card and reject ambiguous amounts or broken boundaries.
  const cards = html.split(/<article\b[^>]*\bclass="ph-[a-z0-9]+-product-card"[^>]*>/i).slice(1);
  for (const fragment of cards) {
    if (items.length >= limit) break;
    const end = fragment.indexOf("</article>");
    if (end < 0) continue;
    const card = fragment.slice(0, end);
    if (/\b(?:stoc epuizat|indisponibil|fără stoc|resigilat|recondiționat|refurbished|second[- ]hand)\w*\b/i.test(text(card))) continue;
    const link = card.match(/<div class="ph-[a-z0-9]+-title">\s*<a href="(https:\/\/www\.pricehunter\.ro\/p\/[a-z0-9-]+-(\d+))"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link || seen.has(link[2])) continue;
    const title = text(link[3]).replace(/^review\s+/i, "")
      .replace(/\s+—\s+(?:recenzie|review|caracteristici|specificații|ghidul|merită cumpărat).*/i, "");
    // "-price-old" is a previous monthly maximum, not the current offer.
    const prices = [...card.matchAll(/<span class="ph-[a-z0-9]+-price">([^<]+)<\/span>/gi)];
    if (!title || prices.length !== 1) continue;
    const price = text(prices[0][1]);
    if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{2})? lei$/i.test(price) || !/[1-9]/.test(price)) continue;
    const image = card.match(/<img\b[^>]*\ssrc="(https:\/\/www\.pricehunter\.ro\/media\/products\/(\d+)-[\w-]+\.(?:webp|png|jpe?g))"/i);
    items.push({ url: link[1], title, price, currency: "RON", sourceType: "price_aggregator",
      sellerType: "Agregator", imageUrl: image?.[2] === link[2] ? image[1] : "" });
    seen.add(link[2]);
  }
  return { items, rawItemCount: cards.length, totalResults: null, hasNextPage: null };
}
