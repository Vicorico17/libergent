// Restricted, bounded readers for merchant exports. No URL access, schema
// resolution, DTDs or entity expansion. Fail a malformed file as a unit.
const MAX_COLUMNS = 192;
const MAX_FIELD = 65536;
const MAX_DEPTH = 32;
const delimiters = [",", ";", "\t", "|"];

export function key(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}

function guessDelimiter(text) {
  const counts = new Map(delimiters.map(c => [c, 0]));
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === "\n" || char === "\r") break;
    if (counts.has(char)) counts.set(char, counts.get(char) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function* csvRecords(text, delimiter) {
  let fields = [];
  let i = 0;
  while (i <= text.length) {
    if (fields.length === MAX_COLUMNS) throw new Error("Too many CSV fields");
    const quoted = text[i] === '"';
    const start = quoted ? ++i : i;
    if (quoted) {
      while (i < text.length) {
        if (text[i] !== '"') i++;
        else if (text[i + 1] === '"') i += 2;
        else break;
      }
      if (i === text.length) throw new Error("Unterminated quoted CSV value");
    } else {
      while (i < text.length && text[i] !== delimiter && text[i] !== "\n" && text[i] !== "\r") {
        if (text[i] === '"') throw new Error("Unexpected CSV quote");
        i++;
      }
    }
    if (i - start > MAX_FIELD) throw new Error("CSV value too long");
    fields.push(text.slice(start, i).replaceAll('""', '"').trim());
    if (quoted) {
      i++;
      while (text[i] === " " && delimiter !== " ") i++;
    }
    if (text[i] === delimiter) {
      i++;
      continue;
    }
    if (i < text.length && text[i] !== "\n" && text[i] !== "\r") throw new Error("Malformed CSV row");
    if (fields.some(Boolean)) yield fields;
    fields = [];
    if (text[i] === "\r" && text[i + 1] === "\n") i++;
    i++;
  }
}

function header(values) {
  if (!Array.isArray(values) || values.length < 3 || values.length > MAX_COLUMNS)
    throw new Error("Expected CSV columns for title, product URL and price");
  const names = values.map(key);
  if (new Set(names).size !== names.length || names.includes("")) throw new Error("Invalid or duplicate CSV columns");
  return names;
}

export function* csvRows(text, { columns, delimiter = guessDelimiter(text) }) {
  if (!delimiters.includes(delimiter)) throw new Error("Unsupported CSV delimiter");
  let names = columns ? header(columns) : null;
  for (const values of csvRecords(text, delimiter)) {
    if (!names) {
      names = header(values);
      continue;
    }
    if (values.length !== names.length) {
      yield null;
      continue;
    }
    const row = Object.create(null);
    for (let i = 0; i < names.length; i++) row[names[i]] = values[i];
    yield row;
  }
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decodeXml(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-fA-F]{1,6});|&/g, (_, entity) => {
    if (!entity) throw new Error("Unsupported XML entity");
    if (entity[0] !== "#") return entities[entity];
    const code = entity[1] === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) throw new Error("Invalid XML character");
    return String.fromCodePoint(code);
  });
}

const tagStart = /<([A-Za-z_][\w:.-]*)/y;
const tagEnd = /<\/([A-Za-z_][\w:.-]*)\s*>/y;
const attribute = /\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;
const close = /\s*(\/?)>/y;
const recordNames = new Set(["product", "item", "offer", "entry", "produs"]);
function readAt(pattern, text, i) {
  pattern.lastIndex = i;
  return pattern.exec(text);
}

// Only direct product children can determine product identity and price.
// In particular, <shipping><price> is not the price of the product.
export function* xmlRows(text) {
  const stack = [];
  let row = null;
  let depth = 0;
  let root = false;
  let i = 0;
  function append(value) {
    if (!stack.length && value.trim()) throw new Error("Unexpected XML content");
    if (!row || stack.length <= depth) return;
    const node = stack.at(-1);
    if (node.value.length + value.length > MAX_FIELD) throw new Error("XML field too long");
    node.value += value;
  }
  while (i < text.length) {
    if (text[i] !== "<") {
      const next = text.indexOf("<", i);
      const end = next === -1 ? text.length : next;
      if (end - i > MAX_FIELD) throw new Error("XML text too long");
      append(decodeXml(text.slice(i, end)));
      i = end;
      continue;
    }
    if (text.startsWith("<!--", i) || text.startsWith("<![CDATA[", i) || (i === 0 && /^<\?xml\s/.test(text))) {
      const cdata = text.startsWith("<![CDATA[", i);
      const stop = cdata ? "]]>" : i === 0 && text.startsWith("<?xml") ? "?>" : "-->";
      const start = i + (cdata ? 9 : 4);
      const end = text.indexOf(stop, start);
      if (end < 0) throw new Error("Unclosed XML section");
      if (cdata) append(text.slice(start, end));
      i = end + stop.length;
      continue;
    }
    const closing = readAt(tagEnd, text, i);
    if (closing) {
      if (stack.at(-1)?.name !== closing[1]) throw new Error("Unbalanced XML tags");
      i = tagEnd.lastIndex;
    } else {
      const tag = readAt(tagStart, text, i);
      if (!tag || stack.length >= MAX_DEPTH || (root && !stack.length)) throw new Error("Invalid or unsupported XML markup");
      root = true;
      i = tagStart.lastIndex;
      const attrs = Object.create(null);
      let pair;
      while ((pair = readAt(attribute, text, i))) {
        if (pair[0].length > MAX_FIELD || Object.keys(attrs).length >= 64 || Object.hasOwn(attrs, pair[1]))
          throw new Error("Invalid XML attributes");
        attrs[pair[1]] = decodeXml(pair[2] ?? pair[3]);
        i = attribute.lastIndex;
      }
      const end = readAt(close, text, i);
      if (!end) throw new Error("Malformed XML tag");
      i = close.lastIndex;
      const field = key(tag[1].split(":").at(-1));
      stack.push({ name: tag[1], field, value: "", attrs });
      if (!row && recordNames.has(field)) {
        row = Object.create(null);
        depth = stack.length;
        if (attrs.id) row.id = attrs.id;
        if (attrs.available) row.available = attrs.available;
      }
      if (!end[1]) continue;
    }
    const node = stack.pop();
    if (!row) continue;
    if (stack.length === depth - 1) {
      yield row;
      row = null;
    } else if (stack.length === depth) {
      const field = node.field;
      const value = node.value.trim() || (field === "link" && node.attrs.href) || "";
      if (value && !row[field]) row[field] = value;
      if (field === "price" && node.attrs.currency) row.currency = node.attrs.currency;
      if (Object.keys(row).length > MAX_COLUMNS) throw new Error("Too many XML fields");
    } else if (stack.length === depth + 1 && stack.at(-1).field === "shipping" && node.field === "price") {
      if (row.shippingprice === undefined) row.shippingprice = node.value.trim();
      else row.shippingprice = ""; // Ambiguous delivery zones
    }
  }
  if (!root || stack.length) throw new Error("Incomplete XML document");
}
