// Più persone sullo stesso timer, sfasate di qualche esercizio (30/10/2026).
//
// Il coach fa girare un EMOM o un ON/OFF a più persone insieme, ognuna partita
// da un esercizio diverso. Il timer resta UNO: a ogni minuto (EMOM) o a ogni ON
// tutti avanzano di un esercizio. Qui si calcola solo chi è dove, partendo
// dall'esercizio che `esercizioInCorso` accende per il timer.
//
// Le persone vivono solo nella sessione TV (viaggiano nel `timer_state`): nessuna
// tabella, nessuna colonna.

import { parseDuration } from './timerSequence'

/** I colori delle persone: lontani fra loro e leggibili sul nero della TV. */
export const COLORI_PERSONE = ['#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#a78bfa', '#facc15', '#f87171', '#2dd4bf']

export const MAX_PERSONE = COLORI_PERSONE.length

/** Il primo colore non ancora usato, o il giro ricomincia. */
const coloreLibero = (persone) =>
  COLORI_PERSONE.find(c => !persone.some(p => p.colore === c)) || COLORI_PERSONE[persone.length % COLORI_PERSONE.length]

const LETTERE = 'ABCDEFGH'
const letteraLibera = (persone) => {
  for (let k = 0; k < LETTERE.length; k++) {
    const l = LETTERE[(persone.length + k) % LETTERE.length]
    if (!persone.some(p => p.nome === l)) return l
  }
  return LETTERE[persone.length % LETTERE.length]
}

/**
 * Aggiunge una persona in coda: nome «A», «B»… e il primo colore libero. Parte
 * dall'esercizio dopo quello dell'ultima, così la scelta più comune (uno per
 * stazione) è già fatta. `partenza` è in base 1: «dal 2° esercizio».
 */
export const aggiungiPersona = (persone, maxEsercizi = 1) => {
  if (persone.length >= MAX_PERSONE) return persone
  const ultima = persone[persone.length - 1]
  const partenza = ultima ? (ultima.partenza % Math.max(1, maxEsercizi)) + 1 : 1
  return [...persone, {
    id: Math.random(),
    // La lettera del suo posto (la terza è C), saltando quelle già usate: con
    // «Marco» e «A» nella lista, la nuova non è una seconda A.
    nome: letteraLibera(persone),
    colore: coloreLibero(persone),
    partenza,
  }]
}

/**
 * Per ogni esercizio del blocco, le persone che ci stanno sopra adesso.
 * `corrente` è l'indice che il timer accende (null = nessuno: blocco fermo,
 * OFF di un ON/OFF). Una persona partita dal 3° è due esercizi avanti a chi è
 * partito dal 1°, e il giro ricomincia dal primo.
 */
export const personePerEsercizio = (corrente, numeroEsercizi, persone) => {
  const righe = Array.from({ length: Math.max(0, numeroEsercizi) }, () => [])
  if (corrente == null || !numeroEsercizi || !Array.isArray(persone)) return righe
  for (const p of persone) {
    const scarto = (parseInt(p.partenza, 10) || 1) - 1
    righe[(((corrente + scarto) % numeroEsercizi) + numeroEsercizi) % numeroEsercizi].push(p)
  }
  return righe
}

/** I blocchi in cui le persone hanno senso: quelli che accendono un esercizio. */
export const bloccoAScaglioni = (block) =>
  (block?.type === 'EMOM' || block?.type === 'ON/OFF') && (block.exercises || []).length > 1

/** Quanti esercizi ha il blocco a scaglioni più lungo: il limite di «Parte dal». */
export const eserciziMassimi = (blocks) =>
  (blocks || []).filter(bloccoAScaglioni).reduce((m, b) => Math.max(m, b.exercises.length), 0)

/** Il blocco a scaglioni più lungo: i suoi esercizi sono quelli del foglio «Chi parte da dove». */
export const bloccoPerPersone = (blocks) =>
  (blocks || []).filter(bloccoAScaglioni).reduce((m, b) => (!m || b.exercises.length > m.exercises.length ? b : m), null)

// ── I turni di blocco (16/12/2026) ───────────────────────────────────────
//
// Due AMRAP in fila, un gruppo sul primo e uno sul secondo nello stesso tempo,
// poi si scambiano. Ogni persona porta `blocco`: la posizione (in base 1) fra i
// blocchi a turni da cui parte. Senza `blocco` = 1, come le app e le TV vecchie.
// Il turno lo detta il timer: è il blocco a turni che sta facendo.

const TIPI_A_TURNI = new Set(['AMRAP', 'EMOM', 'ON/OFF', 'Interval', 'For Time'])

/** Un blocco che un gruppo può fare mentre un altro fa il suo: di lavoro e a tempo fisso. */
export const bloccoATurni = (block) => {
  if (!block || !TIPI_A_TURNI.has(block.type)) return false
  // Interval e For Time hanno un tempo solo col time cap: senza sono un cronometro.
  if (block.type === 'Interval' || block.type === 'For Time') return parseDuration(block.params?.timecap || '0') > 0
  return true
}

/** Gli indici (nel workout) dei blocchi a turni, in ordine. */
export const blocchiATurni = (blocks) =>
  (blocks || []).reduce((acc, b, k) => (bloccoATurni(b) ? [...acc, k] : acc), [])

const scartoBlocco = (persona, quanti) =>
  ((((parseInt(persona?.blocco, 10) || 1) - 1) % quanti) + quanti) % quanti

/**
 * Nel turno `turno` (0-based) il blocco a turni che fa la persona, come
 * posizione 0-based fra i `quanti` blocchi a turni. Un blocco oltre fa il giro.
 */
export const bloccoDiTurno = (persona, turno, quanti) =>
  quanti > 0 ? (turno + scartoBlocco(persona, quanti)) % quanti : 0

/** I turni contano solo con due blocchi a turni e qualcuno che non parte dal primo. */
export const conTurni = (persone, blocks) => {
  const quanti = blocchiATurni(blocks).length
  return quanti >= 2 && Array.isArray(persone) && persone.some(p => scartoBlocco(p, quanti) > 0)
}

/** Gli step di un blocco nella sequenza del timer: `blk-<k>` o `blk-<k>-…`. */
export const stepDelBlocco = (sequenza, k) =>
  (sequenza || []).filter(s => s.id === `blk-${k}` || (typeof s.id === 'string' && s.id.startsWith(`blk-${k}-`)))

/** I secondi (dall'inizio del blocco) in cui finisce ogni suo step. */
const fineDegliStep = (steps) => {
  let t = 0
  return steps.map(s => (t += s.duration || 0))
}

/**
 * Il beep che il timer da solo non suona (16/12/2026): nel turno di un blocco,
 * chi fa un ALTRO blocco ha i suoi cambi (il minuto di un EMOM, l'ON e l'OFF,
 * la fine di un blocco più corto). Qui si dice se a `restante` secondi dalla
 * fine dello step `stepId` ne cade uno: 'lungo' sul cambio, 'corto' nei tre
 * secondi prima, come per il timer (`beepCorto`). I cambi che coincidono con
 * quelli del blocco del timer, e la fine del turno, li suona già lui.
 * Telefono e TV usano questa stessa regola.
 */
export const beepDegliAltri = ({ blocks, sequenza, persone, stepId, restante }) => {
  if (!conTurni(persone, blocks) || typeof stepId !== 'string' || !stepId.startsWith('blk-')) return null
  const turni = blocchiATurni(blocks)
  const k = parseInt(stepId.split('-')[1], 10)
  const turno = turni.indexOf(k)
  if (turno < 0) return null

  const miei = stepDelBlocco(sequenza, k)
  const mieiFini = fineDegliStep(miei)
  const i = miei.findIndex(s => s.id === stepId)
  if (i < 0) return null
  const tempo = (i > 0 ? mieiFini[i - 1] : 0) + (miei[i].duration || 0) - restante
  const durataTurno = mieiFini[mieiFini.length - 1] || 0

  // I blocchi che qualcuno sta facendo in questo turno, tolto quello del timer.
  const occupati = new Set(persone.map(p => turni[bloccoDiTurno(p, turno, turni.length)]))
  occupati.delete(k)
  const giaSuonati = new Set(mieiFini)
  const cambi = new Set()
  for (const kb of occupati) {
    for (const fine of fineDegliStep(stepDelBlocco(sequenza, kb))) {
      if (fine < durataTurno && !giaSuonati.has(fine)) cambi.add(fine)
    }
  }
  if (cambi.has(tempo)) return 'lungo'
  for (let s = 1; s <= 3; s++) if (cambi.has(tempo + s)) return 'corto'
  return null
}

/**
 * La persona da aggiungere: nome e colore come `aggiungiPersona`, il blocco
 * dell'ultima (si aggiungono a gruppi) e il primo esercizio ancora libero fra
 * chi sta sul suo stesso blocco. `esercizi` e `blocchi` sono quanti ce ne sono
 * fra cui scegliere (0 = nessuna scelta).
 */
export const nuovaPersona = (persone, { esercizi = 0, blocchi = 0 } = {}) => {
  const base = aggiungiPersona(persone)
  const nuova = base[base.length - 1]
  const ultima = persone[persone.length - 1]
  const blocco = blocchi >= 2 && ultima ? (parseInt(ultima.blocco, 10) || 1) : 1
  const stesso = persone.filter(p => (parseInt(p.blocco, 10) || 1) === blocco)
  let partenza = 1
  for (let i = 1; i <= esercizi; i++) {
    if (!stesso.some(p => p.partenza === i)) { partenza = i; break }
  }
  return { ...nuova, blocco, partenza }
}

// Le persone restano finché l'app è aperta, workout per workout, e spariscono
// quando la si chiude (richiesta del committente, 30/10/2026): un allenamento di
// gruppo si riapre spesso nella stessa mattina, non la settimana dopo. Per questo
// stanno in memoria e non in localStorage.
const memoria = new Map()
export const personeRicordate = (workoutId) => memoria.get(workoutId) || []
export const ricordaPersone = (workoutId, persone) => {
  if (persone.length) memoria.set(workoutId, persone)
  else memoria.delete(workoutId)
}
