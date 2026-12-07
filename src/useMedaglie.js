import { useEffect, useState } from 'react'
import { useFunzione } from './useFunzione'

// Le medaglie calcolate restano in memoria per qualche minuto, per atleta: la
// Home si rimonta a ogni cambio di scheda, e riscaricare TUTTA la storia ogni
// volta pesa (anni di `sections`). Una medaglia nuova arriva al più con questo
// ritardo dopo un completamento.
const DURATA_MEMORIA_MS = 3 * 60 * 1000
const memoria = new Map() // athleteId → { quando, medaglie }

const ricordate = (athleteId) => {
  const m = memoria.get(athleteId)
  return m && Date.now() - m.quando < DURATA_MEMORIA_MS ? m.medaglie : null
}

/** Solo per i test. */
export const _azzeraMemoriaMedaglie = () => memoria.clear()

/**
 * Le medaglie di un atleta, o `null` finché non si sa / se la funzione è
 * spenta (interruttore `medaglie` di funzioni_app) / se la lettura fallisce.
 * Chi la usa non mostra niente quando è `null`.
 * ⚠️ Lo stato porta con sé l'id: cambiando atleta nella stessa pagina
 * (/athletes/A → /athletes/B) non si vedono mai le medaglie di A su B.
 */
export function useMedaglie(athleteId) {
  const accesa = useFunzione('medaglie')
  const [stato, setStato] = useState({ id: null, medaglie: null })
  useEffect(() => {
    if (accesa !== true || !athleteId || ricordate(athleteId)) return undefined
    let vivo = true
    // Import pigri: la Home li usa, e il chunk d'ingresso non deve crescere (CLAUDE.md §2).
    Promise.all([import('./lib/medaglieDati'), import('./lib/medaglie')])
      .then(async ([{ leggiDatiMedaglie }, { calcolaMedaglie }]) => {
        const dati = await leggiDatiMedaglie(athleteId)
        if (!dati) return
        const medaglie = calcolaMedaglie({ ...dati, oggi: new Date() })
        memoria.set(athleteId, { quando: Date.now(), medaglie })
        if (vivo) setStato({ id: athleteId, medaglie })
      }).catch(() => {})
    return () => { vivo = false }
  }, [accesa, athleteId])
  if (accesa !== true || !athleteId) return null
  return ricordate(athleteId) ?? (stato.id === athleteId ? stato.medaglie : null)
}
