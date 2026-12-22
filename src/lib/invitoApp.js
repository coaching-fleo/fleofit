/**
 * La fascia «Apri / Scarica l'app» del sito da telefono (14/12/2026).
 * Spec: docs/superpowers/specs/2026-12-14-invito-app-dal-sito-design.md
 *
 * Compare solo DOPO «Entra in PUSHFIT» (decisione del committente): non sulla
 * landing, sì su registrazione, login e web app. Logica pura.
 */
import { SCHEMA } from './schema'
import { PACCHETTO_ANDROID } from './linkInvito'
import { mostraLandingAllaRadice } from './landingRadice'

export const GIORNI_PAUSA = 14
export const CHIAVE_CHIUSO = 'pushfit_invito_app_chiuso'

/**
 * Il link che apre l'app «dov'era»: lo usa il banner di Apple (index.html). ⚠️ È il link della Live Activity: l'app lo
 * riconosce e lo ignora da ottobre 2026 (src/lib/linkTimer.js), su ogni versione
 * sopra la minima. Un `fleofit://` qualunque la porterebbe al login con
 * l'errore «link senza sessione» (DeeplinkHandler in App.jsx).
 */
export const LINK_APRI_APP = `${SCHEMA}://timer`

/** Android: l'intent di Chrome; senza app Chrome resta su `fallback`, senza errori. */
export const intentApriApp = (fallback) =>
  `intent://timer#Intent;scheme=${SCHEMA};package=${PACCHETTO_ANDROID};` +
  `S.browser_fallback_url=${encodeURIComponent(fallback)};end`

// ⚠️ Le stesse regole, copiate, decidono il banner di Apple in index.html.
// Pagine pubbliche che non portano dentro, o che hanno già i loro bottoni.
const ESCLUSE = /^\/(benvenuto|tv|tv-vecchia|invito|privacy|termini|verifica|conferma)(\/|$)/i

export function mostraInvitoApp(posizione, { nativa, dispositivo, conSessione, chiusoIl, ora }) {
  if (nativa || dispositivo === 'desktop') return false
  if (ESCLUSE.test(posizione.pathname || '')) return false
  // La radice nuda è la landing, ma solo per chi non è entrato.
  if (!conSessione && mostraLandingAllaRadice(posizione, false)) return false
  const chiuso = Number(chiusoIl)
  if (Number.isFinite(chiuso) && chiuso > 0 && chiuso <= ora) {
    if (ora - chiuso < GIORNI_PAUSA * 24 * 60 * 60 * 1000) return false
  }
  return true
}
