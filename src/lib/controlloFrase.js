import { trovaEsercizioEsatto } from './leggiWorkout'
import { trovaEsercizioGym } from './eserciziGym'

// «Prepara workout con IA»: dopo che l'IA ha scritto un workout, si controlla che
// i numeri e gli esercizi che il coach aveva DETTO si ritrovino nel workout
// (08/12/2026). L'IA copia alla lettera quasi sempre, ma «quasi» non basta:
// un peso o un esercizio sparito in silenzio si scopre solo in palestra.
// 🔴 Meglio un falso allarme in meno che uno in più: i numeri senza unità si
// ignorano, e i tempi si confrontano in secondi («2 min» = «2:00»).

const UNITA = /(\d+(?:[.,]\d+)?)\s*(minut[oi]|min|chilometr[oi]|km|chilogramm[oi]|chil[oi]|kg|cal|second[oi]|sec|round|giri|metr[oi]|m|s|′|'|×|x)(?![a-zà-ù0-9])/gi

// Unità «morbide»: il numero può stare in un campo senza unità (rounds, serie, reps).
const MORBIDE = new Set(['round', 'x', 'cal'])

/** «1.000» → 1000, «0,5» → 0.5. */
function numero(testo) {
  const t = String(testo)
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return Number(t.replace(',', '.'))
}

/** { chiave: 'm'|'s'|'kg'|'round'|'x'|'cal', valore, etichetta } */
function misura(n, unitaScritta) {
  let u = unitaScritta.toLowerCase()
  if (/^minut/.test(u)) u = 'min'
  else if (/^chilometr/.test(u)) u = 'km'
  else if (/^chilogramm|^chil[oi]$/.test(u)) u = 'kg'
  else if (/^second/.test(u)) u = 'sec'
  else if (/^metr/.test(u)) u = 'm'
  const v = numero(n)
  if (u === 'km') return { chiave: 'm', valore: v * 1000, etichetta: `${v} km` }
  if (u === 'm') return { chiave: 'm', valore: v, etichetta: `${v} m` }
  if (u === 'min' || u === '′' || u === "'") return { chiave: 's', valore: v * 60, etichetta: `${v} min` }
  if (u === 'sec' || u === 's') return { chiave: 's', valore: v, etichetta: `${v} s` }
  if (u === 'kg') return { chiave: 'kg', valore: v, etichetta: `${v} kg` }
  if (u === 'giri' || u === 'round') return { chiave: 'round', valore: v, etichetta: `${v} ${u}` }
  if (u === '×' || u === 'x') return { chiave: 'x', valore: v, etichetta: `${v} ×` }
  return { chiave: 'cal', valore: v, etichetta: `${v} cal` }
}

function misureDi(testo) {
  return [...String(testo).matchAll(UNITA)].map(m => misura(m[1], m[2]))
}

/** Tutto il contenuto del workout in un testo solo, in minuscolo. */
const serializza = (sections, coachNotes) => `${JSON.stringify(sections ?? {})}\n${coachNotes ?? ''}`.toLowerCase()

/** Le misure scritte nel workout: «1000m», «9 kg», ma anche «2:00» (= 120 s) e `"kg":"9"`. */
function misureNelContenuto(testo) {
  const trovate = misureDi(testo).map(m => `${m.chiave}:${m.valore}`)
  for (const m of testo.matchAll(/(\d+):(\d{2})(?!\d)/g)) trovate.push(`s:${Number(m[1]) * 60 + Number(m[2])}`)
  for (const m of testo.matchAll(/"(?:kg|peso)":"(\d+(?:[.,]\d+)?)/g)) trovate.push(`kg:${numero(m[1])}`)
  return new Set(trovate)
}

/** Gli esercizi del picker nominati nella frase, col nome canonico. */
function eserciziNominati(frase) {
  const parole = frase.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const usate = new Array(parole.length).fill(false)
  const trovati = []
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= parole.length; i++) {
      if (usate.slice(i, i + n).some(Boolean)) continue
      const gruppo = parole.slice(i, i + n)
      if (gruppo.some(p => /\d/.test(p))) continue
      const testo = gruppo.join(' ')
      const nome = trovaEsercizioEsatto(testo) || trovaEsercizioGym(testo)?.nome
      if (!nome) continue
      for (let k = i; k < i + n; k++) usate[k] = true
      trovati.push({ nome, testo: testo.toLowerCase() })
    }
  }
  return trovati
}

/**
 * Quello che il coach ha detto nella `frase` e che nel workout non si ritrova:
 * numeri con unità («6 kg») ed esercizi del picker («Sled Push»), senza doppioni.
 */
export function mancantiNelWorkout(frase, sections, coachNotes) {
  const testo = String(frase ?? '')
  if (!testo.trim()) return []
  const contenuto = serializza(sections, coachNotes)
  const presenti = misureNelContenuto(contenuto)
  const numeri = new Set([...contenuto.matchAll(/\d+(?:[.,]\d+)?/g)].map(m => numero(m[0])))

  const mancanti = []
  const aggiungi = (voce) => { if (!mancanti.includes(voce)) mancanti.push(voce) }

  for (const m of misureDi(testo)) {
    const c = MORBIDE.has(m.chiave) ? numeri.has(m.valore) : presenti.has(`${m.chiave}:${m.valore}`)
    if (!c) aggiungi(m.etichetta)
  }
  for (const e of eserciziNominati(testo)) {
    if (!contenuto.includes(e.nome.toLowerCase()) && !contenuto.includes(e.testo)) aggiungi(e.nome)
  }
  return mancanti
}
