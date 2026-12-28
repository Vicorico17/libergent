// Bind each payable price to the product in the same card.
const clean = value => (value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const articles = html => Array.from(html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi), m => m[1]);

export const catalogParsers = {
  "zalando.ro": {
    cards: articles,
    read(card) {
      const header = card.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1] || "";
      return {
        url: card.match(/href="(https:\/\/www\.zalando\.ro\/[\w-]+\.html)"/)?.[1],
        title: clean(header.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]),
        price: clean(header.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1]).match(/^[\d.,]+ lei$/i)?.[0],
        imageUrl: clean(card.match(/src="(https:\/\/img\d+\.ztat\.net\/[^"]+)"/)?.[1])
      };
    }
  },
  "itgalaxy.ro": {
    cards: html => html.split(/<form\b[^>]*id="add_main_product_\d+"[^>]*>/).slice(1).map(s => s.split("</form>", 1)[0]),
    read(card) {
      const link = card.match(/<a\b[^>]*href="(https:\/\/www\.itgalaxy\.ro\/[^"?#]+\/)"[^>]*aria-describedby="price-(\d+)"[^>]*>([\s\S]*?)<\/a>/);
      if (!link || !card.includes("instock")) return;
      const price = card.match(/<span id="price-(\d+)"[^>]*>\s*([\d.,]+ lei)\s*<\/span>/i);
      if (price?.[1] !== link[2]) return;
      return { title: clean(link[3]), url: link[1], price: price[2],
        imageUrl: card.match(/<img\b[^>]*\ssrc="(https:\/\/[^"]+)"/)?.[1] };
    }
  },
  "librarie.net": {
    cards: html => html.split('<div class="css_product_grid ').slice(1),
    read(card) {
      const url = card.match(/location\.href='(https:\/\/www\.librarie\.net\/p\/(\d+)\/[^']+)'/);
      const cart = card.match(/<a\b[^>]*data-idc="(\d+)"[^>]*data-title="([^"]+)"[^>]*data-price-value="(\d+(?:\.\d+)?)"[^>]*>/);
      if (!cart || cart[1] !== url?.[2]) return;
      return { url: url[1], title: clean(cart[2]), price: cart[3].replace(".", ",") + " lei",
        imageUrl: cart[0].match(/data-image="(https:\/\/www\.librarie\.net\/[^"]+)"/)?.[1] };
    }
  },
  "interlink.ro": {
    cards: html => html.split('<div class="item product-layout">').slice(1),
    used: true,
    read(card) {
      const link = card.match(/<div class="name"><a href="(https:\/\/www\.interlink\.ro\/[\w-]+-p\d+)"[^>]*>([\s\S]*?)<\/a>/);
      const price = card.match(/<span>([\d.]+)<sup>(\d\d)<\/sup> Lei<\/span>/);
      if (!link || !price) return;
      return { url: link[1], title: clean(link[2]), price: price[1] + "," + price[2] + " lei",
        imageUrl: card.match(/src="(https:\/\/img\.it-sale\.ro\/[^"]+)"/)?.[1] };
    }
  },
  "it-sh.ro": {
    cards: articles,
    used: true,
    read(card) {
      const link = card.match(/<a href="(\/magazin\/[\w/-]+\/)"[^>]*>([^<]+)<\/a>/);
      if (!link) return;
      return { url: "https://it-sh.ro" + link[1], title: clean(link[2]),
        price: card.match(/<span class="font-semibold tracking-tight[^"]*">([\d.,]+ lei)<\/span>/)?.[1],
        imageUrl: card.match(/src="(https:\/\/img\.it-sh\.ro\/[^"]+)"/)?.[1] };
    }
  }
};

export function parseCatalog(key, html, limit = 30) {
  const parser = catalogParsers[key];
  const cards = parser.cards(html);
  const items = [];
  const seen = new Set();
  for (const card of cards) {
    if (items.length >= limit) break;
    const item = parser.read(card);
    if (!item?.url || !item.title || !/[1-9]/.test(item.price || "") || seen.has(item.url)) continue;
    const refurbished = /\brefurbished\b/i.test(item.title);
    if (parser.used && !refurbished && !/\bsecond[ -]hand\b/i.test(item.title)) continue;
    seen.add(item.url);
    items.push({ ...item, currency: "RON", sellerType: "Retailer",
      condition: refurbished ? "Recondiționat" : parser.used ? "Folosit" : "Nou" });
  }
  return { items, rawItemCount: cards.length };
}
