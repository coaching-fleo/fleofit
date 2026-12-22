// Le chiamate ai servizi esterni con un tempo massimo (22/12/2026). Senza, un
// servizio che non risponde teneva ferma la funzione fino al limite della
// piattaforma, e chi aspettava vedeva solo un'attesa infinita.
// ⚠️ Nessun import Deno qui: il file si prova anche con vitest.

/** L'IA: la generazione di un workout può metterci decine di secondi. */
export const SCADENZA_IA_MS = 45_000
/** Garmin. Largo apposta: creare un workout e arrendersi prima della risposta lo lascerebbe doppio. */
export const SCADENZA_GARMIN_MS = 20_000
/** Resend, Google e Firebase: rispondono in un attimo. */
export const SCADENZA_BREVE_MS = 10_000

export const eScaduta = (e: unknown): boolean =>
  (e as { name?: string } | null)?.name === 'TimeoutError' || (e as { name?: string } | null)?.name === 'AbortError'

/** `fetch` che lancia un `TimeoutError` se entro `ms` non è arrivato tutto (corpo compreso). */
export const fetchEntro = (url: string, init: RequestInit = {}, ms = SCADENZA_BREVE_MS): Promise<Response> =>
  fetch(url, { ...init, signal: AbortSignal.timeout(ms) })

/**
 * Per le IA: a tempo scaduto NON lancia, torna una risposta 504. Chi chiama
 * tratta già i 5xx passando all'IA di riserva. Il corpo si legge qui dentro:
 * la scadenza può scattare anche mentre arriva. Gli altri errori si lanciano.
 */
export async function fetchIA(url: string, init: RequestInit = {}, ms = SCADENZA_IA_MS): Promise<{ res: Response; scaduta: boolean }> {
  try {
    const r = await fetchEntro(url, init, ms)
    const corpo = await r.text()
    return { res: new Response(corpo || null, { status: r.status, headers: { 'Content-Type': 'application/json' } }), scaduta: false }
  } catch (e) {
    if (!eScaduta(e)) throw e
    console.error(`IA: nessuna risposta entro ${ms / 1000}s da ${new URL(url).hostname}`)
    return { res: new Response(JSON.stringify({ error: { code: 'tempo_scaduto' } }), { status: 504, headers: { 'Content-Type': 'application/json' } }), scaduta: true }
  }
}
