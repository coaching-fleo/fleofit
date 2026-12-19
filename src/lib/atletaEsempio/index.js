import { addDays, addWeeks, format, startOfWeek } from 'date-fns'
import { formatNotesWithRpe } from '../rpe'
import { sedutaEsempio, garaEsempio } from './contenuti'
import { memoriaEsempio } from './memoria'

export { memoriaEsempio, nascondiEsempio, aggiungiAssegnatiEsempio } from './memoria'

// Marco: un atleta finto che esiste solo sul dispositivo del coach.
// Mai nel database, mai un uuid.
export const ID_ESEMPIO = 'esempio'
const PREFISSO_WORKOUT = 'esempio-w-'

export const eEsempio = (id) =>
  typeof id === 'string' && (id === ID_ESEMPIO || id.startsWith(PREFISSO_WORKOUT))

/** Toglie Marco da una selezione e dice se c'era. */
export function separaEsempio(ids) {
  const lista = Array.isArray(ids) ? ids : []
  return { veri: lista.filter((i) => i !== ID_ESEMPIO), esempio: lista.includes(ID_ESEMPIO) }
}

export function atletaEsempio() {
  return { id: ID_ESEMPIO, name: 'Marco', surname: '', notes: '', esempio: true }
}

const GIORNI = [
  { giorno: 0, tipo: 'hyrox' },
  { giorno: 2, tipo: 'ripetute' },
  { giorno: 4, tipo: 'gym' },
  { giorno: 6, tipo: 'lunga' },
]

const gg = (d) => format(d, 'yyyy-MM-dd')

// Cosa ha scritto Marco, per le sedute fatte: chiave `settimana-k`, con k = posto
// nella settimana (0 hyrox, 1 ripetute, 2 gym, 3 lunga), non il giorno.
export const FATTE_ESEMPIO = {
  '-4-0': { rpe: 7, testo: '', gradimento: 'si' },
  '-4-1': { rpe: 8, testo: 'Ultime due ripetute dure.', gradimento: null },
  '-3-0': { rpe: 7, testo: '', gradimento: null },
  '-3-2': { rpe: 6, testo: '', gradimento: 'si' },
  '-2-1': { rpe: 9, testo: 'Mi sono sentito stanco dal terzo giro.', gradimento: 'no' },
  '-1-3': { rpe: 5, testo: '', gradimento: 'si' },
  '0-0': { rpe: 7, testo: '', gradimento: null },
}

export function assegnazioniEsempio(oggi, uid) {
  const lunedi = startOfWeek(oggi, { weekStartsOn: 1 })
  const oggiStr = gg(oggi)
  const righe = []
  for (let s = -4; s <= 1; s++) {
    const inizio = addWeeks(lunedi, s)
    GIORNI.forEach(({ giorno, tipo }, k) => {
      const data = gg(addDays(inizio, giorno))
      const { title, sections } = sedutaEsempio(tipo, s + 4)
      const wid = `${PREFISSO_WORKOUT}${s + 4}-${k}`
      // Fatta: tutto il passato, salvo la seconda seduta di 3 settimane fa
      // (saltata: resta «pending» con una data passata); oggi la seconda della settimana in corso.
      const saltata = s === -3 && k === 1
      const fatta = !saltata && (data < oggiStr || (s === 0 && k < 2 && data <= oggiStr))
      const scritto = FATTE_ESEMPIO[`${s}-${k}`] || { rpe: 6 + ((s + 4 + k) % 3), testo: '', gradimento: null }
      righe.push({
        id: `esempio-a-${s + 4}-${k}`,
        athlete_id: ID_ESEMPIO,
        status: fatta ? 'completed' : 'pending',
        completed_date: data,
        notes: fatta ? formatNotesWithRpe(scritto.rpe, scritto.testo, scritto.gradimento) : '',
        workouts: { id: wid, title, sections },
      })
    })
  }
  const gara = garaEsempio()
  righe.push({
    id: 'esempio-a-gara',
    athlete_id: ID_ESEMPIO,
    status: 'pending',
    completed_date: gg(addDays(oggi, 42)),
    notes: '',
    workouts: { id: `${PREFISSO_WORKOUT}gara`, title: gara.title, sections: gara.sections },
  })
  return [...righe, ...memoriaEsempio(uid).assegnati]
}

/** Il workout di Marco con quell'id (del workout o dell'assegnazione). */
export function workoutEsempio(id, oggi, uid) {
  const a = assegnazioniEsempio(oggi, uid).find((x) => x.workouts.id === id || x.id === id)
  return a ? { workout: a.workouts, assegnazione: a } : null
}

/** Due giorni di «Come stai oggi», nel formato della tabella (5 = la cosa buona). */
export function comeStaiEsempio(oggi) {
  return [
    { athlete_id: ID_ESEMPIO, giorno: gg(addDays(oggi, -1)), sonno: 4, energia: 3, dolori: 5, stress: 4 },
    { athlete_id: ID_ESEMPIO, giorno: gg(oggi), sonno: 3, energia: 4, dolori: 4, stress: 3 },
  ]
}
