// Rimanda i tempi della PUSHFIT CHALLENGE rimasti sul telefono (STOP senza
// rete): all'avvio dell'app di chi è entrato e ogni volta che la rete torna.
// La scheda del workout chiama `riprovaChallenge` anche da sola, all'apertura.
//
// ⚠️ challengeDb si carica SOLO se c'è qualcosa in coda: la coda si legge con
// codaChallenge.js (puro, pochi byte), così il chunk d'ingresso non cresce
// (CLAUDE.md §2, il peso dell'avvio).

import { useEffect } from 'react'
import { Network } from '@capacitor/network'
import { vociDi } from './lib/codaChallenge'

/** Rimanda i tempi in coda di `uid`. Torna quanti ne ha salvati (0 se niente o errore). */
export function riprovaChallenge(uid) {
  if (vociDi(uid).length === 0) return Promise.resolve(0)
  return import('./lib/challengeDb')
    .then(({ riprovaInAttesa }) => riprovaInAttesa(uid))
    .catch(() => 0)
}

export function useRiprovaChallenge(uid) {
  useEffect(() => {
    if (!uid) return undefined
    riprovaChallenge(uid)
    let tolto = false
    let ascoltatore = null
    // Il plugin può mancare o rifiutare (CLAUDE.md §A): mai un errore per questo.
    try {
      Promise.resolve(Network.addListener('networkStatusChange', (stato) => {
        if (stato?.connected) riprovaChallenge(uid)
      })).then((l) => { if (tolto) l?.remove?.(); else ascoltatore = l }).catch(() => {})
    } catch { /* plugin assente */ }
    return () => {
      tolto = true
      ascoltatore?.remove?.()
    }
  }, [uid])
}
