function plainText(value = "") {
  return value.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

export function parseRegatulJocurilorHtml(html, limit = 20, { origin = "https://regatuljocurilor.ro" } = {}) {
  const items = [];
  let rawItemCount = 0;
  if (/<div id="js-product-list">\s*<section id="content" class="page-content page-not-found">[\s\S]{0,400}<p>Cauta din nou\s*<\/p>/i.test(html)) {
    return { items, rawItemCount: 0, totalResults: 0, hasNextPage: false };
  }
  for (const block of String(html || "").matchAll(/<div class="product-miniature js-product-miniature"[\s\S]*?(?=<div class="product-miniature js-product-miniature"|$)/g)) {
    rawItemCount++;
    const stock = block[0].match(/<div class="stock">([\s\S]*?)<\/div>/i);
    if (stock && !/^(?:Ultimele produse )?[iî]n stoc$/i.test(plainText(stock[1]))) continue;
    const titleLink = block[0].match(/<h3\b[^>]*class="[^"]*product-title[^"]*"[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const title = plainText(titleLink?.[2]);
    const url = titleLink?.[1] || "";
    const price = plainText(block[0].match(/<span\b[^>]*class="price"[^>]*>([\s\S]*?)<\/span>/i)?.[1]);
    if (!title || !url || !/^[\d., ]+\s*(?:RON|Lei)$/i.test(price) || !/[1-9]/.test(price)) continue;
    let product;
    try { product = new URL(url, origin); } catch { continue; }
    if (product.origin !== "https://regatuljocurilor.ro" || !product.pathname.startsWith("/ro/")) continue;
    const image = block[0].match(/<img\b[^>]*data-src\s*=\s*"([^"]+)"/i)?.[1] || "";
    items.push({
      title,
      price,
      currency: /RON|lei/i.test(price) ? "RON" : "",
      condition: "Nou",
      availability: stock ? "in_stock" : "unknown",
      url: product.href,
      imageUrl: image
    });
    if (items.length >= limit) break;
  }
  return { items, rawItemCount, totalResults: null };
}
