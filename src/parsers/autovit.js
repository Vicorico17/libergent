import { hasForwardPage } from "./pagination.js";
import { extractImageCandidate } from "./image.js";

function decodeHtmlEntities(value = "") {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number.parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

function cleanText(value = "") {
  return decodeHtmlEntities(value.replace(/\s+/g, " ").trim());
}

function stripTags(value = "") {
  return cleanText(value.replace(/<[^>]+>/g, " "));
}

function toAbsoluteUrl(url = "") {
  const value = cleanText(url);
  if (!value) {
    return "";
  }
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  if (value.startsWith("//")) {
    return `https:${value}`;
  }
  if (value.startsWith("/")) {
    return `https://www.autovit.ro${value}`;
  }
  return value;
}

function splitListingBlocks(html) {
  const articleMatches = [...html.matchAll(/<article\b[^>]*>/gi)];
  if (articleMatches.length) {
    return articleMatches.map((match, index) => {
      const start = match.index;
      const closing = html.indexOf("</article>", start);
      const end = Math.min(articleMatches[index + 1]?.index ?? html.length, closing < 0 ? html.length : closing + 10);
      return html.slice(start, end);
    });
  }

  const linkMatches = [...html.matchAll(/<a[^>]+href="(?:https?:\/\/www\.autovit\.ro)?\/autoturisme\/[^"]+"[^>]*>/gi)];
  return linkMatches.map((match, index) => {
    const start = Math.max(0, match.index - 1200);
    const end = linkMatches[index + 1]?.index ?? Math.min(html.length, match.index + 5000);
    return html.slice(start, end);
  });
}

function parsePrice(block) {
  const text = stripTags(block);
  const match = text.match(/(?<![a-z0-9])(\d{1,3}(?:[ .]\d{3})+(?:[,.]\d{2})?|\d+(?:[,.]\d{2})?)\s*(EUR|€|RON|Lei)(?=\W|$)/i);
  return match ? `${match[1].trim()} ${match[2]}` : "";
}

function parseTitle(block) {
  const headingMatch = block.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
  if (headingMatch) {
    return stripTags(headingMatch[1]);
  }

  const ariaMatch = block.match(/<a[^>]+aria-label="([^"]+)"[^>]*href="(?:https?:\/\/www\.autovit\.ro)?\/autoturisme\/[^"]+"/i);
  if (ariaMatch) {
    return cleanText(ariaMatch[1]);
  }

  const titleMatch = block.match(/<a[^>]+href="(?:https?:\/\/www\.autovit\.ro)?\/autoturisme\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
  return stripTags(titleMatch?.[1] || "");
}

function parseListingBlock(block) {
  const urlMatch = block.match(/<a[^>]+href="((?:https?:\/\/www\.autovit\.ro)?\/autoturisme\/[^"]+)"[^>]*>/i);
  const imageUrl = extractImageCandidate(block);
  const title = parseTitle(block);
  const url = toAbsoluteUrl(urlMatch?.[1] || "");

  if (
    !title ||
    !url ||
    /^[\d\s.,]+$/.test(title) ||
    /\/autoturisme\/(?:jeep|[^/]+)\/?$/i.test(url)
  ) {
    return null;
  }

  const text = stripTags(block);
  const parameter = name => {
    const field = [...block.matchAll(/<dd\b[^>]*\bdata-parameter=["']([\w-]+)["'][^>]*>([\s\S]*?)<\/dd>/gi)]
      .find(match => match[1] === name);
    return field ? stripTags(field[2]).replace(/\s+/g, " ").trim() : "";
  };
  const yearMatch = (parameter("year") || text).match(/\b(19[8-9]\d|20[0-3]\d)\b/);
  const mileageField = parameter("mileage");
  const mileageMatch = (mileageField || text).match(/\b(\d{1,3}(?:[ .]\d{3})+|\d+)\s*km\b/i);
  const fuelMatch = (parameter("fuel_type") || text).match(/\b(Benzina|Diesel|Hibrid(?: Plug-In)?|Electric)\b/i);
  const locationMatch = text.match(/\b([A-ZĂÂÎȘȚ][a-zăâîșț-]+(?:\s+[A-ZĂÂÎȘȚ][a-zăâîșț-]+)*)\s+\(([A-ZĂÂÎȘȚa-zăâîșț-]+)\)/);
  const details = [
    mileageMatch ? `${cleanText(mileageMatch[1])} km` : "",
    fuelMatch?.[1] || "",
    yearMatch?.[1] || ""
  ].filter(Boolean);

  const price = parsePrice(block);
  const item = {
    title,
    price,
    currency: /€|eur/i.test(price) ? "EUR" : /\b(?:lei|ron)\b/i.test(price) ? "RON" : "",
    location: locationMatch ? `${locationMatch[1]} (${locationMatch[2]})` : "",
    postedAt: /Reactualizat/i.test(text) ? "Reactualizat" : /Publicat/i.test(text) ? "Publicat" : "",
    condition: details.join(" • "),
    sellerType: /Privat/i.test(text) ? "Privat" : /Profesionist/i.test(text) ? "Profesionist" : "",
    url,
    imageUrl: toAbsoluteUrl(imageUrl)
  };
  // Only a labeled odometer can link a price. A description might mention
  // warranty coverage, battery range or the distance to another city.
  const km = mileageField.match(/^(\d{1,3}(?:[ .]\d{3})+|\d+)\s*km$/i)?.[1];
  return { item, km: km ? Number(km.replace(/[ .]/g, "")) : null };
}

function parseTotalResults(html) {
  const text = stripTags(html);
  const match =
    text.match(/Număr de anunțuri:\s*([\d. ]+)/i) ||
    text.match(/Numar de anunturi:\s*([\d. ]+)/i);
  if (!match) {
    return null;
  }

  const value = Number.parseInt(match[1].replace(/[^\d]/g, ""), 10);
  return Number.isFinite(value) ? value : null;
}

function parseJsonLdOffers(html) {
  const scripts = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  const offers = [];

  for (const script of scripts) {
    try {
      const parsed = JSON.parse(decodeHtmlEntities(script[1]));
      const itemList = parsed?.mainEntity?.itemListElement;
      if (Array.isArray(itemList)) {
        offers.push(...itemList);
      }
    } catch {
      // Ignore unrelated JSON-LD blocks.
    }
  }

  return offers.map((offer) => {
    const price = offer?.priceSpecification?.price;
    const currency = String(offer?.priceSpecification?.priceCurrency || "").trim().toUpperCase();
    const vehicle = offer?.itemOffered;
    const distance = vehicle?.mileageFromOdometer;
    const link = offer?.url || vehicle?.url;
    return {
      title: typeof vehicle?.name === "string" ? cleanText(vehicle.name) : "",
      url: typeof link === "string" ? toAbsoluteUrl(link) : "",
      km: distance?.unitCode === "KMT" && /^\d+$/.test(String(distance.value)) ? Number(distance.value) : null,
      hasDistance: distance != null,
      price: /^(?:EUR|RON)$/.test(currency) && /^\d+(?:[.,]\d{1,2})?$/.test(String(price)) && Number(String(price).replace(",", ".")) > 0
        ? String(price) + " " + currency : "",
      currency
    };
  });
}


export function parseAutovitHtml(html, limit, { url = "" } = {}) {
  const blocks = splitListingBlocks(html);
  const jsonLdOffers = parseJsonLdOffers(html);
  const cards = blocks.map(parseListingBlock).filter(Boolean);
  const identity = value => value.toLowerCase().replace(/\s+/g, " ").trim();
  const canonicalUrl = value => value.split(/[?#]/)[0].replace(/\/$/, "");
  const items = cards
    .map(({ item, km: distance }) => {
      if (item.price) return item;
      const byUrl = jsonLdOffers.filter(candidate => candidate.url && canonicalUrl(candidate.url) === canonicalUrl(item.url));
      let offer = byUrl.length === 1 ? byUrl[0] : null;
      if (!byUrl.length) {
        // Autovit publishes URL-less Car offers. Require the exact title and
        // odometer value to identify one card AND one offer, regardless of order.
        const sameTitle = candidate => identity(candidate.title) === identity(item.title);
        const matchingCards = cards.filter(card => sameTitle(card.item));
        const candidates = jsonLdOffers.filter(sameTitle);
        const exact = candidates.filter(candidate => candidate.km === distance);
        if (distance !== null && exact.length === 1 && matchingCards.filter(card => card.km === distance).length === 1) {
          if (!exact[0].url) offer = exact[0];
        } else if (matchingCards.length === 1 && candidates.length === 1 && !candidates[0].url && !candidates[0].hasDistance) {
          offer = candidates[0];
        }
      }
      if (!offer?.price) {
        return item;
      }

      return {
        ...item,
        price: offer.price,
        currency: offer.currency || item.currency
      };
    })
    .slice(0, limit);

  return {
    items,
    totalResults: parseTotalResults(html),
    rawItemCount: blocks.length,
    hasNextPage: hasForwardPage(html, url)
  };
}
