// Compare calendar days in Romania so DST never shifts the day count.
function day(value: number) {
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(value);
  return Date.parse(date) / 86400000;
}

export function discoveryAge(checkedAt: string, now: number) {
  const timestamp = Date.parse(checkedAt);
  if (!Number.isFinite(timestamp) || timestamp > now) return "Data verificării este incertă";
  const days = day(now) - day(timestamp);
  const age = days === 0 ? "astăzi" : days === 1 ? "ieri" : `acum ${days} ${days >= 20 ? "de " : ""}zile`;
  const date = new Date(timestamp).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest" });
  return `${days >= 30 ? "Verificare veche" : "Verificare"} · ${age} (${date})`;
}
