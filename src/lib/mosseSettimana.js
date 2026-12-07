// mosseSettimana.js — «Duplica settimana con IA» (06/12/2026): le MOSSE.
//
// Il coach dice a parole cosa cambiare nella settimana copiata («+10% di
// intensità, mercoledì la slitta diventa burpees»). L'IA non riscrive i
// workout: restituisce un elenco di mosse piccole, e qui il codice le applica
// sulla copia, una per una, scartando con un motivo quelle che non si possono
// fare. Così un'IA che sbaglia non può inventare un workout né un giorno.
//
// Il formato delle mosse (è il contratto con `ai-workout`, modo «mosse»):
//   { tipo: 'valore', giorno, blocco, esercizio?, campo, percento?, valore? }
//   { tipo: 'esercizio', giorno, blocco, esercizio, nome }
//   { tipo: 'tipo', giorno, blocco, nuovo }
//   { tipo: 'aggiungi', giorno, blocco?, dopo?, elemento }
//   { tipo: 'togli', giorno, blocco, esercizio? }
// `giorno` 0..6 (lunedì = 0); `blocco` è l'indice in `blocks` (Hyrox),
// `steps` (Corsa) o `gym` (Gym); `esercizio` l'indice in `exercises` (Hyrox),
// nei tratti di una ripetuta (Corsa, letti con `partiRipetuta`) o in
// `esercizi` (Gym). `aggiungi` con `blocco` mette un esercizio in quel
// blocco, senza mette un blocco (una fase, un gruppo); `dopo` è l'indice
// dopo cui inserirlo (-1 = in testa, assente = in fondo). Facoltativo
// `seduta`: quale workout, se quel giorno ce n'è più d'uno (0 = il primo).
//
// 🔴 Gli indici si riferiscono SEMPRE alla copia di partenza, non a quella già
// modificata: «togli il blocco 0» e «cambia il blocco 2» nella stessa
// risposta cambiano il blocco che ERA il 2. Per questo, giorno per giorno, si
// applicano prima tipo, poi valore/esercizio, poi aggiungi, poi togli, e ogni
// pezzo si ritrova per il suo indice d'origine (`orig`), non per la posizione.
//
// Ogni cambiamento passa dalla stessa funzione che usa il builder: il picker
// (`campiPerEsercizio`), `cambiaTipoBlocco`, `cambiaEsercizioGym`,
// `spostaInFase`, `preparaBlocchiIA`/`preparaFasiIA`/`preparaGymIA`,
// `partiRipetuta`/`campiVecchiRipetuta`. Una copia di quelle regole qui
// divergerebbe al primo ritocco del builder.

import {
  HYROX_EXERCISES, campiPerEsercizio, conBox, isErgo, isHybrid, isTimed,
} from './esercizi'
import { trovaEsercizio } from './leggiWorkout'
import { PARAMETRI, SENZA_ESERCIZI, cambiaTipoBlocco } from './cambiaTipoBlocco'
import { intensitaValida, preparaBlocchiIA, preparaFasiIA } from './blocchiIA'
import {
  FASI_GYM, caricoGym, faseDaNome, cambiaEsercizioGym, conDettaglio, esercizioATempo, faseDi,
  preparaGymIA, repsGym, sempliceDaDettaglio, spostaInFase, tempoGym,
} from './gym'
import { trovaEsercizioGym } from './eserciziGym'
import { MAX_PARTI, campiVecchiRipetuta, etichettaParte, intensitaRipetuta, partiRipetuta } from './ripetute'
import { intervalliDi } from './stazioniEmom'
import { TIPI_CON_POI, poiDi } from './tempoCheResta'
import { aumentoDi, campoIncremento, haIncremento } from './incremento'
import { getNormalizedBlocks } from './timerSequence'
import { categoriaDi } from './categorie'
import { conModo, modoRiscaldamento } from './riscaldamentoCorsa'

const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const TIPI_MOSSA = ['valore', 'esercizio', 'tipo', 'aggiungi', 'togli']

const pieno = (v) => v != null && String(v).trim() !== '' && String(v).trim() !== '-'
const no = (motivo) => ({ ok: false, motivo })
const si = (valore) => ({ ok: true, valore })

// ─── I NUMERI ──────────────────────────────────────────────────────────────

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Le zone e le sensazioni del passo (`RUN_PACE_OPTIONS` ed `ERGO_PACE_OPTIONS` del builder). */
const ZONE = ['Libero', 'Camminata', 'Da fermo', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'All out', 'Gara', 'Gara Singola', 'Gara Doppia']

/** I campi del passo: un tempo per una distanza, o una zona. */
const CAMPI_PASSO = new Set(['pace', 'paceMin', 'paceMax', 'ergoPace',
  'runPace', 'runPaceMin', 'runPaceMax', 'recPace', 'recPaceMin', 'recPaceMax'])
const CAMPI_INTENSITA = new Set(['intensity', 'runIntensity', 'recIntensity'])
/** Campi che si cambiano solo scrivendo il valore nuovo: in percentuale non vogliono dire niente. */
const CAMPI_TESTO = new Set(['notes', 'note', 'cadenza', 'rir'])

/** La percentuale come numero, o null. Accetta 10, «10», «+10%». */
const numeroPercento = (p) => {
  if (typeof p === 'number') return Number.isFinite(p) ? p : null
  if (typeof p !== 'string') return null
  const n = parseFloat(p.replace(',', '.').replace('%', ''))
  return Number.isFinite(n) ? n : null
}

const PASSO = /^(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?\s*(\/\s*\S+)?$/

/**
 * L'unità del passo quando il chiamante non la dice: /500m per `ergoPace`,
 * /km per la corsa. ⚠️ Il Run di un workout Hyrox scrive il passo in
 * `ergoPace` ma in /km (la scala `passoCorsa` del picker): chi conosce
 * l'esercizio passa `unitaPasso` a `cambiaNumero` (`unitaPassoHyrox`).
 */
const unitaPredefinita = (campo) => (campo === 'ergoPace' ? '/500m' : '/km')

/** I limiti delle due scale del picker (scaleMisura.js): corsa 2:00–10:00 /km (CLAUDE.md §5), ergometro 1:30–6:30 /500m. */
const LIMITI_PASSO = {
  '/km': { min: 120, max: 600, testo: 'il ritmo uscirebbe da 2:00–10:00 /km' },
  '/500m': { min: 90, max: 390, testo: 'il passo uscirebbe da 1:30–6:30 /500m' },
}

const scriviPasso = (secondi, unita) =>
  `${secondi.map(mmss).join(' - ')} ${unita}`

/**
 * I secondi di un passo «m:ss[ - m:ss][ /unità]» nell'unità `attesa`, o il
 * motivo per cui non va: un'unità diversa da quella dell'esercizio
 * («4:10 /500m» su un Run) non si converte, si scarta.
 */
const leggiPasso = (m, attesa) => {
  const unita = m[5] ? m[5].replace(/\s+/g, '') : attesa
  if (unita !== attesa) return { motivo: `unità del passo sbagliata: ${unita} (qui si usa ${attesa})` }
  const secondi = [[m[1], m[2]], [m[3], m[4]]].filter(([a]) => a != null).map(([a, b]) => +a * 60 + +b)
  return { secondi }
}

/** Il motivo per cui un passo esce dalla scala della sua unità, o null. */
const passoFuori = (secondi, unita) => {
  const l = LIMITI_PASSO[unita]
  return secondi.some(s => s < l.min || s > l.max) ? l.testo : null
}

/**
 * Il passo cambiato in percentuale. Il passo è un tempo per una distanza:
 * più intenso vuol dire più veloce, quindi i secondi si DIVIDONO per
 * (1 + percento/100), sempre, al secondo. +10% su 4:30 → 4:05; −10% → 5:00.
 */
const passoInPercento = (valore, campo, p, attesa) => {
  const t = String(valore ?? '').trim()
  if (/^\d+\s*rpm$/i.test(t)) return attesa === '/500m' ? misuraInPercento(t, campo, p) : no('la cadenza è solo degli ergometri')
  const m = t.match(PASSO)
  if (!m) return pieno(t) ? no('una zona non si cambia in percentuale') : no('nessun valore da cambiare')
  const letto = leggiPasso(m, attesa)
  if (letto.motivo) return no(letto.motivo)
  const dopo = letto.secondi.map(s => Math.round(s / (1 + p / 100)))
  if (dopo.every((s, i) => s === letto.secondi[i])) return no('variazione troppo piccola per cambiare il valore')
  const fuori = passoFuori(dopo, attesa)
  return fuori ? no(fuori) : si(scriviPasso(dopo, attesa))
}

/** Un passo scritto per intero: una zona, «45 RPM» (ergometri), «4:10», «4:00 - 4:10 /km». */
const passoAssoluto = (valore, attesa) => {
  const t = String(valore ?? '').trim()
  const zona = ZONE.find(z => z.toLowerCase() === t.toLowerCase())
  if (zona) return si(zona)
  const rpm = t.match(/^(\d+)\s*rpm$/i)
  if (rpm) return attesa === '/500m' ? si(`${rpm[1]} RPM`) : no('la cadenza è solo degli ergometri')
  const m = t.match(PASSO)
  if (!m) return no('passo non valido')
  const letto = leggiPasso(m, attesa)
  if (letto.motivo) return no(letto.motivo)
  const fuori = passoFuori(letto.secondi, attesa)
  return fuori ? no(fuori) : si(scriviPasso(letto.secondi, attesa))
}

/** Il numero arrotondato al passo `step`, senza code di virgola mobile né «.0». */
const arrotonda = (n, step) => Number((Math.round(n / step) * step).toFixed(2))

/**
 * Una misura cambiata in percentuale, con la sua unità com'era: «500m»,
 * «10 min», «5 km», «1:30», «15», «8-12», «60 kg», «2x24», «12.0 km/h».
 * Le ripetizioni (interi senza unità) cambiano almeno di 1: «+10%» su 2
 * ripetizioni deve cambiare qualcosa. Il peso va al mezzo chilo.
 */
function misuraInPercento(valore, campo, p) {
  const t = String(valore ?? '').trim()
  if (/^max$/i.test(t)) return no('Max non si cambia in percentuale')
  if (!pieno(t)) return no('nessun valore da cambiare')
  const fattore = (100 + p) / 100
  const verso = Math.sign(p)

  // Un tempo «m:ss»: al secondo.
  let m = t.match(/^(\d+):(\d{2})$/)
  if (m) {
    const prima = +m[1] * 60 + +m[2]
    let dopo = Math.round(prima * fattore)
    if (dopo === prima) dopo += verso
    return dopo > 0 ? si(mmss(dopo)) : no('il valore scenderebbe a zero')
  }

  // Una forchetta di ripetizioni «8-12»: ai due estremi.
  m = t.match(/^(\d+)\s*-\s*(\d+)$/)
  if (m) {
    const estremi = [+m[1], +m[2]].map(n => {
      const d = Math.round(n * fattore)
      return d === n ? n + verso : d
    })
    return estremi.every(n => n > 0) ? si(estremi.join('-')) : no('il valore scenderebbe a zero')
  }

  // Un numero con la sua unità.
  m = t.match(/^(2x)?(\d+(?:[.,]\d+)?)(\s*)(\D.*)?$/i)
  if (!m) return no('non è un numero')
  const [, doppio = '', cifre, spazio, unitaGrezza = ''] = m
  const unita = unitaGrezza.trim()
  const n = parseFloat(cifre.replace(',', '.'))
  const decimale = /[.,]/.test(cifre)
  const peso = campo === 'kg'
  const step = peso ? (doppio ? 1 : 0.5)
    : /^km\/h$/i.test(unita) || /^km$/i.test(unita) || decimale ? 0.1
      : 1
  let dopo = arrotonda(n * fattore, step)
  // Solo un numero nudo (ripetizioni, giri, serie) è forzato a cambiare:
  // «1 min» +10% non diventa «2 min».
  if (dopo === n && !unita && !peso) dopo = n + verso * step
  if (dopo === n) return no('variazione troppo piccola per cambiare il valore')
  if (dopo <= 0) return no('il valore scenderebbe a zero')
  let testo = /^km\/h$/i.test(unita) && decimale ? dopo.toFixed(cifre.split(/[.,]/)[1].length) : String(dopo)
  if (cifre.includes(',')) testo = testo.replace('.', ',')
  return si(`${doppio}${testo}${spazio}${unitaGrezza}`)
}

/** Un'intensità da 1 a 10, cambiata almeno di 1. */
const intensitaInPercento = (valore, p) => {
  const n = parseInt(String(valore ?? ''), 10)
  if (!Number.isFinite(n)) return no('nessun valore da cambiare')
  let dopo = Math.round(n * (100 + p) / 100)
  if (dopo === n) dopo += Math.sign(p)
  return dopo >= 1 && dopo <= 10 ? si(String(dopo)) : no('l\'intensità va da 1 a 10')
}

/** Un valore scritto per intero, per un campo di misura: un tempo, un numero (con unità), una forchetta, Max. */
const misuraAssoluta = (valore) => {
  const t = String(valore ?? '').trim()
  if (/^max$/i.test(t)) return si('Max')
  if (/^\d+:\d{2}$/.test(t) || /^\d+\s*-\s*\d+$/.test(t) || /^(2x)?\d+(?:[.,]\d+)?\s*(\D.*)?$/i.test(t)) return si(t)
  return no('valore non valido')
}

/**
 * Un valore cambiato: in percentuale (`percento`) o sostituito (`valore`).
 * `campo` dice che cos'è: un passo, un'intensità, un peso, un testo o una
 * misura qualunque (ripetizioni, metri, durate, giri…). `unitaPasso`
 * ('/km' | '/500m') dice in che unità va un passo, quando dipende
 * dall'esercizio (il Run Hyrox in /km, un ergometro in /500m).
 * → `{ ok: true, valore }` oppure `{ ok: false, motivo }`.
 */
export function cambiaNumero(valore, campo, { percento, valore: nuovo } = {}, { unitaPasso } = {}) {
  const attesa = unitaPasso || unitaPredefinita(campo)
  const p = numeroPercento(percento)
  if (p !== null) {
    if (CAMPI_TESTO.has(campo)) return no('questo campo si cambia solo con un valore')
    if (p <= -100) return no('percentuale non valida')
    if (p === 0) return no('una variazione dello 0% non cambia niente')
    if (CAMPI_PASSO.has(campo)) return passoInPercento(valore, campo, p, attesa)
    if (CAMPI_INTENSITA.has(campo)) return intensitaInPercento(valore, p)
    return misuraInPercento(valore, campo, p)
  }
  if (nuovo === undefined || nuovo === null) return no('manca il cambiamento')
  if (CAMPI_TESTO.has(campo)) return si(String(nuovo).trim())
  if (!pieno(nuovo)) return no('valore vuoto')
  if (CAMPI_PASSO.has(campo)) return passoAssoluto(nuovo, attesa)
  if (CAMPI_INTENSITA.has(campo)) {
    const v = intensitaValida(nuovo)
    return v ? si(v) : no('l\'intensità va da 1 a 10')
  }
  return misuraAssoluta(nuovo)
}

// ─── IL PASSO DI UNA FASE DI CORSA ─────────────────────────────────────────
// Le stesse regole di `RunningStepPicker` (CreateWorkout.jsx): `paceMin` e
// `paceMax` separati, più `pace` composto («3:50 - 4:00 /km»).

const parseMin = (p) => (p ? (p.includes(' - ') ? p.split(' - ')[0] + (p.includes('/km') ? ' /km' : '') : p) : 'Libero')
const parseMax = (p) => (p ? (p.includes(' - ') ? p.split(' - ')[1] : '-') : '-')
const formatPace = (p, pMax) => {
  if (!pMax || pMax === '-') return p
  if (p.includes(' /km') && pMax.includes(' /km')) return `${p.replace(' /km', '')} - ${pMax}`
  return `${p} - ${pMax}`
}
/** Il passo di un tratto come lo scrive il picker, da `paceMin`/`paceMax` o da `pace`. */
const passoTratto = (t) => {
  const min = t.paceMin || parseMin(t.pace)
  const max = t.paceMax || parseMax(t.pace)
  return { pace: formatPace(min, max), paceMin: min, paceMax: max }
}
/** Il tratto con il passo composto `composto` («4:05 - 4:15 /km», «Z2»). */
const conPassoComposto = (t, composto) => {
  const min = parseMin(composto)
  const max = parseMax(composto)
  return { ...t, pace: formatPace(min, max), paceMin: min, paceMax: max }
}

const CAMPI_TRATTO = ['duration', 'pace', 'paceMin', 'paceMax', 'intensity']

/**
 * Un riscaldamento in bici o pre-run accetta solo i valori del suo modo
 * (src/lib/riscaldamentoCorsa.js): una mossa che li cambierebbe si scarta,
 * invece di essere riscritta di nascosto da `conModo`.
 */
const cambiaTratto = (t, campo, mossa) => {
  const r = cambiaTrattoLibero(t, campo, mossa)
  const modo = modoRiscaldamento(t)
  if (!r.tratto || modo === 'corsa') return r
  const adattato = conModo(r.tratto, modo)
  if (adattato.duration !== r.tratto.duration || (adattato.paceMin || '') !== (r.tratto.paceMin || '')) {
    return { motivo: modo === 'bike' ? 'il riscaldamento in bici va solo a tempo e a zone' : 'il pre-run va solo a tempo, senza passo' }
  }
  return r
}

/** Un campo di un tratto (fase singola o parte di una ripetuta) cambiato. */
const cambiaTrattoLibero = (t, campo, mossa) => {
  if (campo === 'pace') {
    const r = cambiaNumero(passoTratto(t).pace, 'pace', mossa)
    return r.ok ? { tratto: conPassoComposto(t, r.valore) } : { motivo: r.motivo }
  }
  if (campo === 'paceMin' || campo === 'paceMax') {
    const attuale = passoTratto(t)
    const r = cambiaNumero(attuale[campo], campo, mossa)
    if (!r.ok) return { motivo: r.motivo }
    const min = campo === 'paceMin' ? r.valore : attuale.paceMin
    const max = campo === 'paceMax' ? r.valore : attuale.paceMax
    return { tratto: { ...t, pace: formatPace(min, max), paceMin: min, paceMax: max } }
  }
  const r = cambiaNumero(t[campo] ?? '', campo, mossa)
  return r.ok ? { tratto: { ...t, [campo]: r.valore } } : { motivo: r.motivo }
}

/** La ripetuta con queste parti, riscrivendo anche i campi di prima (le app vecchie leggono quelli). */
const conParti = (step, parti) => {
  const salvate = parti.map(p => ({ ...p, ...passoTratto(p) }))
  const ripetuta = { ...step, parti: salvate, ...campiVecchiRipetuta(salvate) }
  return { ...ripetuta, intensity: String(intensitaRipetuta(ripetuta) ?? step.intensity ?? '') }
}

/** «runPace» → parte 0, campo «pace»; «recDuration» → parte 1, «duration». */
const alias = (campo) => {
  const m = String(campo).match(/^(run|rec)(Duration|Pace|PaceMin|PaceMax|Intensity)$/)
  return m ? { parte: m[1] === 'run' ? 0 : 1, campo: m[2][0].toLowerCase() + m[2].slice(1) } : null
}

const TIPI_FASE = [
  { id: 'warmup', nome: 'Riscaldamento' },
  { id: 'run', nome: 'Corsa' },
  { id: 'recover', nome: 'Recupero' },
  { id: 'cooldown', nome: 'Defaticamento' },
  { id: 'repeat', nome: 'Ripetute' },
]
const tipoFase = (t) => TIPI_FASE.find(f => f.id === t || f.nome.toLowerCase() === String(t ?? '').toLowerCase())

/** Il tipo di un tratto di ripetuta ('run' | 'recover'), anche in italiano; null se sconosciuto o assente. */
const tipoTratto = (t) => {
  const s = String(t ?? '').trim().toLowerCase()
  return s === 'run' || s === 'corsa' ? 'run' : s === 'recover' || s === 'recupero' ? 'recover' : null
}

/** «Cambia tipo di fase» come nel picker: fra singola e ripetute i numeri passano nel primo tratto. */
const cambiaTipoFase = (step, nuovo) => {
  if (nuovo === 'repeat' && step.type !== 'repeat') {
    const passo = passoTratto(step)
    const parti = [
      { id: Math.random(), tipo: 'run', duration: step.duration || '1 min', ...passo, intensity: step.intensity || '8' },
      { id: Math.random(), tipo: 'recover', duration: '1 min', pace: 'Libero', paceMin: 'Libero', paceMax: '-', intensity: '3' },
    ]
    return conParti({ ...step, type: 'repeat', rounds: step.rounds || '8' }, parti)
  }
  if (nuovo !== 'repeat' && step.type === 'repeat') {
    const prima = partiRipetuta(step)[0]
    return {
      id: step.id, type: nuovo, duration: prima.duration, ...passoTratto(prima),
      intensity: prima.intensity, notes: step.notes || '',
    }
  }
  const cambiato = { ...step, type: nuovo }
  // Il modo vale solo sul riscaldamento (src/lib/riscaldamentoCorsa.js).
  if (nuovo !== 'warmup') delete cambiato.modo
  return cambiato
}

// ─── HYROX ─────────────────────────────────────────────────────────────────

/** Il nome come nel picker Hyrox, o null se il picker non lo ha. */
/** L'unità del passo di un esercizio Hyrox: il Run in /km, gli ergometri in /500m. */
const unitaPassoHyrox = (nome) => (nome === 'Run' ? '/km' : '/500m')

const nomeHyrox = (nome) => {
  if (typeof nome !== 'string' || !nome.trim()) return null
  const esatto = HYROX_EXERCISES.find(n => n.toLowerCase() === nome.trim().toLowerCase())
  if (esatto) return esatto
  const trovato = trovaEsercizio(nome)
  return trovato && HYROX_EXERCISES.includes(trovato) ? trovato : null
}

/** Quali campi ha un esercizio Hyrox in questo blocco: le schede del foglio misure del picker. */
const campoHyrox = (nome, campo, tipoBlocco) => {
  const interval = tipoBlocco === 'Interval'
  switch (campo) {
    case 'notes': return true
    case 'intensity': return nome !== 'Rest'
    case 'reps': return !interval && campiPerEsercizio(nome, { reps: 'x', modoIbrido: 'reps' }).reps !== ''
    case 'meters': return !interval && campiPerEsercizio(nome, { meters: 'x', modoIbrido: 'distance' }).meters !== ''
    case 'exTime': return interval || isTimed(nome)
    case 'ergoPace': return isErgo(nome) || nome === 'Run'
    case 'speed': return nome === 'Run'
    case 'kg': return !(isErgo(nome) || isTimed(nome) || nome === 'Run' || nome === 'Rest')
    case 'box': return conBox(nome)
    default: return false
  }
}

const senzaVuoti = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/**
 * «Cambia esercizio» come lo fa il picker (`handleConfirm` di
 * `ExercisePicker`): lo stato parte dall'esercizio di prima, cambia il nome, e
 * si tengono solo i campi che il nuovo esercizio usa. Un numero che manca
 * prende quello da cui parte il picker («-», o «Max» in un ON/OFF).
 */
const esercizioCambiato = (ex, nome, blocco) => {
  const tipo = blocco.type
  const partenza = tipo === 'ON/OFF' ? 'Max' : '-'
  let meters = ex.meters || partenza
  const reps = ex.reps || partenza
  let exTime = ex.exTime || '-'
  const modoIbrido = ex.meters && ex.meters !== '-' ? 'distance' : 'reps'
  if (nome === 'Rest' && !/^\d+:\d{2}$/.test(meters)) meters = '1:00'
  if (isTimed(nome) && !/^\d+:\d{2}$/.test(exTime)) exTime = '0:30'
  const q = campiPerEsercizio(nome, { meters, reps, modoIbrido })
  const interval = tipo === 'Interval'
  const aVelocita = pieno(ex.speed)
  const kg = ex.kg ? `${ex.kg} kg` : '-'
  const box = ex.box ? `${ex.box} cm` : '-'
  const conAumento = haIncremento(blocco)
  const campoAumento = conAumento && nome !== 'Rest' ? campoIncremento(q) : null
  const intervalli = intervalliDi(ex)
  const poi = poiDi(ex, tipo)
  return senzaVuoti({
    id: ex.id,
    name: nome,
    meters: interval ? '' : q.meters,
    reps: interval ? '' : q.reps,
    exTime: interval || isTimed(nome) ? exTime : undefined,
    ergoPace: isErgo(nome) || (nome === 'Run' && !aVelocita) ? (ex.ergoPace || '-') : undefined,
    speed: nome === 'Run' && aVelocita ? ex.speed : undefined,
    kg: kg === '-' || isErgo(nome) || isTimed(nome) || nome === 'Run' || nome === 'Rest' ? '' : kg.replace(' kg', ''),
    box: conBox(nome) && box !== '-' ? box.replace(' cm', '') : undefined,
    intensity: nome === 'Rest' ? undefined : (ex.intensity || '5'),
    intervals: tipo === 'EMOM' && intervalli > 1 ? String(intervalli) : undefined,
    poi: TIPI_CON_POI.includes(tipo) && poi && nome !== 'Rest' ? poi : undefined,
    ...(conAumento
      ? { aumento: campoAumento && aumentoDi(ex) ? String(aumentoDi(ex)) : '' }
      : (ex.aumento ? { aumento: ex.aumento } : {})),
    notes: ex.notes || '',
  })
}

// ─── LE TRE CATEGORIE ──────────────────────────────────────────────────────
// Ogni categoria dice dove stanno i suoi pezzi e come si chiamano.

const CATEGORIE = {
  Hyrox: {
    chiave: 'blocks', pezzo: 'Blocco', figlio: 'esercizio',
    leggi: (s) => (Array.isArray(s.blocks) ? s.blocks : getNormalizedBlocks({ sections: s }).map(b => ({ ...b, id: Math.random() }))),
    figli: (b) => (Array.isArray(b?.exercises) ? b.exercises : []),
    conFigli: (b, figli) => ({ ...b, exercises: figli }),
    nomeFiglio: (ex) => ex?.name || 'esercizio',
    descrivi: (b) => b?.type || '',
  },
  Running: {
    chiave: 'steps', pezzo: 'Fase', figlio: 'tratto',
    leggi: (s) => (Array.isArray(s.steps) ? s.steps : []),
    figli: (st) => (st?.type === 'repeat' ? partiRipetuta(st) : []),
    conFigli: (st, parti) => conParti(st, parti),
    nomeFiglio: (p) => `tratto ${etichettaParte(p).toLowerCase()}`,
    descrivi: (st) => tipoFase(st?.type)?.nome || '',
  },
  Gym: {
    chiave: 'gym', pezzo: 'Gruppo', figlio: 'esercizio',
    leggi: (s) => (Array.isArray(s.gym) ? s.gym : []),
    figli: (g) => (Array.isArray(g?.esercizi) ? g.esercizi : []),
    conFigli: (g, esercizi) => ({ ...g, esercizi }),
    nomeFiglio: (ex) => ex?.name || 'esercizio',
    descrivi: (g) => (g?.esercizi || []).map(ex => ex?.name).filter(Boolean).join(' + '),
  },
}

const NOMI_CAMPO = {
  reps: 'ripetizioni', meters: 'metri', kg: 'peso', exTime: 'durata', ergoPace: 'passo', speed: 'velocità',
  intensity: 'intensità', box: 'box', notes: 'note', note: 'note', rounds: 'giri', duration: 'durata',
  on: 'lavoro', off: 'pausa', interval: 'intervallo', timecap: 'time cap', rest: 'recupero',
  pace: 'passo', paceMin: 'passo da', paceMax: 'passo fino a', serie: 'serie', recupero: 'recupero',
  durata: 'durata', rir: 'RIR', cadenza: 'cadenza',
}
const nomeCampo = (campo) => NOMI_CAMPO[campo] || NOMI_CAMPO[alias(campo)?.campo] || String(campo)

/** La fase Gym da un nome: le stesse parole che capisce `preparaGymIA` (`faseDaNome` di gym.js). */
const faseGym = (t) => faseDaNome(t)
const nomeFaseGym = (id) => FASI_GYM.find(f => f.id === id)?.nome || id

// ─── LA FORMA DI UNA MOSSA ─────────────────────────────────────────────────

const indice = (v) => Number.isInteger(v) && v >= 0

/** I campi facoltativi: un `null` del JSON vale «assente», come se non ci fosse. */
const FACOLTATIVI = ['blocco', 'esercizio', 'dopo', 'seduta', 'percento', 'valore']
const normalizza = (m) => {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return m
  const fuori = { ...m }
  for (const k of FACOLTATIVI) if (fuori[k] === null) delete fuori[k]
  return fuori
}

/** Il motivo per cui una mossa è illeggibile, o null. */
const controllaForma = (m) => {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return 'mossa illeggibile'
  if (!TIPI_MOSSA.includes(m.tipo)) return `mossa sconosciuta: ${m.tipo ?? '—'}`
  if (!Number.isInteger(m.giorno) || m.giorno < 0 || m.giorno > 6) return 'giorno non valido'
  const bloccoServe = m.tipo !== 'aggiungi'
  if ((bloccoServe || m.blocco !== undefined) && !indice(m.blocco)) return 'blocco non valido'
  if (m.tipo === 'esercizio' && !indice(m.esercizio)) return 'esercizio non valido'
  if (m.esercizio !== undefined && !indice(m.esercizio)) return 'esercizio non valido'
  if (m.dopo !== undefined && !(Number.isInteger(m.dopo) && m.dopo >= -1)) return 'posizione non valida'
  if (m.tipo === 'valore' && (typeof m.campo !== 'string' || !m.campo)) return 'manca il campo'
  return null
}

/** L'indice della voce a cui va la mossa, o il motivo per cui non ce n'è una. */
const voceDi = (bozza, m) => {
  const candidate = bozza.map((v, i) => (v?.giorno === m.giorno ? i : -1)).filter(i => i >= 0)
  if (candidate.length === 0) return { motivo: `${GIORNI[m.giorno]}: nessun workout quel giorno` }
  if (candidate.length === 1) return { indice: candidate[0] }
  if (indice(m.seduta) && candidate[m.seduta] !== undefined) return { indice: candidate[m.seduta] }
  return { motivo: 'quel giorno ci sono più workout: non si sa quale' }
}

// ─── APPLICARE ─────────────────────────────────────────────────────────────

const clona = (v) => (Array.isArray(v) ? v.map(clona)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clona(x)]))
    : v)

/**
 * Le mosse di UNA voce. `voci` sono le mosse con il loro indice d'arrivo
 * (`{ mossa, i }`); `esito(i, motivo)` registra fatta (motivo null) o scartata.
 * Torna la voce nuova, o quella di prima se nessuna mossa è andata.
 */
function applicaAllaVoce(voce, voci, esito) {
  const cat = categoriaDi(voce.sections)
  const C = CATEGORIE[cat]
  if (!C) {
    for (const { i } of voci) esito(i, 'un workout libero non ha blocchi')
    return voce
  }
  const lista = C.leggi(voce.sections || {})
  const n = lista.length
  let pezzi = lista.map((el, orig) => ({ orig, el }))
  const pezzo = (orig) => pezzi.find(p => p.orig === orig)
  const fuori = (m) => `non c'è ${C.pezzo.toLowerCase()} ${m.blocco + 1}`
  /** I figli di un pezzo (esercizi, tratti), anche loro col loro indice d'origine. */
  const figliDi = (p) => {
    if (!p.figli) p.figli = C.figli(p.el).map((el, orig) => ({ orig, el }))
    return p.figli
  }
  let fatte = 0
  const fai = (i, motivo) => {
    if (!motivo) fatte++
    esito(i, motivo || null)
  }

  // 1. tipo, poi valore ed esercizio: sugli indici d'origine. Il tipo PRIMA,
  // così «l'EMOM diventa AMRAP da 20'» controlla la durata sull'AMRAP (con
  // l'EMOM sarebbe scartata), e «la fase 3 diventa ripetute 6×400» trova i
  // round e il tratto. Il gruppo Gym che cambia fase va in fondo, ma si
  // ritrova lo stesso per il suo `orig`.
  const ordine = { tipo: 0, valore: 1, esercizio: 1, aggiungi: 2, togli: 3 }
  const fase = (k) => voci.filter(v => ordine[v.mossa.tipo] === k)

  for (const { mossa: m, i } of [...fase(0), ...fase(1)]) {
    if (m.blocco >= n) { fai(i, fuori(m)); continue }
    const p = pezzo(m.blocco)
    const r = m.tipo === 'valore' ? valore(cat, p.el, m)
      : m.tipo === 'esercizio' ? esercizio(cat, p.el, m)
        : tipo(cat, p.el, m)
    if (r.motivo) { fai(i, r.motivo); continue }
    if (r.spostaInFase) {
      // Gym: il gruppo cambia fase e va in fondo (spostaInFase). Gli altri
      // pezzi restano col loro indice d'origine.
      const gruppi = pezzi.map(x => x.el)
      const id = p.el.id
      if (gruppi.filter(g => g.id === id).length !== 1) { fai(i, 'gruppo senza un id suo'); continue }
      const dopo = spostaInFase(gruppi, id, r.spostaInFase)
      pezzi = [...pezzi.filter(x => x !== p), { ...p, el: dopo[dopo.length - 1] }]
    } else {
      p.el = r.el
    }
    fai(i, null)
  }

  // 2. aggiungi: dopo il pezzo d'origine `dopo`, nell'ordine in cui arrivano.
  for (const { mossa: m, i } of fase(2)) {
    if (m.blocco !== undefined) {
      if (m.blocco >= n) { fai(i, fuori(m)); continue }
      const p = pezzo(m.blocco)
      const figli = figliDi(p)
      if (m.dopo !== undefined && m.dopo >= figli.filter(f => f.orig !== null).length) { fai(i, 'posizione fuori range'); continue }
      const r = figlioNuovo(cat, p, m)
      if (r.motivo) { fai(i, r.motivo); continue }
      inserisci(figli, { orig: null, ancora: m.dopo, el: r.el }, m.dopo)
      fai(i, null)
      continue
    }
    if (m.dopo !== undefined && m.dopo >= n) { fai(i, 'posizione fuori range'); continue }
    const r = pezzoNuovo(cat, m.elemento)
    if (r.motivo) { fai(i, r.motivo); continue }
    inserisci(pezzi, { orig: null, ancora: m.dopo, el: r.el }, m.dopo)
    fai(i, null)
  }

  // 3. togli: dall'indice più alto, i figli prima del loro pezzo.
  const togli = fase(3).sort((a, b) => (b.mossa.blocco - a.mossa.blocco)
    || ((b.mossa.esercizio ?? -1) - (a.mossa.esercizio ?? -1)))
  for (const { mossa: m, i } of togli) {
    if (m.blocco >= n) { fai(i, fuori(m)); continue }
    const p = pezzo(m.blocco)
    if (!p) { fai(i, `${C.pezzo.toLowerCase()} ${m.blocco + 1} già tolto`); continue }
    if (m.esercizio !== undefined) {
      const figli = figliDi(p)
      const f = figli.find(x => x.orig === m.esercizio)
      if (!f) { fai(i, `non c'è ${C.figlio} ${m.esercizio + 1}`); continue }
      if (cat === 'Running' && figli.length <= 1) { fai(i, 'una ripetuta ha almeno un tratto'); continue }
      if (cat === 'Gym' && figli.length <= 1) { fai(i, 'il gruppo resterebbe vuoto: va tolto il gruppo'); continue }
      p.figli = figli.filter(x => x !== f)
      fai(i, null)
      continue
    }
    if (pezzi.length <= 1) { fai(i, 'il workout resterebbe vuoto'); continue }
    pezzi = pezzi.filter(x => x !== p)
    fai(i, null)
  }

  if (fatte === 0) return voce
  const nuovi = pezzi.map(p => (p.figli ? C.conFigli(p.el, p.figli.map(f => f.el)) : p.el))
  const sections = { ...voce.sections, [C.chiave]: nuovi }
  if (cat === 'Hyrox') for (const k of ['warmup', 'cashIn', 'main', 'cashOut']) delete sections[k]
  return { ...voce, sections }
}

/**
 * Inserisce `voce` dopo l'elemento d'origine `dopo` (-1 = in testa, assente =
 * in fondo), dopo quelli già aggiunti allo stesso punto: tre aggiunte «dopo
 * il blocco 1» restano nell'ordine in cui sono arrivate.
 */
function inserisci(lista, voce, dopo) {
  if (dopo === undefined) { lista.push(voce); return }
  let k = dopo === -1 ? 0 : lista.findIndex(x => x.orig === dopo) + 1
  if (dopo !== -1 && k === 0) { lista.push(voce); return }
  while (k < lista.length && lista[k].orig === null && lista[k].ancora === dopo) k++
  lista.splice(k, 0, voce)
}

/** Una mossa «valore» su un pezzo: `{ el }` o `{ motivo }`. */
function valore(cat, el, m) {
  if (cat === 'Hyrox') {
    if (m.esercizio !== undefined) {
      const exs = el.exercises || []
      const ex = exs[m.esercizio]
      if (!ex) return { motivo: `non c'è esercizio ${m.esercizio + 1}` }
      if (!campoHyrox(ex.name, m.campo, el.type)) return { motivo: `${ex.name}: niente ${nomeCampo(m.campo)}` }
      const r = cambiaNumero(ex[m.campo] ?? '', m.campo, m, { unitaPasso: unitaPassoHyrox(ex.name) })
      if (!r.ok) return { motivo: r.motivo }
      const nuovo = { ...ex, [m.campo]: m.campo === 'kg' ? r.valore.replace(/\s*kg$/i, '') : r.valore }
      // Un ibrido si misura a ripetizioni O a distanza: scriverne una toglie l'altra, come le pillole del picker.
      if (isHybrid(ex.name) && m.campo === 'reps') nuovo.meters = ''
      if (isHybrid(ex.name) && m.campo === 'meters') nuovo.reps = ''
      // La corsa ha un passo O una velocità.
      if (ex.name === 'Run' && m.campo === 'speed') delete nuovo.ergoPace
      if (ex.name === 'Run' && m.campo === 'ergoPace') delete nuovo.speed
      return { el: { ...el, exercises: exs.map((x, k) => (k === m.esercizio ? nuovo : x)) } }
    }
    if (m.campo === 'notes') {
      const r = cambiaNumero(el.notes ?? '', 'notes', m)
      return r.ok ? { el: { ...el, notes: r.valore } } : { motivo: r.motivo }
    }
    if (!(PARAMETRI[el.type] || []).includes(m.campo)) return { motivo: `${el.type}: niente ${nomeCampo(m.campo)}` }
    const r = cambiaNumero(el.params?.[m.campo] ?? '', m.campo, m)
    return r.ok ? { el: { ...el, params: { ...(el.params || {}), [m.campo]: r.valore } } } : { motivo: r.motivo }
  }

  if (cat === 'Running') {
    const a = alias(m.campo)
    const k = m.esercizio ?? a?.parte
    const campo = a ? a.campo : m.campo
    if (el.type === 'repeat') {
      if (k !== undefined) {
        if (!CAMPI_TRATTO.includes(campo)) return { motivo: `un tratto non ha ${nomeCampo(campo)}` }
        const parti = partiRipetuta(el)
        if (!parti[k]) return { motivo: `non c'è tratto ${k + 1}` }
        const r = cambiaTratto(parti[k], campo, m)
        if (r.motivo) return r
        return { el: conParti(el, parti.map((p, j) => (j === k ? r.tratto : p))) }
      }
      if (campo === 'rounds' || campo === 'notes') {
        const r = cambiaNumero(el[campo] ?? '', campo, m)
        return r.ok ? { el: { ...el, [campo]: r.valore } } : { motivo: r.motivo }
      }
      return { motivo: 'in una ripetuta va detto il tratto' }
    }
    if (k !== undefined) return { motivo: 'una fase singola non ha tratti' }
    if (campo === 'notes') {
      const r = cambiaNumero(el.notes ?? '', 'notes', m)
      return r.ok ? { el: { ...el, notes: r.valore } } : { motivo: r.motivo }
    }
    if (!CAMPI_TRATTO.includes(campo)) return { motivo: `una fase non ha ${nomeCampo(campo)}` }
    const r = cambiaTratto(el, campo, m)
    return r.motivo ? r : { el: r.tratto }
  }

  // Gym
  if (m.esercizio === undefined) {
    if (!['serie', 'recupero', 'note'].includes(m.campo)) return { motivo: `un gruppo non ha ${nomeCampo(m.campo)}` }
    if (m.campo === 'serie' && conDettaglio(el)) return { motivo: 'le serie sono scritte una per una' }
    const r = cambiaNumero(el[m.campo] ?? '', m.campo, m)
    if (!r.ok) return { motivo: r.motivo }
    const v = m.campo === 'recupero' ? tempoGym(r.valore) : r.valore
    if (m.campo === 'recupero' && !v) return { motivo: 'recupero non valido' }
    return { el: { ...el, [m.campo]: v } }
  }
  const exs = el.esercizi || []
  const ex = exs[m.esercizio]
  if (!ex) return { motivo: `non c'è esercizio ${m.esercizio + 1}` }
  const aTempo = esercizioATempo(ex)
  const ammessi = ['kg', 'rir', 'cadenza', 'notes', aTempo ? 'durata' : 'reps']
  if (!ammessi.includes(m.campo)) return { motivo: `${ex.name}: niente ${nomeCampo(m.campo)}` }
  /** Il valore nel formato del builder Gym. */
  const nelFormato = (v) => (m.campo === 'kg' ? caricoGym(v) : m.campo === 'reps' ? repsGym(v) : m.campo === 'durata' ? tempoGym(v) : v)
  const cambia = (attuale) => {
    const r = cambiaNumero(attuale ?? '', m.campo, m)
    if (!r.ok) return r
    const v = nelFormato(r.valore)
    return v || m.campo === 'notes' || m.campo === 'rir' || m.campo === 'cadenza' ? si(v) : no('valore non valido')
  }
  let nuovo = { ...ex }
  if (Array.isArray(ex.dettaglio) && ex.dettaglio.length > 0 && (m.campo === 'reps' || m.campo === 'kg')) {
    // Serie per serie: il cambiamento va su ogni riga.
    const righe = []
    for (const riga of ex.dettaglio) {
      const r = cambia(riga[m.campo])
      if (!r.ok) return { motivo: r.motivo }
      righe.push({ ...riga, [m.campo]: r.valore })
    }
    nuovo.dettaglio = righe
    if (pieno(ex[m.campo])) {
      const r = cambia(ex[m.campo])
      if (r.ok) nuovo[m.campo] = r.valore
    }
  } else {
    const r = cambia(ex[m.campo])
    if (!r.ok) return { motivo: r.motivo }
    nuovo = { ...nuovo, [m.campo]: r.valore }
  }
  return { el: { ...el, esercizi: exs.map((x, k) => (k === m.esercizio ? nuovo : x)) } }
}

/** Una mossa «esercizio»: un altro movimento al posto di quello. */
function esercizio(cat, el, m) {
  if (cat === 'Running') return { motivo: 'la corsa non ha esercizi: si cambia il tipo di fase' }
  if (cat === 'Hyrox') {
    const ex = (el.exercises || [])[m.esercizio]
    if (!ex) return { motivo: `non c'è esercizio ${m.esercizio + 1}` }
    const nome = nomeHyrox(m.nome)
    if (!nome) return { motivo: 'esercizio non nel picker' }
    return { el: { ...el, exercises: el.exercises.map((x, k) => (k === m.esercizio ? esercizioCambiato(ex, nome, el) : x)) } }
  }
  const ex = (el.esercizi || [])[m.esercizio]
  if (!ex) return { motivo: `non c'è esercizio ${m.esercizio + 1}` }
  const voce = typeof m.nome === 'string' ? trovaEsercizioGym(m.nome) : null
  if (!voce) return { motivo: 'esercizio non nel picker' }
  return { el: { ...el, esercizi: el.esercizi.map((x, k) => (k === m.esercizio ? cambiaEsercizioGym(ex, voce.nome, faseDi(el)) : x)) } }
}

/** Una mossa «tipo»: il tipo di blocco, di fase, o la fase Gym. */
function tipo(cat, el, m) {
  if (cat === 'Hyrox') {
    if (!PARAMETRI[m.nuovo]) return { motivo: `tipo di blocco non ammesso: ${m.nuovo ?? '—'}` }
    if (el.type === m.nuovo) return { motivo: `il blocco è già ${m.nuovo}` }
    return { el: cambiaTipoBlocco(el, m.nuovo) }
  }
  if (cat === 'Running') {
    const t = tipoFase(m.nuovo)
    if (!t) return { motivo: `tipo di fase non ammesso: ${m.nuovo ?? '—'}` }
    if (el.type === t.id) return { motivo: `la fase è già ${t.nome}` }
    return { el: cambiaTipoFase(el, t.id) }
  }
  const f = faseGym(m.nuovo)
  if (!f) return { motivo: `fase non ammessa: ${m.nuovo ?? '—'}` }
  if (faseDi(el) === f) return { motivo: `il gruppo è già in ${nomeFaseGym(f)}` }
  if (el.id == null) return { motivo: 'gruppo senza id' }
  return { spostaInFase: f }
}

/** I nomi degli esercizi di un elemento che il picker non conosce. */
const fuoriPicker = (esercizi, trova) =>
  esercizi.filter(ex => ex && typeof ex === 'object').map(ex => ex.name).filter(n => !trova(n))

/** Un blocco, una fase o un gruppo nuovo, preparato come una risposta dell'IA. */
function pezzoNuovo(cat, elemento) {
  if (!elemento || typeof elemento !== 'object' || Array.isArray(elemento)) return { motivo: 'elemento illeggibile' }
  if (cat === 'Hyrox') {
    if (!PARAMETRI[elemento.type]) return { motivo: `tipo di blocco non ammesso: ${elemento.type ?? '—'}` }
    const exs = Array.isArray(elemento.exercises) ? elemento.exercises : []
    if (SENZA_ESERCIZI.has(elemento.type) && exs.length > 0) return { motivo: `${elemento.type} non ha esercizi` }
    const ignoti = fuoriPicker(exs, nomeHyrox)
    if (ignoti.length) return { motivo: `esercizio non nel picker: ${ignoti[0]}` }
    const [blocco] = preparaBlocchiIA([{ ...elemento, exercises: exs }])
    return blocco ? { el: blocco } : { motivo: 'elemento vuoto' }
  }
  if (cat === 'Running') {
    // Il tipo si legge come nella mossa «tipo» (anche in italiano): un tipo
    // sconosciuto si scarta, invece di diventare in silenzio una «Corsa».
    const t = tipoFase(elemento.type)
    if (!t) return { motivo: `tipo di fase non ammesso: ${elemento.type ?? '—'}` }
    let parti = elemento.parti
    if (t.id === 'repeat' && Array.isArray(parti)) {
      const lette = parti.map(p => (p && typeof p === 'object' ? { ...p, tipo: tipoTratto(p.tipo) } : p))
      const ignoto = lette.findIndex(p => p && typeof p === 'object' && !p.tipo)
      if (ignoto >= 0) return { motivo: `tipo di tratto non ammesso: ${parti[ignoto].tipo ?? '—'}` }
      parti = lette
    }
    const [fase] = preparaFasiIA([{ ...elemento, type: t.id, ...(parti ? { parti } : {}) }])
    return fase ? { el: fase } : { motivo: 'elemento vuoto' }
  }
  // Una fase che non si riconosce si scarta (preparaGymIA la farebbe
  // diventare in silenzio la parte principale); senza fase, è la principale.
  if (pieno(elemento.fase) && !faseGym(elemento.fase)) return { motivo: `fase non ammessa: ${elemento.fase}` }
  const grezzi = Array.isArray(elemento.esercizi) ? elemento.esercizi : (elemento.name ? [elemento] : [])
  const ignoti = fuoriPicker(grezzi, trovaEsercizioGym)
  if (ignoti.length) return { motivo: `esercizio non nel picker: ${ignoti[0]}` }
  const [gruppo] = preparaGymIA([elemento])
  return gruppo ? { el: gruppo } : { motivo: 'un gruppo senza esercizi' }
}

/** Un esercizio (o un tratto) nuovo per il pezzo `p`. Può cambiare `p` (il dettaglio Gym). */
function figlioNuovo(cat, p, m) {
  const e = m.elemento
  if (!e || typeof e !== 'object' || Array.isArray(e)) return { motivo: 'elemento illeggibile' }
  if (cat === 'Hyrox') {
    if (SENZA_ESERCIZI.has(p.el.type)) return { motivo: `${p.el.type} non ha esercizi` }
    const nome = nomeHyrox(e.name)
    if (!nome) return { motivo: 'esercizio non nel picker' }
    const [b] = preparaBlocchiIA([{ type: p.el.type, ...(p.el.incremento ? { incremento: true } : {}), exercises: [{ ...e, name: nome }] }])
    return b?.exercises?.[0] ? { el: b.exercises[0] } : { motivo: 'elemento vuoto' }
  }
  if (cat === 'Running') {
    if (p.el.type !== 'repeat') return { motivo: 'una fase singola non ha tratti' }
    if (partiRipetuta(p.el).length >= MAX_PARTI) return { motivo: `al massimo ${MAX_PARTI} tratti` }
    const tipoNuovo = tipoTratto(e.tipo)
    if (!tipoNuovo) return { motivo: `tipo di tratto non ammesso: ${e.tipo ?? '—'}` }
    const [f] = preparaFasiIA([{ type: 'repeat', rounds: 1, parti: [{ ...e, tipo: tipoNuovo }] }])
    return f?.parti?.[0] ? { el: f.parti[0] } : { motivo: 'elemento vuoto' }
  }
  const voce = trovaEsercizioGym(e.name)
  if (!voce) return { motivo: 'esercizio non nel picker' }
  const [g] = preparaGymIA([{ fase: faseDi(p.el), esercizi: [{ ...e, name: voce.nome }] }])
  if (!g?.esercizi?.[0]) return { motivo: 'elemento vuoto' }
  // Il dettaglio serie per serie esiste solo su un esercizio singolo: unendo
  // un secondo esercizio si torna ai valori semplici, come nel builder.
  if (conDettaglio(p.el)) {
    p.el = sempliceDaDettaglio(p.el)
    for (const f of p.figli || []) if (f.orig === 0) f.el = p.el.esercizi[0]
  }
  return { el: g.esercizi[0] }
}

/**
 * Applica le mosse alla bozza della settimana (le `VoceBozza` di `copiaVoci`).
 * → `{ bozza, fatte, scartate: [{ mossa, motivo }] }`, nell'ordine in cui le
 * mosse sono arrivate. La bozza ricevuta non si tocca.
 */
export function applicaMosse(bozza, mosse) {
  const nuova = clona(Array.isArray(bozza) ? bozza : [])
  const lista = Array.isArray(mosse) ? mosse : []
  const esiti = new Array(lista.length)
  const esito = (i, motivo) => { esiti[i] = motivo }
  const perVoce = new Map()
  lista.forEach((originale, i) => {
    const mossa = normalizza(originale)
    const motivo = controllaForma(mossa)
    if (motivo) return esito(i, motivo)
    const v = voceDi(nuova, mossa)
    if (v.motivo) return esito(i, v.motivo)
    if (!perVoce.has(v.indice)) perVoce.set(v.indice, [])
    perVoce.get(v.indice).push({ mossa, i })
  })
  for (const [k, voci] of perVoce) nuova[k] = applicaAllaVoce(nuova[k], voci, esito)
  const fatte = []
  const scartate = []
  lista.forEach((mossa, i) => {
    if (esiti[i]) scartate.push({ mossa, motivo: esiti[i] })
    else fatte.push(mossa)
  })
  return { bozza: nuova, fatte, scartate }
}

// ─── DESCRIVERE ────────────────────────────────────────────────────────────

/** Il valore attuale di un campo, per la descrizione. */
const valoreAttuale = (cat, el, figlio, m) => {
  if (cat === 'Running') {
    const a = alias(m.campo)
    const campo = a ? a.campo : m.campo
    const t = figlio || el
    if (campo === 'pace' || campo === 'paceMin' || campo === 'paceMax') return { campo, valore: passoTratto(t)[campo] }
    return { campo, valore: t?.[campo] ?? '' }
  }
  if (figlio) return { campo: m.campo, valore: figlio[m.campo] ?? '' }
  if (cat === 'Hyrox' && m.campo !== 'notes') return { campo: m.campo, valore: el?.params?.[m.campo] ?? '' }
  return { campo: m.campo, valore: el?.[m.campo] ?? '' }
}

const testoPercento = (p) => `${p > 0 ? '+' : ''}${p}%`

/**
 * Una mossa in una riga per il coach: «Mer · Blocco 2: Sled Push → Burpees».
 * `bozza` è la copia PRIMA delle mosse: gli indici si riferiscono a quella.
 */
export function descriviMossa(mossa, bozza) {
  const m = normalizza(mossa) || {}
  const giorno = GIORNI[m.giorno] || '?'
  const lista = Array.isArray(bozza) ? bozza : []
  const v = Number.isInteger(m.giorno) ? voceDi(lista, m) : { motivo: 'giorno' }
  const voce = v.motivo ? null : lista[v.indice]
  const cat = voce ? categoriaDi(voce.sections) : null
  const C = CATEGORIE[cat]
  if (!C) return `${giorno}: ${m.tipo ?? 'mossa'}`
  const pezzi = C.leggi(voce.sections || {})
  const el = indice(m.blocco) ? pezzi[m.blocco] : undefined
  const etichetta = indice(m.blocco) ? `${C.pezzo} ${m.blocco + 1}` : ''
  const testa = etichetta ? `${giorno} · ${etichetta}` : giorno
  const a = cat === 'Running' ? alias(m.campo) : null
  const k = m.esercizio ?? a?.parte
  const figlio = el && indice(k) ? C.figli(el)[k] : undefined

  switch (m.tipo) {
    case 'esercizio':
      return `${testa}: ${figlio ? C.nomeFiglio(figlio) : '?'} → ${m.nome}`
    case 'tipo': {
      const prima = cat === 'Gym' ? nomeFaseGym(faseDi(el)) : C.descrivi(el)
      const dopo = cat === 'Running' ? (tipoFase(m.nuovo)?.nome || m.nuovo)
        : cat === 'Gym' ? nomeFaseGym(faseGym(m.nuovo) || m.nuovo) : m.nuovo
      return `${testa}: ${prima} → ${dopo}`
    }
    case 'valore': {
      const { campo, valore: prima } = valoreAttuale(cat, el, figlio, m)
      const soggetto = figlio ? `${C.nomeFiglio(figlio)} · ` : ''
      const r = cambiaNumero(prima, campo, m, cat === 'Hyrox' && figlio ? { unitaPasso: unitaPassoHyrox(figlio.name) } : {})
      const p = numeroPercento(m.percento)
      const dopo = r.ok ? r.valore : (p !== null ? testoPercento(p) : String(m.valore ?? ''))
      const da = pieno(prima) ? `${prima} → ` : '→ '
      return `${testa}: ${soggetto}${nomeCampo(m.campo)} ${da}${dopo}`
    }
    case 'aggiungi': {
      const e = m.elemento || {}
      if (etichetta) return `${testa}: aggiunto ${cat === 'Running' ? 'un tratto' : (e.name || 'un esercizio')}`
      if (cat === 'Hyrox') return `${giorno}: aggiunto un blocco ${e.type || ''}`.trim()
      if (cat === 'Running') return `${giorno}: aggiunta una fase ${tipoFase(e.type)?.nome || 'Corsa'}`
      const nomi = (Array.isArray(e.esercizi) ? e.esercizi : [e]).map(x => x?.name).filter(Boolean).join(' + ')
      return `${giorno}: aggiunto un gruppo${nomi ? ` (${nomi})` : ''}`
    }
    case 'togli': {
      if (figlio) return `${testa}: tolto ${C.nomeFiglio(figlio)}`
      const quale = C.descrivi(el)
      return `${giorno}: ${cat === 'Running' ? 'tolta' : 'tolto'} ${etichetta}${quale ? ` (${quale})` : ''}`
    }
    default:
      return `${testa}: ${m.tipo ?? 'mossa'}`
  }
}
