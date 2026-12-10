// Chi ha un coach e chi no, per il primo paragrafo della schermata del consenso
// (decisione del committente, 10/12/2026). Lo legge solo Consenso.jsx, che è
// pigro: questo file non entra nel chunk `index`.
//
// 🔴 Nessuna lettura di rete prima del consenso: si usano i segnali che il
// cancello (ProtectedRoute) ha già. Nel dubbio vale «senza coach», cioè
// «PUSHFIT usa…»: è vero sempre, mentre «il tuo coach usa…» a chi non ce l'ha
// sarebbe falso. Il testo che si accetta (la seconda casella) è lo stesso nei
// due casi: VERSIONE_CONSENSO non cambia, e collegarsi poi a un coach non
// richiede un consenso nuovo.
import { haCoachSalvato } from './coach'
import { iscrizioneLibera } from './ruoli'

/**
 * @param {object} p
 * @param {object} p.user        l'utente della sessione
 * @param {string|null} p.codice il codice di un coach in attesa per lui (`codiceCoachInAttesa`)
 * @param {boolean} p.scegli     registrazione aperta senza codice: sceglie lui il profilo
 */
export function consensoSenzaCoach({ user, codice, scegli }) {
  if (codice) return false   // un coach lo aspetta: il testo di sempre
  if (scegli) return true    // iscritto da solo, nessun codice: ancora nessun coach
  // Profilo già fatto (il consenso torna con una versione nuova): l'iscritto
  // libero ha un coach solo se questo dispositivo l'ha visto (`mio-coach`).
  return iscrizioneLibera(user) && haCoachSalvato(user?.id) !== true
}
