import { understandMarketplaceQuery } from "./query-understanding.js";
import { normalizeCapacityTerms, normalizeModelTerms } from "./query-normalization.js";

const STOP_WORDS = new Set([
  "a",
  "al",
  "ale",
  "cu",
  "de",
  "din",
  "for",
  "in",
  "la",
  "of",
  "pe",
  "pentru",
  "si",
  "the"
]);

const NEGATIVE_INTENTS = {
  wanted: [
    "achizitionez",
    "achizitii",
    "caut",
    "cumpar",
    "cumparam",
    "cumparare"
  ],
  service: [
    "curatare",
    "debarasare",
    "diagnosticare",
    "instalare",
    "montaj",
    "reconditionare",
    "reparatie",
    "reparatii",
    "service",
    "servis",
    "transport"
  ],
  part: [
    "accesorii",
    "accesoriu",
    "adaptor",
    "acumulator",
    "baterie",
    "cablu",
    "cap",
    "capete",
    "capac",
    "carcasa",
    "cooler",
    "curea",
    "duza",
    "duze",
    "display",
    "ecran",
    "etui",
    "filtru",
    "filtre",
    "folie",
    "furtun",
    "garnitura",
    "husa",
    "incarcator",
    "modul",
    "motor",
    "piesa",
    "piese",
    "placa",
    "pompa",
    "rulment",
    "piciorus",
    "picioruse",
    "steag",
    "steaguri",
    "suport",
    "tastatura",
    "telecomanda",
    "tok",
    "usa"
  ],
  broken: [
    "blocat",
    "defect",
    "defecta",
    "defecte",
    "fisurat",
    "icloud",
    "nefunctional",
    "spart",
    "stricat",
    "stricata"
  ]
};

const NEGATIVE_PHRASES = {
  service: [
    "service gsm",
    "reparatii telefoane",
    "reparatii masina de spalat",
    "reparatii masini de spalat"
  ],
  part: [
    "pentru piese"
  ],
  commercial: [
    "format din",
    "orice model",
    "toate marcile",
    "toate modelele"
  ]
};

const ACCESSORY_HEADS = [
  "accesorii",
  "accesoriu",
  "adaptor",
  "alimentator",
  "banda",
  "box",
  "cablu",
  "capac",
  "case",
  "charger",
  "cooler",
  "ghiveci",
  "ghivece",
  "cutie",
  "curea",
  "etui",
  "folie",
  "geanta",
  "husa",
  "huse",
  "incarcator",
  "kit",
  "mouthpiece",
  "mustiuc",
  "minge",
  "mingi",
  "paleta",
  "palete",
  "perie",
  "perii",
  "plasa",
  "plase",
  "protector",
  "racheta",
  "rachete",
  "recipient",
  "rezervor",
  "rola",
  "role",
  "sac",
  "saci",
  "seminte",
  "stand",
  "stativ",
  "suport",
  "tastatura",
  "tub",
  "tuburi",
  "toc"
];

const MEDIA_OR_TOY_HEADS = [
  "book",
  "books",
  "carte",
  "carti",
  "lego",
  "manual",
  "roman"
];

const VEHICLE_PART_HEADS = [
  "alternator",
  "amortizor",
  "amortizoare",
  "anvelopa",
  "anvelope",
  "antena",
  "aripa",
  "bara",
  "bot",
  "cadru",
  "capota",
  "caseta",
  "catalizator",
  "cauciuc",
  "cauciucuri",
  "dezmembrari",
  "dezmembrez",
  "dezmembrat",
  "dezmembrate",
  "diferential",
  "directie",
  "electromotor",
  "etrier",
  "etriere",
  "evacuare",
  "far",
  "faruri",
  "felga",
  "felgi",
  "fuzeta",
  "grila",
  "grile",
  "grup",
  "hutoracs",
  "injector",
  "injectoare",
  "janta",
  "jante",
  "nara",
  "nari",
  "oglinda",
  "oglinzi",
  "parbriz",
  "planetara",
  "prag",
  "praguri",
  "portiera",
  "punte",
  "radiator",
  "rezervor",
  "stop",
  "stopuri"
];

const VEHICLE_PART_EXCLUSION_HEADS = [
  ...VEHICLE_PART_HEADS,
  "airbag",
  "airbaguri",
  "blocator",
  "buton",
  "butoane",
  "carenaj",
  "ceasuri",
  "clima",
  "compresor",
  "conducta",
  "cotiera",
  "deflector",
  "eleron",
  "emblema",
  "haion",
  "intercooler",
  "lampa",
  "lampi",
  "led",
  "maner",
  "manere",
  "manson",
  "navigatie",
  "nuca",
  "padele",
  "panou",
  "plafon",
  "radio",
  "schimbator",
  "suporti",
  "tavita",
  "tavite",
  "teava",
  "tubulatura",
  "turbina",
  "vas",
  "volan"
];

const VEHICLE_NON_VEHICLE_TERMS = [
  "adidasi",
  "altaya",
  "atlas",
  "bburago",
  "blazer",
  "buty",
  "die cast",
  "diecast",
  "herpa",
  "hot wheels",
  "kaido",
  "kisauto",
  "kurtka",
  "lego",
  "macheta",
  "machete",
  "majorette",
  "marynarka",
  "matchbox",
  "pantofi",
  "puma",
  "recznik",
  "sapka",
  "sneakersy",
  "spodnie",
  "cal",
  "camasa",
  "geaca",
  "hanorac",
  "haine",
  "parfum",
  "tricou",
  "welly"
];

const VEHICLE_ACCESSORY_HEADS = [
  "bari transversale",
  "covoare",
  "covoras",
  "covorase",
  "pres",
  "presuri",
  "suport",
  "suport telefon",
  "suport telefoane",
  "suporturi",
  "tavita",
  "tavite"
];

const SPARE_PART_HEADS = [
  "acumulator",
  "baterie",
  "carcasa",
  "cooler",
  "display",
  "ecran",
  "furtun",
  "garnitura",
  "keyboard",
  "modul",
  "motor",
  "piesa",
  "piese",
  "placa",
  "pompa",
  "rulment",
  "tastatura",
  "usa",
  ...VEHICLE_PART_HEADS
];

const CONTEXTUAL_SPARE_PART_PHRASES = [
  "memorie laptop",
  "memorie ram",
  "placuta ram",
  "placute ram",
  "ram laptop",
  "sodimm"
];

const BUNDLE_MARKERS = [
  "bundle",
  "cu accesorii",
  "kit complet",
  "pachet",
  "set"
];

const ATTRIBUTE_MATCH_MARKERS = [
  "format",
  "forma de",
  "in forma de",
  "model",
  "stil",
  "tip"
];

const PRODUCT_TAXONOMY = {
  trumpet: {
    category: "instrument",
    aliases: ["trumpet", "trumpeta", "trompeta"],
    accessories: ["box", "case", "cutie", "husa", "mouthpiece", "mustiuc", "stand", "stativ", "suport", "toc"]
  },
  jeep_compass: {
    category: "vehicle",
    aliases: ["jeep compass"],
    tokens: ["jeep", "compass"],
    accessories: [...VEHICLE_ACCESSORY_HEADS, "husa", "huse", "jante", "anvelope", "cauciucuri"],
    parts: VEHICLE_PART_EXCLUSION_HEADS
  },
  passat_cc: {
    category: "vehicle",
    aliases: ["passat cc", "vw passat cc", "volkswagen passat cc"],
    tokens: ["passat", "cc"],
    accessories: [...VEHICLE_ACCESSORY_HEADS, "husa", "huse", "bare", "portbagaj"],
    parts: VEHICLE_PART_EXCLUSION_HEADS
  },
  table_tennis_table: {
    category: "sport",
    aliases: ["masa de ping pong", "masa ping pong", "masa tenis de masa", "table tennis table", "ping pong table"],
    tokens: ["masa", "ping", "pong", "tenis"],
    accessories: ["fileu", "husa", "minge", "mingi", "paleta", "palete", "racheta", "rachete", "set"]
  },
  basketball_hoop: {
    category: "sport",
    aliases: ["cos de baschet", "cos baschet", "basketball hoop", "panou baschet cu cos"],
    tokens: ["cos", "baschet", "basketball", "hoop", "panou", "inel"],
    accessories: ["minge", "mingi", "net", "plasa", "plase"]
  },
  money_tree: {
    category: "plant",
    aliases: ["money tree", "pachira", "pachira aquatica", "arborele banilor", "copacul banilor"],
    tokens: ["money", "tree", "pachira", "arborele", "banilor", "copacul"],
    accessories: ["seminte"],
    exclusions: MEDIA_OR_TOY_HEADS
  },
  luggage: {
    category: "luggage",
    aliases: ["valiza", "geamantan", "troler", "troller", "suitcase", "luggage"],
    tokens: ["valiza", "geamantan", "troler", "troller", "suitcase", "luggage"],
    accessories: ["husa", "roata", "roti"],
    exclusions: [
      "bormasina",
      "camping",
      "masina de gaurit",
      "masa",
      "picamar",
      "pliabila",
      "rotopercutor",
      "scule",
      "unelte"
    ]
  },
  air_fryer: {
    category: "kitchen",
    aliases: ["airfryer", "air fryer", "friteuza cu aer", "friteuza cu aer cald", "friteuza aer cald"],
    tokens: ["airfryer", "air", "fryer", "friteuza", "aer", "cald"],
    accessories: ["cos", "filtre", "forme", "hartie", "liners", "paper", "silicon", "tava"]
  },
  padel: {
    category: "padel",
    aliases: ["padel", "padla", "padel racket", "racheta padel", "paleta padel"],
    tokens: ["padel", "padla", "racket", "racheta", "rakieta", "paleta", "uto"],
    racketEvidence: [
      "at10",
      "attack",
      "cobalt",
      "equation",
      "genius",
      "hybrit",
      "hybrid",
      "luxury",
      "ml10",
      "nextgen",
      "quantum",
      "racket",
      "racheta",
      "rakieta",
      "uto",
      "x one",
      "x-one"
    ]
  }
};

const BRAND_ALIASES = [
  { brand: "acer", aliases: ["acer"] },
  { brand: "adidas", aliases: ["adidas"] },
  { brand: "aeg", aliases: ["aeg"] },
  { brand: "audi", aliases: ["audi"] },
  { brand: "apple", aliases: ["apple", "iphone", "ipad", "macbook"] },
  { brand: "ariston", aliases: ["ariston"] },
  { brand: "asus", aliases: ["asus"] },
  { brand: "beko", aliases: ["beko"] },
  { brand: "bmw", aliases: ["bmw"] },
  { brand: "bosch", aliases: ["bosch"] },
  { brand: "canon", aliases: ["canon"] },
  { brand: "citroen", aliases: ["citroen"] },
  { brand: "dacia", aliases: ["dacia"] },
  { brand: "decathlon", aliases: ["decathlon"] },
  { brand: "dell", aliases: ["dell"] },
  { brand: "dyson", aliases: ["dyson"] },
  { brand: "electrolux", aliases: ["electrolux"] },
  { brand: "ford", aliases: ["ford"] },
  { brand: "garmin", aliases: ["garmin"] },
  { brand: "harman kardon", aliases: ["harman kardon", "harman"] },
  { brand: "huawei", aliases: ["huawei"] },
  { brand: "hp", aliases: ["hp", "hewlett packard"] },
  { brand: "ikea", aliases: ["ikea"] },
  { brand: "indesit", aliases: ["indesit"] },
  { brand: "jbl", aliases: ["jbl"] },
  { brand: "jeep", aliases: ["jeep"] },
  { brand: "lenovo", aliases: ["lenovo"] },
  { brand: "lg", aliases: ["lg"] },
  { brand: "miele", aliases: ["miele"] },
  { brand: "mercedes", aliases: ["mercedes", "mercedes benz"] },
  { brand: "microsoft", aliases: ["microsoft", "xbox"] },
  { brand: "new balance", aliases: ["new balance", "nb"] },
  { brand: "nike", aliases: ["nike", "jordan", "air jordan"] },
  { brand: "nintendo", aliases: ["nintendo", "switch"] },
  { brand: "nox", aliases: ["nox"] },
  { brand: "nvidia", aliases: ["nvidia", "geforce", "rtx"] },
  { brand: "philips", aliases: ["philips"] },
  { brand: "peugeot", aliases: ["peugeot"] },
  { brand: "puma", aliases: ["puma"] },
  { brand: "reebok", aliases: ["reebok"] },
  { brand: "renault", aliases: ["renault"] },
  { brand: "rowenta", aliases: ["rowenta", "rowneta"] },
  { brand: "samsung", aliases: ["samsung", "galaxy"] },
  { brand: "seat", aliases: ["seat"] },
  { brand: "siemens", aliases: ["siemens"] },
  { brand: "skoda", aliases: ["skoda"] },
  { brand: "sony", aliases: ["sony", "playstation", "ps5", "ps4"] },
  { brand: "toyota", aliases: ["toyota"] },
  { brand: "volkswagen", aliases: ["volkswagen", "vw"] },
  { brand: "whirlpool", aliases: ["whirlpool"] },
  { brand: "xiaomi", aliases: ["xiaomi", "redmi", "poco"] },
  { brand: "yamaha", aliases: ["yamaha"] },
  { brand: "zanussi", aliases: ["zanussi"] }
];

const VEHICLE_BRANDS = new Set([
  "audi",
  "bmw",
  "citroen",
  "dacia",
  "ford",
  "jeep",
  "mercedes",
  "opel",
  "peugeot",
  "renault",
  "seat",
  "skoda",
  "toyota",
  "volkswagen",
  "vw"
]);

const QUERY_ALIASES = [
  {
    category: "washing_machine",
    patterns: ["masina de spalat", "masini de spalat", "washing machine", "washer"],
    tokens: ["masina", "spalat", "rufe", "washer", "washing"]
  },
  {
    category: "phone",
    patterns: ["iphone"],
    tokens: ["iphone", "apple"]
  },
  {
    category: "console",
    patterns: ["playstation", "ps5", "ps4"],
    tokens: ["playstation", "ps5", "ps4", "sony"]
  },
  {
    category: "protein",
    patterns: ["proteine", "proteina", "protein", "whey"],
    tokens: ["proteine", "proteina", "protein", "whey"]
  },
  {
    category: "instrument",
    patterns: PRODUCT_TAXONOMY.trumpet.aliases,
    tokens: PRODUCT_TAXONOMY.trumpet.aliases
  },
  {
    category: "vehicle",
    patterns: PRODUCT_TAXONOMY.jeep_compass.aliases,
    tokens: PRODUCT_TAXONOMY.jeep_compass.tokens
  },
  {
    category: "vehicle",
    patterns: PRODUCT_TAXONOMY.passat_cc.aliases,
    tokens: PRODUCT_TAXONOMY.passat_cc.tokens
  },
  {
    category: "sport",
    patterns: PRODUCT_TAXONOMY.table_tennis_table.aliases,
    tokens: PRODUCT_TAXONOMY.table_tennis_table.tokens
  },
  {
    category: "sport",
    patterns: PRODUCT_TAXONOMY.basketball_hoop.aliases,
    tokens: PRODUCT_TAXONOMY.basketball_hoop.tokens
  },
  {
    category: "plant",
    patterns: PRODUCT_TAXONOMY.money_tree.aliases,
    tokens: PRODUCT_TAXONOMY.money_tree.tokens
  },
  {
    category: "luggage",
    patterns: PRODUCT_TAXONOMY.luggage.aliases,
    tokens: PRODUCT_TAXONOMY.luggage.tokens
  },
  {
    category: "kitchen",
    patterns: PRODUCT_TAXONOMY.air_fryer.aliases,
    tokens: PRODUCT_TAXONOMY.air_fryer.tokens
  },
  {
    category: "padel",
    patterns: PRODUCT_TAXONOMY.padel.aliases,
    tokens: PRODUCT_TAXONOMY.padel.tokens
  }
];

const CATEGORY_EXCLUSIONS = {
  washing_machine: [
    "antivibratii",
    "aspirator",
    "copii",
    "jucarie",
    "jucarii",
    "oale",
    "sac",
    "saci",
    "saculet",
    "saculeti",
    "set",
    "tacamuri",
    "tigai",
    "vase"
  ],
  phone: [
    "banda",
    "conector",
    "geam",
    "protector",
    "r sim",
    "rsim",
    "sim",
    "telefontok"
  ],
  console: [
    "cd",
    "controller",
    "far cry",
    "fifa",
    "fortnite",
    "game",
    "gra",
    "joc",
    "jocuri",
    "maneta"
  ],
  protein: [
    "blender",
    "lame",
    "mixer",
    "pahar",
    "portabil",
    "shaker",
    "smoothie",
    "sticla",
    "usb"
  ],
  instrument: [
    ...PRODUCT_TAXONOMY.trumpet.accessories
  ],
  vehicle: [
    ...VEHICLE_ACCESSORY_HEADS,
    ...VEHICLE_PART_EXCLUSION_HEADS,
    ...VEHICLE_NON_VEHICLE_TERMS,
    "bot complet",
    "fata completa"
  ],
  sport: [
    ...PRODUCT_TAXONOMY.table_tennis_table.accessories,
    ...PRODUCT_TAXONOMY.basketball_hoop.accessories
  ],
  plant: [
    ...PRODUCT_TAXONOMY.money_tree.accessories,
    ...PRODUCT_TAXONOMY.money_tree.exclusions
  ],
  luggage: [
    ...PRODUCT_TAXONOMY.luggage.accessories,
    ...PRODUCT_TAXONOMY.luggage.exclusions
  ],
  kitchen: [
    ...PRODUCT_TAXONOMY.air_fryer.accessories
  ]
};

const CATEGORY_PRICE_FLOORS_RON = {
  washing_machine: 120,
  phone: 600,
  console: 700,
  protein: 60,
  vehicle: 7000,
  sport: 120,
  plant: 20,
  luggage: 30,
  kitchen: 80
};

// Exact Romanian noun forms after diacritic folding. Avoid generic
// stemming, which can collapse unrelated products and model names.
const DOG_FORMS = Object.freeze(["caine", "caini", "cainele", "cainii", "cainelui", "cainilor"]);
const CAT_FORMS = Object.freeze(["pisica", "pisici", "pisicile", "pisicii", "pisicilor"]);
export function petForms(token) {
  if (DOG_FORMS.includes(token)) return DOG_FORMS;
  if (CAT_FORMS.includes(token)) return CAT_FORMS;
  return null;
}

export function conflictsWithPetSpecies(queryTokens, titleTokens) {
  const has = (tokens, forms) => forms.some(token => tokens.has(token));
  const dog = has(queryTokens, DOG_FORMS);
  const cat = has(queryTokens, CAT_FORMS);
  if (dog === cat) return false;
  return has(titleTokens, dog ? CAT_FORMS : DOG_FORMS) && !has(titleTokens, dog ? DOG_FORMS : CAT_FORMS);
}

const TOKEN_VARIANTS = {
  "1tb": ["1024gb"], "1024gb": ["1tb"],
  "2tb": ["2048gb"], "2048gb": ["2tb"],
  "4tb": ["4096gb"], "4096gb": ["4tb"],
  "8tb": ["8192gb"], "8192gb": ["8tb"],
  padel: ["padla", "padeluto"],
  padla: ["padel"],
  husa: ["huse"],
  huse: ["husa"]
};

const STRICT_VARIANT_TOKENS = new Set([
  "ips",
  "isofix",
  "max",
  "mini",
  "nvme",
  "oled",
  "plus",
  "pro",
  "ti",
  "ultra",
  "usb",
  "xxl"
]);

const MODEL_PHRASE_ANCHORS = new Set([
  "force",
  "scooter",
  "slim"
]);

const SIZE_PHRASE_ANCHORS = new Set([
  "marime",
  "marimea",
  "size"
]);

export function normalizeText(value = "") {
  // Most vocabulary lookups are already lowercase ASCII words. Model and
  // capacity rewrites require digits, except for joined "samsunggalaxy".
  if (typeof value === "string" && /^[a-z]+$/.test(value) && !value.startsWith("samsung")) return value;
  return normalizeCapacityTerms(normalizeModelTerms(value))
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(value = "") {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token && !STOP_WORDS.has(token));
}

function hasAnyToken(tokens, terms) {
  return [...terms].some((term) => tokens.has(normalizeText(term)));
}

function includesAnyPhrase(text, phrases) {
  const textTokens = new Set(tokenize(text));
  return phrases.some((phrase) => textHasTerm(text, textTokens, phrase));
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getTokenVariants(token) {
  const normalized = normalizeText(token);
  const variants = Object.hasOwn(TOKEN_VARIANTS, normalized) ? TOKEN_VARIANTS[normalized] : [];
  return petForms(normalized) || [normalized, ...variants];
}

function tokenSetHasTerm(tokens, term) {
  return getTokenVariants(term).some((variant) => tokens.has(variant));
}

function textHasTerm(text, tokens, term) {
  const normalizedTerm = normalizeText(term);
  if (!normalizedTerm) {
    return false;
  }
  if (normalizedTerm.includes(" ")) {
    return new RegExp(`(?:^| )${escapeRegExp(normalizedTerm)}(?: |$)`).test(text);
  }
  return tokenSetHasTerm(tokens, normalizedTerm);
}

function textStartsWithTerm(text, term) {
  const normalizedTerm = normalizeText(term);
  if (!normalizedTerm) {
    return false;
  }
  if (normalizedTerm.includes(" ")) {
    return text === normalizedTerm || text.startsWith(`${normalizedTerm} `);
  }
  return getTokenVariants(normalizedTerm).some((variant) => text === variant || text.startsWith(`${variant} `));
}

function hasPadelProductEvidence(text, textTokens, queryProfile) {
  if (queryProfile.taxonomy !== PRODUCT_TAXONOMY.padel) {
    return false;
  }

  const evidenceTerms = queryProfile.taxonomy.racketEvidence || [];
  return evidenceTerms.some((term) => textHasTerm(text, textTokens, term));
}

function hasRequiredTokenEvidence(text, textTokens, token, queryProfile) {
  if (tokenSetHasTerm(textTokens, token)) {
    return true;
  }

  // Romanian drill listings commonly spell out the product instead of using
  // "bormasina". Keep brand/model and accessory checks unchanged.
  if (normalizeText(token) === "bormasina" && /\bmasina de gaurit\b/.test(normalizeText(text))) {
    return true;
  }

  if (["padel", "padla"].includes(normalizeText(token)) && hasPadelProductEvidence(text, textTokens, queryProfile)) {
    return true;
  }

  return false;
}

function isStructuredModelToken(token) {
  const normalized = normalizeText(token);
  return /^(?:[a-z]+\d+[a-z0-9]*|\d+[a-z]+[a-z0-9]*)$/.test(normalized);
}

function isStrictRequiredToken(token) {
  const normalized = normalizeText(token);
  return normalized.length >= 4 || normalized === "tv" ||
    STRICT_VARIANT_TOKENS.has(normalized) ||
    isStructuredModelToken(normalized);
}

function getMissingContextualPhrases(text, queryProfile) {
  const missing = [];
  const tokens = queryProfile.tokens || [];
  const textTokens = new Set(tokenize(text));

  for (let index = 0; index < tokens.length - 1; index += 1) {
    const token = normalizeText(tokens[index]);
    const nextToken = normalizeText(tokens[index + 1]);

    const requiresModelPhrase = MODEL_PHRASE_ANCHORS.has(token) &&
      (/^\d+$/.test(nextToken) || isStructuredModelToken(nextToken));
    const requiresSizePhrase = SIZE_PHRASE_ANCHORS.has(token) &&
      /^[a-z0-9]{1,4}$/.test(nextToken);

    if (!requiresModelPhrase && !requiresSizePhrase) {
      continue;
    }

    const phrase = `${token} ${nextToken}`;
    if (!textHasTerm(text, textTokens, phrase)) {
      missing.push(phrase);
    }
  }

  return missing;
}

function getProductTaxonomy(normalizedQuery) {
  return Object.entries(PRODUCT_TAXONOMY).find(([, config]) =>
    config.aliases.some((alias) => normalizedQuery.includes(normalizeText(alias)))
  )?.[1] || null;
}

export function getQueryBrandTerms(query) {
  const normalizedQuery = normalizeText(query);
  const tokenSet = new Set(tokenize(query));
  const brandTerms = new Set();

  for (const brandConfig of BRAND_ALIASES) {
    const matchedAliases = brandConfig.aliases.filter((alias) => {
      const normalizedAlias = normalizeText(alias);
      const aliasTokens = tokenize(alias);
      return aliasTokens.length > 1
        ? normalizedQuery.includes(normalizedAlias)
        : tokenSet.has(normalizedAlias);
    });

    if (!matchedAliases.length) {
      continue;
    }

    for (const token of tokenize(brandConfig.brand)) {
      brandTerms.add(token);
    }
    for (const alias of matchedAliases) {
      for (const token of tokenize(alias)) {
        brandTerms.add(token);
      }
    }
  }

  return [...brandTerms];
}

function parseQueryType({ normalized, tokens, taxonomy }) {
  const tokenSet = new Set(tokens);
  const accessoryHeads = new Set([
    ...ACCESSORY_HEADS.map(normalizeText),
    ...(taxonomy?.accessories || []).map(normalizeText)
  ]);

  if (hasAnyToken(tokenSet, NEGATIVE_INTENTS.wanted)) {
    return "wanted";
  }
  if (hasAnyToken(tokenSet, NEGATIVE_INTENTS.service)) {
    return "service";
  }
  if (
    includesAnyPhrase(normalized, NEGATIVE_PHRASES.part) ||
    includesAnyPhrase(normalized, CONTEXTUAL_SPARE_PART_PHRASES) ||
    hasAnyToken(tokenSet, SPARE_PART_HEADS)
  ) {
    return "spare_part";
  }
  if (hasAnyToken(tokenSet, NEGATIVE_INTENTS.broken)) {
    return "broken_or_for_parts";
  }
  if (hasAnyToken(tokenSet, accessoryHeads)) {
    return "accessory";
  }
  return "main_product";
}

function getQueryProfile(query) {
  const normalized = normalizeText(query);
  const baseTokens = tokenize(query);
  const expandedTokens = new Set(baseTokens);
  const brandTerms = getQueryBrandTerms(query);
  const categories = new Set();
  const taxonomy = getProductTaxonomy(normalized);
  const understanding = understandMarketplaceQuery(query);
  const tokenSet = new Set(baseTokens);
  const hasVehicleBrand = [...VEHICLE_BRANDS].some((brand) => tokenSet.has(brand));

  for (const alias of QUERY_ALIASES) {
    if (alias.patterns.some((pattern) => normalized.includes(pattern))) {
      if (alias.category) {
        categories.add(alias.category);
      }
      for (const token of alias.tokens) {
        expandedTokens.add(token);
      }
    }
  }
  for (const token of brandTerms) {
    expandedTokens.add(token);
  }
  if (taxonomy?.category) {
    categories.add(taxonomy.category);
  }
  if (understanding.category) {
    categories.add(understanding.category);
  }
  for (const token of tokenize([understanding.make, understanding.model].filter(Boolean).join(" "))) {
    expandedTokens.add(token);
  }
  if (hasVehicleBrand) {
    categories.add("vehicle");
  }

  return {
    normalized,
    tokens: baseTokens,
    expandedTokens: [...expandedTokens],
    brandTerms,
    categories: [...categories],
    taxonomy,
    understanding,
    queryType: parseQueryType({ normalized, tokens: baseTokens, taxonomy }),
    productHead: understanding.model || baseTokens.find((token) => {
      const allAccessoryHeads = [
        ...ACCESSORY_HEADS,
        ...(taxonomy?.accessories || [])
      ].map(normalizeText);
      return !allAccessoryHeads.includes(token) && !SPARE_PART_HEADS.map(normalizeText).includes(token);
    }) || baseTokens.at(-1) || ""
  };
}

function hasVehicleListingEvidence(text, queryProfile) {
  if (!queryProfile.categories.includes("vehicle") || queryProfile.queryType !== "main_product") {
    return true;
  }

  const normalized = normalizeText(text);
  const tokens = new Set(tokenize(normalized));
  const make = normalizeText(queryProfile.understanding?.make || "");
  const model = normalizeText(queryProfile.understanding?.model || "");
  const hasMake = Boolean(make && textHasTerm(normalized, tokens, make));
  const hasModel = Boolean(model && textHasTerm(normalized, tokens, model));
  const hasVehicleLanguage = [
    "autoturism", "benzina", "cabrio", "coupe", "diesel", "dsg", "ecoboost",
    "hibrid", "hybrid", "inmatriculat", "km", "quattro", "sedan", "tdi", "xdrive"
  ].some((term) => textHasTerm(normalized, tokens, term));
  const hasYear = /\b(?:19[8-9]\d|20[0-3]\d)\b/.test(normalized);
  const hasEngineOrTrim = /\b(?:\d(?:[.,]\d)?\s*(?:tdi|dci|tsi|litri?)|v[468]|gt|gti|rs|amg|mhev|phev)\b/.test(normalized);

  return hasMake || hasVehicleLanguage || (hasModel && (hasYear || hasEngineOrTrim));
}

function includesToken(tokens, term) {
  return tokenSetHasTerm(tokens, term);
}

function isPhoneBatteryHealthSignal(text, queryProfile, term) {
  if (!queryProfile.categories.includes("phone") || !["baterie", "battery", "acumulator"].includes(normalizeText(term))) {
    return false;
  }

  return /\b(?:baterie|battery|bh|akku|acumulator)[^\d]{0,12}\d{2,3}\s*%?|\b\d{2,3}\s*%?\s*(?:baterie|battery|bh|akku|acumulator)/i.test(text);
}

function productIntentEvidence(text, title, queryProfile) {
  if (queryProfile.queryType !== "main_product") return text;
  const normalizedTitle = normalizeText(title);
  // A drill sold without its battery is still a drill.
  if (/^(?:masina de gaurit|bormasina)\b/.test(normalizedTitle)) {
    text = text.replace(/\bfara acumulator si incarcator incluse\b/g, " ");
  }
  // A product-led offer with an explicitly included accessory differs
  // from a listing whose subject is the accessory itself.
  if (/^(?:(?:vand|telefon|smartphone|laptop|apple|google|samsung)\s+)*(?:iphone|galaxy|pixel|macbook|ipad|thinkpad)\b/.test(normalizedTitle)) {
    text = text.replace(/\b(?:cu|include|inclus|with|plus|bonus|cadou) (?:o |un )?(?:husa|folie|incarcator|cablu|charger|case|cutie)(?: si (?:husa|folie|incarcator|cablu|charger|case|cutie))*\b/g, " ");
  }
  const streamingTitle = /^(?:(?:vand|media player|player|dispozitiv)\s+)*apple tv\b/.test(normalizedTitle);
  if (streamingTitle) return text.replace(/\b(?:cu|include|inclus|with) (?:telecomanda|remote)(?: siri)?\b/g, " ");
  const phoneTitle = /^(?:(?:vand|telefon|mobil|smartphone|apple|samsung)\s+)*(?:iphone\s*\d|(?:samsung\s*(?:galaxy\s*)?|galaxy\s*)[sa]\d)/.test(normalizedTitle);
  if (phoneTitle) {
    return text
      .replace(/\b(?:adus|importat) din usa\b|\bmodel usa\b/g, " ")
      .replace(/\b(?:dual|single|nano) sim\b/g, " ")
      .replace(/\b(?:baterie|acumulator|display|ecran) (?:noua?|schimbat[ae]?|inlocuit[ae]?)\b/g, " ");
  }
  const consoleTitle = /^(?:(?:vand|consola|sony|microsoft)\s+)*(?:ps[45]|playstation|xbox|nintendo)\b/.test(normalizedTitle);
  if (consoleTitle) return text.replace(/\b(?:cu|include|inclus|plus) (?:\d+ |un |doua )?(?:controller(?:e)?|manet[ae]|jocuri|joc)(?: (?:si|cu) (?:\d+ )?(?:jocuri|controller(?:e)?|manet[ae]))?\b/g, " ");
  return text;
}

function findNegativeMatches(text, queryProfile) {
  const queryTokenSet = new Set(queryProfile.expandedTokens);
  const textTokens = new Set(tokenize(text));
  const matches = [];

  for (const [intent, terms] of Object.entries(NEGATIVE_INTENTS)) {
    for (const term of terms) {
      if (includesToken(queryTokenSet, term)) {
        continue;
      }
      if (includesToken(textTokens, term) && !isPhoneBatteryHealthSignal(text, queryProfile, term)) {
        matches.push({ intent, term });
      }
    }
  }

  for (const [intent, phrases] of Object.entries(NEGATIVE_PHRASES)) {
    for (const phrase of phrases) {
      const normalizedPhrase = normalizeText(phrase);
      if (queryProfile.normalized.includes(normalizedPhrase)) {
        continue;
      }
      if (textHasTerm(text, textTokens, phrase)) {
        matches.push({ intent, term: phrase });
      }
    }
  }

  const categoriesForExclusions = queryProfile.queryType === "main_product"
    ? queryProfile.categories
    : queryProfile.categories.filter((category) => category !== "vehicle");

  for (const category of categoriesForExclusions) {
    for (const term of CATEGORY_EXCLUSIONS[category] || []) {
      const normalizedTerm = normalizeText(term);
      if (textHasTerm(queryProfile.normalized, queryTokenSet, normalizedTerm)) {
        continue;
      }
      if (textHasTerm(text, textTokens, normalizedTerm)) {
        matches.push({ intent: "irrelevant", term });
      }
    }
  }

  return matches;
}

function getMatchStats(title, text, queryProfile) {
  const titleText = normalizeText(title);
  const titleTokens = new Set(tokenize(title));
  const textTokens = new Set(tokenize(text));
  const requiredTokens = queryProfile.tokens;
  const brandTerms = queryProfile.brandTerms || [];
  const brandTokenSet = new Set(brandTerms);
  const nonBrandRequiredTokens = requiredTokens.filter((token) => !brandTokenSet.has(token));
  const requiredNumberTokens = requiredTokens.filter((token) => /^\d+$/.test(token));
  const expandedTokens = queryProfile.expandedTokens;
  const titleMatches = requiredTokens.filter((token) => hasRequiredTokenEvidence(titleText, titleTokens, token, queryProfile));
  const textMatches = requiredTokens.filter((token) => hasRequiredTokenEvidence(text, textTokens, token, queryProfile));
  const missingRequiredTokens = requiredTokens.filter((token) => !hasRequiredTokenEvidence(text, textTokens, token, queryProfile));
  const missingCriticalTokens = nonBrandRequiredTokens.filter((token) =>
    isStrictRequiredToken(token) &&
    !/^\d+$/.test(token) &&
    !hasRequiredTokenEvidence(text, textTokens, token, queryProfile)
  ).concat(getMissingContextualPhrases(text, queryProfile));
  const brandTitleMatches = brandTerms.filter((token) => tokenSetHasTerm(titleTokens, token));
  const brandTextMatches = brandTerms.filter((token) => tokenSetHasTerm(textTokens, token));
  const numberMatches = requiredNumberTokens.filter((token) => tokenSetHasTerm(textTokens, token));
  const expandedMatches = expandedTokens.filter((token) => tokenSetHasTerm(textTokens, token));

  return {
    exactPhrase: Boolean(queryProfile.normalized && titleText.includes(queryProfile.normalized)),
    titleMatches,
    textMatches,
    brandTitleMatches,
    brandTextMatches,
    brandCount: brandTerms.length ? 1 : 0,
    numberMatches,
    expandedMatches,
    missingRequiredTokens,
    missingCriticalTokens,
    requiredCount: requiredTokens.length,
    requiredNumberCount: requiredNumberTokens.length
  };
}

// Compare explicit title identities only. Description comparisons, broad
// family queries and missing specs are not proof of a different model.
const MODEL_FAMILIES = [
  /\bedge\s*\d{2}(?:\s*(?:neo|pro|fusion|ultra))?\b/,
  /\bipad\s*(?:mini|air|pro)\b/,
  /\b(?:flip|charge)\s*\d+\b/,
  /\beos\s*(r[135678]|r10|r50|r100)\b/,
  /\bsony\s*(a[679]\d{0,3}[crs]?)\b/,
  /\bnikon\s*(z\d{1,2})\b/,
  /\b(?:submariner|datejust|daytona|yacht master|gmt master|explorer|speedmaster|seamaster)\b/,
  /\b(?:neverfull|speedy|alma|pochette metis|onthego|birkin|kelly)\b/,
  /\bpixel\s*\d{1,2}a?(?:\s*(?:pro|xl|fold))*(?=\b)/,
  /\bredmi\s*note\s*\d{1,2}[a-z]?(?:\s*(?:pro|plus|ultra))*(?=\b)/,
  /\b(?:rtx|gtx)\s*\d{3,4}(?:\s*(?:ti|super))*(?=\b)/,
  /\bmacbook\s*(?:air|pro)\b/,
  /\b(?:wh|wf)\s*\d{3,4}xm\d+\b/,
  /\bmonitor\b[^0-9]{0,30}([1-5]\d)(?!\s*(?:hz|ms|w|cm)\b)(?:\s*(?:inch|inci))?\b/
];

function conflictingTitleModel(query, title) {
  for (const pattern of MODEL_FAMILIES) {
    const expected = query.match(pattern);
    if (!expected) continue;
    const listed = title.match(pattern);
    if (!listed) continue;
    const key = match => (match[1] || match[0]).replace(/\s/g, "");
    if (key(expected) !== key(listed)) return true;
  }
  return false;
}

function detectModelVariantMismatch({ title, text, queryProfile }) {
  const normalizedTitle = normalizeText(title);
  const normalizedText = normalizeText(text);
  const queryTokens = new Set(queryProfile.tokens);
  const titleTokens = new Set(tokenize(normalizedTitle));
  const textTokens = new Set(tokenize(normalizedText));
  if (conflictsWithPetSpecies(queryTokens, titleTokens)) {
    return { mismatch: true, reason: "pet_species_mismatch" };
  }
  // A description can mention upgrades and comparisons to other products.
  // Explicit title specs take precedence over that secondary evidence.
  const boschFamily = queryProfile.normalized.match(/\bbosch\s+(gsb|gsh|gsr|gbh|gws|gst)\b/);
  if (boschFamily && !new RegExp("\\b" + boschFamily[1] + "(?:\\d|\\b)").test(normalizedTitle)) {
    return { mismatch: true, reason: "bosch_family_mismatch" };
  }
  const hasTitlePhoneModel = /\b(?:iphone\s*\d|(?:samsung\s*(?:galaxy\s*)?|galaxy\s*)[sa]\d)/.test(normalizedTitle);
  const explicitTitleVariant = ["pro", "max", "mini", "plus", "ultra", "fe", "edge"].some(token => titleTokens.has(token));
  const description = normalizedText.slice(normalizedTitle.length).trim();
  const variantEvidence = description
    .split(/\b(?:nu este|nu e|nu sunt|fara|schimb|upgrade|comparabil|comparatie|similar|alternativa)\b/)[0];
  const phoneModelPattern = /\b(iphone\s*\d{1,2}e?|(?:samsung\s*(?:galaxy\s*)?|galaxy\s*)[sa]\d{2})\b((?:\s+(?:pro|max|mini|plus|ultra|fe|edge)\b)*)/g;
  const modelKey = value => value.replace(/(?:samsung|galaxy)\s*/g, "").replace(/\s+/g, "");
  const titleModel = [...normalizedTitle.matchAll(phoneModelPattern)][0]?.[1];
  const descriptionVariants = [...variantEvidence.matchAll(phoneModelPattern)]
    .filter(match => titleModel && modelKey(match[1]) === modelKey(titleModel))
    .flatMap(match => tokenize(match[2]));
  const listingTokens = hasTitlePhoneModel
    ? new Set([...titleTokens, ...(!explicitTitleVariant ? descriptionVariants : [])])
    : new Set([...titleTokens, ...textTokens]);

  function findStorageGb(value) {
    return [...value.matchAll(/\b(64|128|256|512|1024|2048|4096|8192)\s*(?:gb|g)\b(?!\s*ram)|\b([1248])\s*tb\b/g)]
      .map(match => match[2] ? Number(match[2]) * 1024 : Number(match[1]));
  }

  function findIphoneModels(value) {
    return [...value.matchAll(/\biphone\s*(\d{1,2}e?)\b/g)]
      .map((match) => match[1]);
  }

  function findGalaxyModels(value) {
    return [...value.matchAll(/\b(?:samsung\s*(?:galaxy\s*)?|galaxy\s*)(s\d{2}|a\d{2}|z\s*flip\s*\d|z\s*fold\s*\d)\b/g)]
      .map((match) => normalizeText(match[1]));
  }

  const requested = queryProfile.normalized;
  // Do not infer a production year from warranty or invoice dates.
  if (/\b(?:macbook|laptop|thinkpad|iphone|ipad|watch|pixel|galaxy)\b/.test(requested)) {
    const year = /\b20[12]\d\b/;
    const requestedYear = requested.match(year)?.[0];
    const titleYear = normalizedTitle.match(year)?.[0];
    if (requestedYear && titleYear && requestedYear !== titleYear &&
        !/\b(?:garantie|warranty|factura|achizitionat|cumparat|pana|valabil)\b/.test(normalizedTitle)) {
      return { mismatch: true, reason: "model_year_mismatch" };
    }
  }
  if (/\b(?:macbook|ipad|imac|mac mini|mac studio)\b/.test(requested)) {
    const chip = /\bm[1-9](?:\s+(?:pro|max|ultra))?\b/;
    const wanted = requested.match(chip)?.[0];
    const present = normalizedTitle.match(chip)?.[0];
    if (wanted && present && wanted !== present) return { mismatch: true, reason: "chip_mismatch" };
  }
  if (/\b(?:eos|sony|nikon)\b/.test(requested)) {
    const revision = /\b(?:mark |mk ?)?(ii|iii|iv|vi|vii|viii)\b|\b(?:mark |mk ?)([2-8])\b/;
    const version = value => {
      const match = value.match(revision);
      return match?.[2] || (match?.[1] && String(["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii"].indexOf(match[1])));
    };
    const wanted = version(requested);
    const present = version(normalizedTitle);
    if (wanted && present && wanted !== present) return { mismatch: true, reason: "revision_mismatch" };
  }
  if (conflictingTitleModel(queryProfile.normalized, normalizedTitle)) {
    return { mismatch: true, reason: "title_model_mismatch" };
  }

  const queryStorage = findStorageGb(queryProfile.normalized);
  const titleStorage = findStorageGb(normalizedTitle);
  const listingStorage = titleStorage.length ? titleStorage : findStorageGb(normalizedText);
  if (queryStorage.length && listingStorage.length && !listingStorage.some((value) => queryStorage.includes(value))) {
    return { mismatch: true, reason: "storage_mismatch" };
  }

  const queryIphoneModels = findIphoneModels(queryProfile.normalized);
  const titleIphoneModels = findIphoneModels(normalizedTitle);
  const listingIphoneModels = titleIphoneModels.length ? titleIphoneModels : findIphoneModels(normalizedText);
  if (queryIphoneModels.length && listingIphoneModels.length && !listingIphoneModels.some((model) => queryIphoneModels.includes(model))) {
    return { mismatch: true, reason: "iphone_model_mismatch" };
  }

  const queryGalaxyModels = findGalaxyModels(queryProfile.normalized);
  const titleGalaxyModels = findGalaxyModels(normalizedTitle);
  const listingGalaxyModels = titleGalaxyModels.length ? titleGalaxyModels : findGalaxyModels(normalizedText);
  if (queryGalaxyModels.length && listingGalaxyModels.length && !listingGalaxyModels.some((model) => queryGalaxyModels.includes(model))) {
    return { mismatch: true, reason: "galaxy_model_mismatch" };
  }

  const queryHasPro = queryTokens.has("pro");
  const queryHasMax = queryTokens.has("max");
  const titleHasPro = listingTokens.has("pro");
  const titleHasMax = listingTokens.has("max");

  const queryWantsProOnly = queryHasPro && !queryHasMax;
  const queryWantsProMax = queryHasPro && queryHasMax;
  const titleIsProOnly = titleHasPro && !titleHasMax;
  const titleIsProMax = titleHasPro && titleHasMax;

  if ((queryIphoneModels.length || queryGalaxyModels.length) && queryHasPro && !titleHasPro) {
    return { mismatch: true, reason: "missing_pro" };
  }

  if (queryWantsProOnly && titleIsProMax) {
    return { mismatch: true, reason: "pro_vs_pro_max" };
  }
  if (queryWantsProMax && titleIsProOnly) {
    return { mismatch: true, reason: "pro_max_vs_pro" };
  }

  const strictVariantTokens = ["mini", "plus", "ultra", ...(queryGalaxyModels.length ? ["fe", "edge"] : [])];
  for (const variant of strictVariantTokens) {
    const queryHasVariant = queryTokens.has(variant);
    const listingHasVariant = listingTokens.has(variant);
    if (queryHasVariant !== listingHasVariant && (queryIphoneModels.length || queryGalaxyModels.length)) {
      return { mismatch: true, reason: queryHasVariant ? "missing_" + variant : "extra_" + variant };
    }
  }

  if ((queryIphoneModels.length || queryGalaxyModels.length) && !queryHasPro && titleHasPro) {
    return { mismatch: true, reason: "extra_pro" };
  }

  return { mismatch: false, reason: "" };
}

function detectCatalogListingMismatch({ title, queryProfile }) {
  if (!queryProfile.categories.includes("phone")) {
    return { mismatch: false, reason: "" };
  }

  const queryModelNumbers = queryProfile.tokens.filter((token) => /^\d{2}$/.test(token));
  if (!queryModelNumbers.length || !queryProfile.tokens.includes("iphone")) {
    return { mismatch: false, reason: "" };
  }

  const titleText = normalizeText(title);
  const listingModelNumbers = [...titleText.matchAll(/\biphone\s*(\d{2})(?:e)?\b/g)]
    .map((match) => match[1]);
  const distinctListingModels = [...new Set(listingModelNumbers)];
  const distinctOtherModels = distinctListingModels.filter((model) => !queryModelNumbers.includes(model));

  if (distinctListingModels.length >= 2 && distinctOtherModels.length) {
    return { mismatch: true, reason: "multi_model_catalog" };
  }

  return { mismatch: false, reason: "" };
}

function buildKeywordSignals({ queryProfile, matchStats, negativeMatches, variantMatch }) {
  const matchedTitleKeywords = [
    ...matchStats.titleMatches,
    ...matchStats.brandTitleMatches
  ];
  const matchedTextKeywords = [
    ...matchStats.textMatches,
    ...matchStats.brandTextMatches,
    ...matchStats.expandedMatches
  ];
  const matchedKeywords = [...new Set([...matchedTitleKeywords, ...matchedTextKeywords])];
  const missingKeywords = [...new Set([
    ...matchStats.missingRequiredTokens,
    ...matchStats.missingCriticalTokens
  ])];
  const negativeKeywords = [...new Set(negativeMatches.map((match) => match.term).filter(Boolean))];

  return {
    queryKeywords: [...queryProfile.tokens],
    expandedKeywords: [...queryProfile.expandedTokens],
    brandKeywords: [...queryProfile.brandTerms],
    matchedKeywords,
    matchedTitleKeywords: [...new Set(matchedTitleKeywords)],
    missingKeywords,
    negativeKeywords,
    variantMismatch: variantMatch.mismatch ? variantMatch.reason : null
  };
}

function getIntentType(negativeMatches, matchStats) {
  if (!matchStats.requiredCount || (matchStats.textMatches.length === 0 && matchStats.expandedMatches.length === 0)) {
    return "weak_match";
  }
  if (matchStats.requiredNumberCount && matchStats.numberMatches.length < matchStats.requiredNumberCount) {
    return "weak_match";
  }

  const priority = ["wanted", "service", "part", "broken", "irrelevant", "commercial"];
  const firstNegative = priority.find((intent) => negativeMatches.some((match) => match.intent === intent));
  return firstNegative || "product";
}

// These nouns can be legitimate products in their own right. Restrict
// accessory intent to a compatible host product and a leading noun. This
// preserves both explicit part searches and product-first bundle titles.
const COMPONENT_CONTEXTS = [
  [/\bpat\b/, /^(?:lenjerie|cearsaf|saltea|somiera)\b/],
  [/\b(?:trotineta|bicicleta)\b/, /^(?:roata|roti|ghidon|frana|maneta|anvelopa)\b/],
  [/\b(?:ceas|watch|rolex|omega|cartier)\b/, /^(?:curea|bratara|cadran|mecanism|rotor|bezel|veriga)\b/],
  [/\b(?:geanta|poseta|rucsac|neverfull|speedy|birkin|kelly)\b/, /^(?:curea|bareta|maner|lant|organizator|dustbag)\b/],
  [/\b(?:laptop|macbook|thinkpad|iphone|ipad|galaxy|pixel)\b/, /^(?:display|ecran|tastatura|baterie|incarcator|touchpad|carcasa|placa de baza)\b/],
  [/\b(?:chitara|vioara|violoncel|mandolina|ukulele|bas)\b/, /^(?:corzi|coarda|arcus|pene|pana|calus)\b/],
  [/\b(?:pian|clapa|clape|orga|sintetizator)\b/, /^(?:pedala|pedale|banca|scaun)\b/],
  [/\b(?:racheta|paleta|tastatura|chitara|vioara)\b/, /^(?:husa|huse|toc|tocuri)\b/],
  [/\b(?:cort|prelata)\b/, /^(?:bete|tije|cuie|tarusi)\b/],
  [/\b(?:frigider|congelator|espressor|aparat cafea|cuptor)\b/, /^(?:raft|sertar|tava|garnitura|filtru)\b/],
  [/\bscaun\b/, /^(?:roti|role|piston|cotiere)\b/],
  [/\bmasa\b/, /^(?:fata de masa|picioare|blat)\b/],
  [/\b(?:casti|headphones|sennheiser|beyerdynamic|airpods|(?:wh|wf)\s*\d{3,4}xm\d+)\b/, /^(?:pernite|bureti|earpads|pads|earcups|banda de cap)\b/],
  [/\b(?:rtx|gtx|placa video|gpu)\b/, /^(?:ventilator|ventilatoare|radiator|backplate)\b/],
  [/\b(?:aparat foto|eos|dslr|mirrorless|sony a[679]|nikon z[0-9])\b/, /^(?:obiectiv|obiective|blitz|parasolar)\b/]
];

function leadsWithUnrequestedComponent(title, query) {
  const subject = title.replace(/^(?:vand |ofer )?(?:set (?:de )?)?/, "");
  return COMPONENT_CONTEXTS.some(([host, part]) =>
    host.test(query) && part.test(subject) && !part.test(query) &&
    !query.split(" ").includes(subject.split(" ")[0]));
}

function getListingType({ title, text, queryProfile, negativeMatches }) {
  const titleText = normalizeText(title);
  const titleTokens = new Set(tokenize(title));
  const textTokens = new Set(tokenize(text));
  const allAccessoryHeads = [
    ...ACCESSORY_HEADS,
    ...(queryProfile.taxonomy?.accessories || [])
  ].map(normalizeText);
  const allSparePartHeads = SPARE_PART_HEADS.map(normalizeText);
  const queryAnchors = queryProfile.expandedTokens.map(normalizeText);
  const brandAnchorSet = new Set((queryProfile.brandTerms || []).map(normalizeText));
  const productAnchors = queryAnchors.filter((token) => !brandAnchorSet.has(token));
  const hasAnchor = queryAnchors.some((token) => textHasTerm(titleText, textTokens, token));
  const hasAccessoryHead = allAccessoryHeads.some((term) => textHasTerm(titleText, textTokens, term));
  const hasSparePartHead = allSparePartHeads.some((term) =>
    textHasTerm(titleText, textTokens, term) &&
    !isPhoneBatteryHealthSignal(titleText, queryProfile, term)
  ) ||
    includesAnyPhrase(titleText, CONTEXTUAL_SPARE_PART_PHRASES);
  const startsWithProductAnchor = productAnchors.some((anchor) => textStartsWithTerm(titleText, anchor));
  const productWithAccessory = BUNDLE_MARKERS.some((marker) => textHasTerm(titleText, titleTokens, marker)) &&
    hasAnchor &&
    hasAccessoryHead;
  const accessorySet = ["set", "pachet", "kit"].some((marker) => textStartsWithTerm(titleText, marker)) &&
    hasAnchor &&
    hasAccessoryHead;
  const startsWithAccessory = allAccessoryHeads.some((term) => textStartsWithTerm(titleText, term));
  // Only test head/anchor combinations when they can change the verdict.
  const clearAccessoryMatch = hasAnchor && hasAccessoryHead && (
    accessorySet || startsWithAccessory ||
    allAccessoryHeads.some((term) => {
      const head = normalizeText(term);
      return productAnchors.some((anchor) =>
        titleText.includes(`${head} ${anchor}`) ||
        titleText.includes(`${head} pentru ${anchor}`) ||
        titleText.includes(`${head} for ${anchor}`) ||
        titleText.includes(`${anchor} ${head}`)
      );
    })
  );

  if (negativeMatches.some((match) => match.intent === "wanted")) {
    return "wanted";
  }
  if (negativeMatches.some((match) => match.intent === "service")) {
    return "service";
  }
  if (negativeMatches.some((match) => match.intent === "broken")) {
    return "broken_or_for_parts";
  }
  if (hasAnchor && leadsWithUnrequestedComponent(titleText, queryProfile.normalized)) {
    return "spare_part";
  }
  if (queryProfile.queryType === "accessory" && hasAnchor && hasAccessoryHead) {
    return "accessory";
  }
  if (includesAnyPhrase(text, NEGATIVE_PHRASES.part) || hasSparePartHead) {
    return "spare_part";
  }

  const anchorUsedAsAttribute = productAnchors.some((anchor) =>
    ATTRIBUTE_MATCH_MARKERS.some((marker) => titleText.includes(`${normalizeText(marker)} ${anchor}`))
  );
  const basketballRimWithNet = queryProfile.taxonomy === PRODUCT_TAXONOMY.basketball_hoop &&
    (titleTokens.has("inel") || titleTokens.has("panou")) &&
    (titleTokens.has("plasa") || titleTokens.has("plase") || titleTokens.has("net"));

  if (basketballRimWithNet) {
    return "main_product";
  }
  if (
    queryProfile.queryType === "main_product" &&
    startsWithProductAnchor &&
    !startsWithAccessory &&
    !negativeMatches.some((match) => match.intent === "part" || match.intent === "irrelevant")
  ) {
    return "main_product";
  }
  if (queryProfile.queryType === "main_product" && anchorUsedAsAttribute && !startsWithProductAnchor) {
    return "weak_match";
  }
  // If the listing is clearly an accessory-for-product phrase, keep it as accessory
  // even when it also contains generic bundle markers like "set" or "pachet".
  if (clearAccessoryMatch) {
    return "accessory";
  }
  if (productWithAccessory) {
    return "bundle";
  }
  if (negativeMatches.some((match) => match.intent === "part" || match.intent === "irrelevant")) {
    return "spare_part";
  }
  if (!matchStatsHasProductEvidence(titleTokens, queryProfile)) {
    return "weak_match";
  }

  return "main_product";
}

function matchStatsHasProductEvidence(titleTokens, queryProfile) {
  if (!queryProfile.tokens.length) {
    return false;
  }
  const requiredNumberTokens = queryProfile.tokens.filter((token) => /^\d+$/.test(token));
  if (requiredNumberTokens.some((token) => !tokenSetHasTerm(titleTokens, token))) {
    return false;
  }
  return queryProfile.tokens.some((token) => tokenSetHasTerm(titleTokens, token)) ||
    queryProfile.expandedTokens.some((token) => tokenSetHasTerm(titleTokens, token));
}

function scoreTypeCompatibility(queryType, listingType) {
  if (listingType === "wanted" || listingType === "service" || listingType === "broken_or_for_parts" || listingType === "weak_match") {
    return 0;
  }

  if (queryType === "accessory") {
    if (listingType === "accessory") {
      return 1;
    }
    if (listingType === "bundle") {
      return 0.65;
    }
    return 0.25;
  }

  if (queryType === "spare_part") {
    return listingType === "spare_part" ? 1 : 0.2;
  }

  if (queryType === "main_product") {
    if (listingType === "main_product") {
      return 1;
    }
    if (listingType === "bundle") {
      return 0.85;
    }
    if (listingType === "accessory") {
      return 0.15;
    }
    if (listingType === "spare_part") {
      return 0.05;
    }
  }

  return 0;
}

function scoreRelevance({ item, queryProfile, negativeMatches, matchStats, typeCompatibilityScore }) {
  let score = 0;

  if (matchStats.exactPhrase) {
    score += 45;
  }

  if (matchStats.requiredCount) {
    score += Math.round((matchStats.titleMatches.length / matchStats.requiredCount) * 35);
    score += Math.round((matchStats.textMatches.length / matchStats.requiredCount) * 15);
  }
  if (matchStats.brandCount) {
    const brandTitleRatio = Math.min(1, matchStats.brandTitleMatches.length / matchStats.brandCount);
    const brandTextRatio = Math.min(1, matchStats.brandTextMatches.length / matchStats.brandCount);
    score += Math.round(brandTitleRatio * 24);
    score += Math.round(brandTextRatio * 10);
    if (!matchStats.brandTextMatches.length) {
      score -= 18;
    }
  }

  score += Math.min(matchStats.expandedMatches.length * 3, 12);
  if (
    matchStats.requiredCount > 1 &&
    matchStats.expandedMatches.length >= 2 &&
    matchStats.titleMatches.length < matchStats.requiredCount
  ) {
    score += 10;
  }
  if (matchStats.requiredCount && !matchStats.titleMatches.length && matchStats.expandedMatches.length) {
    score += 35;
  }
  if (matchStats.requiredCount && !matchStats.textMatches.length && matchStats.expandedMatches.length) {
    score += 15;
  }

  if (item.price) {
    score += 10;
  }

  for (const match of negativeMatches) {
    if (match.intent === "wanted" || match.intent === "service") {
      score -= 60;
    } else if (match.intent === "part" || match.intent === "broken" || match.intent === "irrelevant") {
      score -= 45;
    } else {
      score -= 25;
    }
  }

  if (
    matchStats.requiredCount > 1 &&
    matchStats.titleMatches.length <= 1 &&
    matchStats.expandedMatches.length <= 1 &&
    !matchStats.exactPhrase
  ) {
    score -= 20;
  }
  if (matchStats.requiredNumberCount && matchStats.numberMatches.length < matchStats.requiredNumberCount) {
    score -= 50;
  }
  if (matchStats.brandCount && !matchStats.brandTitleMatches.length && matchStats.titleMatches.length < matchStats.requiredCount) {
    score -= 12;
  }
  if (matchStats.missingCriticalTokens.length) {
    score -= Math.min(95, matchStats.missingCriticalTokens.length * 55);
  }
  score += Math.round((typeCompatibilityScore - 0.5) * 40);

  return Math.max(0, Math.min(100, score));
}

export function classifyListingIntent(item, query) {
  return classifyWithProfile(item, query, getQueryProfile(query));
}

// One immutable query per batch. Do no profile work for empty or blocked batches.
export function createListingClassifier(query) {
  let profile;
  return item => classifyWithProfile(item, query, profile ??= getQueryProfile(query));
}

function classifyWithProfile(item, query, queryProfile) {
  const title = item.title || "";
  const text = normalizeText([
    item.title,
    item.description,
    item.condition,
    item.sellerType
  ].filter(Boolean).join(" "));
  const intentText = productIntentEvidence(text, title, queryProfile);
  let negativeMatches = findNegativeMatches(intentText, queryProfile);
  // Explicit sales claims only. "Cu cutie", "nu este replica" and
  // descriptions comparing alternatives are not counterfeit signals.
  const titleEvidence = normalizeText(title);
  const descriptionEvidence = normalizeText(item.description);
  const claims = titleEvidence.replace(/\b(?:nu (?:este |e |sunt )?|fara |non |not (?:a )?)(?:replica|replici|fake|copie|imitatie)\b/g, "");
  const replica = /\b(?:replica|replici|fake|imitatie|contrafacut[a]?|superclone|copie 1 1)\b/;
  const declaredReplica = replica.test(claims) ||
    /^(?:(?:produsul|ceasul|geanta|telefonul) (?:este|e) |vand )?(?:replica|fake|imitatie|copie 1 1)\b/.test(descriptionEvidence);
  if (declaredReplica && !replica.test(queryProfile.normalized) &&
      /\b(?:ceas|watch|rolex|omega|cartier|geanta|poseta|vuitton|gucci|hermes|chanel|iphone|galaxy|airpods|macbook|ipad|telefon)\b/.test(queryProfile.normalized)) {
    negativeMatches.push({ intent: "commercial", term: "declared_replica" });
  }
  const packaging = /\b(?:cutie|cutia|ambalaj|box|packaging)\b/;
  const packagingEvidence = (titleEvidence + " " + descriptionEvidence)
    .replace(/\b(?:lipseste|nu vand|nu este|nu e|nu se vinde) (?:doar|numai) (?:cutia|cutie|ambalajul|ambalaj)\b/g, "");
  if (!packaging.test(queryProfile.normalized) &&
      /\b(?:(?:doar|numai|exclusiv) (?:cutia|cutie|ambalajul|ambalaj)|(?:cutie|cutia) goala|box only|empty box)\b/.test(packagingEvidence)) {
    negativeMatches.push({ intent: "commercial", term: "packaging_only" });
  }
  const printedMedia = /\b(book|books|carte|carti|ghid|guide|manual|manuale)\b/;
  const hardwareCategories = new Set(["phone", "tablet", "computer", "tv", "streaming_device", "console", "washing_machine", "kitchen"]);
  if (hardwareCategories.has(queryProfile.understanding.category) &&
    !printedMedia.test(normalizeText(query)) && printedMedia.test(normalizeText(title))) {
    negativeMatches.push({ intent: "irrelevant", term: "printed_media_for_product" });
  }
  if (/\bapple tv\b/.test(queryProfile.normalized) && queryProfile.queryType === "main_product") {
    const titleText = normalizeText(title);
    const productTitle = titleText.split(/\b(?:compatibil\w*|compatible|suporta|supports|pentru|for)\b/)[0];
    if (!/\bapple tv\b/.test(productTitle)) {
      negativeMatches.push({ intent: "irrelevant", term: "missing_product_identity" });
    }
  }
  if (!hasVehicleListingEvidence(text, queryProfile)) {
    negativeMatches.push({ intent: "irrelevant", term: "missing_vehicle_evidence" });
  }
  for (const category of queryProfile.categories) {
    const priceFloor = CATEGORY_PRICE_FLOORS_RON[category];
    if (queryProfile.queryType === "main_product" && Number.isFinite(priceFloor) && Number.isFinite(item.priceRon) && item.priceRon < priceFloor) {
      negativeMatches.push({ intent: "irrelevant", term: "price_below_category_floor" });
    }
  }
  const matchStats = getMatchStats(title, text, queryProfile);
  const variantMatch = detectModelVariantMismatch({ title, text, queryProfile });
  const catalogMismatch = detectCatalogListingMismatch({ title, queryProfile });
  if (catalogMismatch.mismatch) {
    negativeMatches.push({ intent: "commercial", term: catalogMismatch.reason });
  }
  const listingType = getListingType({ title: productIntentEvidence(normalizeText(title), title, queryProfile), text: intentText, queryProfile, negativeMatches });
  if (queryProfile.taxonomy === PRODUCT_TAXONOMY.basketball_hoop && listingType === "main_product") {
    negativeMatches = negativeMatches.filter((match) => !["plasa", "plase", "net", "set"].includes(match.term));
  }
  const typeCompatibilityScore = scoreTypeCompatibility(queryProfile.queryType, listingType);
  const legacyIntentType = getIntentType(negativeMatches, matchStats);
  const intentType =
    listingType === "main_product" || listingType === "bundle" ? "product" :
    listingType === "spare_part" ? "part" :
    listingType;
  let relevanceScore = scoreRelevance({
    item,
    queryProfile,
    negativeMatches,
    matchStats,
    typeCompatibilityScore
  }) - (variantMatch.mismatch ? 35 : 0) - (matchStats.missingCriticalTokens.length * 25);
  if (!queryProfile.understanding.category && queryProfile.tokens.length === 1) {
    relevanceScore = Math.min(relevanceScore, 70);
  }
  const rejectionReasons = [];

  if (typeCompatibilityScore < 0.8) {
    rejectionReasons.push(`type_mismatch:${queryProfile.queryType}->${listingType}`);
  }
  if (legacyIntentType !== "product") {
    rejectionReasons.push(legacyIntentType);
  }
  if (matchStats.requiredCount && matchStats.textMatches.length === 0 && matchStats.expandedMatches.length === 0) {
    rejectionReasons.push("missing_query_tokens");
  }
  if (matchStats.requiredNumberCount && matchStats.numberMatches.length < matchStats.requiredNumberCount) {
    rejectionReasons.push("missing_model_number");
  }
  if (matchStats.brandCount && matchStats.brandTextMatches.length === 0) {
    rejectionReasons.push("missing_brand");
  }
  if (matchStats.missingCriticalTokens.length) {
    rejectionReasons.push("missing_critical_query_tokens");
  }
  for (const match of negativeMatches) {
    rejectionReasons.push(`${match.intent}:${match.term}`);
  }
  if (relevanceScore < 45) {
    rejectionReasons.push("low_relevance");
  }
  if (variantMatch.mismatch) {
    rejectionReasons.push(`variant_mismatch:${variantMatch.reason}`);
  }
  const keywordSignals = buildKeywordSignals({
    queryProfile,
    matchStats,
    negativeMatches,
    variantMatch
  });

  const uniqueRejectionReasons = [...new Set(rejectionReasons)];
  const hasHardRejection = uniqueRejectionReasons.some((reason) =>
    reason === "missing_brand" ||
    reason.startsWith("type_mismatch:") ||
    reason.startsWith("variant_mismatch:") ||
    reason.startsWith("wanted") ||
    reason.startsWith("service") ||
    reason.startsWith("broken") ||
    reason.startsWith("commercial")
  );

  return {
    ...item,
    queryType: queryProfile.queryType,
    listingType,
    productHead: queryProfile.productHead,
    queryCategory: queryProfile.understanding.category,
    queryEntity: queryProfile.understanding.entityId,
    queryConfidence: queryProfile.understanding.confidence,
    comparableKey: queryProfile.understanding.comparableKey,
    anchorTerms: keywordSignals.expandedKeywords,
    brandTerms: keywordSignals.brandKeywords,
    keywordSignals,
    typeCompatibilityScore,
    intentType,
    relevanceScore: Math.max(0, Math.min(100, relevanceScore)),
    rejectionReasons: uniqueRejectionReasons,
    isRecommendedCandidate: !hasHardRejection && typeCompatibilityScore >= 0.8 && relevanceScore >= 55 && matchStats.missingCriticalTokens.length === 0
  };
}
