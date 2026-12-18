// Le regole del report decise dal coach (spec 2026-12-16-regole-report-e-recap).
//
// Le soglie delle indicazioni («Come programmare la prossima») e dei verdetti
// del report squadra non sono più solo costanti: ogni coach può cambiarle, e
// la sua riga sta in `regole_coach`. Questo file è il dato puro: valori
// iniziali (quelli di sempre), limiti, e la lettura difensiva di una riga.
//
// 🔴 Un valore che non torna (fuori limite, non numerico, coppia incrociata)
// torna al valore iniziale: il report non deve MAI rompersi per una riga storta.

export const REGOLE_PREDEFINITE = Object.freeze({
  acwrAlto: 1.5, acwrBasso: 0.8, aumentoMassimo: 15, aderenzaAlta: 80, aderenzaBassa: 50,
  scartoRpe: 1.5, giorniTrascurato: 21, spente: Object.freeze([]),
})

export const LIMITI = Object.freeze({
  acwrAlto: { min: 1.1, max: 2.5, passo: 0.1 },
  acwrBasso: { min: 0.5, max: 0.95, passo: 0.05 },
  aumentoMassimo: { min: 5, max: 30, passo: 5 },
  aderenzaAlta: { min: 50, max: 100, passo: 5 },
  aderenzaBassa: { min: 20, max: 80, passo: 5 },
  scartoRpe: { min: 0.5, max: 3, passo: 0.5 },
  giorniTrascurato: { min: 7, max: 56, passo: 7 },
})

/** Le indicazioni che il coach può spegnere. `fermo`, `vuota` e `ripeti` no. */
export const SPEGNIBILI = Object.freeze(['scarica', 'carica', 'piuLeggero', 'piuDuro', 'meno', 'trascurati', 'rpe'])

export const COLONNE = Object.freeze({
  acwrAlto: 'acwr_alto', acwrBasso: 'acwr_basso', aumentoMassimo: 'aumento_massimo',
  aderenzaAlta: 'aderenza_alta', aderenzaBassa: 'aderenza_bassa', scartoRpe: 'scarto_rpe',
  giorniTrascurato: 'giorni_trascurato',
})

const CHIAVI = Object.keys(COLONNE)

function valore(riga, chiave) {
  const grezzo = riga[COLONNE[chiave]] ?? riga[chiave]
  const n = typeof grezzo === 'string' ? Number(grezzo) : grezzo
  const { min, max } = LIMITI[chiave]
  // Un piccolo margine: 0.95 salvato come numeric può tornare 0.9500000001.
  return typeof n === 'number' && Number.isFinite(n) && n >= min - 1e-9 && n <= max + 1e-9
    ? n : REGOLE_PREDEFINITE[chiave]
}

/** Una riga del database (snake_case) o un oggetto JS → regole valide. */
export function normalizzaRegole(riga) {
  if (!riga || typeof riga !== 'object') return { ...REGOLE_PREDEFINITE, spente: [] }
  const r = {}
  for (const c of CHIAVI) r[c] = valore(riga, c)
  if (!(r.acwrBasso < r.acwrAlto)) { r.acwrBasso = REGOLE_PREDEFINITE.acwrBasso; r.acwrAlto = REGOLE_PREDEFINITE.acwrAlto }
  if (!(r.aderenzaBassa < r.aderenzaAlta)) {
    r.aderenzaBassa = REGOLE_PREDEFINITE.aderenzaBassa
    r.aderenzaAlta = REGOLE_PREDEFINITE.aderenzaAlta
  }
  const spente = Array.isArray(riga.spente) ? riga.spente : []
  r.spente = SPEGNIBILI.filter(k => spente.includes(k))
  return r
}

/** Le regole → le colonne di `regole_coach` (senza `coach` né la data). */
export function rigaDaRegole(regole) {
  const r = normalizzaRegole(regole)
  const riga = {}
  for (const c of CHIAVI) riga[COLONNE[c]] = r[c]
  riga.spente = r.spente
  return riga
}

/** L'indicazione `chiave` è accesa? */
export const attiva = (regole, chiave) => !(regole?.spente || []).includes(chiave)

export function uguali(a, b) {
  const x = normalizzaRegole(a)
  const y = normalizzaRegole(b)
  return CHIAVI.every(c => x[c] === y[c]) && x.spente.join() === y.spente.join()
}
