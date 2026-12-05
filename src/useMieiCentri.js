// I centri in cui chi usa l'app è titolare o coach (piano 2 del Centro).
// `null` finché non si sa; `[]` con l'interruttore `centro` spento, la
// migrazione assente o una lettura fallita (la voce semplicemente non c'è).
// Gli atleti del centro sono il piano 3: qui non compaiono.

import { useEffect, useState } from 'react'
import { useFunzione } from './useFunzione'

export function useMieiCentri() {
  const accesa = useFunzione('centro')
  const [centri, setCentri] = useState(null)
  useEffect(() => {
    if (!accesa) return undefined
    let vivo = true
    import('./lib/centroDb')
      .then(m => m.leggiMieiCentri())
      .then(({ centri: c }) => {
        if (vivo) setCentri(c.filter(x => x.ruolo === 'titolare' || x.ruolo === 'coach'))
      })
      .catch(e => { console.warn('Centri non letti:', e); if (vivo) setCentri([]) })
    return () => { vivo = false }
  }, [accesa])
  // Spento: `[]` subito, senza passare dallo stato.
  if (accesa === false) return []
  return accesa === null ? null : centri
}
