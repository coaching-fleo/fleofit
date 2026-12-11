// ProgrammaCentro.jsx — la gestione del box su computer (10/12/2026): sopra
// «Oggi» (le lezioni di oggi e «Da fare», la stessa parte della Home del
// centro sul telefono), sotto «Da programmare», la settimana da riempire.
//
// La usano due posti: la Home del TITOLARE su computer (la sua Home è il box) e
// la scheda «Programma» della pagina del box (/centro/:id) per i coach.
// Le due parti leggono le stesse lezioni: chi scrive avvisa l'altra (`giro`).

import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { leggiClassi } from '../../lib/centroDb'
import { CARD, LABEL } from '../../lib/stiliCard'
import SettimanaCentro from './SettimanaCentro'

const HomeCentro = lazy(() => import('./HomeCentro'))

export default function ProgrammaCentro({ centro, ruolo, centri = [], classi: classiDate, giorno = null, onGiorno, onScheda, onCentro }) {
  const navigate = useNavigate()
  const [giroOggi, setGiroOggi] = useState(0)
  const [giroSettimana, setGiroSettimana] = useState(0)

  // Le classi servono alla settimana (il nome): se il genitore non le ha, si leggono qui.
  const [classiLette, setClassiLette] = useState(null)
  useEffect(() => {
    if (classiDate !== undefined) return
    let vivo = true
    leggiClassi(centro.id)
      .then(r => { if (vivo) setClassiLette(r.classi) })
      .catch(e => { console.warn('Classi non lette:', e); if (vivo) setClassiLette([]) })
    return () => { vivo = false }
  }, [centro.id, classiDate])
  const classi = classiDate !== undefined ? classiDate : classiLette

  const vaiAScheda = (s) => {
    if (s === 'settimana') document.getElementById('settimana-centro')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else if (onScheda) onScheda(s)
    else navigate(`/centro/${centro.id}?scheda=${s}`)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="mb-4">
        <Suspense fallback={<div className={`${CARD} h-40 animate-pulse`} />}>
          <HomeCentro key={centro.id} centro={{ ...centro, ruolo }} centri={centri} laterale inPagina
            onCentro={onCentro || ((id) => navigate(`/centro/${id}`))}
            giro={giroOggi} onScritto={() => setGiroSettimana(g => g + 1)}
            onScheda={vaiAScheda} />
        </Suspense>
      </div>

      <h2 id="settimana-centro" className={`${LABEL} scroll-mt-24 px-1`}>Da programmare</h2>
      <SettimanaCentro centro={centro} classi={classi} laterale
        giro={giroSettimana} onScritto={() => setGiroOggi(g => g + 1)}
        giorno={giorno} onGiorno={onGiorno} />
    </div>
  )
}
