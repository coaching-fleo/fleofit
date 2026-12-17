// «Allenamenti tipo»: la logica pura di un modello con PIÙ fasi (Hyrox, Corsa,
// Gym), accanto ai Blocchi di un pezzo solo. Stessa tabella `modelli_blocco`,
// nessuna migrazione: la riga ha `contenuto = { tipo: 'allenamento', pezzi }`.
//
// ⚠️ Costanti, `eAllenamentoTipo`, `pezziValidi` e `anteprimaTipo` stanno in
// `modelliBlocco.js` (qui sono solo rimesse in vista): `modelloValido` e
// `anteprimaModello` le usano, e un import circolare fra i due file non serve.

import {
  TIPO_ALLENAMENTO, MAX_PEZZI, eAllenamentoTipo, pezziValidi, anteprimaTipo,
  ripulisci, conIdNuovi, testoCorsa, testoHyrox, tronca,
} from './modelliBlocco'
import { CATEGORIE_SCHELETRO, sedutaVuota, senzaId, conIdNuovi as conIdNuoviSections } from './scheletri'
import { senzaSegno } from './segnoScheletro'
import { separaCodice } from './codiceWorkout'
import { categoriaDi } from './categorie'
import { getNormalizedBlocks } from './timerSequence'

export { TIPO_ALLENAMENTO, MAX_PEZZI, eAllenamentoTipo, pezziValidi, anteprimaTipo }

/**
 * Il contenuto da salvare: copia profonda dei pezzi senza `id` a nessun
 * livello. Gym TIENE la `fase` di ogni gruppo (è parte dell'allenamento).
 * Nessun pezzo → null.
 */
export const contenutoDaWorkout = (categoria, pezzi) => {
  if (!Array.isArray(pezzi) || pezzi.length === 0) return null
  return { tipo: TIPO_ALLENAMENTO, pezzi: ripulisci(pezzi, ['id']) }
}

/**
 * I pezzi da mettere nel workout: copia profonda con id nuovi ovunque, senza
 * riferimenti in comune con il modello o con un altro inserimento. Un gruppo
 * Gym senza fase va in `principale`.
 */
export const pezziDaAllenamentoTipo = (modello) => {
  if (!eAllenamentoTipo(modello)) return []
  const pezzi = conIdNuovi(JSON.parse(JSON.stringify(modello.contenuto.pezzi)), true)
  if (modello.categoria === 'Gym') {
    for (const g of pezzi) if (!g.fase) g.fase = 'principale'
  }
  return pezzi
}

/** Il nome che l'app propone al coach quando salva: al massimo 80 caratteri. */
export const nomePropostoTipo = (categoria, pezzi) => {
  if (!Array.isArray(pezzi) || pezzi.length === 0) return ''
  if (categoria === 'Running') return tronca(pezzi.map(testoCorsa).join(' + '))
  if (categoria === 'Gym') {
    const principali = pezzi.filter(g => g?.fase === 'principale')
    const scelti = principali.length ? principali : pezzi
    const nomi = scelti.flatMap(g => (g?.esercizi || []).map(e => e.name)).filter(Boolean)
    return tronca(nomi.join(' + '))
  }
  return tronca(pezzi.map(b => testoHyrox(b, false)).join(' + '))
}

/** Aggiunge in coda ai pezzi che ci sono, oppure li sostituisce tutti. */
export const unisciPezzi = (esistenti, nuovi, modo) =>
  modo === 'sostituisci' ? [...nuovi] : [...(esistenti || []), ...nuovi]

/** Dove vanno i pezzi di un allenamento tipo in una seduta, per categoria. */
const CHIAVE_PEZZI = { Hyrox: 'blocks', Running: 'steps', Gym: 'gym' }

/**
 * Una seduta di scheletro (`{ nome, sections, coachNotes }`) che parte da un
 * allenamento tipo: le sections minime della categoria con i pezzi (id nuovi)
 * al loro posto. Una categoria senza pezzi, o un modello che non è un
 * allenamento tipo → null. La usano la settimana dello scheletro, il mese
 * della riproposta e la guida.
 */
export const sedutaDaAllenamentoTipo = (modello) => {
  const chiave = CHIAVE_PEZZI[modello?.categoria]
  if (!chiave || !eAllenamentoTipo(modello)) return null
  const base = sedutaVuota(modello.categoria)
  return { ...base, nome: modello.nome || '', sections: { ...base.sections, [chiave]: pezziDaAllenamentoTipo(modello) } }
}

// Le chiavi del formato vecchio di Hyrox (CLAUDE.md §5): `getNormalizedBlocks` le fa blocchi.
const CHIAVI_VECCHIE = ['warmup', 'cashIn', 'main', 'cashOut']

/**
 * Una seduta di scheletro (`{ nome, sections, coachNotes }`) che parte da un
 * workout già fatto dal coach («Dall'archivio»): il nome senza il codice in
 * coda, le note del coach, le `sections` copiate con id nuovi a ogni livello e
 * SENZA il segno dello scheletro (una seduta non è una copia di un invio). Un
 * Hyrox del formato vecchio diventa a blocchi. Una gara, una prova della
 * challenge o una riga senza `sections` → null.
 */
export const sedutaDaWorkout = (workout) => {
  const s = workout?.sections
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null
  const categoria = categoriaDi(s)
  if (!CATEGORIE_SCHELETRO.includes(categoria) || s.isEvent || s.challenge) return null
  const base = { ...senzaSegno(s), category: categoria }
  if (categoria === 'Hyrox' && !Array.isArray(base.blocks)) {
    base.blocks = getNormalizedBlocks({ sections: s })
    for (const k of CHIAVI_VECCHIE) delete base[k]
  }
  return {
    nome: separaCodice(workout.title).nome,
    sections: conIdNuoviSections(senzaId(base)),
    coachNotes: workout.coach_notes ?? '',
  }
}
