// Le assegnazioni fra due date, tutte: le leggono il report della squadra e
// l'analisi della corsa.
import { supabase } from '../supabaseClient'

/** Righe per lettura: il massimo che Supabase restituisce di serie. */
export const PAGINA = 1000

/**
 * Tutte le assegnazioni fra due date, a pagine; con `atletaId` solo le sue.
 * 🔴 Una lettura sola si ferma a mille righe SENZA dirlo: con dodici atleti e
 * ventisei settimane ci si arriva, e l'aderenza mostrata sarebbe più bassa del
 * vero. Si legge finché una pagina torna piena.
 */
export async function leggiAssegnazioni(da, a, atletaId = null) {
  const tutte = []
  for (let pagina = 0; ; pagina++) {
    let query = supabase.from('athlete_workouts')
      .select('id, athlete_id, completed_date, status, notes, voice_note_url, workouts(id, title, date, sections)')
      .gte('completed_date', da).lte('completed_date', a)
    if (atletaId) query = query.eq('athlete_id', atletaId)
    const { data, error } = await query
      .order('completed_date', { ascending: true })
      .order('id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) return { data: null, error }
    tutte.push(...(data || []))
    if (!data || data.length < PAGINA) return { data: tutte, error: null }
  }
}
