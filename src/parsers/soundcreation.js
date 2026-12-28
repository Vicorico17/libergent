export function parseSoundCreation(html, limit = 30) {
  const cards = html.split('<div class="product productLeadOuterContainer">').slice(1);
  const items = [];
  const seen = new Set();
  for (const card of cards) {
    if (items.length >= limit) break;
    const link = card.match(/<a class="product-link" href="([\w/-]+-id(\d+)\.html)"[^>]*title="Detalii ([^"]+)"/);
    if (!link || seen.has(link[2]) || !/stock-badge">\s*în stoc\s*<\/span>/i.test(card)) continue;
    const cart = card.match(/href="adauga-in-cos\.html" data-product-id="(\d+)"[\s\S]{0,350}?data-product-price="(\d+(?:\.\d{1,2})?)"/);
    const display = card.match(/class="(?:new-)?price">\s*([\d .]+)<sup>(\d\d)<\/sup>\s*<span class="currency">\s*Lei/i);
    if (!cart || cart[1] !== link[2] || !display) continue;
    const priceRon = Number(display[1].replace(/[ .]/g, "") + "." + display[2]);
    if (!(priceRon > 0) || priceRon !== Number(cart[2])) continue;
    seen.add(link[2]);
    items.push({ title: link[3].replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim(),
      priceRon, price: priceRon.toFixed(2).replace(".", ",") + " lei", currency: "RON",
      condition: "Nou", availability: "in_stock", sellerType: "Retailer",
      url: "https://www.soundcreation.ro/" + link[1],
      imageUrl: card.match(/<img src="(https:\/\/[\w.-]+\/produse\/[^"]+)"/)?.[1] });
  }
  return { items, rawItemCount: cards.length, hasNextPage: false };
}
