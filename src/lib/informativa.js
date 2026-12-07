import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { URL_INFORMATIVA, URL_TERMINI, URL_ACCORDO } from './consenso'

/**
 * Apre una pagina legale. Sul nativo nel browser in-app (l'utente torna
 * all'app chiudendolo), sul web in una scheda nuova: chi la legge durante la
 * schermata del consenso non deve perdere le caselle già spuntate.
 */
function apriPagina(url) {
  if (Capacitor.isNativePlatform()) {
    return Browser.open({ url }).catch(() => {})
  }
  window.open(url, '_blank', 'noopener')
  return Promise.resolve()
}

/** L'informativa privacy (`public/privacy-policy.html`). */
export function apriInformativa() {
  return apriPagina(URL_INFORMATIVA)
}

/** I termini e condizioni (`public/termini.html`). */
export function apriTermini() {
  return apriPagina(URL_TERMINI)
}

/** L'accordo sul trattamento dei dati (`public/accordo-dati.html`): solo per i coach. */
export function apriAccordo() {
  return apriPagina(URL_ACCORDO)
}
