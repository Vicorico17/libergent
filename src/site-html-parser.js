import { parseF64Catalog } from "./parsers/f64-catalog.js";
import { parsers as categoryParsers } from "./parsers/ro-categories.js";
import { parseComparisonRo, parseAutomag } from "./parsers/comparison-ro.js";
import { parseA2tHtml, parseMajorRetailHtml } from "./parsers/major-routes.js";
import { parsers as retailRoutes } from "./parsers/retail-routes.js";
import { parseSoundCreation } from "./parsers/soundcreation.js";
import { parsers as resaleParsers } from "./parsers/ro-resale.js";
import { parsers as roParsers } from "./parsers/ro-recovery.js";
import { parsePriceHunterHtml } from "./parsers/pricehunter.js";
import { parseIstoricHtml } from "./parsers/istoric.js";
import { catalogParsers, parseCatalog } from "./parsers/catalogs.js";
import { hasEmptySearchState } from "./scrape-outcome.js";
import { parseSculeHtml } from "./parsers/scule.js";
import { parseEpantofiHtml } from "./parsers/epantofi.js";
import { parseOlxHtml } from "./parsers/olx.js";
import { parseLajumateHtml } from "./parsers/lajumate.js";
import { parseOkaziiHtml } from "./parsers/okazii.js";
import { parsePubli24Html } from "./parsers/publi24.js";
import { parseVintedHtml } from "./parsers/vinted.js";
import { parseAutovitHtml } from "./parsers/autovit.js";
import { parseAnuntulHtml } from "./parsers/anuntul.js";
import { parsePcHouseHtml, parseAnimaxHtml, parseEmagHtml, parseEvomagHtml, parseF64Html, parseRetailHtml, parseShopManiaHtml } from "./parsers/retail.js";
import { parseIkeaHtml } from "./parsers/ikea.js";
import { parseBookzoneHtml } from "./parsers/bookzone.js";
import { parseFootshopHtml } from "./parsers/footshop.js";
import { parseMobexpertHtml } from "./parsers/mobexpert.js";
import { parseMakeupHtml } from "./parsers/makeup.js";
import { parseFashionDaysHtml } from "./parsers/fashiondays.js";
import { parsePlaybikeHtml } from "./parsers/playbike.js";
import { parseFlipHtml, parseKlapHtml } from "./parsers/refurbished.js";
import { parseForitHtml } from "./parsers/forit.js";
import { parseZooplusHtml } from "./parsers/zooplus.js";
import { parseRegatulJocurilorHtml } from "./parsers/regatuljocurilor.js";
import { parseTheHomeHtml } from "./parsers/thehome.js";
import { parseRedGoblinHtml } from "./parsers/redgoblin.js";
import { parseNemiraHtml } from "./parsers/nemira.js";
import { parsePhotoSetupHtml } from "./parsers/photosetup.js";
import { parseLibrisHtml } from "./parsers/libris.js";
import { parseMcMusicHtml } from "./parsers/mcmusic.js";
import { parseCelHtml } from "./parsers/cel.js";
import { parseBonamiHtml } from "./parsers/bonami.js";
import { parseThomannHtml } from "./parsers/thomann.js";

export function parseSiteHtml({ site, html, url, limit, query = "" }) {
  let parsed;
  if (Object.hasOwn(categoryParsers,site.key)) {
    parsed = categoryParsers[site.key](html,limit,query);
  } else if (["epretz.ro","pretzi.ro","vreaupret.ro"].includes(site.key)) {
    parsed = parseComparisonRo(site.key, html, limit);
  } else if (site.key === "automag.ro") {
    parsed = parseAutomag(html, limit, query);
  } else if (site.key === "mediagalaxy.ro" || site.key === "bricodepot.ro") {
    parsed = parseMajorRetailHtml(html,limit,{origin:new URL(url).origin,query});
  } else if (site.key === "a2t.ro") {
    parsed = parseA2tHtml(html, limit);
  } else if (Object.hasOwn(retailRoutes, site.key)) {
    parsed = retailRoutes[site.key](html, limit);
  } else if (site.key === "soundcreation.ro") {
    parsed = parseSoundCreation(html, limit);
  } else if (Object.hasOwn(resaleParsers, site.key)) {
    parsed = resaleParsers[site.key](html, limit);
  } else if (Object.hasOwn(roParsers, site.key)) {
    parsed = roParsers[site.key](html, limit);
  } else if (site.key === "pricehunter.ro") {
    parsed = parsePriceHunterHtml(html, limit);
    for (const item of parsed.items) item.availability = "unknown";
  } else if (site.key === "istoric-preturi.info") {
    parsed = parseIstoricHtml(html, limit);
  } else if (Object.hasOwn(catalogParsers, site.key)) {
    parsed = parseCatalog(site.key, html, limit);
  } else if (site.key === "lajumate.ro") {
    parsed = parseLajumateHtml(html, limit);
  } else if (site.key === "okazii.ro") {
    parsed = parseOkaziiHtml(html, limit, { url });
  } else if (site.key === "olx.ro") {
    parsed = parseOlxHtml(html, limit, { url });
  } else if (site.key === "vinted.ro") {
    parsed = parseVintedHtml(html, limit, { url });
  } else if (site.key === "publi24.ro" || site.key === "bestauto.ro") {
    parsed = parsePubli24Html(html, limit, { origin: new URL(url).origin, url });
  } else if (site.key === "autovit.ro") {
    parsed = parseAutovitHtml(html, limit, { url });
  } else if (site.key === "anuntul.ro") {
    parsed = parseAnuntulHtml(html, limit, { url });
  } else if (site.key === "scule.ro") {
    parsed = parseSculeHtml(html, limit, { origin: new URL(url).origin, query });
  } else if (site.key === "epantofi.ro") {
    parsed = parseEpantofiHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "emag.ro") {
    parsed = parseEmagHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "animax.ro") {
    parsed = parseAnimaxHtml(html, limit);
  } else if (site.key === "autohut.ro" && /<div\b[^>]*class=["']gol["'][^>]*>\s*<h2>Nimic gasit in depozit pentru [^<]+<\/h2>/i.test(html)) {
    parsed = { items: [], rawItemCount: 0, totalResults: 0, hasNextPage: false };
  } else if (site.key === "evomag.ro") {
    parsed = parseEvomagHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "flip.ro") {
    parsed = parseFlipHtml(html, limit, { query, origin: new URL(url).origin });
  } else if (site.key === "klap.ro") {
    parsed = parseKlapHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "forit.ro") {
    parsed = parseForitHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "zooplus.ro") {
    parsed = parseZooplusHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "regatuljocurilor.ro") {
    parsed = parseRegatulJocurilorHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "thehome.ro") {
    parsed = parseTheHomeHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "redgoblin.ro") {
    parsed = parseRedGoblinHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "nemira.ro") {
    parsed = parseNemiraHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "photosetup.ro") {
    parsed = parsePhotoSetupHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "libris.ro") {
    parsed = parseLibrisHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "mcmusic.ro") {
    parsed = parseMcMusicHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "cel.ro") {
    parsed = parseCelHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "ikea.com") {
    parsed = parseIkeaHtml(html, limit);
  } else if (site.key === "f64.ro") {
    parsed = html.trimStart().startsWith("[") ? parseF64Catalog(html, limit, query) : parseF64Html(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "bookzone.ro") {
    parsed = parseBookzoneHtml(html, limit, { origin: new URL(url).origin });
  } else if (site.key === "footshop.ro") {
    parsed = parseFootshopHtml(html, limit);
  } else if (site.key === "mobexpert.ro") {
    parsed = parseMobexpertHtml(html, limit);
  } else if (site.key === "makeup.ro") {
    parsed = parseMakeupHtml(html, limit);
  } else if (site.key === "fashiondays.ro") {
    parsed = parseFashionDaysHtml(html, limit);
  } else if (site.key === "playbike.ro") {
    parsed = parsePlaybikeHtml(html, limit);
  } else if (site.key === "bonami.ro") {
    parsed = parseBonamiHtml(html, limit);
  } else if (site.key === "thomann.de") {
    parsed = parseThomannHtml(html, limit);
  } else if (site.key === "shopmania.ro") {
    parsed = parseShopManiaHtml(html, limit, { url });
  } else if (site.key === "pchouse.ro") {
    parsed = parsePcHouseHtml(html, limit);
  } else if (site.key === "gymbeam.ro" || site.key === "electronic-star.ro") {
    const pattern = site.key === "gymbeam.ro"
      ? /^https:\/\/gymbeam\.ro\/[\w-]+\.html$/
      : /^https:\/\/www\.electronic-star\.ro\/[\w-]+-p-\d+\.html$/;
    const cards = parseRetailHtml(html, limit + 10, { origin: new URL(url).origin });
    const items = cards.items.filter(item => pattern.test(item.url.split("?")[0]))
      .slice(0, limit).map(item => ({ ...item, url: item.url.split("?")[0] }));
    parsed = { items, rawItemCount: items.length };
  } else if (site.strategy === "direct-html-retail") {
    parsed = parseRetailHtml(html, limit, { origin: new URL(url).origin });
  } else {
    throw new Error(`No HTML parser configured for ${site.key}`);
  }

  return {
    ...(parsed.detailCards ? { detailCards: parsed.detailCards } : {}),
    items: Array.isArray(parsed.items) ? parsed.items : [],
    totalResults: parsed.totalResults ?? ((!parsed.items?.length && !parsed.rawItemCount && hasEmptySearchState(html)) ? 0 : null),
    rawItemCount: Number.isFinite(parsed.rawItemCount) ? parsed.rawItemCount : parsed.items?.length || 0,
    hasNextPage: parsed.hasNextPage ?? null
  };
}
