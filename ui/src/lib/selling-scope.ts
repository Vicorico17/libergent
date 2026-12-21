export function sellerCacheKey(owner: string, item: string) {
  if (!owner || !item) throw new Error("Missing seller scope");
  return `libergent:sell:v2:${encodeURIComponent(owner)}:${encodeURIComponent(item)}`;
}

// Only explicit rejection permits retry. Unknown submissions need reconciliation.
export function holdsPublication(status: string) {
  return status !== "failed";
}
