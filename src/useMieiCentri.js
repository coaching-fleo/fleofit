// I centri in cui chi usa l'app è titolare o coach (piano 2 del Centro).
// `null` finché non si sa; `[]` con l'interruttore `centro` spento, la
// migrazione assente o una lettura fallita (la voce semplicemente non c'è).
// Gli atleti del centro sono il piano 3: qui non compaiono.
//
// Dal 09/12/2026 (Home del centro) ogni lettura salva la lista sul
// dispositivo (`pushfit_miei_centri_<uid>`), e con `daMemoria` si parte da
// lì: la Home del centro compare subito invece di passare per un istante
// dalla Home coach. SOLO la Home lo chiede: Centro.jsx decide i rimandi su
// questa lista, e una lista vecchia rimanderebbe in Libreria un coach appena
// aggiunto a un centro. `attivo: false` non legge niente (gli atleti in Home).

import { useEffect, useState } from 'react'
import { useAuth } from './App'
import { useFunzione } from './useFunzione'
import { leggiJson, scriviJson } from './lib/offlineQueue'
import { chiaveCentri } from './lib/visualeHome'

export function useMieiCentri({ daMemoria = false, attivo = true } = {}) {
  const uid = useAuth()?.user?.id
  const accesa = useFunzione('centro')
  const [salvati] = useState(() => (daMemoria && uid ? leggiJson(chiaveCentri(uid), null) : null))
  const [centri, setCentri] = useState(null)
  useEffect(() => {
    if (!attivo) return undefined
    // Spento: la lista salvata non deve riaccendere la Home del centro al prossimo avvio.
    if (accesa === false) { if (uid) scriviJson(chiaveCentri(uid), []); return undefined }
    if (!accesa) return undefined
    let vivo = true
    import('./lib/centroDb')
      .then(m => m.leggiMieiCentri())
      .then(({ centri: c }) => {
        const miei = c.filter(x => x.ruolo === 'titolare' || x.ruolo === 'coach')
          .map(({ id, nome, ruolo }) => ({ id, nome, ruolo }))
        if (uid) scriviJson(chiaveCentri(uid), miei)
        if (vivo) setCentri(miei)
      })
      .catch(e => { console.warn('Centri non letti:', e); if (vivo) setCentri([]) })
    return () => { vivo = false }
  }, [accesa, uid, attivo])
  if (!attivo || accesa === false) return []
  return centri ?? salvati
}
