export async function readSearchResponse(response: Response) {
  const body = await response.text()
  try {
    const data = JSON.parse(body)
    if (data && typeof data === "object" && !Array.isArray(data)) return data
  } catch {
    // An edge error can be an HTML page. Never render its body or title.
  }
  throw new Error(`Serviciul de căutare nu a răspuns corect (HTTP ${response.status}). Reîncearcă mai târziu.`)
}

export function hasPartialCoverage(successful: number, total: number, missing: string[]) {
  return successful > 0 && (successful < total || missing.length > 0)
}
