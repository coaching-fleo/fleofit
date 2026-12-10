// La Home di chi lavora in un centro: «Centro» o «Coach», e quale centro.
// La logica sta in src/lib/visualeHome.js; qui solo stato e memoria.

import { useCallback, useState } from 'react'
import { useAuth } from './App'
import { useMieiCentri } from './useMieiCentri'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { chiaveVisuale, scegliVisuale } from './lib/visualeHome'

export function useVisualeHome() {
  const { user, role } = useAuth() || {}
  const uid = user?.id
  // Gli atleti non hanno la Home del centro (la loro è CentroAtleta): per
  // loro niente lettura. Per gli altri si parte dalla lista salvata.
  const centri = useMieiCentri({ daMemoria: true, attivo: role !== 'athlete' })
  const [salvata, setSalvata] = useState(() => (uid ? leggiJson(chiaveVisuale(uid), null) : null))
  const { visuale, centro } = scegliVisuale(salvata, centri)

  const salva = useCallback((nuova) => {
    setSalvata(nuova)
    if (uid) scriviJson(chiaveVisuale(uid), nuova)
  }, [uid])

  const cambiaVisuale = (v) => salva({ visuale: v, centroId: centro?.id ?? null })
  const cambiaCentro = (id) => salva({ visuale: 'centro', centroId: id })

  return { staffCentro: !!centri?.length, centri, centro, visuale, cambiaVisuale, cambiaCentro }
}
