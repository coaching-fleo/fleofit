/**
 * Il plugin nativo che legge gli allenamenti dell'Apple Watch da Salute
 * (`ios/App/App/SaluteAllenamenti.swift`), SOLO in lettura. Esiste solo
 * nell'app iPhone: sul web e su Android ogni funzione torna il valore sicuro
 * senza toccare il plugin.
 *
 * Nessuna funzione lancia mai: ogni chiamata al plugin ha il suo `.catch`.
 */

import { Capacitor, registerPlugin } from '@capacitor/core'

const SaluteAllenamenti = registerPlugin('SaluteAllenamenti')

const VUOTO = Object.freeze({ allenamenti: [], ancora: null })

/** Siamo nell'app iPhone? (l'unico posto dove il plugin esiste) */
const suIphone = () => {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
  } catch {
    return false
  }
}

/** Chiama un metodo del plugin; qualunque errore (anche sincrono) diventa `null`. */
const chiama = async (metodo, opzioni) => {
  try {
    return await SaluteAllenamenti[metodo](opzioni).catch(() => null)
  } catch {
    return null
  }
}

/** Salute c'è su questo telefono? (`HKHealthStore.isHealthDataAvailable()`) */
export async function saluteDisponibile() {
  if (!suIphone()) return false
  const r = await chiama('disponibile')
  return r?.disponibile === true
}

/**
 * Mostra la richiesta di lettura di Salute. Vero se è stata mostrata (o lo era
 * già): iOS non dice mai se la lettura è stata negata.
 */
export async function chiediPermessoSalute() {
  if (!suIphone()) return false
  const r = await chiama('richiediPermesso')
  return r?.mostrato === true
}

/**
 * Gli allenamenti registrati dal Watch dopo l'ultima ancora confermata (senza
 * ancora: gli ultimi 7 giorni). La nuova ancora NON è salvata: si conferma con
 * `confermaAncora` solo dopo che il server li ha ricevuti. L'ancora è per
 * utente (`uid`): senza, non si legge niente.
 * @returns {Promise<{ allenamenti: object[]; ancora: string | null }>}
 */
export async function leggiAllenamentiNuovi(uid) {
  if (!suIphone() || typeof uid !== 'string' || !uid) return { ...VUOTO, allenamenti: [] }
  const r = await chiama('leggiNuovi', { uid })
  return {
    allenamenti: Array.isArray(r?.allenamenti) ? r.allenamenti : [],
    ancora: typeof r?.ancora === 'string' && r.ancora ? r.ancora : null,
  }
}

/** Salva sul telefono, per quell'utente, l'ancora ricevuta da `leggiAllenamentiNuovi`. */
export async function confermaAncora(ancora, uid) {
  if (!suIphone() || typeof ancora !== 'string' || !ancora || typeof uid !== 'string' || !uid) return
  await chiama('confermaAncora', { ancora, uid })
}

/**
 * Tappa 2: le serie grezze di UNA corsa del Watch (percorso, distanza, battiti,
 * passi, pause), da mandare alla Edge Function che le riduce come per Garmin.
 * `null` fuori da iPhone, se la corsa non c'è o su errore.
 */
export async function leggiCorsaApple(uuid) {
  if (!suIphone() || typeof uuid !== 'string' || !uuid) return null
  const r = await chiama('leggiCorsa', { uuid })
  return r?.corsa && typeof r.corsa === 'object' ? r.corsa : null
}

/**
 * Tappa 3: le giornate da `da` (`yyyy-MM-dd`, fuso del telefono) a oggi: passi,
 * calorie attive, minuti di esercizio, battito a riposo, fasi del sonno della
 * notte che finisce quel giorno, HRV della notte. `[]` fuori da iPhone o su errore.
 */
export async function leggiGiornateApple(da) {
  if (!suIphone() || typeof da !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(da)) return []
  const r = await chiama('leggiGiornate', { da })
  return Array.isArray(r?.giornate) ? r.giornate : []
}
