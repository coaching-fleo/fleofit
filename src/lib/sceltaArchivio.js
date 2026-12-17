// «Dall'archivio» (17/12/2026): la lettura dei workout del coach da cui far
// partire una seduta di scheletro (foglio «Aggiungi seduta», ScheletriUI.jsx).
//
// Le regole sono quelle dell'archivio del coach (WorkoutsArchive.jsx): il coach
// vede i suoi perché lo impone la RLS, le copie degli scheletri restano fuori già
// sul server (`senzaCopie`: questa lettura ha un tetto, e 280 copie di un invio
// occuperebbero le righe), le gare e gli allenamenti liberi sul telefono
// (`fuoriDallArchivioCoach`). In più fuori ciò che non diventa una seduta
// (`sedutaDaWorkout` null: le prove della challenge). A pagine da
// PAGINA_ARCHIVIO, dal più recente; la ricerca è sul titolo, sul server.

import { supabase } from '../supabaseClient'
import { senzaCopie } from './segnoScheletro'
import { fuoriDallArchivioCoach } from './categorie'
import { sedutaDaWorkout } from './allenamentiTipo'

export const PAGINA_ARCHIVIO = 50

/**
 * Il motivo di `ilike` per il testo cercato, o null se non c'è niente da
 * cercare. `%`, `_` e `\` scritti dal coach valgono per sé stessi; `*`
 * (che PostgREST legge come `%`) si toglie.
 */
export const motivoRicerca = (testo) => {
  const t = String(testo ?? '').replace(/\*/g, '').trim()
  if (!t) return null
  return `%${t.replace(/[\\%_]/g, c => `\\${c}`)}%`
}

/**
 * Una pagina dell'archivio del coach: `{ workouts, altri }`. `altri` = la
 * pagina dal server era piena, ce ne possono essere ancora (anche se il filtro
 * sul telefono ne ha tolta qualcuna). Un errore del server si lancia.
 */
export async function leggiArchivioCoach({ testo = '', pagina = 0 } = {}) {
  let q = senzaCopie(supabase.from('workouts').select('id, title, date, created_at, sections, coach_notes'))
  const motivo = motivoRicerca(testo)
  if (motivo) q = q.ilike('title', motivo)
  const da = pagina * PAGINA_ARCHIVIO
  const { data, error } = await q.order('created_at', { ascending: false }).range(da, da + PAGINA_ARCHIVIO - 1)
  if (error) throw error
  const righe = data || []
  return {
    workouts: righe.filter(w => !fuoriDallArchivioCoach(w.sections) && sedutaDaWorkout(w)),
    altri: righe.length === PAGINA_ARCHIVIO,
  }
}
