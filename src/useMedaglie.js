import { useEffect, useState } from 'react'
import { useFunzione } from './useFunzione'

/**
 * Le medaglie di un atleta, o `null` finché non si sa / se la funzione è
 * spenta (interruttore `medaglie` di funzioni_app) / se la lettura fallisce.
 * Chi la usa non mostra niente quando è `null`.
 */
export function useMedaglie(athleteId) {
  const accesa = useFunzione('medaglie')
  const [medaglie, setMedaglie] = useState(null)
  useEffect(() => {
    if (accesa !== true || !athleteId) return undefined
    let vivo = true
    // Import pigri: la Home li usa, e il chunk d'ingresso non deve crescere (CLAUDE.md §2).
    Promise.all([import('./lib/medaglieDati'), import('./lib/medaglie')])
      .then(async ([{ leggiDatiMedaglie }, { calcolaMedaglie }]) => {
        const dati = await leggiDatiMedaglie(athleteId)
        if (vivo && dati) setMedaglie(calcolaMedaglie({ ...dati, oggi: new Date() }))
      }).catch(() => {})
    return () => { vivo = false }
  }, [accesa, athleteId])
  return accesa === true ? medaglie : null
}
