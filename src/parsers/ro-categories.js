// Public Romanian catalog pages with client-side search. Only route mapped
// categories, then prioritize exact query tokens before truncating a page.
const paths = {
  "deichmann.com": [
    [/\badidas\b/, "b/adidas-370"], [/\bnike\b/, "b/nike-502"],
    [/\b(?:sneakers|pantofi sport).*femei\b/, "c/femei/sneakers-143"],
    [/\b(?:sneakers|pantofi sport).*barbati\b/, "c/barbati/sneakers-270"]
  ],
  "jdsports.ro": [
    [/\badidas samba\b/, "adidas-samba"], [/\badidas gazelle\b/, "adidas-gazelle"],
    [/\badidas campus\b/, "adidas-campus"], [/\badidas superstar\b/, "adidas-superstar"],
    [/\bnike air force\b/, "nike-air-force-1"], [/\bnike air max\b/, "nike-air-max"],
    [/\bnike dunk\b/, "nike-dunk"], [/\badidas\b/, "branduri/adidas"], [/\bnike\b/, "branduri/nike"]
  ],
  "mezoni.ro": [
    [/\bcanape.*extensibil/, "canapele/extensibile"], [/\bcanape/, "canapele"],
    [/\bnoptier/, "mobilier-dormitor/noptiere"], [/\bscaun.*birou/, "scaune-birou"],
    [/\bscaun/, "scaune"], [/\bmasuta/, "mese"],
    [/\bpat(?:uri)? 160\s*x\s*200/, "paturi/160x200"],
    [/\bpat(?:uri)? 140\s*x\s*200/, "paturi/140x200"],
    [/\bpat(?:uri)? 180\s*x\s*200/, "paturi/180x200"],
    [/\bpat(?:uri)?\b/, "paturi"]
  ],
  "sizeer.ro": [[/\badidas\b/, "branduri/adidas"], [/\bnike\b/, "branduri/nike"]],
  "bebetei.ro": [
    [/\bcarucior.*\b2\s*(?:in|x)\s*1\b/, "transport-bebe/carucioare-landouri-si-sisteme-modulare/carucioare-sisteme-2-in-1/"],
    [/\bcarucior.*\b3\s*(?:in|x)\s*1\b/, "transport-bebe/carucioare-landouri-si-sisteme-modulare/carucioare-sisteme-3-in-1/"],
    [/\bcarucio/, "transport-bebe/carucioare-landouri-si-sisteme-modulare/carucioare-sport/"],
    [/\bscaune? auto\b/, "transport-bebe/scaune-auto-copii/"],
    [/\bscutece\b/, "mama-bebe-si-copil/scutece-si-servetele/scutece-de-schimb/"]
  ],
  "jysk.ro": [
    [/\bcanape.*extensibil/, "sufragerie/canapele-extensibile"],
    [/\bcanape/, "sufragerie/canapele"],
    [/\bpern[ae]\b/, "dormitor/perne"],
    [/\btopper/, "dormitor/saltele/topper"],
    [/\bsalte/, "dormitor/saltele"],
    [/\blenjer/, "dormitor/lenjerii-de-pat"],
    [/\bpat(?:uri)?\b/, "dormitor/paturi"],
    [/\bmasuta.*cafea/, "sufragerie/masute-de-cafea"]
  ]
};

const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function category(domain, query = "") {
  const q = normalize(query);
  return paths[domain].find(([regex]) => regex.test(q))?.[1];
}
export function supportsCategoryRoute(domain, query) {
  return !Object.hasOwn(paths, domain) || Boolean(category(domain, query));
}

export const searchUrls = {
  "ccc.eu": q => "https://ccc.eu/ro/ro/search?searchText=" + encodeURIComponent(q.trim()),
  "deichmann.com": q => "https://www.deichmann.com/ro-ro/" + (category("deichmann.com", q) || ""),
  "jdsports.ro": q => "https://www.jdsports.ro/" + (category("jdsports.ro", q) || ""),
  "mezoni.ro": q => "https://www.mezoni.ro/mobilier-si-saltele/" + (category("mezoni.ro", q) || ""),
  "sizeer.ro": q => "https://sizeer.ro/" + (category("sizeer.ro", q) || "search?query%5Bmenu_item%5D=&query%5Bquerystring%5D=" + encodeURIComponent(q)),
  "jysk.ro": q => "https://jysk.ro/" + (category("jysk.ro", q) || "search?query=" + encodeURIComponent(q)),
  "bebetei.ro": q => "https://comenzi.bebetei.ro/" + (category("bebetei.ro", q) || ""),
  "sportano.ro": q => "https://sportano.ro/catalogsearch/result/?q=" + encodeURIComponent(q.trim()),
  "elefant.ro": q => "https://www.elefant.ro/search?SearchTerm=" + encodeURIComponent(q.trim())
};

function clean(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g," ").trim();
}

function lei(s) {
  if (!s || !/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{2})?\s*(?:lei|ron)$/i.test(s.trim())) return NaN;
  return Number(s.trim().replace(/\s*(?:lei|ron)$/i, "").replace(/\./g, "").replace(",", "."));
}

function parser(extract) {
  return (html, limit = 30, query = "") => {
    const seen = new Set();
    const q = normalize(query);
    const tokens = q.split(/\W+/).filter(Boolean);
    const matches = [];
    for (const item of extract(html)) {
      if (!item.title || seen.has(item.url) || !(item.priceRon > 0) || !Number.isFinite(item.priceRon)) continue;
      seen.add(item.url);
      const title = normalize(item.title);
      const words = new Set(title.split(/\W+/));
      const score = tokens.filter(token => words.has(token)).length;
      // Category and broad-match pages include accessories or other brand
      // lines that would otherwise qualify on a single query token.
      if ((extract === sizeer || extract === jdSports) && score !== tokens.length) continue;
      if ((extract === deichmann || extract === ccc) && tokens.some(t =>
        ["adidas","nike","samba","gazelle","dunk","puma","force"].includes(t) && !words.has(t))) continue;
      if (extract === bebetei) {
        if (/\bscaune? auto\b/.test(q) && !/^scaune? auto\b/.test(title)) continue;
        if (/\bcarucio/.test(q) && !/^carucio/.test(title)) continue;
      }
      if (extract === sportano) {
        if (!words.has("adidas") && tokens.includes("adidas")) continue;
        if (tokens.includes("mtb") && !/\b(?:mtb|de munte)\b/.test(title)) continue;
        if (tokens.includes("running") && !/\b(?:running|alergare)\b/.test(title)) continue;
      }
      matches.push({ score, item: { availability: "unknown", ...item, currency: "RON", condition: "Nou",
        sourceType: "retailer", sellerType: "Retailer", price: item.priceRon.toFixed(2).replace(".", ",") + " lei" } });
    }
    const items = matches.sort((a,b) => b.score-a.score).slice(0,limit).map(m => m.item);
    return { items, rawItemCount: matches.length, hasNextPage: false };
  };
}

function* sportano(html) {
  for (const [, card] of html.matchAll(/<li key="hit-\d+"[^>]*>([\s\S]*?)<\/li>/g)) {
    const link = card.match(/<a href="(https:\/\/sportano\.ro\/p\/(\d+)\/[\w-]+)" class="product-card__name" data-objectid="(\d+)"[^>]*>([^<]+)<\/a>/);
    if (!link || link[2] !== link[3]) continue;
    // Other c-price nodes are suggested retail or require a coupon.
    const priceRon = lei(card.match(/<div class="c-price__current">([^<]+)<\/div>/)?.[1]);
    yield { url: link[1], title: clean(link[4]), priceRon,
      imageUrl: card.match(/<img[^>]* src="(https:\/\/sportano\.ro\/img\/[^"]+)"/)?.[1] };
  }
}

function* bebetei(html) {
  for (const [, card] of html.matchAll(/<article class="product-item\b[^>]*>([\s\S]*?)<\/article>/g)) {
    const link = card.match(/<a class="item-title[^"]*"\s+href="(https:\/\/comenzi\.bebetei\.ro\/[\w/-]+-p(\d+))"[^>]*>([^<]+)<\/a>/);
    const cart = card.match(/<button class="[^"]*\bcd-add-to-cart\b[^"]*"[^>]*>/)?.[0];
    if (!link || !cart || /\bdisabled\b/.test(cart) || !cart.includes('data-pid="' + link[2] + '"')) continue;
    const priceRon = Number(cart.match(/data-price="(\d+(?:\.\d{1,2})?)"/)?.[1]);
    if (![...card.matchAll(/<span class="price">([^<]+)<\/span>/g)].some(m => lei(m[1]) === priceRon)) continue;
    const title = cart.match(/data-product-name="([^"]+)"/)?.[1] || link[3];
    yield { url: link[1], title: clean(title), priceRon,
      imageUrl: card.match(/<img src="(https:\/\/media\.bebetei\.ro\/gallery\/[^"]+)"/)?.[1] };
  }
}

function* sizeer(html) { yield* sparkShop(html, "https://sizeer.ro"); }
function* jdSports(html) { yield* sparkShop(html, "https://www.jdsports.ro"); }
function* sparkShop(html, origin) {
  for (const card of html.split('<div data-offer-id="').slice(1)) {
    const title = card.match(/data-name="([^"]+)"/)?.[1];
    const path = card.match(/href="(\/[\w-]+(?:\/[\w-]+)*)" class="title (?:ui|spark)-link"/)?.[1];
    const priceRon = lei(card.match(/aria-label="([\d.,]+\s*RON) [^"]+"[^>]*class="main-price\b/)?.[1]);
    if (!title || !path || priceRon !== Number(card.match(/data-price="(\d+(?:\.\d{1,2})?)"/)?.[1])) continue;
    const color = card.match(/data-color="([^"]+)"/)?.[1];
    yield { title: clean([title,color].filter(Boolean).join(" ")), url: origin+path, priceRon };
  }
}

function* jysk(html) {
  for (const [, payload] of html.matchAll(/data-jysk-react-component="PLPContainer" data-jysk-react-properties="([^"]+)"/g)) {
    let data;
    try { data = JSON.parse(payload.replace(/&quot;/g,'"').replace(/&amp;/g,"&")); } catch { continue; }
    if (data?.catalog !== "PC_COM_RO" || !Array.isArray(data.groups)) continue;
    for (const group of data.groups) {
      if (!Array.isArray(group?.products)) continue;
      for (const p of group.products) {
        if (p?.onlineSales !== true || p.onlyInStore || typeof p.title !== "string" ||
          !/^\/[\w-]+(?:\/[\w-]+)+$/.test(p.url) || p.price?.unit !== "/buc" || typeof p.price.text !== "string") continue;
        yield { title: clean(p.title), priceRon: lei(p.price.text), url: "https://jysk.ro"+p.url,
          imageUrl: /^https:\/\/cdn\d+\.jysk\.com\//.test(p.image) ? p.image : undefined };
      }
    }
  }
}

function* elefant(html) {
  // The GTM list supplies prices for lazy-loaded tiles. Only accept entries
  // with an exact listing link and SKU. Inventory is resolved separately by the shop.
  const source = html.match(/window\.ish\.GTMproducts\.push\(([\s\S]*?)\r?\n\);/)?.[1];
  if (!source) return;
  let products;
  try { products = JSON.parse("[" + source + "]"); } catch { return; }
  const links = new Map();
  for (const [,url,id] of html.matchAll(/href="(https:\/\/www\.elefant\.ro\/[\w-]+_([a-f0-9-]{36}))"/g)) links.set(id,url);
  for (const p of products) {
    if (p?.list !== "Product Search Results" || !links.has(p.id) || typeof p.name !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(p.price)) continue;
    yield { title: clean(p.name), url: links.get(p.id), priceRon: Number(p.price) };
  }
}

function* deichmann(html) {
  for (const [, card] of html.matchAll(/<deich-lib-product-tile\b[^>]*>([\s\S]*?)<\/deich-lib-product-tile>/g)) {
    const path = card.match(/href="(\/ro-ro\/p\/[\w-]+-\d+)"/)?.[1];
    const brand = card.match(/class="brandname">([^<]+)<\/h2>/)?.[1];
    const name = card.match(/class="taglist">([^<]+)<\/h3>/)?.[1];
    const priceRon = lei(card.match(/data-id="selling-price"[^>]*>(?:<!---->)?([^<]+)<\/span>/)?.[1]);
    if (!path || !brand || !name) continue;
    yield { title: clean(brand+" "+name), url: "https://www.deichmann.com"+path, priceRon,
      imageUrl: card.match(/src="(https:\/\/asset\.deichmann\.com\/images\/[^"]+)"/)?.[1] };
  }
}

function* ccc(html) {
  if (/Ups, nu exist. acest sortiment/i.test(html)) return;
  for (const [, card] of html.matchAll(/<o-product-box\b[^>]*>([\s\S]*?)<\/o-product-box>/g)) {
    const path = card.match(/href="(\/ro\/ro\/p\/[\w-]+-(\d{13}))"/);
    const img = card.match(/<img[^>]* src="(https:\/\/necom-cdn\.ccc\.eu\/photos\/(\d{13})_[^"]+)"[^>]* alt="([^"]+)"/);
    const price = card.match(/data-testid="product-(?:discounted|regular)-price">([^<]+)<\/span>/)?.[1];
    if (!path || !img || path[2] !== img[2] || !price || /\bid="sold-out-sticker"/.test(card)) continue;
    yield { title: clean(img[3]), priceRon: lei(price.replace(/&nbsp;/g, " ")), url:"https://ccc.eu"+path[1], imageUrl:img[1] };
  }
}

function* mezoni(html) {
  for (const card of html.split('<li class="products-list__item ').slice(1)) {
    const link = card.match(/<a class="products-list__item-a" href="(https:\/\/www\.mezoni\.ro\/[\w-]+-(\d+))"/);
    const cart = card.match(/<button class="products-list__item-add-to-cart[^"]*"[^>]*>/)?.[0];
    const name = card.match(/<h2 class="products-list__item-headline-name">([^<]+)<\/h2>/)?.[1];
    if (!link || !cart || !name || /\bdisabled\b/.test(cart) || !cart.includes('data-product="'+link[2]+'"')) continue;
    yield { title:clean(name), url:link[1], priceRon:lei(card.match(/<p class="products-list__item-price">([^<]+)<\/p>/)?.[1]),
      imageUrl:card.match(/src="(https:\/\/cdn\.mezoni\.ro\/media\/product-images\/[^"]+)"/)?.[1] };
  }
}

export const parsers = {
  "deichmann.com":parser(deichmann), "ccc.eu":parser(ccc), "jdsports.ro":parser(jdSports), "mezoni.ro":parser(mezoni),
  "sportano.ro":parser(sportano), "sizeer.ro":parser(sizeer), "bebetei.ro":parser(bebetei),
  "elefant.ro":parser(elefant), "jysk.ro":parser(jysk) };
