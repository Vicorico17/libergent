// VTEX public product search includes consignment and open-box inventory.
export function parseF64Catalog(text, limit = 12, query = "") {
  let products;
  try { products = JSON.parse(text); } catch { products = null; }
  const items = [];
  if (!Array.isArray(products)) return { items, rawItemCount:0 };
  const camera = /\b(?:sony\s+(?:alpha\s+)?a\d|canon\s+eos|nikon\s+z\d|camera foto|aparat foto)/i.test(query) &&
    !/\b(?:cage|rig|obiectiv|lens|capac|acumulator|husa|grip|adaptor|baterie|incarcator|trepied|accesorii)\b/i.test(query);
  for (const product of products) {
    if (items.length >= limit) break;
    if (!/^https:\/\/www\.f64\.ro\/[\w-]+\/p$/.test(product?.link) ||
        typeof product.productName !== "string" || !product.productName.trim() ||
        !Array.isArray(product.items)) continue;
    const title = product.productName.trim();
    const categories = Array.isArray(product.categories) ? product.categories : [];
    if (camera && !categories.some(c=>/^\/(?:consignatie\/)?aparate foto/i.test(c))) continue;
    const used = /\bsh[- ]?\d+\b|second.hand/i.test(title) ||
      categories.some(c=>/\/consignatie\/|\(SH\)/i.test(c));
    const condition = used ? "Folosit" : /\bresigilat/i.test(title) ? "Resigilat" : "Nou";
    for (const sku of product.items) {
      const offer = Array.isArray(sku?.sellers) && sku.sellers.find(s=>s?.sellerName==="F64")?.commertialOffer;
      if (offer?.IsAvailable !== true || !(offer.AvailableQuantity > 0) ||
          !Number.isFinite(offer.Price) || offer.Price <= 0) continue;
      const image = sku.images?.[0]?.imageUrl;
      items.push({ title, condition, availability:"in_stock", sellerType:"Retailer",
        currency:"RON", priceRon:offer.Price, price:offer.Price.toFixed(2)+" RON", url:product.link,
        imageUrl:/^https:\/\/fstudio\.vteximg\.com\.br\//.test(image) ? image : "" });
      break;
    }
  }
  return { items, rawItemCount:products.length, totalResults:products.length ? null : 0, hasNextPage:false };
}
