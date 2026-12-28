// Author catalogs are server-rendered, unlike the generic search shell.
// Keep ordinary search for queries without a verified author collection.
const authors = [
  [/\b(?:harry potter|j k rowling|jk rowling)\b/, "j-k-rowling"],
  [/\b(?:dune|frank herbert)\b/, "frank-herbert"],
  [/\b(?:jocurile foamei|suzanne collins)\b/, "suzanne-collins"],
  [/\b(?:ferma animalelor|george orwell)\b/, "george-orwell"],
  [/\bstephen king\b/, "stephen-king"]
];

export function bookzoneSearchUrl(query) {
  const text = query.toLowerCase().replace(/[\s.]+/g, " ").trim();
  const match = authors.find(([pattern]) => pattern.test(text));
  return match ? "https://bookzone.ro/autor/" + match[1]
    : "https://bookzone.ro/cautare?term=" + encodeURIComponent(query.trim());
}

function decode(value = "") {
  return String(value).replace(/&quot;/gi, '"').replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function attribute(tag = "", name) {
  return decode(tag.match(new RegExp(`\\b${name}=(["'])(.*?)\\1`, "i"))?.[2] || "");
}

export function parseBookzoneHtml(html, limit, { origin }) {
  const author = decode(html.match(/<h1\b[^>]*class="author__main-title"[^>]*>Carti scrise de ([^<]+)<\/h1>/i)?.[1] || "").trim();
  const cards = [...html.matchAll(/<div\b[^>]*class=["'][^"']*\b(?:cat-content__item|author__main-item)\b[^"']*["'][^>]*>/gi)];
  const items = [];
  const seen = new Set();
  for (let index = 0; index < cards.length && items.length < limit; index += 1) {
    const card = html.slice(cards[index].index, cards[index + 1]?.index ?? html.length);
    if (/title=["'](?:Produs indisponibil|Anunță-mă când apare)["']/i.test(card)) continue;
    const available = /<button\b[^>]*title=["']Adaug[aă] [iî]n co[sș]["']/i.test(card);
    if (cards[index][0].includes("author__main-item") && !available) continue;
    const titleLink = card.match(/<a\b(?=[^>]*\bclass=["'][^"']*\bpi-a(?![\w-]))[^>]*>/i)?.[0] || "";
    const image = card.match(/<img\b(?=[^>]*\bclass=["'][^"']*\bpi-img\b)[^>]*>/i)?.[0] || "";
    const priceText = card.match(/<span\b[^>]*class=["'][^"']*\bpi-price(?![\w-])[^"']*["'][^>]*>([^<]+)<\/span>/i)?.[1] || "";
    const price = Number(priceText.match(/[\d.,]+/)?.[0]?.replace(/,/g, "."));
    const path = attribute(titleLink, "href");
    const url = path.startsWith("/carte/") || path.startsWith("/p/") ? `${origin}${path}` : "";
    const name = attribute(titleLink, "title") || attribute(image, "alt");
    const title = name && author ? name + " – " + author : name;
    if (!url || !title || !Number.isFinite(price) || price <= 0 || seen.has(url)) continue;
    seen.add(url);
    items.push({ title, price: `${price} Lei`, currency: "RON", location: "", postedAt: "",
      availability: available ? "in_stock" : "unknown", condition: "Nou", sellerType: "Bookzone", url, imageUrl: attribute(image, "src") });
  }
  return { items, totalResults: null, rawItemCount: cards.length, hasNextPage: null };
}
