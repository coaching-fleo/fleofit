// Le letture per le medaglie (src/lib/medaglie.js): tutta la storia
// dell'atleta e i giorni di «Come stai oggi». Nessuna query nuova sul server
// oltre a queste due, nessuna tabella (lo schema è congelato).

import { supabase } from '../supabaseClient'
import { leggiGiorniComeStai } from './comeStai'

const PAGINA = 1000

/**
 * `{ workouts, giorniComeStai }`, oppure `null` se la storia non si legge:
 * meglio non mostrare le medaglie che mostrarle tutte grigie per un errore.
 * 🔴 A pagine: il server tronca a mille righe senza dirlo.
 */
export async function leggiDatiMedaglie(athleteId) {
  const workouts = []
  for (let pagina = 0; ; pagina++) {
    const { data, error } = await supabase.from('athlete_workouts')
      .select('id, status, completed_date, notes, lezione_id, workouts (sections, coach_notes)')
      .eq('athlete_id', athleteId)
      .order('completed_date', { ascending: true })
      .order('id', { ascending: true }) // unico: senza, le pagine possono perdere o ripetere righe
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) {
      console.error('Medaglie, lettura fallita:', error)
      return null
    }
    workouts.push(...(data || []))
    if (!data || data.length < PAGINA) break
  }
  const giorniComeStai = await leggiGiorniComeStai(athleteId)
  if (giorniComeStai === null) return null
  return { workouts, giorniComeStai }
}
