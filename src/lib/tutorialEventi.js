/**
 * Gli eventi del tutorial del coach. File a parte da tutorialVisto.js apposta:
 * App.jsx importa quello nel chunk d'ingresso, e l'avvio è al limite dei 700 KB.
 * Questo lo importano le pagine (pigre) e il regista.
 */
import { EVENTO_APRI } from './tutorialVisto'

export { EVENTO_APRI }

/** Il regista (Tutorial.jsx) li ascolta: i passi «fai» li usano in `finito`. */
export const EVENTO_TUTORIAL = 'pushfit-tutorial'
/** Lo stato salvato è cambiato: la card in Home si rilegge. */
export const EVENTO_STATO = 'pushfit-tutorial-stato'

/**
 * Dice al tutorial che una cosa è successa. Tipi: `rotta` (lo manda il regista
 * da solo), `foglio-aperto`, `salvato`, `assegnato`, `modello-salvato`,
 * `settimana-salvata`. Senza tutorial aperto non fa niente.
 */
export function segnalaTutorial(tipo, dati = {}) {
  window.dispatchEvent(new CustomEvent(EVENTO_TUTORIAL, { detail: { ...dati, tipo } }))
}

/**
 * Apre un capitolo (Impostazioni, card in Home). `daCapo`: dall'inizio (le
 * righe di Impostazioni); senza, il capitolo 2 riparte dalla tappa salvata.
 */
export function apriTutorial(capitolo, { daCapo = false } = {}) {
  window.dispatchEvent(new CustomEvent(EVENTO_APRI, { detail: { capitolo, daCapo } }))
}
