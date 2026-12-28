const clean = s => (s || "").replace(/<!-- -->/g, "").replace(/<[^>]*>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

function benchmark(title, url, priceRon, availability, imageUrl) {
  if (!title || !Number.isFinite(priceRon) || priceRon <= 0 ||
    /(?:refurbished|resigilat|reconditionat|second[- ]hand|folosit|defect|recondi\u021bionat)/i.test(title)) return;
  return { title, url, priceRon, price:priceRon.toFixed(2)+" RON", currency:"RON", availability,
    sourceType:"price_aggregator", sellerType:"Agregator", imageUrl:/^https:\/\/[\w.-]+\//.test(imageUrl) ? imageUrl : "" };
}

// Decode only JSON string frames. Never evaluate scripts or use historical or second-hand minima.
function epretz(html) {
  let payload = "";
  for (const [,frame] of html.matchAll(/<script[^>]*>self\.__next_f\.push\(\[1,(".*?")\]\)<\/script>/g)) {
    try { payload += JSON.parse(frame); } catch { return []; }
  }
  const start = payload.indexOf('"initialData":{"items":[');
  if (start < 0) return [];
  let depth = 0, quoted = false;
  const from = payload.indexOf("[",start);
  for (let i=from; i<payload.length; i++) {
    const ch = payload[i];
    if (quoted && ch === "\\") { i++; continue; }
    if (ch === '"') quoted = !quoted;
    if (quoted) continue;
    if (ch === "[") depth++;
    if (ch === "]" && --depth === 0) {
      try { return JSON.parse(payload.slice(from,i+1)); } catch { return []; }
    }
  }
  return [];
}

export function parseComparisonRo(domain, html, limit=30) {
  const items = [], seen = new Set();
  const cards = domain === "epretz.ro" ? epretz(html) :
    html.split(domain === "pretzi.ro" ? /<a\b[^>]*href="(?=\/product\/)/ : /<a class="prod" href="(?=\/produs\/)/).slice(1);
  for (const raw of cards) {
    if (items.length >= limit) break;
    let item;
    if (domain === "epretz.ro") {
      if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(raw?.id) ||
        typeof raw.canonicalName !== "string" || !Array.isArray(raw.listings)) continue;
      const best = raw.listings.find(l=>l?.inStock===true && l.currentPrice===raw.minCurrentPrice && l.store?.name);
      if (!best) continue;
      item = benchmark(raw.canonicalName, "https://epretz.ro/produs/"+raw.id, best.currentPrice,"in_stock",best.imageUrl);
    } else {
      const end = raw.indexOf("</a>");
      if (end < 0) continue;
      const card = raw.slice(0,end).replaceAll("<!-- -->","");
      const title = clean(card.match(/<h3\b[^>]*>(.*?)<\/h3>/s)?.[1]);
      const image = card.match(/<img src="([^"]+)"/)?.[1];
      if (domain === "pretzi.ro") {
        const path = card.match(/^(\/product\/[a-z0-9]+\/[\w-]+)"/)?.[1];
        const amount = card.match(/<span class="text-xl font-bold">([\d.]+)<\/span><sup[^>]*>,(\d\d)<\/sup><span[^>]*>Lei<\/span>/i);
        if (!path || !amount || !/>in stoc<\/p>/i.test(card)) continue;
        item = benchmark(title,"https://pretzi.ro"+path,Number(amount[1].replaceAll(".","")+"."+amount[2]),"in_stock",image);
      } else {
        const path = card.match(/^(\/produs\/\d+-[\w-]+\/)"/)?.[1];
        const amount = card.match(/<span class="pr">de la (\d{1,3}(?:\.\d{3})*|\d+),(\d\d) lei<\/span>/);
        if (!path || !amount || !/<small>[1-9]\d* magazin(?:e)?<\/small>/.test(card)) continue;
        item = benchmark(title,"https://vreaupret.ro"+path,Number(amount[1].replaceAll(".","")+"."+amount[2]),"unknown",image);
      }
    }
    if (item && !seen.has(item.url)) { seen.add(item.url); items.push(item); }
  }
  return {items,rawItemCount:cards.length,hasNextPage:false};
}

export function parseAutomag(html, limit=30, query="") {
  const cards = html.split('<div class="products-list__item">').slice(1);
  const items = [];
  for (const card of cards) {
    const link = card.match(/product-card__name">[\s\S]{0,450}?<a href="(https:\/\/www\.automag\.ro\/[\w/-]+)"[^>]*>([^<]+)<\/a>/);
    const price = card.match(/product-card__price--new">(\d+(?:\.\d{1,2})?) RON<\/div>/);
    if (!link || !price || !(+price[1]>0) || !card.includes("status-badge--style--success product__stock")) continue;
    const title = clean(link[2]);
    if (/^anvelop/i.test(query) && !/^anvelop/i.test(title)) continue;
    if (/^ulei motor/i.test(query) && !/^ulei motor/i.test(title)) continue;
    items.push({title,url:link[1],price:price[1]+" RON",priceRon:+price[1],currency:"RON",availability:"in_stock",condition:"Nou"});
    if (items.length>=limit) break;
  }
  return {items,rawItemCount:cards.length,hasNextPage:false};
}
