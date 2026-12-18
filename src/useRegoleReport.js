// Le regole del report del coach che ha aperto la pagina (spec 2026-12-16).
// Parte dall'ultima risposta salvata sul dispositivo (avvio senza rete), poi
// legge il database. `salva` scrive e, se va, aggiorna subito la pagina.

import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useAuth } from './App'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { normalizzaRegole } from './lib/regoleReport'
import { leggiRegole, salvaRegole } from './lib/regoleReportDb'

const chiave = (uid) => `pushfit_regole_report_${uid}`

export function useRegoleReport() {
  const { user } = useAuth() || {}
  const uid = user?.id
  const [stato, setStato] = useState(() => ({
    regole: normalizzaRegole(uid ? leggiJson(chiave(uid), null) : null),
    manca: false,
  }))

  useEffect(() => {
    if (!uid) return undefined
    let vivo = true
    leggiRegole(supabase, uid).then(({ regole, manca, errore }) => {
      if (!vivo || errore) return
      setStato({ regole, manca })
      if (!manca) scriviJson(chiave(uid), regole)
    })
    return () => { vivo = false }
  }, [uid])

  const salva = useCallback(async (nuove) => {
    const esito = await salvaRegole(supabase, uid, nuove)
    if (!esito.errore) {
      const regole = normalizzaRegole(nuove)
      setStato({ regole, manca: false })
      scriviJson(chiave(uid), regole)
    }
    return esito
  }, [uid])

  return { ...stato, salva }
}
