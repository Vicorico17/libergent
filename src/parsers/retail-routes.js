// The Zeedo corporate search indexes articles. Its linked store, like Dormeo,
// renders real products in category pages. Keep the buyer query for local filtering.
const categories = {
  "dormeo.ro": [
    [/\btopper/, "toppere"], [/\bpern(?:a|e)/, "perne"], [/\bpilot[ae]/, "pilote"],
    [/\blenjer/, "lenjerii"], [/\bsalte/, "saltele"], [/\bpat(?:uri)?\b/, "paturi"]
  ],
  "zeedo.ro": [
    [/\bmicrofon.*wireless/, "microfoane-wireless_863"],
    [/\bmicrofon.*(?:live|voce)/, "microfoane-de-voce-si-live_870"],
    [/\bmicrofon/, "microfoane-de-studio_246"],
    [/\bchitar.*(?:bass|bas)\b/, "chitare-bass_1231"],
    [/\bchitar.*acustic/, "chitare-acustice_427"],
    [/\bchitar.*clasic/, "chitare-clasice_428"],
    [/\b(?:chitar|fender|gibson)/, "chitare-electrice_1230"],
    [/\b(?:pian|yamaha\s+p[- ]?\d)/, "piane-digitale_487"],
    [/\bsintetizator/, "sintetizatoare_1960"],
    [/\bclape midi/, "clape-midi_1216"],
    [/\binterfat[ae] audio/, "interfete-audio_890"],
    [/\bbox[ae] activ/, "boxe-active_196"]
  ]
};

function category(domain, query) {
  const term = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return categories[domain]?.find(([pattern]) => pattern.test(term))?.[1];
}

export function supportsRetailRoute(domain, query) {
  return !Object.hasOwn(categories, domain) || Boolean(category(domain, query));
}

export const searchUrls = {
  "esteto.ro": query => "https://www.esteto.ro/cauta/" + encodeURIComponent(query.trim().toLowerCase().replace(/\s+/g, "_").replace(/^\.+$/, "")),
  "dormeo.ro": query => "https://www.dormeo.ro/" + (category("dormeo.ro", query) || "saltele"),
  "zeedo.ro": query => "https://www.zeedoshop.ro/categorie_" + (category("zeedo.ro", query) || "chitare-electrice_1230")
};

function clean(value = "") {
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}

function collect(cards, limit, parse) {
  const items = [];
  const seen = new Set();
  let rawItemCount = 0;
  for (const card of cards) {
    if (items.length >= limit) break;
    rawItemCount++;
    const item = parse(card);
    if (!item?.title || seen.has(item.url) || !(item.priceRon > 0) || !Number.isFinite(item.priceRon)) continue;
    seen.add(item.url);
    items.push({ ...item, price: item.priceRon.toFixed(2).replace(".", ",") + " lei",
      condition: "Nou", currency: "RON", sellerType: "Retailer", sourceType: "retailer" });
  }
  return { items, rawItemCount, totalResults: null, hasNextPage: false };
}

function esteto(html, limit = 30) {
  const origin = "https://www.esteto.ro";
  return collect(html.split('<div class="listaprod"').slice(1), limit, block => {
    const card = block.split('class="btn_cos"', 2);
    if (!card[1] || !/^.*?Adauga in cos<\/a>/is.test(card[1].slice(0, 480))) return;
    const link = card[0].match(/<a\b[^>]*href="(\/produse-(\d+)-[\w-]+)" title="([^"]+)"/);
    const price = card[0].match(/>Pret(?: redus)?:\s*(\d+(?:[.,]\d{1,2})?) Lei<\/p>/i);
    if (!link || !price || /\b(?:tester|mostra|esantion|stoc epuizat)\b/i.test(link[3])) return;
    const image = card[0].match(/<img src="(\/static\/images\/produse\/(\d+)\/[\w./-]+)"/);
    return { title: clean(link[3]), url: origin + link[1], priceRon: Number(price[1].replace(",", ".")),
      imageUrl: image?.[2] === link[2] ? origin + image[1] : "", availability: "unknown" };
  });
}

function dormeo(html, limit = 30) {
  return collect(html.split('<article class="product-card-ssr"').slice(1), limit, block => {
    const card = block.split("</article>", 1)[0];
    if (!/^[^>]*data-stock-status="IN_STOCK"/.test(card)) return;
    const path = card.match(/<a href="(\/[\w-]+)" class="product-card-ssr__link"/)?.[1];
    const title = card.match(/<h3 class="product-card-ssr__name">([^<]+)<\/h3>/)?.[1];
    const price = card.match(/<span class="product-card-ssr__price">(\d+(?:\.\d{1,2})?) LEI<\/span>/i)?.[1];
    if (!path || !title || !price) return;
    return { title: clean(title), url: "https://www.dormeo.ro" + path, priceRon: Number(price),
      imageUrl: card.match(/<img src="(https:\/\/cdn\.smmage2\.com\/media\/[^"]+)"/)?.[1],
      sku: card.match(/data-sku="([\w-]+)"/)?.[1], availability: "in_stock" };
  });
}

function zeedo(html, limit = 30) {
  return collect(html.split('<div class="product-container" itemscope>').slice(1), limit, block => {
    const card = block.split("<!-- .product-container>", 1)[0];
    const link = card.match(/<a class="product-name" href="(https:\/\/www\.zeedoshop\.ro\/produs_[\w-]+_\d+_\d+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link || !/>\s*IN STOC\s*<\/span>/i.test(card) || /resigilat/i.test(link[0])) return;
    const price = card.match(/<span\s+class="price product-price\s*"[^>]*>\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d\d))? Lei\s*<\/span>/i);
    if (!price) return;
    return { title: clean(link[2]), url: link[1], priceRon: Number(price[1].replace(/,/g, "") + "." + (price[2] || "00")),
      imageUrl: card.match(/<img\b[^>]*src="(https:\/\/www\.zeedoshop\.ro\/\d+-home_default\/[\w.-]+)"/)?.[1],
      availability: "in_stock" };
  });
}

export const parsers = { "esteto.ro": esteto, "dormeo.ro": dormeo, "zeedo.ro": zeedo };
