/**
 * Lo screenshot che apre la storia (05/12/2026), come su Strava: chi
 * fotografa lo schermo della scheda di un allenamento vuole condividerlo, e
 * invece dello schermo grezzo gli proponiamo lo sticker fatto apposta
 * (FoglioStoria, src/components/StoriaUI.jsx).
 *
 * Il plugin dell'app `CatturaSchermo` emette l'evento `screenshot`:
 * - iPhone: `ios/App/App/CatturaSchermo.swift` (avviso di sistema di iOS);
 * - Android 14+: `CatturaSchermoPlugin.java` (ScreenCaptureCallback). Sotto
 *   Android 14 il sistema non avvisa, e lo screenshot resta uno screenshot.
 * Sul web il browser non dice niente: qui non succede nulla.
 *
 * Il plugin NON sa nulla delle schermate: lo ascolta solo chi monta il
 * listener (oggi WorkoutDetail), e lo stacca quando esce.
 */

import { Capacitor, registerPlugin } from '@capacitor/core'

const CatturaSchermo = registerPlugin('CatturaSchermo')

/**
 * Lo screenshot apre il foglio della storia? Solo a scheda caricata, senza
 * il timer a schermo e senza un altro foglio o modale già aperto (storia
 * compresa: un secondo screenshot non la riapre).
 */
export function apriStoriaDaScreenshot({ pronto, timer, altroAperto }) {
  return Boolean(pronto) && !timer && !altroAperto
}

const disponibile = () => {
  try {
    return Capacitor.isPluginAvailable('CatturaSchermo')
  } catch {
    return false
  }
}

/**
 * Chiama `cb` a ogni screenshot finché non si chiama la funzione restituita.
 * Senza plugin (web, app vecchia) non fa niente e non lancia errori.
 * @param {() => void} cb
 * @returns {() => void}
 */
export function ascoltaScreenshot(cb) {
  if (!disponibile()) return () => {}
  let staccato = false
  let maniglia = null
  Promise.resolve(CatturaSchermo.addListener('screenshot', () => { if (!staccato) cb() }))
    .then((m) => {
      maniglia = m
      // Smesso prima che l'ascolto fosse pronto: lo si toglie subito.
      if (staccato) m?.remove?.()
    })
    .catch(() => {})
  return () => {
    staccato = true
    maniglia?.remove?.()
  }
}
