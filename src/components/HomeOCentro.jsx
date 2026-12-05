// La rotta «/» (piano 3, spec §6.3): per l'atleta solo centro la Home È il
// centro; per tutti gli altri — e mentre non si sa ancora — la Home di oggi
// (meglio lei per un istante che una pagina vuota; `useCentroAtleta` parte
// dalla risposta salvata, quindi di solito si sa subito).
//
// *Scelta del piano 3:* la Home del solo centro non ha il centro notifiche:
// nella prima versione il centro non manda notifiche all'atleta (spec §4).

import { lazy, Suspense } from 'react'
import Home from '../pages/Home'
import { useCentroAtleta } from '../useCentroAtleta'

const CentroAtleta = lazy(() => import('../pages/CentroAtleta'))

export default function HomeOCentro() {
  const centro = useCentroAtleta()
  if (centro?.tipo === 'solo-centro') {
    return <Suspense fallback={null}><CentroAtleta home /></Suspense>
  }
  return <Home />
}
