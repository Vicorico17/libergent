// Conservative text evidence only. This classifier never examines photographs.
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rules = {
  unrelated: /\b(husa|covor|patura|material textil|carpet|rug|blanket|fabric|tapis|couverture|tissu|papus\w*|doll|poupee|cumpar|wanted|recherche)\b/,
  trim: /\b(guler|manset\w*|gluga|collar|cuffs?|hood|col|capuche|trim\w*)\b/,
  accessory: /\b(caciul\w*|palari\w*|esarf\w*|manusi|genti|geanta|vest\w*|hat|scarf|gloves?|bag|gilet|bonnet|echarpe)\b/,
  coat: /\b(hain[ae]?|palton\w*|cojoc\w*|coat|manteau)\b/,
  fur: /\b(blan[ae]?|fur|fourrure)\b/,
  synthetic: /\b(sintetic\w*|artificial\w*|ecologic\w*|faux|fake|synthetic|imitation|sinthetique|synthetique)\b/,
  natural: /\b(natur[ae]l\w*|real fur|genuine fur|vizon|nurca|mink|vison|vulpe|fox|renard|iepure|rabbit|lapin|chinchilla|sable)\b/,
  negation: /\b(nu|not|non|sans|fara|without)\b/
};
export function classifyFur(item) {
  const fields = ['title', 'description', 'material'];
  const evidence = [];
  const flags = {};
  for (const field of fields) {
    const value = item[field];
    if (!value) continue;
    const text = fold(value);
    for (const [rule, pattern] of Object.entries(rules)) {
      const match = pattern.exec(text);
      if (match) {
        flags[rule] = true;
        evidence.push({ field, rule, text: String(value).slice(Math.max(0, match.index - 60), match.index + 180), basis: 'seller_claim' });
      }
    }
  }
  const category = flags.unrelated ? 'unknown' : flags.accessory ? 'accessory' : flags.trim ? 'fur_trim_only_or_ambiguous'
    : flags.coat && flags.fur && !flags.negation ? 'full_fur_coat' : 'unknown';
  const material = flags.negation || (flags.synthetic && flags.natural) ? 'unknown'
    : flags.synthetic ? 'synthetic' : flags.natural && flags.fur ? 'natural' : 'unknown';
  return { category, material, evidence, independentlyVerified: false, age: null, authenticity: null };
}
const nullable = (v) => v === undefined || v === null || v === '' ? null : v;
const image = (url, listingUrl) => ({ url, sourceUrl: listingUrl, provenance: 'original_listing' });
export function listingLink(value, source) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        (url.hostname === source || url.hostname === 'www.' + source)) return url.href;
  } catch { /* Missing or malformed source link. */ }
  return null;
}

// Parse only a single unambiguous listed price. Keep original strings in v1.
function offerEvidence(listing, basis) {
  const raw = listing.price;
  const text = typeof raw === 'string' ? raw.trim() : '';
  const unit = value => {
    const code = String(value || '').trim().toLowerCase();
    return ['ron', 'lei'].includes(code) ? 'RON' : ['eur', '€'].includes(code) ? 'EUR' : null;
  };
  const match = /^(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:([,.])(\d{1,2}))?\s*(lei|ron|eur|€)?$/iu.exec(text);
  const number = typeof raw === 'number' ? raw : match && !(match[2] === '.' && match[1].includes('.'))
    ? Number(match[1].replace(/[.\s]/g, '') + '.' + (match[3] || '0')) : null;
  const amount = Number.isFinite(number) && number > 0 && number <= Number.MAX_SAFE_INTEGER / 100 ? number : null;
  const explicit = unit(match?.[4]);
  const reported = unit(listing.currency);
  const conflict = explicit && listing.currency && explicit !== reported;
  const currency = conflict ? null : explicit || reported;
  const uncertainties = [];
  if (basis === 'search_card' && !explicit && reported) uncertainties.push('currency_from_parser');
  if (!amount) uncertainties.push('price_unavailable_or_ambiguous');
  if (!currency) uncertainties.push(conflict ? 'currency_conflict' : 'currency_unknown');
  if (!listing.url) uncertainties.push('source_link_unavailable');
  if (listing.availability !== 'active') uncertainties.push('availability_' + listing.availability);
  if (listing.detailStatus === 'unavailable') uncertainties.push('detail_unavailable');
  return { amount, currency, basis, sourceUrl: listing.url, uncertainties };
}

export function normalizeIntegrationListing(item, source, detail = {}, verifiedAt = null) {
  const attributes = detail.attributes || [];
  const attr = (pattern) => nullable(attributes.find(a => pattern.test(fold(a.label)))?.value);
  const url = listingLink(item.url, source);
  const hasDetailPrice = nullable(detail.pricing?.itemPrice) !== null;
  const images = [...new Set([item.imageUrl, ...(item.imageUrls || []), ...(detail.images || [])]
    .filter(v => typeof v === 'string' && /^https:\/\//.test(v)))];
  const listing = {
    url, source, title: nullable(detail.title || item.title),
    price: nullable(hasDetailPrice ? detail.pricing.itemPrice : item.price),
    currency: nullable(hasDetailPrice ? detail.pricing.currency : item.currency),
    location: nullable(detail.location || item.location), condition: nullable(detail.condition || item.condition),
    description: nullable(detail.description || item.description),
    mainImage: images.length ? image(images[0], url) : null,
    galleryImages: images.slice(1).map(v => image(v, url)),
    size: attr(/^(size|taille|marime)$/) || nullable(item.size), measurements: attr(/measurement|masur|dimensi|mesure/) || nullable(item.measurements),
    material: attr(/material|matiere/) || nullable(item.material), attributes,
    availability: detail.availability === 'removed' ? 'removed'
      : verifiedAt && detail.availability === 'InStock' ? 'active' : 'unknown',
    lastVerifiedAt: verifiedAt, detailStatus: detail.status || 'not_requested'
  };
  listing.offer = offerEvidence(listing, listing.price === null ? 'missing' : hasDetailPrice ? 'listing_detail' : 'search_card');
  listing.classification = classifyFur(listing);
  return listing;
}
