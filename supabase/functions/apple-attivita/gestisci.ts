// apple-attivita — la logica del lotto, separata dalla busta HTTP (index.ts)
// così si prova senza `serve`. Spec: docs/superpowers/specs, Apple Watch.
//
// L'atleta arriva SEMPRE dall'identità verificata, mai dal corpo. Nei log solo
// id e conteggi: mai tipi, durate o numeri degli allenamenti.

import { GIORNI_MASSIMI } from "../_shared/abbinaGarmin.ts"
import { FONTE_APPLE, decidi, segnaDoppioneApple } from "../_shared/completaAttivita.ts"
import { MASSIMO_LOTTO, inizioCollegamentoApple, leggiRiepilogoApple } from "../_shared/appleWatch.ts"
import { corseSenzaDettagli } from "./corsa.ts"
import { gestisciGiornate } from "./giornate.ts"

const GIORNO_MS = 24 * 60 * 60 * 1000

import { LottoNonValido } from "./errori.ts"
export { LottoNonValido }

export type EsitoLotto = {
  salvate: number; completate: number; create: number; scartate: number
  /** Corse dell'Watch ancora senza dettagli: l'app le legge e le manda (tappa 2). */
  corseSenzaDettagli: string[]
  /** Giornate salvate (tappa 3). */
  giornate: number
}

type Dipendenze = {
  decidi: typeof decidi; segnaDoppioneApple: typeof segnaDoppioneApple
  corseSenzaDettagli?: typeof corseSenzaDettagli
  gestisciGiornate?: typeof gestisciGiornate
}
const REALI: Dipendenze = { decidi, segnaDoppioneApple, corseSenzaDettagli, gestisciGiornate }

// deno-lint-ignore no-explicit-any
type Admin = any

export async function gestisciLotto(
  admin: Admin, athleteId: string, corpo: { allenamenti?: unknown; attivatoAt?: unknown; giornate?: unknown },
  adesso: string, atleta: { name?: string; surname?: string } = {}, dip: Dipendenze = REALI,
): Promise<EsitoLotto> {
  const lista = corpo?.allenamenti
  if (!Array.isArray(lista) || lista.length > MASSIMO_LOTTO) throw new LottoNonValido('allenamenti non valido')
  const attivatoAt = typeof corpo.attivatoAt === 'string' ? corpo.attivatoAt : null

  // 1. Da quando contano gli allenamenti: la prima riga già ricevuta, letta PRIMA dell'upsert.
  const { data: prime, error: ePrima } = await admin.from(FONTE_APPLE.tabella)
    .select('ricevuto_at').eq('athlete_id', athleteId).order('ricevuto_at', { ascending: true }).limit(1)
  if (ePrima) throw new Error(`prima ricevuta non letta: ${ePrima.message}`)
  const collegatoAt = inizioCollegamentoApple(prime?.[0]?.ricevuto_at ?? null, attivatoAt, adesso)

  // 2. Si leggono e si salvano i riepiloghi validi (un uuid ripetuto nel lotto conta una volta).
  const righe = new Map<string, Record<string, unknown>>()
  let scartate = 0
  for (const x of lista) {
    const r = leggiRiepilogoApple(x, adesso)
    if (!r) { scartate++; continue }
    if (righe.has(r.apple_id)) continue
    righe.set(r.apple_id, { ...r, athlete_id: athleteId, ricevuto_at: adesso })
  }
  let salvate = 0
  if (righe.size) {
    const { data, error } = await admin.from(FONTE_APPLE.tabella)
      .upsert([...righe.values()], { onConflict: 'apple_id', ignoreDuplicates: true })
      .select('apple_id')
    if (error) throw new Error(`salvataggio fallito: ${error.message}`)
    salvate = data?.length ?? 0
  }

  // 3. Si decide su TUTTE le righe non ancora abbinate degli ultimi giorni:
  // un `decidi` fallito la volta prima si riprova qui.
  const limite = new Date(Date.parse(adesso) - GIORNI_MASSIMI * GIORNO_MS).toISOString()
  const { data: daDecidere, error: eSel } = await admin.from(FONTE_APPLE.tabella)
    .select('apple_id, inizio').eq('athlete_id', athleteId).gte('inizio', limite)
    .is('athlete_workout_id', null).is('abbinamento', null).order('inizio', { ascending: true })
  if (eSel) throw new Error(`righe da decidere non lette: ${eSel.message}`)

  let completate = 0, create = 0
  for (const riga of daDecidere ?? []) {
    try {
      // Vince Garmin: se c'è la stessa seduta, la riga è doppione e non si decide.
      if (await dip.segnaDoppioneApple(admin, athleteId, riga.apple_id, riga.inizio)) continue
      const esito = await dip.decidi(admin, FONTE_APPLE, { athleteId, collegatoAt }, atleta, riga.apple_id, riga.inizio)
      if (esito === 'completata') completate++
      else if (esito === 'creata') create++
    } catch (e) {
      console.warn(`apple-attivita: riga ${riga.apple_id} non decisa: ${(e as Error).message}`)
    }
  }
  // 4. Le giornate (tappa 3): un errore qui non tocca gli allenamenti.
  let giornate = 0
  if (corpo.giornate !== undefined) {
    try {
      giornate = await (dip.gestisciGiornate ?? gestisciGiornate)(admin, athleteId, corpo.giornate, adesso)
    } catch (e) {
      console.warn(`apple-attivita: giornate non salvate: ${(e as Error).message}`)
    }
  }

  // 5. Le corse ancora senza dettagli: un errore qui non tocca il lotto.
  let senzaDettagli: string[] = []
  try {
    senzaDettagli = await (dip.corseSenzaDettagli ?? corseSenzaDettagli)(admin, athleteId, adesso)
  } catch (e) {
    console.warn(`apple-attivita: corse senza dettagli non lette: ${(e as Error).message}`)
  }
  console.log(`apple-attivita: ${athleteId} salvate=${salvate} completate=${completate} create=${create} scartate=${scartate} corseSenzaDettagli=${senzaDettagli.length} giornate=${giornate}`)
  return { salvate, completate, create, scartate, corseSenzaDettagli: senzaDettagli, giornate }
}
