/**
 * «Collega il tuo orologio» (06/12/2026): la schermata che una volta, sopra la
 * Home, invita a collegare Garmin Connect e Apple Watch.
 * Spec: docs/superpowers/specs/2026-12-06-collega-orologio-design.md
 *
 * La memoria sta sul telefono, una chiave per account: chi ha già l'app non ce
 * l'ha, quindi la vede alla prima apertura della versione aggiornata. Su un
 * telefono nuovo la rivede, ed è accettato. Questo file è piccolo apposta:
 * App.jsx lo importa nel chunk d'ingresso per decidere se caricare la schermata.
 */
import { leggiJson, scriviJson } from './offlineQueue'

export const CHIAVE_COLLEGA_OROLOGIO = 'pushfit_collega_orologio_'

/** Già vista (o già decisa) su questo dispositivo? Senza uid: sì, non si mostra niente. */
export function giaVista(uid, storage = globalThis.localStorage) {
  if (!uid) return true
  return leggiJson(CHIAVE_COLLEGA_OROLOGIO + uid, false, storage) === true
}

export function segnaVista(uid, storage = globalThis.localStorage) {
  if (!uid) return
  scriviJson(CHIAVE_COLLEGA_OROLOGIO + uid, true, storage)
}

/**
 * Cosa fare, letto lo stato dei due orologi.
 *  • 'collegato': ne ha già uno → non si mostra, e la chiave si scrive.
 *                 Anche Garmin «da ricollegare»: l'atleta l'ha collegato, e un
 *                 invito a «collegare» gli direbbe che non è servito
 *                 (segnalazione del 10/12/2026). Il «Da ricollegare» lo vede
 *                 nel profilo.
 *  • 'niente':    lo stato Garmin non si è letto (rete giù) → non si mostra e
 *                 la chiave NON si scrive: si riprova alla prossima apertura.
 *                 Vale anche con Apple Watch disponibile: chi ha Garmin
 *                 collegato si vedeva proporre solo Apple Watch (10/12/2026).
 *                 Apple Watch senza Garmin non c'è mai (`useDispositivi`).
 *  • 'mostra'.
 */
export function decidi({ garmin, apple }) {
  if (apple?.acceso) return 'collegato'
  if (!garmin?.disponibile) return 'niente'
  if (garmin.stato === 'attivo' || garmin.stato === 'da_ricollegare') return 'collegato'
  return 'mostra'
}
