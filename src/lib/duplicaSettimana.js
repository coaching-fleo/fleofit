import { addDays, format, parseISO, startOfDay } from 'date-fns'
import { rpeDichiarato, testoNota } from './rpe'
import { gradimentoDi } from './gradimento'
import { separaCodice } from './codiceWorkout'
import { ETICHETTA_AUTOMATICA } from './workoutTitle'
import { senzaSegno } from './segnoScheletro'

// «Duplica settimana con IA»: leggere la settimana di un atleta e copiarla
// sulla successiva. Solo logica pura, nessun accesso a Supabase.

const FORMATO = 'yyyy-MM-dd'
const èEvento = (sections) => sections?.category === 'Event' || sections?.isEvent === true

/** Indice 0..6 (lunedì = 0) del giorno `data` nella settimana che inizia a `lunedi`, o -1 se fuori. */
const giornoNellaSettimana = (data, lunedi) => {
  const inizio = startOfDay(lunedi)
  const d = startOfDay(parseISO(data))
  const diff = Math.round((d - inizio) / 86400000)
  return diff >= 0 && diff <= 6 ? diff : -1
}

/**
 * Lo stato di una riga: 'fatto' se completata; 'saltato' se non fatta e il
 * giorno è già passato; altrimenti 'da fare'.
 * ⚠️ Nel database non esiste uno stato «saltato»: c'è solo `completed` o
 * `pending`. Una seduta assegnata e lasciata `pending` oltre il suo giorno è
 * saltata (stessa logica di `statistiche.js`, «assegnato e saltato»).
 */
const statoDi = (riga, oggi) => {
  if (riga.status === 'completed') return 'fatto'
  const passato = startOfDay(parseISO(riga.completed_date)) < startOfDay(oggi)
  return passato ? 'saltato' : 'da fare'
}

/**
 * Si copia? No per un allenamento libero dell'atleta (segnato da lui, o dal
 * coach per lui): `isAutonomous` senza descrizione del coach, perché il
 * contenuto sta nella nota di `athlete_workouts`, che non si copia. Copiato,
 * arrivava all'atleta un workout vuoto. Il Custom del coach (con la sua
 * descrizione in `coach_notes`) si copia.
 */
export const siCopia = (voce) =>
  !(voce?.sections?.isAutonomous === true && !String(voce.coachNotes ?? '').trim())

/**
 * Le sedute della settimana che inizia a `lunedi`, ordinate per data, eventi
 * esclusi, con come sono andate. `oggi` serve solo a distinguere «saltato»
 * da «da fare».
 */
export function vociSettimana(assegnazioni, lunedi, oggi = new Date()) {
  return (assegnazioni || [])
    .filter(r => r?.workouts && r.completed_date && !èEvento(r.workouts.sections))
    .map(r => ({ r, giorno: giornoNellaSettimana(r.completed_date, lunedi) }))
    .filter(({ giorno }) => giorno >= 0)
    .sort((a, b) => a.r.completed_date.localeCompare(b.r.completed_date))
    .map(({ r, giorno }) => ({
      giorno,
      data: r.completed_date,
      workoutId: r.workouts.id,
      titolo: r.workouts.title,
      sections: r.workouts.sections,
      coachNotes: r.workouts.coach_notes || '',
      // Gli allenamenti liberi dell'atleta restano in «Com'è andata» ma non si copiano.
      siCopia: siCopia({ sections: r.workouts.sections, coachNotes: r.workouts.coach_notes }),
      esecuzione: {
        stato: statoDi(r, oggi),
        rpe: rpeDichiarato(r.notes),
        gradimento: gradimentoDi(r.notes),
        note: testoNota(r.notes),
      },
    }))
}

/**
 * Clone profondo delle sezioni con `id` nuovi a ogni livello (blocchi,
 * esercizi, step, parti, gruppi): gli id sono solo client-side, e due workout
 * non devono condividerli.
 */
const conIdNuovi = (valore) => {
  if (Array.isArray(valore)) return valore.map(conIdNuovi)
  if (valore && typeof valore === 'object') {
    const copia = {}
    for (const [k, v] of Object.entries(valore)) copia[k] = k === 'id' ? Math.random() : conIdNuovi(v)
    return copia
  }
  return valore
}

/**
 * Un titolo generato da `generaTitolo` («Allenamento libero · lun 23 nov»,
 * con «(2)»… se quel giorno ce n'era già uno): porta la data della seduta
 * vecchia, e copiato così direbbe il giorno sbagliato nella settimana nuova.
 * Solo la forma esatta (giorno e mese abbreviati): «Allenamento libero di
 * gambe», scritto dal coach, resta com'è.
 */
const DATA_AUTOMATICA = /^\p{L}{3}\.? \d{1,2} \p{L}{3}\.?( \(\d+\))?$/u
const èTitoloAutomatico = (nome) => nome === ETICHETTA_AUTOMATICA
  || (nome.startsWith(`${ETICHETTA_AUTOMATICA} · `)
    && DATA_AUTOMATICA.test(nome.slice(ETICHETTA_AUTOMATICA.length + 3)))

/**
 * Le bozze della settimana d'arrivo: stesse sedute spostate di `settimane`
 * settimane (1 = la settimana dopo, la scelta di partenza del foglio), titolo
 * senza codice, senza gli allenamenti liberi dell'atleta (`siCopia`). Un titolo automatico diventa un nome vuoto: `assegnaSettimana`
 * lo rigenera con la data nuova (e il suffisso giusto per quel giorno).
 */
export function copiaVoci(voci, settimane = 1) {
  return (voci || []).filter(siCopia).map(v => {
    const nome = separaCodice(v.titolo).nome
    return {
      giorno: v.giorno,
      data: format(addDays(parseISO(v.data), 7 * settimane), FORMATO),
      nome: èTitoloAutomatico(nome) ? '' : nome,
      sections: conIdNuovi(senzaSegno(v.sections)),
      coachNotes: v.sections?.category === 'Custom' ? (v.coachNotes || '') : '',
    }
  })
}

/** Quanti workout ci sono già, per giorno (0..6), nella settimana d'arrivo. Eventi esclusi. */
export function giaOccupati(assegnazioni, lunediArrivo) {
  const conteggio = {}
  for (const r of assegnazioni || []) {
    if (!r?.workouts || !r.completed_date || èEvento(r.workouts.sections)) continue
    const g = giornoNellaSettimana(r.completed_date, lunediArrivo)
    if (g >= 0) conteggio[g] = (conteggio[g] || 0) + 1
  }
  return conteggio
}
