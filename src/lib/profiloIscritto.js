// Il profilo dell'iscritto del box (11/12/2026, spec
// docs/superpowers/specs/2026-12-11-box-indietro-profilo-design.md):
// presenze e workout, lezione per lezione. Logica pura; le letture stanno in
// `leggiProfiloIscritto` di centroDb.js.
//
// «Presente» = workout della lezione segnato FATTO: una presenza vera (check-in)
// l'app non la registra. Chi si prenota e non segna niente resta «prenotato».

import { rpeDichiarato, testoNota } from './rpe'

const giornoMeno = (g, n) => new Date(Date.parse(`${g}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10)

/**
 * Le lezioni dell'iscritto: entra una lezione se era prenotata O se ha la sua
 * riga (un workout segnato fatto resta anche se poi la prenotazione è sparita).
 * @returns {{ lezione, stato: 'fatto'|'prenotato'|'futuro'|'annullata', workout, rpe: number|null, note: string }[]}
 */
export function vociIscritto({ lezioni = [], prenotate = new Set(), righe = new Map(), workout = new Map(), oggi }) {
  return lezioni
    .filter(l => prenotate.has(l.id) || righe.has(l.id))
    .map(l => {
      const riga = righe.get(l.id)
      const fatto = riga?.status === 'completed'
      const stato = fatto ? 'fatto' : l.annullata ? 'annullata' : l.data >= oggi ? 'futuro' : 'prenotato'
      return {
        lezione: l,
        stato,
        workout: (riga?.workout_lezione && workout.get(riga.workout_lezione)) || l.workout || null,
        rpe: fatto ? rpeDichiarato(riga.notes) : null,
        note: fatto ? testoNota(riga.notes || '') : '',
      }
    })
    .sort((a, b) => (a.lezione.data + a.lezione.ora).localeCompare(b.lezione.data + b.lezione.ora))
}

/** Quante lezioni fatte negli ultimi 30 giorni, oggi compreso. */
export const presenzeUltimoMese = (voci, oggi) => {
  const dal = giornoMeno(oggi, 30)
  return voci.filter(v => v.stato === 'fatto' && v.lezione.data >= dal && v.lezione.data <= oggi).length
}

/** Le voci per giorno ('yyyy-MM-dd'). */
export function perGiornoIscritto(voci) {
  const m = new Map()
  for (const v of voci) {
    if (!m.has(v.lezione.data)) m.set(v.lezione.data, [])
    m.get(v.lezione.data).push(v)
  }
  return m
}
