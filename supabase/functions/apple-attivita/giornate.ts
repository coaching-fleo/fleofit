// apple-attivita · tappa 3: le giornate dell'Apple Watch (sonno, HRV, battito a
// riposo, passi) in `apple_giornate`, una riga per atleta e giorno. Vince
// l'ultimo invio, come per Garmin. L'atleta è SEMPRE quello del JWT.
// Nei log solo conteggi.

import { MASSIMO_GIORNATE, leggiGiornataApple } from "../_shared/appleWatch.ts"
import { LottoNonValido } from "./errori.ts"

// deno-lint-ignore no-explicit-any
type Admin = any

/** Salva le giornate valide; torna quante. Lancia `LottoNonValido` se la lista non va. */
export async function gestisciGiornate(admin: Admin, athleteId: string, lista: unknown, adesso: string): Promise<number> {
  if (!Array.isArray(lista) || lista.length > MASSIMO_GIORNATE) throw new LottoNonValido('giornate non valide')
  const righe = new Map<string, Record<string, unknown>>()
  for (const x of lista) {
    const g = leggiGiornataApple(x, adesso)
    if (!g || (!g.giornata && !g.sonno && !g.hrv)) continue
    righe.set(g.giorno, { ...g, athlete_id: athleteId, aggiornato_at: adesso })
  }
  if (!righe.size) return 0
  const { data, error } = await admin.from('apple_giornate')
    .upsert([...righe.values()], { onConflict: 'athlete_id,giorno' })
    .select('giorno')
  if (error) throw new Error(`giornate non salvate: ${error.message}`)
  return data?.length ?? righe.size
}
