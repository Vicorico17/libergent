import { hasForwardPage } from "./pagination.js";
import { extractImageCandidate } from "./image.js";

function cleanText(value = "") {
  return decodeHtmlEntities(
    value
      .replace(/\r/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function stripTags(value = "") {
  return cleanText(value.replace(/<[^>]+>/g, " "));
}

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
    return `https://www.vinted.ro${value}`;
  }
  return value;
}

function parseTitle(label = "") {
  const normalized = cleanText(label);
  const markers = [", brand:", ", stare:", ", mărime:", ", marime:"];
  const cutIndex = markers
    .map((marker) => normalized.indexOf(marker))
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)[0];

  return cutIndex >= 0 ? normalized.slice(0, cutIndex).trim() : normalized;
}

function parseCondition(label = "", fallback = "") {
  const fromLabel = label.match(/stare:\s*([^,]+)/i)?.[1];
  if (fromLabel) {
    return cleanText(fromLabel);
  }

  if (fallback.includes("·")) {
    return cleanText(fallback.split("·").pop());
  }

  return cleanText(fallback);
}

function parsePriceFromLabel(label = "") {
  const match = cleanText(label).match(/(\d[\d.,\s]*)\s*(Lei|RON|EUR|€)(?:\b|$)/i);
  return match ? `${match[1].trim()} ${match[2]}` : "";
}

function parseTotalResults(text = "") {
  const value = Number.parseInt(text.match(/([\d.+]+)\s+de rezultate/i)?.[1]?.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(value) ? value : null;
}


function splitGridItems(html) {
  const matches = [...html.matchAll(/<div\b(?=[^>]*data-testid="grid-item")[^>]*>/gi)];
  return matches.map((match, index) => {
    const start = match.index;
    const end = matches[index + 1]?.index ?? html.length;
    return html.slice(start, end);
  });
}

function parseGridItem(card) {
  // Current overlays use aria-labelledby and put the localized offer on the
  // image. Match the item link independently of title and attribute order.
  const link = card.match(/<a\b[^>]*\shref="(?:https:\/\/(?:www\.)?vinted\.ro)?\/items\/\d+[^"]*"[^>]*>/i)?.[0];
  if (!link) return null;
  const href = link.match(/\shref="([^"]+)"/i)?.[1];
  const path = cleanText(href).split(/[?#]/)[0];
  if (!/^(?:https:\/\/(?:www\.)?vinted\.ro)?\/items\/\d+(?:-[^/\\\s]+)?\/?$/i.test(path)) return null;
  const title = link.match(/\stitle="([^"]*)"/i)?.[1];
  const imageUrl = extractImageCandidate(card);
  const imageAltMatch = card.match(/<img[^>]+alt="([^"]*)"[^>]*>/i);
  const rawLabel = cleanText([title, imageAltMatch?.[1]].find(label => label && parsePriceFromLabel(label)));
  const url = toAbsoluteUrl(path);

  if (!rawLabel || !url) {
    return null;
  }

  const price = parsePriceFromLabel(rawLabel);
  if (!price) {
    return null;
  }

  return {
    title: parseTitle(rawLabel),
    description: rawLabel,
    price,
    currency: /\blei\b/i.test(price) ? "Lei" : price.match(/\b(RON|EUR|€)\b/i)?.[1] || "",
    location: "",
    postedAt: "",
    condition: parseCondition(rawLabel),
    sellerType: "",
    url,
    imageUrl: toAbsoluteUrl(imageUrl)
  };
}

export function parseVintedMarkdown(markdown, limit) {
  const normalized = markdown.replace(/\r/g, "");
  const startIndex = normalized.indexOf("Rezultate căutare");
  const relevant = startIndex >= 0 ? normalized.slice(startIndex) : normalized;
  const lines = relevant.split("\n").map((line) => line.trim()).filter(Boolean);
  const items = [];

  for (let index = 0; index < lines.length; index += 1) {
    const imageMatch = lines[index].match(/^!\[(.*?)\]\((https:\/\/images[^)\s]+)\)$/);
    const linkLine = imageMatch ? lines[index + 1] : lines[index];
    const linkMatch = linkLine?.match(/^\[(.+?)\]\((https:\/\/www\.vinted\.ro\/items\/[^\s)]+)(?:\s+"[^"]*")?\)$/);

    if (!linkMatch) {
      continue;
    }

    const rawLabel = cleanText(linkMatch[1]);
    const url = cleanText(linkMatch[2]);
    const imageUrl = imageMatch?.[2] || "";
    const metadata = [];
    let cursor = (imageMatch ? index + 2 : index + 1);

    while (cursor < lines.length && !lines[cursor].startsWith("![") && !lines[cursor].startsWith("[") && metadata.length < 5) {
      metadata.push(lines[cursor]);
      cursor += 1;
    }

    const price = metadata.find((line) => /\bRON\b/i.test(line) && !/incl\./i.test(line));
    if (!price) {
      index = cursor - 1;
      continue;
    }

    items.push({
      title: parseTitle(rawLabel),
      description: rawLabel,
      price: cleanText(price),
      currency: "RON",
      location: "",
      postedAt: "",
      condition: parseCondition(rawLabel, metadata[1] || metadata[0] || ""),
      sellerType: "",
      url,
      imageUrl
    });

    if (items.length >= limit) {
      break;
    }

    index = cursor - 1;
  }

  return {
    items,
    totalResults: parseTotalResults(relevant)
  };
}

export function parseVintedHtml(html, limit, { url = "" } = {}) {
  const blocks = splitGridItems(html);
  const items = blocks
    .map(parseGridItem)
    .filter(Boolean)
    .slice(0, limit);

  return {
    items,
    totalResults: parseTotalResults(stripTags(html)),
    rawItemCount: blocks.length,
    hasNextPage: hasForwardPage(html, url)
  };
}
