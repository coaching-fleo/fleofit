// strutturaAllenamento.js — com'è fatto un allenamento salvato, per la card
// della lista Allenamenti di Modelli (proposta B, 18/12/2026): la durata
// stimata e i pezzi in ordine, ognuno con il suo nome e i suoi minuti, per la
// barra divisa nei blocchi e la riga dei nomi sotto.
//
// ⚠️ Le durate sono quelle VERE (`durataStimataReale`, la stessa della scheda):
// un pezzo senza tempi ha `minuti: null` e nessun numero si inventa (CLAUDE.md §9).
// Nella barra un pezzo senza minuti prende comunque un po' di spazio (`peso`),
// se no sparirebbe.

import { eAllenamentoTipo, anteprimaModello } from './modelliBlocco'
import { sedutaVuota } from './scheletri'
import { durataStimataReale } from './statistiche'
import { gruppiInOrdine, serieDi } from './gym'
import { durataEsercizio } from './stimaWorkout'
import { partiRipetuta } from './ripetute'
import { categoriaDi } from './categorie'
import { getNormalizedBlocks } from './timerSequence'

const CHIAVE = { Hyrox: 'blocks', Running: 'steps', Gym: 'gym' }
const NOMI_BLOCCO = { WarmUp: 'Riscaldamento', Rest: 'Recupero' }
const NOMI_TRATTO = { warmup: 'Riscaldamento', run: 'Corsa', recover: 'Recupero', cooldown: 'Defaticamento' }

// I pezzi di contorno: nella barra hanno il colore attenuato, il lavoro pieno.
const BLOCCHI_LEGGERI = new Set(['WarmUp', 'Rest', 'Cash In', 'Cash Out'])
const TRATTI_LEGGERI = new Set(['warmup', 'recover', 'cooldown'])

/** I minuti di un pezzo da solo, o null se non ha tempi. */
const minutiPezzo = (categoria, pezzo) => {
  const base = sedutaVuota(categoria)
  return durataStimataReale({ ...base.sections, [CHIAVE[categoria]]: [pezzo] })
}

const nomePezzo = (categoria, p) => {
  if (categoria === 'Running') {
    if (p.type === 'repeat') return `${parseInt(p.rounds, 10) || 1} × ${p.runDuration || 'ripetute'}`
    return NOMI_TRATTO[p.type] || 'Corsa'
  }
  if (categoria === 'Gym') {
    const nomi = (p.esercizi || []).map(e => String(e?.name ?? '').trim()).filter(Boolean)
    if (!nomi.length) return 'Gruppo'
    return nomi.length > 1 ? `${nomi[0]} +${nomi.length - 1}` : nomi[0]
  }
  return NOMI_BLOCCO[p.type] || p.type || 'Blocco'
}

const leggero = (categoria, p) => {
  if (categoria === 'Running') return TRATTI_LEGGERI.has(p.type)
  if (categoria === 'Gym') return p.fase === 'riscaldamento' || p.fase === 'defaticamento'
  return BLOCCHI_LEGGERI.has(p.type)
}

/**
 * `{ minuti, pezzi: [{ nome, minuti, leggero, peso }] }` di un allenamento
 * salvato; null se il modello non è un allenamento. I gruppi Gym vanno
 * nell'ordine delle fasi, come nella scheda.
 */
export function strutturaAllenamento(modello) {
  if (!eAllenamentoTipo(modello) || !CHIAVE[modello.categoria]) return null
  return daPezzi(modello.categoria, modello.contenuto.pezzi)
}

/** Il calcolo comune: pezzi in ordine, nome, minuti, contorno o lavoro, e il totale. */
function daPezzi(categoria, grezzi) {
  const validi = (grezzi || []).filter(Boolean)
  const ordinati = categoria === 'Gym'
    ? gruppiInOrdine(validi.map(g => ({ ...g, fase: g.fase || 'principale' })))
    : validi
  const pezzi = ordinati.map(p => {
    const minuti = minutiPezzo(categoria, p)
    return { nome: nomePezzo(categoria, p), minuti, leggero: leggero(categoria, p), peso: Math.max(minuti || 0, 1) }
  })
  const base = sedutaVuota(categoria)
  const minuti = durataStimataReale({ ...base.sections, [CHIAVE[categoria]]: ordinati })
  return { minuti, pezzi }
}

/**
 * Lo stesso per un workout dell'archivio (18/12/2026): i blocchi Hyrox passano
 * da `getNormalizedBlocks`, così anche il formato vecchio ha la sua barra.
 * Custom, Gara e workout senza pezzi → null (niente barra, niente numero).
 */
export function strutturaWorkout(workout) {
  const sections = workout?.sections
  const categoria = categoriaDi(sections)
  if (!CHIAVE[categoria] || sections?.isEvent || sections?.isAutonomous) return null
  const grezzi = categoria === 'Hyrox' ? getNormalizedBlocks(workout)
    : categoria === 'Running' ? sections?.steps : sections?.gym
  if (!Array.isArray(grezzi) || grezzi.length === 0) return null
  const s = daPezzi(categoria, grezzi)
  // Il totale è quello della scheda, sulle sections vere.
  return { ...s, minuti: durataStimataReale(sections) }
}

/**
 * La settimana di uno scheletro per la sua card (18/12/2026, lo stesso stile):
 * `{ minuti, giorni: [{ sedute: [{ categoria, minuti, peso }] }] }`, sempre
 * sette giorni. `minuti` è la somma delle sedute che hanno una durata, null se
 * nessuna ce l'ha (una settimana di sole sedute Custom non ha un numero vero).
 */
export function strutturaSettimana(giorni) {
  let totale = 0
  let conTempo = false
  const sette = Array.from({ length: 7 }, (_, i) => (Array.isArray(giorni) ? giorni[i] : null))
  const elenco = sette.map(g => ({
    sedute: (g?.sedute || []).filter(Boolean).map(seduta => {
      const minuti = durataStimataReale(seduta.sections)
      if (minuti != null) { totale += minuti; conTempo = true }
      return { categoria: categoriaDi(seduta.sections), minuti, peso: Math.max(minuti || 0, 1) }
    }),
  }))
  return { minuti: conTempo ? totale : null, giorni: elenco }
}

/** «45 min», «1 h», «4 h 50»: la durata di una settimana in poco spazio. */
export const oreMinuti = (minuti) => {
  if (minuti == null) return null
  if (minuti < 60) return { valore: String(minuti), unita: 'min' }
  const h = Math.floor(minuti / 60)
  const m = minuti % 60
  return { valore: m ? `${h} h ${String(m).padStart(2, '0')}` : String(h), unita: m ? '' : 'h' }
}

/** Quanti tratti al massimo nella barra di una sezione: oltre non si leggono più. */
export const MAX_TRATTI = 12

/**
 * Una sezione salvata (un blocco Hyrox, una fase di corsa, un gruppo Gym) per
 * la sua card (18/12/2026, lo stesso stile degli Allenamenti):
 * `{ minuti, riga, tratti: [{ peso, leggero }] }`. La barra mostra com'è fatta
 * DENTRO: gli esercizi del blocco (lunghi quanto durano), le ripetute della fase
 * (corsa piena, recupero attenuato), le serie del gruppo. `riga` è l'anteprima
 * di sempre. null se il modello è un allenamento.
 */
export function strutturaSezione(modello) {
  const categoria = modello?.categoria
  const c = modello?.contenuto
  if (!c || !CHIAVE[categoria] || eAllenamentoTipo(modello)) return null
  const minuti = minutiPezzo(categoria, c)
  let tratti
  if (categoria === 'Running') {
    if (c.type === 'repeat') {
      const parti = partiRipetuta(c)
      const giri = Math.max(parseInt(c.rounds, 10) || 1, 1)
      tratti = Array.from({ length: giri }, () => parti.map(p => ({ peso: 1, leggero: p.tipo === 'recover' }))).flat()
    } else {
      tratti = [{ peso: 1, leggero: TRATTI_LEGGERI.has(c.type) }]
    }
  } else if (categoria === 'Gym') {
    tratti = Array.from({ length: serieDi(c) }, () => ({ peso: 1, leggero: leggero('Gym', c) }))
  } else {
    const esercizi = (c.exercises || []).filter(Boolean)
    const tenue = BLOCCHI_LEGGERI.has(c.type)
    tratti = esercizi.length
      ? esercizi.map(ex => ({ peso: Math.max(durataEsercizio(ex) || 0, 1), leggero: tenue }))
      : [{ peso: 1, leggero: tenue }]
  }
  return { minuti, riga: anteprimaModello(modello), tratti: tratti.slice(0, MAX_TRATTI) }
}
