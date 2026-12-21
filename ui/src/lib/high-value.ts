type Guide = { category: string; checks: string[]; question: string }

const guides: [RegExp, Guide][] = [
  [/\b(?:rolex|tudor|omega (?:speedmaster|seamaster)|breitling|cartier tank|tag heuer|patek philippe|audemars piguet)\b/, {
    category: "Ceasuri",
    checks: ["Referința exactă și actele de proveniență", "Istoricul reviziilor și piesele schimbate", "Inspecție la un ceasornicar independent înainte de plată"],
    question: "Ce referință are ceasul, ce acte și revizii are și acceptați o verificare la un ceasornicar independent?",
  }],
  [/\b(?:macbook|thinkpad|legion|zephyrus|dell xps|laptop)\b/, {
    category: "Laptopuri",
    checks: ["Generația procesorului, memoria RAM și stocarea", "Ciclurile bateriei și eventualele reparații", "Eliminarea contului și a administrării de companie la predare"],
    question: "Puteți confirma procesorul, memoria RAM, SSD-ul, starea bateriei și dacă dispozitivul poate fi resetat fără blocare de cont sau de companie?",
  }],
  [/\b(?:iphone|galaxy (?:s\d+|z)|pixel \d+|ipad)\b/, {
    category: "Telefoane și tablete",
    checks: ["Modelul și capacitatea din setări", "Starea bateriei, ecranul și istoricul pieselor", "Resetare și activare fără contul vechi, la predare"],
    question: "Ce capacitate și stare a bateriei are? A avut reparații și îl putem testa și activa la predare?",
  }],
  [/\b(?:sony (?:alpha|a[1679])|canon eos|nikon z|fujifilm x|leica [mq]|mirrorless)/, {
    category: "Foto",
    checks: ["Generația aparatului și obiectivele incluse", "Numărul de declanșări, dacă este disponibil", "Probă pentru senzor, focalizare și stabilizare"],
    question: "Ce accesorii și obiective sunt incluse, câte declanșări are aparatul și acceptați o probă foto?",
  }],
  [/\b(?:geanta|poseta|louis vuitton|hermes|chanel|bottega veneta|prada)\b/, {
    category: "Genți și accesorii",
    checks: ["Model, dimensiuni și material", "Proveniență și fotografii recente ale colțurilor și interiorului", "Autentificare independentă înainte de plată"],
    question: "Puteți confirma dimensiunile, starea și proveniența produsului? Acceptați o autentificare independentă?",
  }],
  [/\b(?:bicicleta|specialized|canyon|trek|pinarello|s works)\b/, {
    category: "Biciclete",
    checks: ["Mărimea cadrului și configurația transmisiei", "Dovada achiziției și istoricul de service", "Verificarea cadrului și a frânelor într-un atelier"],
    question: "Ce mărime și echipare are bicicleta? Aveți dovada achiziției și acceptați o verificare la atelier?",
  }],
  [/\b(?:focal|naim|marantz|sennheiser|bowers|bang olufsen|sonos|devialet|amplificator|casti|boxe)\b/, {
    category: "Audio",
    checks: ["Generația și configurația exactă", "Prețul pe bucată sau pe pereche și accesoriile incluse", "Probă audio pe ambele canale și istoricul reparațiilor"],
    question: "Ce include prețul, ce reparații au fost făcute și acceptați o probă audio?",
  }],
]

export function highValueGuide(title: string): Guide | null {
  const text = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
  if (/^(?:husa|folie|curea|cutie|cablu|incarcator|baterie|obiectiv|adaptor|piese)\b/.test(text)) return null
  return guides.find(([pattern]) => pattern.test(text))?.[1] ?? null
}
