// GuideAvvio.jsx — le guide che possono salire da sole sopra la Home, una alla
// volta: «Collega il tuo orologio» e il tutorial del coach (19/12/2026). Se in
// questo avvio c'è l'orologio, il capitolo 1 aspetta il prossimo; con il
// tutorial aperto l'orologio non sale. (La guida degli scheletri non parte più
// da sola dal 19/12/2026: la sostituisce il capitolo 2.)
//
// Pigro (App.jsx): stava nel chunk d'ingresso, e l'avvio è al limite dei 700 KB.

import { lazy, Suspense, useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { giaVista as orologioGiaVisto } from '../lib/collegaOrologio'
import { statoTutorial, EVENTO_APRI } from '../lib/tutorialVisto'
import { eStaff } from '../lib/ruoli'

// «Collega il tuo orologio»: montata solo se la chiave manca
// (src/components/CollegaOrologio.jsx). Porta useDispositivi e i fogli.
const CollegaOrologio = lazy(() => import('./CollegaOrologio'))
// Il regista del tutorial del coach.
const Tutorial = lazy(() => import('./tutorial/Tutorial'))

// La chiave si legge UNA volta per utente, non a ogni render: la schermata la
// scrive appena si chiude, e smontarla toglierebbe anche il foglio di Garmin o
// di Apple Watch aperto da lei.
function OrologioSeServe({ user, role }) {
  // Solo sui telefoni (app nativa): nel browser non compare (richiesta del
  // committente, 09/12/2026). Da lì si collega comunque dal profilo.
  const [serve] = useState(() => Capacitor.isNativePlatform() && !orologioGiaVisto(user?.id))
  if (!serve) return null
  return (
    <Suspense fallback={null}>
      <CollegaOrologio user={user} role={role} />
    </Suspense>
  )
}

// Il tutorial del coach (19/12/2026, src/components/tutorial/Tutorial.jsx).
// Il chunk si carica solo se può servire: un coach con un capitolo ancora da
// fare, o chiunque dello staff lo chieda (`apriTutorial`, da Impostazioni o
// dalla card in Home). Quale capitolo e quando lo decide il regista.
function TutorialSeServe({ user, role, orologio, onAttivo }) {
  const uid = user?.id
  const [richiesta, setRichiesta] = useState(null)
  const [daFare] = useState(() => {
    if (role !== 'coach') return false
    const s = statoTutorial(uid)
    return s.capitolo1 === null || (s.capitolo2.stato !== 'fatto' && s.capitolo2.stato !== 'saltato')
  })
  useEffect(() => {
    const apri = (e) => setRichiesta(r => ({ capitolo: e.detail?.capitolo, daCapo: !!e.detail?.daCapo, n: (r?.n || 0) + 1 }))
    window.addEventListener(EVENTO_APRI, apri)
    return () => window.removeEventListener(EVENTO_APRI, apri)
  }, [])
  if (!uid || !eStaff(role) || (!daFare && !richiesta)) return null
  return (
    <Suspense fallback={null}>
      <Tutorial uid={uid} email={user?.email} ruolo={role} orologio={orologio} richiesta={richiesta} onAttivo={onAttivo} />
    </Suspense>
  )
}

export default function GuideAvvio({ user, role }) {
  const [orologio] = useState(() => Capacitor.isNativePlatform() && !orologioGiaVisto(user?.id))
  const [tutorialAttivo, setTutorialAttivo] = useState(false)
  return (
    <>
      {!tutorialAttivo && <OrologioSeServe user={user} role={role} />}
      <TutorialSeServe user={user} role={role} orologio={orologio} onAttivo={setTutorialAttivo} />
    </>
  )
}
