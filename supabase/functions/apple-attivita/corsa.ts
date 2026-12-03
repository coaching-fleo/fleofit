// apple-attivita · tappa 2: i dettagli di UNA corsa dell'Apple Watch. Le serie
// lette da Salute (`_shared/corsaApple.ts`) passano per lo STESSO
// `compattaCorsa` di Garmin e finiscono in `apple_attivita.dati.dettagli`.
//
// 🔒 Coordinate e campioni grezzi NON si salvano mai: si salva solo l'uscita di
// `compattaCorsa` (forma normalizzata, senza i primi e gli ultimi 200 m). Ogni
// lettura e scrittura filtrata per `apple_id` E `athlete_id` (quello del JWT).
// Nei log solo id e conteggi.

import { compattaCorsa } from "../_shared/compattaCorsa.ts"
import { CORSA_GARMIN } from "../_shared/dettagliGarmin.ts"
import { campioniDaApple, leggiSerieApple, riassuntoCorsa } from "../_shared/corsaApple.ts"
import { unisciDati } from "../_shared/unisciDati.ts"
import { LottoNonValido } from "./errori.ts"

/** Quante corse senza dettagli si chiedono all'app per volta. */
export const CORSE_PER_VOLTA = 3
const GIORNI_DETTAGLI = 7
const GIORNO_MS = 86400_000

// deno-lint-ignore no-explicit-any
type Admin = any

type Riga = { tipo: string | null; dati: Record<string, unknown> | null }

async function leggiRiga(admin: Admin, appleId: string, athleteId: string): Promise<Riga | null> {
  const { data, error } = await admin.from('apple_attivita')
    .select('tipo, dati').eq('apple_id', appleId).eq('athlete_id', athleteId).maybeSingle()
  if (error) throw new Error(`riga non letta: ${error.message}`)
  return data ?? null
}

/** Salva i dettagli di una corsa. Lancia `LottoNonValido` se il corpo non dice di quale allenamento è. */
export async function gestisciCorsa(admin: Admin, athleteId: string, corpo: unknown): Promise<'salvata' | 'saltata'> {
  const serie = leggiSerieApple(corpo)
  if (!serie) throw new LottoNonValido('corsa non valida')

  const riga = await leggiRiga(admin, serie.apple_id, athleteId)
  if (!riga || !riga.tipo || !CORSA_GARMIN.has(riga.tipo) || riga.dati?.doppioneDi) return 'saltata'

  const campioni = campioniDaApple(serie)
  const dettagli = compattaCorsa(campioni, [], { tapis: riga.tipo === 'TREADMILL_RUNNING' })
  const riassunto = riassuntoCorsa(campioni)

  // `dati` si rilegge adesso, come per Garmin: la fusione parte dalla copia più fresca.
  const fresca = await leggiRiga(admin, serie.apple_id, athleteId)
  if (!fresca) return 'saltata'
  const { error } = await admin.from('apple_attivita')
    .update({ dati: unisciDati(fresca.dati, { ...riassunto, dettagli }) })
    .eq('apple_id', serie.apple_id).eq('athlete_id', athleteId)
  if (error) throw new Error(`dettagli non salvati: ${error.message}`)
  console.log(`apple-attivita: dettagli di ${serie.apple_id} salvati (${dettagli.parziali.length} parziali)`)
  return 'salvata'
}

/** Le corse recenti dell'atleta ancora senza dettagli: l'app le legge e le manda. */
export async function corseSenzaDettagli(admin: Admin, athleteId: string, adesso: string): Promise<string[]> {
  const limite = new Date(Date.parse(adesso) - GIORNI_DETTAGLI * GIORNO_MS).toISOString()
  const { data, error } = await admin.from('apple_attivita')
    .select('apple_id')
    .eq('athlete_id', athleteId)
    .in('tipo', [...CORSA_GARMIN])
    .gte('inizio', limite)
    .is('dati->dettagli', null)
    .is('dati->doppioneDi', null)
    .order('inizio', { ascending: false })
    .limit(CORSE_PER_VOLTA)
  if (error) throw new Error(`corse senza dettagli non lette: ${error.message}`)
  return (data ?? []).map((r: { apple_id: string }) => r.apple_id)
}
