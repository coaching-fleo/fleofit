// ProgrammaCentro.jsx — la gestione del box su computer (10/12/2026): sopra
// «Oggi» (le lezioni di oggi e «Da fare», la stessa parte della Home del
// centro sul telefono), sotto «Da programmare», la settimana da riempire.
//
// La usano due posti: la Home del TITOLARE su computer (la sua Home è il box) e
// la scheda «Programma» della pagina del box (/centro/:id) per i coach.
// Le due parti leggono le stesse lezioni: chi scrive avvisa l'altra (`giro`).

import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { leggiClassi } from '../../lib/centroDb'
import { CARD, LABEL } from '../../lib/stiliCard'
import SettimanaCentro from './SettimanaCentro'

const HomeCentro = lazy(() => import('./HomeCentro'))

// `onClassiMancanti`: con le classi date dal genitore, è lui a rileggerle quando
// una lezione ne nomina una nuova (una lezione singola, 12/12/2026).
// `avvioGuidato`: passa a HomeCentro se la procedura guidata è di chi guarda
// (Centro.jsx: solo il titolare vero, non l'admin «da titolare»). La Home non lo
// passa: lì il box è sempre dell'utente.
export default function ProgrammaCentro({ centro, ruolo, centri = [], classi: classiDate, onClassiMancanti, giorno = null, onGiorno, onScheda, onCentro, avvioGuidato = true }) {
  const navigate = useNavigate()
  const [giroOggi, setGiroOggi] = useState(0)
  const [giroSettimana, setGiroSettimana] = useState(0)

  // Le classi servono alla settimana (il nome): se il genitore non le ha, si leggono qui.
  // (Un altro box = un altro componente: chi la monta usa `key` o passa le classi.)
  const [classiLette, setClassiLette] = useState(null)
  const leggiLeClassi = useCallback(() => {
    leggiClassi(centro.id)
      .then(r => setClassiLette(r.classi))
      .catch(e => { console.warn('Classi non lette:', e); setClassiLette(c => c ?? []) })
  }, [centro.id])
  useEffect(() => { if (classiDate === undefined) leggiLeClassi() }, [classiDate, leggiLeClassi])
  const classi = classiDate !== undefined ? classiDate : classiLette
  const rileggiClassi = classiDate !== undefined ? onClassiMancanti : leggiLeClassi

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
            onScheda={vaiAScheda} avvioGuidato={avvioGuidato} />
        </Suspense>
      </div>

      <h2 id="settimana-centro" className={`${LABEL} scroll-mt-24 px-1`}>Da programmare</h2>
      <SettimanaCentro centro={centro} classi={classi} laterale onClassiMancanti={rileggiClassi}
        giro={giroSettimana} onScritto={() => setGiroOggi(g => g + 1)}
        giorno={giorno} onGiorno={onGiorno} />
    </div>
  )
}
