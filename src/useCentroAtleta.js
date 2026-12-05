// Chi è l'atleta rispetto al centro (piano 3, spec §3): `{ tipo, centri }`
// con `tipo` fra 'solo-centro' | 'entrambi' | 'personal' | 'nessuno'.
// `null` solo al primo avvio, finché non c'è né la risposta né una salvata.
//
// · Una lettura per avvio e per utente (la promessa sta nel modulo): la usano
//   la rotta «/» (HomeOCentro), la barra e la card in Home insieme.
// · L'ultima risposta si salva in `pushfit_tipo_atleta_<uid>`: così l'avvio
//   senza rete funziona e la Home del solo centro non lampeggia sulla Home di oggi.
// · Interruttore `centro` spento = l'app di oggi: `personal`, senza leggere.
// · Il coach non legge niente.

import { useEffect, useState } from 'react'
import { useAuth } from './App'
import { useFunzione } from './useFunzione'
import { leggiJson, scriviJson } from './lib/offlineQueue'

const SPENTO = { tipo: 'personal', centri: [] }
const COACH = { tipo: 'nessuno', centri: [] }
const chiave = (uid) => `pushfit_tipo_atleta_${uid}`
const letture = new Map()

/** Per i test e dopo un cambio (ingresso in un centro, piano 4). */
export function azzeraCentroAtleta() { letture.clear() }

function leggi(uid) {
  if (!letture.has(uid)) {
    const p = import('./lib/centroDb')
      .then(m => m.leggiCentroAtleta())
      .then(r => { if (uid) scriviJson(chiave(uid), r); return r })
      .catch(e => { letture.delete(uid); throw e })
    letture.set(uid, p)
  }
  return letture.get(uid)
}

export function useCentroAtleta() {
  const { user, role } = useAuth() || {}
  const uid = user?.id
  const atleta = role === 'athlete'
  const accesa = useFunzione('centro')
  const [risposta, setRisposta] = useState(() => (uid ? leggiJson(chiave(uid), null) : null))

  useEffect(() => {
    if (!atleta || !accesa) return undefined
    let vivo = true
    leggi(uid)
      .then(r => { if (vivo) setRisposta(r) })
      .catch(e => console.warn('Centro dell\'atleta non letto:', e))
    return () => { vivo = false }
  }, [atleta, accesa, uid])

  if (!atleta) return COACH
  if (accesa === false) return SPENTO
  return risposta
}
