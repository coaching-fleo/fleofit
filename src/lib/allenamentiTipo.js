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
