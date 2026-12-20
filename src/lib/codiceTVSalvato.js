// Il codice della TV che sopravvive a una riaccensione (15/12/2026, richiesta
// del committente: «mi salta la corrente e perdo il workout»).
//
// Prima la TV si inventava un codice nuovo a ogni avvio: il telefono, che col
// timer in corso continua a mandare lo stato al codice vecchio, non la trovava
// più, e per ricollegarla bisognava chiudere il timer e perdere il progresso.
// Ora la TV si ricorda il suo codice su QUESTO schermo e, se è recente, lo
// riusa: la riga di `tv_sessions` tiene ancora il workout, e il telefono è
// ancora sul canale `tv_<codice>`.
//
// Solo per qualche ora: una TV spenta la sera riparte domani con un codice
// nuovo, così un codice non resta valido per sempre.

import { leggiJson, scriviJson } from './offlineQueue'

export const CHIAVE_CODICE_TV = 'pushfit_tv_codice'
export const DURATA_CODICE_TV_MS = 6 * 60 * 60 * 1000

/** Il codice da riusare, o `null` se non c'è, è rovinato o è troppo vecchio. */
export function codiceDaRiusare(salvato, ora = Date.now()) {
  if (!salvato || typeof salvato !== 'object') return null
  const { codice, il } = salvato
  if (typeof codice !== 'string' || !/^\d{4}$/.test(codice)) return null
  if (typeof il !== 'number' || ora - il < 0 || ora - il > DURATA_CODICE_TV_MS) return null
  return codice
}

export const leggiCodiceTV = (ora = Date.now(), storage) =>
  codiceDaRiusare(leggiJson(CHIAVE_CODICE_TV, null, storage), ora)

/**
 * Il segreto della sessione (src/lib/sessioneTV.js), solo se il codice salvato
 * si può ancora riusare: senza, la TV ne crea uno nuovo.
 */
export function leggiSegretoTV(ora = Date.now(), storage) {
  const salvato = leggiJson(CHIAVE_CODICE_TV, null, storage)
  if (!codiceDaRiusare(salvato, ora)) return null
  const { segreto } = salvato
  return typeof segreto === 'string' && /^[0-9a-f]{20,100}$/.test(segreto) ? segreto : null
}

export const ricordaCodiceTV = (codice, ora = Date.now(), storage, segreto) =>
  scriviJson(CHIAVE_CODICE_TV, segreto ? { codice, il: ora, segreto } : { codice, il: ora }, storage)

/** La TV è stata chiusa di proposito: la prossima volta un codice nuovo. */
export const dimenticaCodiceTV = (storage = globalThis.localStorage) => {
  try { storage?.removeItem(CHIAVE_CODICE_TV) } catch { /* niente */ }
}
