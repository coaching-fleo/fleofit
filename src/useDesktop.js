import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'

/**
 * La versione desktop della web app (docs/piano-web-desktop.md, fase 2).
 *
 * Si accende con TRE condizioni insieme, e nessuna basta da sola:
 * - **web, o l'app iOS**: dal 10/12/2026 anche l'iPhone Duo aperto (951pt) prende
 *   la versione desktop (decisione del committente, «la C»). Il Duo chiuso (466pt)
 *   e ogni altro iPhone restano telefono. Android resta escluso finché non è
 *   provato su un tablet o un pieghevole;
 * - **finestra ≥ 900px**, UNA soglia per web e iOS: così una finestra del browser
 *   larga 951×669 È il Duo aperto, e ciò che si prova sul browser vale anche lì
 *   senza riprovarlo sul simulatore (richiesta del committente, 10/12/2026). Fino
 *   al 10/12/2026 il web partiva da 1024px. ⚠️ Non separare di nuovo le due soglie;
 * - **ruolo coach**: decisione del committente del 13/10/2026 — l'atleta che
 *   apre il sito dal PC vede l'app mobile in una colonna centrata. Il ruolo è
 *   quello EFFETTIVO: l'admin che simula l'atleta (`adminRoleOverride`) deve
 *   vedere ciò che vede l'atleta.
 *
 * ⚠️ Chi aggiunge una schermata desktop la mette dietro `useDesktop()`, mai
 * dietro una classe `lg:` da sola: `lg:` scatterebbe anche per l'atleta e per
 * l'iPad dentro l'app nativa.
 */
/** L'iPhone Duo aperto è largo 951pt, il più largo degli iPhone 440: 900 li separa. */
export const MEDIA_DESKTOP = '(min-width: 900px)'

/** La media query di una piattaforma, o null dove il desktop non esiste (Android). */
export const mediaPer = (nativa, piattaforma) =>
  !nativa || piattaforma === 'ios' ? MEDIA_DESKTOP : null

const mediaQui = () => mediaPer(Capacitor.isNativePlatform(), Capacitor.getPlatform())

const misura = () => {
  if (typeof window === 'undefined') return false
  const media = mediaQui()
  return !!media && !!window.matchMedia?.(media).matches
}

/** Solo la finestra: ≥900px, sul web o nell'app iOS. Il ruolo lo aggiunge chi chiama. */
export function useSchermoLargo() {
  const [largo, setLargo] = useState(misura)
  useEffect(() => {
    const media = mediaQui()
    if (typeof window === 'undefined' || !window.matchMedia || !media) return
    const mq = window.matchMedia(media)
    const cambia = () => setLargo(mq.matches)
    cambia()
    mq.addEventListener?.('change', cambia)
    return () => mq.removeEventListener?.('change', cambia)
  }, [])
  return largo
}

/** La regola intera, per chi ha il ruolo in mano. */
export const eDesktop = (schermoLargo, role) => schermoLargo && !!role && role !== 'athlete'

/**
 * Per i componenti che NON hanno il ruolo in mano (i fogli del builder):
 * `html.desktop` lo mette App.jsx con la regola intera di `eDesktop`. Si
 * legge insieme a `useSchermoLargo`, così un cambio di finestra ridisegna.
 */
export function useDesktopDaPagina() {
  const largo = useSchermoLargo()
  return largo && typeof document !== 'undefined' && document.documentElement.classList.contains('desktop')
}
