// Persist retries across reloads in this tab without storing message text,
// phone numbers or session credentials in browser storage.
export async function getMessageAttempt(input: { userId: string; target: string; listingUrl: string; message: string; dealId?: string }) {
  const digits = input.target.replace(/\D/g, "").replace(/^00/, "")
  const phone = digits.startsWith("0") ? `40${digits.slice(1)}` : digits
  if (input.message.trim().length > 2000) throw new Error("Mesajul nu poate depăși 2000 de caractere.")
  const fingerprint = JSON.stringify([input.userId, phone, input.listingUrl, input.message.trim(), ...(input.dealId ? [input.dealId] : [])])
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint))
  const storageKey = `libergent:message-attempt:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`
  try {
    const previous = sessionStorage.getItem(storageKey)
    const key = previous && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(previous) ? previous : crypto.randomUUID()
    sessionStorage.setItem(storageKey, key)
    return { key, storageKey }
  } catch {
    throw new Error("Nu putem păstra confirmarea trimiterii în acest browser. Activează stocarea pentru site înainte de a trimite.")
  }
}

export function finishMessageAttempt(attempt: { storageKey: string }) {
  try { sessionStorage.removeItem(attempt.storageKey) } catch { /* Retain duplicate protection on failure. */ }
}

export function verifySendReceipt(ok: boolean, payload: { ok?: boolean; code?: string; messageId?: string; error?: string } | null) {
  if (ok && payload?.ok === true && typeof payload.messageId === "string" && payload.messageId.trim()) return
  switch (payload?.code) {
    case "sending_disabled": throw new Error("Trimiterea mesajelor este suspendată.")
    case "recipient_restricted": throw new Error("Acest număr nu este inclus în programul pilot.")
    case "seller_contact_stopped": throw new Error("Vânzătorul a cerut să nu mai fie contactat.")
    case "send_rejected": throw new Error("Furnizorul a refuzat mesajul.")
    case "send_guard": throw new Error("Trimitere blocată. Verifică istoricul. Limite de 20 de mesaje în 24 de ore și 30 de secunde între mesaje către același număr. Nu repeta același mesaj în 24 de ore.")
    case "send_attempt_exists":
    case "send_outcome_unknown": break
    default: if (!ok && payload?.error) throw new Error(payload.error)
  }
  throw new Error("Trimiterea nu este confirmată. Verifică istoricul și nu retrimite mesajul.")
}
