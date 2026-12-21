import { SCHEMA, SCHEMI_RE } from './schema'
// Il codice a quattro cifre che la TV mostra, e il link che il suo QR porta.
//
//     fleofit://tv/1234
//
// Il link ha lo stesso schema degli altri deep link dell'app (`fleofit://`,
// vedi CLAUDE.md §1). La fotocamera legge il testo intero del QR: qui si
// controlla che sia proprio un link della TV e si tira fuori il codice.

const PREFISSO = `${SCHEMA}://tv/`

// Anchored: nessun testo prima o dopo, e esattamente quattro cifre.
const LINK_TV = new RegExp(`^${SCHEMI_RE}://tv/(\\d{4})$`)

/** Il testo che la TV mostra nel QR, per un codice a quattro cifre. */
export const contenutoQR = (codice) => `${PREFISSO}${codice}`

/**
 * Il codice di una TV dal testo letto da un QR, o `null` se non è un link della TV.
 * @param {string} testo
 * @returns {string | null}
 */
export const codiceDaQR = (testo) => {
  if (typeof testo !== 'string') return null
  const trovato = testo.trim().match(LINK_TV)
  return trovato ? trovato[1] : null
}

// La TV collegata vive solo in memoria, come le persone di `personeTV.js`:
// chiusa l'app, la scheda riparte scollegata (04/11/2026, segnalato dal
// committente). Prima stava in localStorage (`pushfit_tv_code`) e alla
// riapertura la scheda si diceva «collegata» a una TV che magari era spenta
// da giorni, e su QUALUNQUE workout, non solo su quello mandato in TV.
//
// Dal 21/12/2026 le TV possono essere più d'una sullo stesso workout (un box
// con due o tre schermi): il telefono manda lo stesso timer a tutte
// (docs/superpowers/specs/2026-12-21-piu-tv-in-sincronia.md). L'ordine è
// quello del collegamento: la prima è quella che la scheda nomina.

/** Quante TV al massimo sullo stesso workout. */
export const MAX_TV = 4

let collegata = null // { workoutId, codici: string[] }

/** I codici delle TV collegate a questo workout (copia), o `[]`. */
export const tvCollegate = (workoutId) =>
  collegata && collegata.workoutId === workoutId ? [...collegata.codici] : []

/** Il codice della (prima) TV collegata a questo workout, o `null`. */
export const tvCollegata = (workoutId) => tvCollegate(workoutId)[0] ?? null

/**
 * I codici delle ultime TV collegate da questo telefono, su QUALUNQUE workout.
 * Servono a passare un altro workout sulle stesse TV senza riinquadrare il QR
 * né riscrivere il codice (richiesta del committente, 01/12/2026).
 */
export const tvRicordate = () => (collegata ? [...collegata.codici] : [])

/** La prima delle TV ricordate, o `null`. */
export const tvRicordata = () => tvRicordate()[0] ?? null

/** Questo workout va su QUESTA TV sola: le altre si dimenticano. */
export const ricordaTV = (workoutId, codice) => { collegata = { workoutId, codici: [codice] } }

/**
 * Una TV in più su questo workout. Su un altro workout si riparte da lei sola.
 * Una TV già in elenco non si ripete; oltre `MAX_TV` non si aggiunge.
 * @returns {boolean} se ora è in elenco
 */
export const aggiungiTV = (workoutId, codice) => {
  if (!collegata || collegata.workoutId !== workoutId) {
    ricordaTV(workoutId, codice)
    return true
  }
  if (collegata.codici.includes(codice)) return true
  if (collegata.codici.length >= MAX_TV) return false
  collegata = { workoutId, codici: [...collegata.codici, codice] }
  return true
}

/** Toglie una TV dall'elenco (su qualunque workout); l'ultima toglie tutto. */
export const togliTV = (codice) => {
  if (!collegata) return
  const codici = collegata.codici.filter(c => c !== codice)
  collegata = codici.length ? { ...collegata, codici } : null
}

export const dimenticaTV = () => { collegata = null }
