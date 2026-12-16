// Scheletri (16/12/2026): le settimane tipo del coach. Qui sta il FORMATO e la logica pura;
// la lettura e scrittura della tabella è in scheletriDb.js.
//   giorni = sette `{ sedute: [{ nome, sections, coachNotes }] }`, indice 0 = lunedì;
//   `sections` è quello di workouts.sections (CLAUDE.md §5), salvato SENZA id.

import { ripulisci, conIdNuovi as conIdNuoviModelli } from './modelliBlocco'
import { leggiJson, scriviJson } from './offlineQueue'

export const MAX_NOME_SCHELETRO = 60
export const MAX_SEDUTE_GIORNO = 3
export const MAX_SEDUTE_SETTIMANA = 15

/** Le categorie del builder (Evento escluso). Un test fallisce se ne arriva una nuova. */
export const CATEGORIE_SCHELETRO = ['Hyrox', 'Running', 'Gym', 'Custom']

export const giorniVuoti = () => Array.from({ length: 7 }, () => ({ sedute: [] }))

/** Una seduta nuova: sections minime della categoria, come il builder quando parte da zero. */
export function sedutaVuota(categoria) {
  const sections = { intensity: '5', category: categoria }
  if (categoria === 'Hyrox') sections.blocks = []
  if (categoria === 'Running') sections.steps = []
  if (categoria === 'Gym') sections.gym = []
  return { nome: '', sections, coachNotes: '' }
}

const tutte = (giorni) => (giorni || []).flatMap(g => g?.sedute || [])

export function erroreScheletro({ nome, giorni }) {
  const n = String(nome ?? '').trim()
  if (!n) return 'Dai un nome allo scheletro.'
  if (n.length > MAX_NOME_SCHELETRO) return `Il nome può avere al massimo ${MAX_NOME_SCHELETRO} caratteri.`
  if ((giorni || []).some(g => (g?.sedute || []).length > MAX_SEDUTE_GIORNO)) return `Al massimo ${MAX_SEDUTE_GIORNO} sedute in un giorno.`
  const tot = tutte(giorni).length
  if (tot > MAX_SEDUTE_SETTIMANA) return `Al massimo ${MAX_SEDUTE_SETTIMANA} sedute in una settimana.`
  if (tot === 0) return 'Aggiungi almeno una seduta.'
  return null
}

/** Le discipline presenti, nell'ordine di CATEGORIE_SCHELETRO, senza doppioni. */
export const disciplineDi = (giorni) => {
  const presenti = new Set(tutte(giorni).map(s => s?.sections?.category))
  return CATEGORIE_SCHELETRO.filter(c => presenti.has(c))
}

export function riassunto(giorni) {
  const sedute = tutte(giorni).length
  const gg = (giorni || []).filter(g => (g?.sedute || []).length > 0).length
  return `${gg} ${gg === 1 ? 'giorno' : 'giorni'} · ${sedute} ${sedute === 1 ? 'seduta' : 'sedute'}`
}

export const senzaId = (sections) => ripulisci(sections, ['id'])
export const conIdNuovi = (sections) => conIdNuoviModelli(sections)

/** Le sedute come voci di una bozza: `data` = «g<giorno 0-6>-<n>». */
export const vociDaGiorni = (giorni) =>
  (giorni || []).flatMap((g, i) => (g?.sedute || []).map((s, n) => ({
    data: `g${i}-${n}`, nome: s.nome, sections: s.sections, coachNotes: s.coachNotes ?? '',
  })))

const GIORNO_VOCE = /^g([0-6])-\d+$/

/** Il giorno (0 = lunedì) di una voce dello scheletro, o `null` se `data` non è «g<giorno>-<n>». */
export const giornoDiVoce = (data) => {
  const m = GIORNO_VOCE.exec(data || '')
  return m ? Number(m[1]) : null
}

export const GIORNI_SCHELETRO = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']

/** Il contrario di vociDaGiorni. */
export function giorniDaVoci(voci) {
  const giorni = giorniVuoti()
  for (const v of voci || []) {
    const g = giornoDiVoce(v.data)
    if (g == null) continue
    giorni[g].sedute.push({ nome: v.nome, sections: v.sections, coachNotes: v.coachNotes ?? '' })
  }
  return giorni
}

// Lo scheletro in modifica: una bozza sul dispositivo `{ id, nome, creata, voci }` (più quello
// che la guida ci aggiunge), finché il coach non lo salva. Il builder ne ritocca una voce
// (`/create?bozza_scheletro=<id|nuovo>&voce=<i>`) e riscrive tutto il resto com'era.
const chiaveInModifica = (id) => `pushfit_scheletro_in_modifica_${id || 'nuovo'}`

export const DEPOSITO_SCHELETRO = {
  leggi: (id) => leggiJson(chiaveInModifica(id), null),
  salva: (id, bozza) => scriviJson(chiaveInModifica(id), bozza),
  cancella: (id) => {
    try { globalThis.localStorage?.removeItem(chiaveInModifica(id)) } catch { /* niente da fare */ }
  },
}
