import { lazy, Suspense, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { ICONA_APPLE_HEALTH } from '../lib/appleWatch'
import { TILE_GARMIN_CONNECT } from '../lib/garmin'
import { useInVista } from './useInVista'

// ⚠️ Pigri tutti e due: uno porta three.js, l'altro i grafici del Report.
const Orologi3D = lazy(() => import('./LandingOrologi3D'))
const LandingReport = lazy(() => import('./LandingReport'))

const OROLOGI = {
  garmin: {
    nome: 'Garmin', fonte: 'Garmin Forerunner 265',
    punti: [
      'La seduta che scrivi arriva sull\'orologio, fase per fase.',
      'Finito l\'allenamento, si segna da solo come fatto.',
      'Passo, battito, giri, sonno e recupero vanno nel report.',
    ],
  },
  apple: {
    nome: 'Apple Watch', fonte: 'Apple Watch',
    punti: [
      'L\'atleta si allena con l\'app Allenamento, come fa già.',
      'Finito l\'allenamento, si segna da solo come fatto.',
      'Passo, battito, sonno e recupero vanno nel report.',
    ],
  },
}

export default function SezioneOrologio() {
  const [scelto, setScelto] = useState('garmin')
  const ref = useRef(null)
  const palco = useRef(null)
  const vicino = useInVista(ref, { soglia: 0, unaVolta: true, margine: '700px' })
  const attivo = useInVista(palco, { soglia: 0 })
  const o = OROLOGI[scelto]
  return (
    <section className="lp-sezione" id="lp-orologio" aria-labelledby="lp-orologio-t" ref={ref}>
      <div className="lp-sezione-testa">
        <h2 id="lp-orologio-t" className="lp-h2">Il suo orologio, nel tuo report.</h2>
        <p className="lp-sotto">L'atleta collega il suo Garmin o il suo Apple Watch dal telefono. Quello che l'orologio registra arriva a te, già in ordine.</p>
      </div>
      <div className="lo-collega">
        <div className="lo-palco" ref={palco}>
          {vicino && <Suspense fallback={null}><Orologi3D scelto={scelto} onScegli={setScelto} attivo={attivo} /></Suspense>}
        </div>
        <div className="lo-testo">
          <div className="lo-scelta" role="radiogroup" aria-label="Orologio">
            {Object.entries(OROLOGI).map(([id, v]) => (
              <button key={id} role="radio" aria-checked={id === scelto} onClick={() => setScelto(id)}>{v.nome}</button>
            ))}
          </div>
          <ul key={scelto}>{o.punti.map((p) => <li key={p}><Check size={20} strokeWidth={3} aria-hidden="true" />{p}</li>)}</ul>
          {/* Le regole dei marchi (docs/memoria/landing.md): Garmin vuole il logo ufficiale PIÙ il testo,
              Apple il solo testo. L'icona di Apple Health qui è una scelta del committente, contro la sua licenza. */}
          <div className="lo-marchio">
            {scelto === 'garmin'
              ? <><img src={TILE_GARMIN_CONNECT} width="88" height="88" alt="" /><p>Si collega con l'app Garmin Connect™.</p></>
              : <><img src={ICONA_APPLE_HEALTH} width="88" height="88" alt="" /><p>Compatibile con l'app Apple Health su iPhone: l'atleta sceglie quali dati condividere.</p></>}
          </div>
        </div>
      </div>
      <div className="lo-report-posto">
        {vicino && <Suspense fallback={null}><LandingReport fonte={o.fonte} /></Suspense>}
      </div>
      <p className="lo-marchi">
        Gli orologi sono illustrazioni. Garmin e Garmin Connect sono marchi di Garmin Ltd. o delle sue società controllate.{' '}
        <span lang="en">Apple, Apple Watch and iPhone are trademarks of Apple Inc., registered in the U.S. and other countries.</span>
      </p>
    </section>
  )
}
