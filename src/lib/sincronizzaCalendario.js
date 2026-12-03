// Calendario del telefono: la sincronizzazione. Tiene in pari il calendario
// «PUSHFIT» con i workout dell'atleta da oggi in avanti. Si carica pigra
// (useCalendarioTelefono, Home): porta con sé il plugin, e il chunk d'ingresso
// non deve crescere (CLAUDE.md §2).
// Design: docs/superpowers/specs/2026-12-03-calendario-telefono-design.md
import { format } from 'date-fns'
import { supabase } from '../supabaseClient'
import { eventiVoluti, diffEventi } from './calendarioTelefono'
import { statoPermesso, assicuraCalendario, applicaDiff } from './calendarioNativo'
import { leggiStato, scriviStato } from './calendarioStato'

async function unGiro(uid) {
  const stato = leggiStato(uid)
  if (!stato.acceso) return
  if (await statoPermesso() !== 'granted') return
  const oggi = format(new Date(), 'yyyy-MM-dd')
  const { data, error } = await supabase.from('athlete_workouts')
    .select('id, athlete_id, completed_date, workouts(title, sections)')
    .eq('athlete_id', uid)
    .gte('completed_date', oggi)
  if (error || !data) return
  const calendarioId = await assicuraCalendario(stato.calendarioId)
  // Calendario nuovo (cancellato a mano dall'atleta): gli eventi vecchi non ci sono più.
  const salvati = calendarioId === stato.calendarioId ? stato.eventi : {}
  const voluti = eventiVoluti(data.filter(r => r.athlete_id === uid), oggi)
  const eventi = await applicaDiff(calendarioId, diffEventi(voluti, salvati), salvati)
  // Spento mentre lavoravamo: non lo si riaccende scrivendo sopra.
  if (!leggiStato(uid).acceso) return
  scriviStato(uid, { acceso: true, calendarioId, eventi })
}

// 🔒 Una sincronizzazione per utente alla volta: chi arriva mentre una è in
// corso chiede un altro giro, che parte quando la prima ha salvato. Senza,
// avvio e ritorno in primo piano ravvicinati scrivevano ogni evento due volte.
const corse = new Map()

export function sincronizzaCalendario(uid) {
  if (!uid) return Promise.resolve()
  const corsa = corse.get(uid)
  if (corsa) { corsa.ancora = true; return corsa.fine }
  const nuova = { ancora: false }
  nuova.fine = (async () => {
    do {
      nuova.ancora = false
      try { await unGiro(uid) } catch { /* il calendario non deve mai fermare l'app */ }
    } while (nuova.ancora)
  })().finally(() => corse.delete(uid))
  corse.set(uid, nuova)
  return nuova.fine
}
