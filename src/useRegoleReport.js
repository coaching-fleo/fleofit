// Le regole del report del coach che ha aperto la pagina (spec 2026-12-16).
// Parte dall'ultima risposta salvata sul dispositivo (avvio senza rete), poi
// legge il database. `salva` scrive e, se va, aggiorna subito la pagina.
//
// `lettura` dice se le regole in mano sono DAVVERO sue: 'ok' (database, o la
// copia sul dispositivo), 'in_corso', 'fallita' (nessuna delle due). Con
// 'fallita' il foglio non salva: partirebbe dai valori iniziali e li
// scriverebbe sopra quelli veri (revisione del 16/12/2026).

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
  const [stato, setStato] = useState(() => {
    const copia = uid ? leggiJson(chiave(uid), null) : null
    return { regole: normalizzaRegole(copia), manca: false, lettura: copia ? 'ok' : 'in_corso' }
  })

  useEffect(() => {
    if (!uid) return undefined
    let vivo = true
    leggiRegole(supabase, uid).then(({ regole, manca, errore }) => {
      if (!vivo) return
      if (errore) {
        setStato(s => (s.lettura === 'ok' ? s : { ...s, lettura: 'fallita' }))
        return
      }
      setStato({ regole, manca, lettura: 'ok' })
      if (!manca) scriviJson(chiave(uid), regole)
    })
    return () => { vivo = false }
  }, [uid])

  const salva = useCallback(async (nuove) => {
    const esito = await salvaRegole(supabase, uid, nuove)
    if (!esito.errore) {
      const regole = normalizzaRegole(nuove)
      setStato({ regole, manca: false, lettura: 'ok' })
      scriviJson(chiave(uid), regole)
    }
    return esito
  }, [uid])

  return { ...stato, salva }
}
