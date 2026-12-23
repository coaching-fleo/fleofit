import { useState } from 'react'
import { Pointer } from 'lucide-react'
import logo from '../assets/marchio/pushfit-logo.webp'

/* ─────────────────────────────────────────────────────────────────────────
   Il telefono della landing come VOLUME CHIUSO, non come un foglio inclinato:
   vetro davanti, retro con le fotocamere, quattro fianchi e gli angoli curvi
   fatti di spicchi. Si può girare di 360° e da ogni lato si vede un oggetto.
   Misure in em (1em = 1 punto iOS, `--u` in Landing.css), asse z = spessore.
   ───────────────────────────────────────────────────────────────────────── */

const L = 426, H = 898, R = 68
const SPICCHI = 8 // per angolo: 11° l'uno, il contorno non si vede spezzato
const rad = (g) => (g * Math.PI) / 180

// Le pareti del bordo: centro (x, y), direzione in cui guardano (gradi, 0 = destra,
// 90 = basso) e lunghezza lungo il bordo.
const PARETI = [
  { x: L / 2, y: 0, a: 0, l: H - 2 * R },
  { x: 0, y: H / 2, a: 90, l: L - 2 * R },
  { x: -L / 2, y: 0, a: 180, l: H - 2 * R },
  { x: 0, y: -H / 2, a: 270, l: L - 2 * R },
  ...[[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].flatMap(([sx, sy, da]) =>
    Array.from({ length: SPICCHI }, (_, k) => {
      const passo = 90 / SPICCHI, a = da + (k + 0.5) * passo, r = R * Math.cos(rad(passo / 2))
      return { x: sx * (L / 2 - R) + r * Math.cos(rad(a)), y: sy * (H / 2 - R) + r * Math.sin(rad(a)), a, l: 2 * R * Math.sin(rad(passo / 2)) }
    })),
]
// I tasti: stessa parete, un velo più in fuori. y dal centro del telefono.
const TASTI = [
  { a: 180, y: -282, l: 34 }, { a: 180, y: -203, l: 64 }, { a: 180, y: -125, l: 64 }, { a: 0, y: -147, l: 104 },
].map((t) => ({ ...t, x: (t.a ? -1 : 1) * (L / 2 + 2.5) }))

const posa = ({ x, y, a, l }, bordo = 0) => ({
  width: `${l + bordo}em`, marginLeft: `${-(l + bordo) / 2}em`,
  transform: `translate(${x.toFixed(2)}em, ${y.toFixed(2)}em) rotateZ(${a + 90}deg) rotateX(90deg)`,
})

export default function Telefono({ oggetto, etichetta, children }) {
  // Finché nessuno l'ha toccato, il telefono porta l'etichetta «Toccalo».
  const [toccato, setToccato] = useState(false)
  return (
    <div className="lp-oggetto" ref={oggetto}>
      <div className="lp-retro" aria-hidden="true">
        <img src={logo} alt="" />
        <div className="lp-fotocamere">
          {[0, 1, 2, 3].map((k) => <i key={k} className="lp-isola-retro" style={{ '--k': k }} />)}
          <i className="lp-lente" /><i className="lp-lente" /><i className="lp-lente" /><i className="lp-flash" />
        </div>
      </div>
      {PARETI.map((p, i) => <i key={i} className="lp-parete" data-a={p.a} style={posa(p, i < 4 ? 0 : 1.2)} />)}
      {TASTI.map((t, i) => <i key={i} className="lp-parete lp-tasto" data-a={t.a} style={posa(t)} />)}
      <div className="lp-telefono" onPointerDown={() => setToccato(true)}>
        <div className="lp-schermo lp-schermo-app">
          {children}
          <div className="lp-isola" aria-hidden="true" />
          <div className="lp-home-ind" aria-hidden="true" />
          <div className="lp-riflesso" aria-hidden="true" />
        </div>
      </div>
      <div className={`lp-toccalo ${toccato || !etichetta ? 'via' : ''}`} aria-hidden="true"><Pointer size={16} /> Toccalo, funziona</div>
    </div>
  )
}
