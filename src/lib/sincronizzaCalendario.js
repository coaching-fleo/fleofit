// Calendario del telefono: la sincronizzazione. Tiene in pari il calendario
// «PUSHFIT» con i workout dell'atleta da oggi in avanti. Si carica pigra
// (useCalendarioTelefono, Home): porta con sé il plugin, e il chunk d'ingresso
// non deve crescere (CLAUDE.md §2).
// Design: docs/superpowers/specs/2026-12-03-calendario-telefono-design.md
import { format } from 'date-fns'
import { supabase } from '../supabaseClient'
import { eventiVoluti, diffEventi } from './calendarioTelefono'
import { statoPermesso, assicuraCalendario, applicaDiff, cancellaCalendario } from './calendarioNativo'
import { leggiStato, scriviStato, STATO_SPENTO } from './calendarioStato'

async function unGiro(uid) {
  const stato = leggiStato(uid)
  if (!stato.acceso) return
  if (await statoPermesso() !== 'granted') return
  const oggi = format(new Date(), 'yyyy-MM-dd')
  const { data, error } = await supabase.from('athlete_workouts')
    .select('id, athlete_id, completed_date, workouts(title, sections)')
    .eq('athlete_id', uid)
    // Le lezioni del centro restano fuori dal calendario personal (piano 3, spec §9).
    .is('lezione_id', null)
    .gte('completed_date', oggi)
  if (error || !data) return
  const calendarioId = await assicuraCalendario(stato.calendarioId)
  // Calendario nuovo (cancellato a mano dall'atleta): gli eventi vecchi non ci sono più.
  const salvati = calendarioId === stato.calendarioId ? stato.eventi : {}
  // L'id si salva SUBITO: se l'atleta spegne a metà, spegniCalendario deve
  // sapere quale calendario cancellare, anche se l'ha appena creato questo giro.
  if (calendarioId !== stato.calendarioId) scriviStato(uid, { ...leggiStato(uid), calendarioId, eventi: salvati })
  const voluti = eventiVoluti(data.filter(r => r.athlete_id === uid), oggi)
  const vivo = () => leggiStato(uid).acceso
  const eventi = await applicaDiff(calendarioId, diffEventi(voluti, salvati), salvati, vivo)
  // `acceso` si rilegge: se è stato spento intanto, resta spento.
  scriviStato(uid, { ...leggiStato(uid), calendarioId, eventi })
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

/**
 * Spegne il calendario del telefono passando dalla stessa coda: prima segna
 * «spento» (la sincronizzazione in corso smette di scrivere), poi aspetta che
 * finisca, poi cancella il calendario «PUSHFIT» con tutti i suoi eventi.
 * Se il telefono rifiuta (permesso tolto) l'id resta: riaccendendo lo si
 * ritrova invece di crearne un secondo.
 */
export async function spegniCalendario(uid) {
  if (!uid) return
  scriviStato(uid, { ...leggiStato(uid), acceso: false })
  while (corse.has(uid)) await corse.get(uid).fine.catch(() => {})
  const stato = leggiStato(uid)
  if (await cancellaCalendario(stato.calendarioId)) scriviStato(uid, { ...STATO_SPENTO, eventi: {} })
  else scriviStato(uid, { ...stato, acceso: false })
}
