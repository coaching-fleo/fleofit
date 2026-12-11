// Il Centro dal lato del coach: la settimana delle lezioni e le classi.
// Piano: docs/superpowers/plans/2026-12-05-centro-2-coach.md (Task 1).
//
// I giorni sono stringhe 'yyyy-MM-dd' contate con Date.UTC, come in centro.js:
// un `Date` locale di un telefono all'estero sposterebbe il lunedì.
// La settimana comincia di LUNEDÌ; nelle classi 1 = lunedì … 7 = domenica.

import { oggiRoma, lezioneIniziata, postiLiberi } from './centro'

const GIORNO_MS = 86400000
const SIGLE = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

const aGiorno = (s) => {
  const [a, m, g] = s.split('-').map(Number)
  return Date.UTC(a, m - 1, g)
}
const daMs = (ms) => new Date(ms).toISOString().slice(0, 10)

/** I sette giorni, da lunedì a domenica, della settimana che contiene `giorno`. */
export function giorniSettimana(giorno) {
  const ms = aGiorno(giorno)
  const lun = ms - ((new Date(ms).getUTCDay() + 6) % 7) * GIORNO_MS
  return Array.from({ length: 7 }, (_, i) => daMs(lun + i * GIORNO_MS))
}

/** Le lezioni raggruppate per giorno, ognuna ordinata per ora. */
export function perGiorno(lezioni) {
  const m = new Map()
  for (const l of lezioni) {
    if (!m.has(l.data)) m.set(l.data, [])
    m.get(l.data).push(l)
  }
  for (const v of m.values()) v.sort((x, y) => (x.ora < y.ora ? -1 : x.ora > y.ora ? 1 : 0))
  return m
}

/** [1,3,5] → 'Lun · Mer · Ven'; lun–ven → 'Lun–Ven'; tutti → 'Tutti i giorni'. */
export function testoGiorni(giorni) {
  const g = [...new Set(giorni)].sort((a, b) => a - b)
  if (g.length === 7) return 'Tutti i giorni'
  if (g.join() === '1,2,3,4,5') return 'Lun–Ven'
  return g.map(n => SIGLE[n - 1]).join(' · ')
}

const NOMI_GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']

/** Il giorno della classe (1 = lunedì … 7 = domenica) di una data 'yyyy-MM-dd'. */
export const giornoClasse = (data) => ((new Date(`${data}T12:00:00Z`).getUTCDay() + 6) % 7) + 1

/** 2 → 'martedì'. */
export const nomeGiorno = (n) => NOMI_GIORNI[n - 1]

export const testoPosti = (l) => {
  const prenotati = l.prenotati ?? 0
  return postiLiberi({ posti: l.posti, prenotati }) === 0 ? 'Piena' : `${prenotati}/${l.posti}`
}

export const oraBreve = (ora) => String(ora || '').slice(0, 5)

/** Il nome della classe con l'ora («WOD 07:00»): un box ha spesso più classi con lo stesso nome. */
export const nomeConOra = (classe) => [classe?.nome, oraBreve(classe?.ora)].filter(Boolean).join(' ')

/** Si può ancora dare (o cambiare) il workout: né annullata, né passata, né cominciata. */
export function assegnabile(lezione, adesso = new Date()) {
  if (lezione.annullata) return false
  if (lezione.data < oggiRoma(adesso)) return false
  return !lezioneIniziata({ data: lezione.data, ora: oraBreve(lezione.ora) }, adesso)
}

/**
 * I pallini del mese piccolo (11/12/2026): 'chiuso' se una chiusura di tutto il
 * box copre il giorno; se no 'da-fare' se c'è almeno una lezione ancora
 * assegnabile senza workout. I giorni senza niente non ci sono.
 */
export function pallini(lezioni, chiusure, adesso = new Date()) {
  const m = new Map()
  for (const l of lezioni || []) {
    if (!l.workout && assegnabile(l, adesso)) m.set(l.data, 'da-fare')
  }
  for (const c of chiusure || []) {
    if (!c.classe_id) m.set(c.data, 'chiuso')
  }
  return m
}

/** Gli id delle lezioni assegnabili di un giorno: «Workout del giorno». */
export const lezioniDelGiorno = (lezioni, giorno, adesso = new Date()) =>
  (perGiorno(lezioni.filter(l => l.data === giorno)).get(giorno) || [])
    .filter(l => assegnabile(l, adesso))
    .map(l => l.id)

/** I limiti del database (centro_2026-12-05.sql); vuoto = valida. */
export function validaClasse({ nome, giorni, ora, durata_min, posti }) {
  const e = {}
  const n = String(nome || '').trim()
  if (n.length < 1) e.nome = 'Scrivi un nome'
  else if (n.length > 40) e.nome = 'Massimo 40 caratteri'
  if (!Array.isArray(giorni) || giorni.length < 1 || giorni.length > 7 || giorni.some(g => !(g >= 1 && g <= 7))) {
    e.giorni = 'Scegli almeno un giorno'
  }
  const m = /^(\d{2}):(\d{2})(:\d{2})?$/.exec(String(ora || ''))
  if (!m || +m[1] > 23 || +m[2] > 59) e.ora = 'Ora non valida'
  const d = Number(durata_min)
  if (!Number.isInteger(d) || d < 15 || d > 240) e.durata_min = 'Fra 15 e 240 minuti'
  const p = Number(posti)
  if (!Number.isInteger(p) || p < 1 || p > 500) e.posti = 'Fra 1 e 500 posti'
  return e
}

/**
 * I campi del foglio di una classe (CampiClasse): da una classe esistente o
 * nuova (ore 18:00, 60 minuti, 12 posti). `posti` è testo: si scrive a mano.
 */
export const valoriClasse = (classe = null) => ({
  nome: classe?.nome ?? '',
  giorni: classe?.giorni ?? [],
  ora: oraBreve(classe?.ora ?? '18:00'),
  durata: classe?.durata_min ?? 60,
  posti: String(classe?.posti ?? 12),
})

/** La riga da salvare dai campi del foglio: nome senza spazi, giorni ordinati. */
export const rigaClasse = (v) => ({
  nome: v.nome.trim(), giorni: [...v.giorni].sort((a, b) => a - b), ora: v.ora, durata_min: v.durata, posti: Number(v.posti),
})

/** Le classi dell'orario fisso: le lezioni singole hanno una classe tutta loro, da non mostrare. */
export const classiFisse = (classi) => (classi || []).filter(c => !c.singola)

/**
 * Gli id delle classi che le lezioni nominano ma che non sono fra le classi
 * lette (ordinati, senza doppi): una lezione singola appena creata, qui o su
 * un altro dispositivo, porta una classe nuova. Vuoto se le classi non ci sono ancora.
 */
export function classiSconosciute(lezioni, classi) {
  if (!lezioni || !classi) return []
  const note = new Set(classi.map(c => c.id))
  return [...new Set(lezioni.map(l => l.classe_id).filter(id => id && !note.has(id)))].sort()
}

/**
 * Controlla una lezione singola: stessi testi di `validaClasse` per nome, ora,
 * durata e posti; in più il giorno non può essere passato e, se è oggi, l'ora
 * non può essere già trascorsa (in Italia).
 */
export function validaLezioneSingola({ nome, data, ora, durata_min, posti }, adesso = new Date()) {
  const e = validaClasse({ nome, giorni: [1], ora, durata_min, posti })
  const oggi = oggiRoma(adesso)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data || '')) || data < oggi) {
    e.data = 'Scegli un giorno da oggi in poi'
  } else if (!e.ora && data === oggi && lezioneIniziata({ data, ora }, adesso)) {
    e.ora = "Quest'ora è già passata"
  }
  return e
}
