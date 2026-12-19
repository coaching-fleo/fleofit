/**
 * La sola parte del tutorial che serve all'avvio: lo stato salvato sul
 * dispositivo (`pushfit_tutorial_<uid>`). App.jsx importa solo questo file nel
 * chunk d'ingresso; motore e cornice stanno in tutorial.js e si caricano a parte.
 */
import { leggiJson } from './offlineQueue'

export const CHIAVE_TUTORIAL = 'pushfit_tutorial_'

/**
 * Lo stato del tutorial di quell'utente. Chi non ha la chiave è un coach già
 * iscritto: il capitolo 1 è «saltato» (non parte da solo), capitolo 2 e card
 * restano aperti. La chiave con `capitolo1: null` la scrive solo l'iscrizione.
 */
export function statoTutorial(uid, storage = globalThis.localStorage) {
  const grezzo = uid ? leggiJson(CHIAVE_TUTORIAL + uid, null, storage) : null
  if (!grezzo || typeof grezzo !== 'object') {
    return { capitolo1: 'saltato', capitolo2: { tappa: null, stato: null }, cardChiusa: false }
  }
  const c2 = grezzo.capitolo2 && typeof grezzo.capitolo2 === 'object' ? grezzo.capitolo2 : {}
  return {
    capitolo1: grezzo.capitolo1 ?? null,
    capitolo2: { tappa: c2.tappa ?? null, stato: c2.stato ?? null },
    cardChiusa: grezzo.cardChiusa === true,
    // Il workout salvato nel capitolo 1: la tappa B del capitolo 2 riparte da lì.
    workoutCapitolo1: typeof grezzo.workoutCapitolo1 === 'string' ? grezzo.workoutCapitolo1 : null,
  }
}

/** «Apri questo capitolo»: lo ascolta `TutorialSeServe` (src/components/GuideAvvio.jsx). Il resto
 * degli eventi sta in tutorialEventi.js, fuori dal chunk d'ingresso. */
export const EVENTO_APRI = 'pushfit-tutorial-apri'

// Il tutorial è aperto ora? Lo scrive il regista (Tutorial.jsx) a ogni cambio;
// lo legge il foglio «Assegna» della scheda del workout, che durante la guida
// mostra Marco anche se il coach l'ha nascosto (il capitolo 1 gli assegna il
// primo workout). Nel modulo e non in localStorage: vale solo per questo avvio.
// Sta qui, nel chunk d'ingresso, perché lo legge anche CustomModals (all'avvio):
// in tutorialEventi.js portava quel file all'avvio, oltre i 700 KB (20/12/2026).
let inCorso = false

export function tutorialInCorso() { return inCorso }

export function segnaTutorialInCorso(valore) { inCorso = !!valore }
