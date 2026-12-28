function searchTerm(value) {
  const term = String(value).trim();
  if (!term || term === "." || term === "..") throw new Error("Missing search term");
  return encodeURIComponent(term);
}

export const searchUrls = {
  "miculmester.ro": query => "https://www.miculmester.ro/cautare/" + searchTerm(query),
  "ambient.ro": query => "https://www.ambient.ro/search/1/cuvant," + searchTerm(query),
  "pravaliacucarti.ro": query => "https://pravaliacucarti.ro/magazin?q=" + searchTerm(query)
};

function clean(value) {
  return (value || "").replace(/&quot;/gi, '"').replace(/&amp;/gi, "&")
    .replace(/&#(?:39|x27);/gi, "'").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function readCards(cards, limit, parse) {
  const items = [];
  const seen = new Set();
  let rawItemCount = 0;
  for (const card of cards) {
    if (items.length >= limit) break;
    rawItemCount++;
    const item = parse(card);
    if (!item?.url || !item.title || seen.has(item.url) || !/[1-9]/.test(item.price || "")) continue;
    items.push({ ...item, currency: "RON", sellerType: "Retailer", condition: "Nou" });
    seen.add(item.url);
  }
  return { items, rawItemCount, totalResults: null, hasNextPage: null };
}

function* articles(html) {
  for (const card of html.split(/<article\b/i).slice(1)) {
    const end = card.indexOf("</article>");
    if (end > 0) yield card.slice(0, end);
  }
}

function miculMester(html, limit = 30) {
  return readCards(articles(html), limit, card => {
    if (!/În stoc/i.test(card) || !card.includes("mmCardAdd(")) return;
    const link = card.match(/<a href="(https:\/\/www\.miculmester\.ro\/[\w%-]+)"[^>]*line-clamp-2[^>]*>([^<]+)/);
    if (!link) return;
    return {
      title: clean(link[2]), url: link[1], availability: "in_stock",
      price: clean(card.match(/<span class="font-display font-extrabold[^"]*">([\d., ]+ Lei)<\/span>/i)?.[1]),
      imageUrl: card.match(/<img src="(https:\/\/www\.miculmester\.ro\/image\/[^"]+)"/)?.[1]
    };
  });
}

function ambient(html, limit = 30) {
  return readCards(html.split('<div class="row mx-0 prod-item">').slice(1), limit, card => {
    const link = card.match(/<a class="prod-item-link" href="(https:\/\/www\.ambient\.ro\/[\w%-]+)" title="([^"]+)"/);
    const amount = card.match(/<p class="prod-item-price[^"]*">\s*(?:<strong>)?([\d., ]+ Lei)(?:<\/strong>)?<span>\/([^<]{1,14})<\/span>/i);
    if (!link || !amount) return;
    // Ambient displays prices per unit, with ordering subject to a quote.
    const unit = clean(amount[2]);
    return {
      title: clean(link[2]) + " · preț pe " + unit + " (cerere ofertă)",
      priceUnit: unit, price: clean(amount[1]), url: link[1], availability: "unknown",
      imageUrl: card.match(/<img src="(https:\/\/www\.ambient\.ro\/cdn\/[^"]+)"/)?.[1]
    };
  });
}

function pravaliaCuCarti(html, limit = 30) {
  return readCards(articles(html), limit, card => {
    if (!card.includes('data-stock="in_stock"')) return;
    return {
      title: clean(card.match(/data-analytics-item-name="([^"]+)"/)?.[1]),
      url: card.match(/href="(https:\/\/pravaliacucarti\.ro\/produs\/[^"?#]+)"/)?.[1],
      availability: "in_stock",
      price: clean(card.match(/<strong class="bd-price">([\d., ]+ lei)<\/strong>/i)?.[1]),
      imageUrl: card.match(/<img src="(https:\/\/pravaliacucarti\.ro\/storage\/products\/[^"]+)"/)?.[1]
    };
  });
}

export const parsers = {
  "miculmester.ro": miculMester,
  "ambient.ro": ambient,
  "pravaliacucarti.ro": pravaliaCuCarti
};
