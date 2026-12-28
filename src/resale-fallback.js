// Only link to named Romanian marketplaces, never URLs supplied by a provider.
// Each search is opened explicitly by the buyer. No automated fetches or retries.
/** @type {Array<[string, string, (encoded:string) => string, RegExp]>} */
const shops = [
  ["bestauto.ro", "BestAuto", q => "https://www.bestauto.ro/anunturi/?q=" + q.replaceAll("%20", "+"), /^\/anunturi\/(?:[^/]+\/)*anunt\/[^/]+\/[\w-]+\.html$/],
  ["vinted.ro", "Vinted", q => "https://www.vinted.ro/catalog?search_text=" + q + "&order=newest_first", /^\/items\/[1-9]\d*(?:-[^/]+)?\/?$/],
  ["publi24.ro", "Publi24", q => "https://www.publi24.ro/anunturi/?q=" + q.replaceAll("%20", "+"), /^\/anunturi\/(?:[^/]+\/)*anunt\/[^/]+\/[\w-]+\.html$/],
  ["okazii.ro", "Okazii", q => "https://www.okazii.ro/cautare/" + q.replaceAll("%20", "+") + ".html", /^\/(?:[^/]+-a\d+|oferta\/[^/]+)\/?$/],
  ["lajumate.ro", "LaJumate", q => "https://lajumate.ro/anunturi/c/" + q, /^\/ad\/[^/]+-\d+\/?$/],
  ["olx.ro", "OLX", q => "https://www.olx.ro/oferte/q-" + q.replaceAll("%20", "-") + "/?search%5Border%5D=created_at%3Adesc", /^\/d\/oferta\/[^/]+-ID\w+\.html$/],
];

/**
 * @param {string} query
 * @param {Array<{site?:string, provider?:string, ok:boolean, pageError?:string}>} results
 */
function missingSources(query, results = []) {
  const term = query.trim().replace(/\s+/g, " ");
  if (!term || /^\.+$/.test(term) || term.length > 300 || /[\ud800-\udfff]/u.test(term)) return null;
  const missed = new Set(results.filter(r => r.provider !== "feed" && (!r.ok || r.pageError))
    .map(r => r.site?.toLowerCase().replace(/^www\./, "")));
  return { term, missed };
}

/** @param {string} query @param {Parameters<typeof missingSources>[1]} results */
export function resaleSearches(query, results = []) {
  const search = missingSources(query, results);
  if (!search) return [];
  const { term, missed } = search;
  return shops.filter(([site]) => missed.has(site)).map(([site, label, build]) => ({
    site, label, url: build(encodeURIComponent(term))
  }));
}

// Use storefronts only. API URLs, scraped redirects and registered but
// unverified catalogsearch templates must not become buyer links.
const retailPages = [
  ["Compari", "https://www.compari.ro/CategorySearch.php?st="],
  ["Price.ro", "https://www.price.ro/index.php?action=q&text="],
  ["ShopMania", "https://www.shopmania.ro/shopping?q="],
  ["PriceHunter", "https://www.pricehunter.ro/cautare?q="],
  ["ePretz", "https://epretz.ro/cautare?q="],
  ["VreauPret", "https://vreaupret.ro/cauta/?q="],
  ["Pretzi", "https://pretzi.ro/search?q="],
  ["Altex", "https://altex.ro/cauta/?q="],
  ["Media Galaxy", "https://mediagalaxy.ro/ro/cauta/"],
  ["eMAG", "https://www.emag.ro/search/"],
  ["PC Garage", "https://www.pcgarage.ro/cauta/", "/"],
  ["Flanco", "https://www.flanco.ro/catalogsearch/result/?q="],
  ["Dedeman", "https://www.dedeman.ro/ro/catalogsearch/result/v2?q="],
  ["Leroy Merlin", "https://www.leroymerlin.ro/products?query="],
  ["Decathlon", "https://www.decathlon.ro/search?query="],
  ["Intersport", "https://www.intersport.ro/catalogsearch/result/?q="],
  ["Answear", "https://answear.ro/k?search="],
  ["Cărturești", "https://carturesti.ro/search?query="],
  ["Noriel", "https://noriel.ro/catalog?q="],
].map(([label, prefix, suffix = ""]) => ({label, prefix, suffix, site:new URL(prefix).hostname.replace(/^www\./, "")}));

/** @param {string} query @param {Parameters<typeof missingSources>[1]} results */
export function retailSearches(query, results = []) {
  const search = missingSources(query, results);
  if (!search) return [];
  return retailPages.filter(shop => search.missed.has(shop.site)).map(({site, label, prefix, suffix}) =>
    ({ site, label, url: prefix + encodeURIComponent(search.term) + suffix }));
}

/** @param {string} input @param {string[]} allowed */
export function resalePermalink(input, allowed) {
  if (input.length > 2048 || /[\s\\]/.test(input.trim())) return null;
  let url;
  try { url = new URL(input.trim()); } catch { return null; }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  const site = url.hostname.replace(/^www\./, "");
  const shop = shops.find(([domain]) => domain === site);
  if (!shop || !allowed.includes(site) || !shop[3].test(url.pathname) || /%(?:2f|5c)/i.test(url.pathname)) return null;
  return { label: shop[1], url: (site === "lajumate.ro" ? "https://" : "https://www.") + site + url.pathname };
}

// No verified search template for these merchants. Offer only their home pages.
const storefronts = ["notino.ro","douglas.ro","sephora.ro","xxxlutz.ro","mathaus.ro",
  "arabesque.ro","sportisimo.ro","vexio.ro","avstore.ro","drmax.ro","helpnet.ro",
  "elefant.ro","autohut.ro","epiesa.ro"];

/** @param {string} query @param {Parameters<typeof missingSources>[1]} results */
export function retailHomepages(query, results = []) {
  const search = missingSources(query, results);
  return storefronts.filter(site => search?.missed.has(site)).map(site=>({site,url:"https://www."+site+"/"}));
}
