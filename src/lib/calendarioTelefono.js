// Calendario del telefono: cosa deve stare nel calendario «PUSHFIT» e cosa
// cambiare rispetto a quanto già scritto. Logica pura, senza plugin: il ponte
// nativo è in calendarioNativo.js. Design: docs/superpowers/specs/2026-12-03-calendario-telefono-design.md
import { separaCodice } from './codiceWorkout'

export const EMOJI_CATEGORIA = { Hyrox: '🏋️', Running: '🏃', Gym: '💪', Custom: '⚡', Event: '🏁' }
const EMOJI_RISERVA = '⚡'

/**
 * Gli eventi che il calendario deve avere: un promemoria di tutta la giornata
 * per ogni workout dell'atleta da oggi in avanti. Il titolo è il nome senza il
 * codice in coda: l'allenamento si legge nell'app.
 */
export function eventiVoluti(righe, oggi) {
  const eventi = []
  for (const r of righe || []) {
    const w = r?.workouts
    const giorno = r?.completed_date
    if (!w || !giorno || giorno < oggi) continue
    const emoji = EMOJI_CATEGORIA[w.sections?.category] || EMOJI_RISERVA
    const { nome } = separaCodice(w.title)
    const titolo = `${emoji} ${nome}`.trim()
    eventi.push({ chiave: String(r.id), giorno, titolo, firma: `${giorno}|${titolo}` })
  }
  return eventi
}

/** Cosa creare, aggiornare (con l'id dell'evento già scritto) e cancellare. */
export function diffEventi(voluti, salvati) {
  const giaScritti = salvati || {}
  const crea = []
  const aggiorna = []
  const visti = new Set()
  for (const e of voluti) {
    visti.add(e.chiave)
    const s = giaScritti[e.chiave]
    if (!s) crea.push(e)
    else if (s.firma !== e.firma) aggiorna.push({ ...e, eventoId: s.eventoId })
  }
  const cancella = Object.entries(giaScritti)
    .filter(([chiave]) => !visti.has(chiave))
    .map(([, s]) => s.eventoId)
  return { crea, aggiorna, cancella }
}

/** Mezzanotte locale di un giorno `yyyy-MM-dd`, in millisecondi. */
export function inizioGiornoMs(giorno) {
  const [a, m, g] = giorno.split('-').map(Number)
  return new Date(a, m - 1, g).getTime()
}
