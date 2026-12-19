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
 * `settimana-salvata`; per il capitolo 1 anche `categoria-scelta`,
 * `blocco-aggiunto` ed `esercizio-aggiunto` (il builder). `foglio-aperto` porta
 * `foglio`: `blocco` («Aggiungi blocco»), `assegna` e `assegna-quando` (il foglio
 * «Assegna» e il suo secondo passo, la data). Per il capitolo 2: `modello-salvato`
 * porta `modello` (`sezione` o `allenamento`), `modello-inserito` (un blocco salvato
 * messo nel workout), `settimana-passo` (`passo`, la schermata della guida delle
 * settimane), `settimana-sedute` (`perGiorno`, le sedute complete di ogni giorno),
 * `riproponi-passo` (`passo`, la schermata di «Assegna» una settimana),
 * `seduta-spostata`, e `assegnato` porta `esempio` (vero per Marco).
 * Senza tutorial aperto non fa niente.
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

// Il tutorial è aperto ora? Lo scrive il regista (Tutorial.jsx) a ogni cambio;
// lo legge il foglio «Assegna» della scheda del workout, che durante la guida
// mostra Marco anche se il coach l'ha nascosto (il capitolo 1 gli assegna il
// primo workout). Nel modulo e non in localStorage: vale solo per questo avvio.
let inCorso = false

export function tutorialInCorso() { return inCorso }

export function segnaTutorialInCorso(valore) { inCorso = !!valore }
