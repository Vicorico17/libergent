// IKEA's public Romanian category pages include cards without JavaScript.
// Search.js still checks every card against the original query.
const categories = [
  [/\b(?:canapea extensibila|canapele extensibile|friheten)\b/, "canapele-extensibile-10663"],
  [/\b(?:canapea|canapele)\b/, "canapele-fu003"],
  [/\b(?:noptiera|noptiere)\b/, "noptiere-20656"],
  [/\b(?:pat|paturi)\b.*\bdepozitare\b/, "paturi-cu-spatiu-de-depozitare-25205"],
  [/\b(?:pat|paturi)\b/, "paturi-matrimoniale-16284"],
  [/\b(?:saltea|saltele)\b/, "saltele-bm002"],
  [/\b(?:masa extensibila|mese extensibile)\b/, "mese-extensibile-21829"],
  [/\b(?:comoda|comode)\s+tv\b/, "comode-tv-10810"],
  [/\b(?:comoda|comode)\b/, "comode-cu-sertare-10451"],
  [/\b(?:biblioteca|biblioteci)\b/, "biblioteci-10382"],
  [/\b(?:scaun|scaune)\b.*\bbirou\b/, "scaune-de-birou-20652"],
  [/\b(?:birou|birouri)\b.*\bgaming\b/, "birouri-pentru-gaming-47070"],
  [/\b(?:birou|birouri)\b/, "birouri-pentru-casa-20651"],
  [/\b(?:dulap|dulapuri)\b/, "dulapuri-de-haine-19053"],
  [/\b(?:covor|covoare)\b/, "covoare-10653"],
  [/\b(?:perdea|perdele)\b/, "perdele-700221"]
];

export function ikeaSearchUrl(query) {
  const text = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const match = categories.find(([pattern]) => pattern.test(text));
  return match ? "https://www.ikea.com/ro/ro/cat/" + match[1] + "/"
    : "https://www.ikea.com/ro/ro/search/?q=" + encodeURIComponent(query.trim());
}

function decode(value = "") {
  return String(value).replace(/&quot;/gi, '"').replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function attribute(tag = "", name) {
  return decode(tag.match(new RegExp(`\\b${name}=(["'])(.*?)\\1`, "i"))?.[2] || "");
}

export function parseIkeaHtml(html, limit) {
  const cards = [...html.matchAll(/<div\b(?=[^>]*\bdata-testid=["']plp-product-card["'])[^>]*>/gi)];
  const items = [];
  const seen = new Set();
  for (let index = 0; index < cards.length && items.length < limit; index += 1) {
    const card = html.slice(cards[index].index, cards[index + 1]?.index ?? html.length);
    const root = cards[index][0];
    const price = Number(attribute(root, "data-price"));
    const currency = attribute(root, "data-currency") || "RON";
    const imageLink = card.match(/<a\b(?=[^>]*\bclass=["'][^"']*\bplp-product__image-link\b)[^>]*>/i)?.[0] || "";
    const titleLink = card.match(/<a\b(?=[^>]*\bclass=["'][^"']*\bplp-price-module__product-link\b)[^>]*>/i)?.[0] || "";
    const image = card.slice(card.indexOf(imageLink) + imageLink.length).match(/^\s*<img\b[^>]*>/i)?.[0] || "";
    const url = attribute(imageLink, "href");
    const title = attribute(titleLink, "aria-label") || attribute(image, "alt");
    if (currency !== "RON" || !url.startsWith("https://www.ikea.com/ro/ro/p/") || !title || !Number.isFinite(price) || price <= 0 || seen.has(url)) continue;
    seen.add(url);
    items.push({ title, price: `${price} ${currency}`, currency, location: "", postedAt: "",
      availability: "unknown", condition: "Nou", sellerType: "IKEA", url, imageUrl: attribute(image, "src") });
  }
  return { items, totalResults: null, rawItemCount: cards.length, hasNextPage: null };
}
