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

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from './App'
import { useFunzione } from './useFunzione'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { oggiRoma, statoAbbonamento } from './lib/centro'

const SPENTO = { tipo: 'personal', centri: [] }
const COACH = { tipo: 'nessuno', centri: [] }
const chiave = (uid) => `pushfit_tipo_atleta_${uid}`
const letture = new Map()
const EVENTO = 'pushfit-centro-cambiato'

/**
 * Dopo un cambio (ingresso in un centro, piano 4) e nei test: si dimenticano
 * le letture e i hook già montati rileggono.
 */
export function azzeraCentroAtleta() {
  letture.clear()
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO))
}

// Lo stato si ricalcola dalla scadenza a ogni disegno: la copia salvata ieri
// poteva dire «attivo» a chi oggi è sospeso.
function conStatoDiOggi(r) {
  if (!r?.centri) return r
  const oggi = oggiRoma()
  return { ...r, centri: r.centri.map(c => ('scadenza' in c ? { ...c, stato: statoAbbonamento(c.scadenza, oggi) } : c)) }
}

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
  const [giro, setGiro] = useState(0)

  useEffect(() => {
    const cambia = () => setGiro(g => g + 1)
    window.addEventListener(EVENTO, cambia)
    return () => window.removeEventListener(EVENTO, cambia)
  }, [])

  useEffect(() => {
    if (!atleta || !accesa) return undefined
    let vivo = true
    leggi(uid)
      .then(r => { if (vivo) setRisposta(r) })
      .catch(e => console.warn('Centro dell\'atleta non letto:', e))
    return () => { vivo = false }
  }, [atleta, accesa, uid, giro])

  const mostrata = useMemo(() => conStatoDiOggi(risposta), [risposta])
  if (!atleta) return COACH
  if (accesa === false) return SPENTO
  return mostrata
}
