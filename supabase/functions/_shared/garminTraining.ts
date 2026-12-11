// Le regole dell'invio dei workout all'orologio Garmin, senza Deno né rete.
//
// Puro come `garminRegole.ts`: lo provano i test
// (`src/lib/__tests__/garminTraining.test.js`) e lo usa l'Edge Function che
// parla con la Training API. Solo API web standard: crypto.subtle, Intl.
import type { GarminWorkout } from './workoutGarmin.ts'

// ── Indirizzi della Training API ──────────────────────────────────────────
export const GARMIN_TRAINING = {
  // ⚠️ DA VERIFICARE alla prima prova (28/10/2026)
  workout: 'https://apis.garmin.com/training-api/workout',
  // ⚠️ DA VERIFICARE alla prima prova (28/10/2026)
  schedule: 'https://apis.garmin.com/training-api/schedule',
}

/** La data di oggi in Italia, `YYYY-MM-DD` (la data di un workout è «del giorno in Italia», non UTC). */
export function oggiItalia(adesso: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(adesso)
}

/** SHA-256 esadecimale del workout tradotto: se cambia, il workout sull'orologio va rifatto. */
export async function firmaWorkout(w: GarminWorkout): Promise<string> {
  const byte = new TextEncoder().encode(JSON.stringify(w))
  const hash = await crypto.subtle.digest('SHA-256', byte)
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Legge un id dalla risposta di Garmin: numero nudo, stringa, oppure oggetto con quel campo. */
export function idDaRisposta(j: unknown, campo: 'workoutId' | 'scheduleId'): string | null {
  if (typeof j === 'number' || (typeof j === 'string' && j !== '')) return String(j)
  if (j && typeof j === 'object') {
    const v = (j as Record<string, unknown>)[campo]
    if (typeof v === 'number' || (typeof v === 'string' && v !== '')) return String(v)
  }
  return null
}

const MINUTI_IN_CORSO = 2

/**
 * Un'altra esecuzione sta creando questo invio: è `da_rifare`, non ha ancora un
 * `garmin_workout_id` ed è stato toccato meno di 2 minuti fa.
 */
export function invioInCorso(
  r: { stato: string, garmin_workout_id: string | null, aggiornato_at: string },
  adesso: Date,
): boolean {
  if (r.stato !== 'da_rifare' || r.garmin_workout_id) return false
  return adesso.getTime() - new Date(r.aggiornato_at).getTime() < MINUTI_IN_CORSO * 60_000
}

export type DecisioneInvio = 'crea' | 'rifai' | 'sposta' | 'cancella' | 'niente'

/** Cosa fare, per UNA assegnazione, del workout sull'orologio. Le righe sono in ordine di precedenza. */
export function decidiInvio(x: {
  assegnazione: { data: string, completata: boolean } | null
  workout: GarminWorkout | null
  collegamento: { stato: string, invia_workout: boolean, permessi: string[] } | null
  invio: { data: string, stato: string, firma: string | null, inCorso: boolean } | null
  firma: string | null
  oggi: string
}): DecisioneInvio {
  const { assegnazione, workout, collegamento, invio, firma, oggi } = x
  const idoneo = !!assegnazione && !assegnazione.completata && assegnazione.data >= oggi
    && !!workout
    && !!collegamento && collegamento.stato === 'attivo' && collegamento.invia_workout
    && collegamento.permessi.includes('WORKOUT_IMPORT')

  if (!idoneo) {
    if (!invio) return 'niente'
    // Un allenamento passato o fatto resta nello storico dell'orologio.
    if (invio.data < oggi || (assegnazione && assegnazione.data < oggi) || assegnazione?.completata) return 'niente'
    return 'cancella'
  }
  if (!invio) return 'crea'
  // Chi arriva secondo non crea un doppione.
  if (invio.inCorso) return 'niente'
  if (invio.stato !== 'inviato' || invio.firma !== firma) return 'rifai'
  if (invio.data !== assegnazione!.data) return 'sposta'
  return 'niente'
}

/**
 * L'Hyrox va all'orologio di questo atleta? Accensione per gradi (spec
 * 2026-12-10-garmin-hyrox §6): l'atleta è fra quelli di prova (`prova` =
 * secret GARMIN_HYROX_PROVA, id separati da virgola) oppure la riga
 * `garmin_hyrox` di funzioni_app vale `tutti`. Riga assente = spenta.
 */
export function hyroxAcceso(athleteId: string, prova: string | undefined, statoRiga: string | null): boolean {
  if (statoRiga === 'tutti') return true
  if (!athleteId) return false
  // Gli id si confrontano in minuscolo: un UUID incollato in maiuscolo nel secret deve valere lo stesso.
  const id = athleteId.toLowerCase()
  return String(prova ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(id)
}

/**
 * Lo stato della riga `garmin_hyrox` dalla risposta di funzioni_app: lo stato,
 * `null` se la riga non c'è (= spenta). 🔴 Se la lettura fallisce LANCIA: un
 * Hyrox trattato da spento diventa un workout null, e `decidiInvio` lo
 * cancellerebbe dall'orologio dove era già stato mandato.
 */
export function statoRigaHyrox(r: { data: { stato?: string } | null; error: { message: string } | null }): string | null {
  if (r.error) throw new Error(`garmin_hyrox non letta: ${r.error.message}`)
  return r.data?.stato ?? null
}
