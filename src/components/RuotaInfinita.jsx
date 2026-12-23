// RuotaInfinita.jsx — una ruota come quelle della sveglia e del timer
// dell'iPhone: si gira col pollice, un valore alla volta, e non finisce mai
// (dopo il 59 c'è lo 0). I conti stanno in src/lib/ruotaInfinita.js.
//
// Tre strati, uno sopra l'altro:
//  1. il DISEGNO (sotto, senza tocchi): le righe vicine al centro su un
//     cilindro in 3D, ognuna ruotata e sbiadita secondo la distanza;
//  2. l'UNITÀ («ore», «min»), ferma accanto al valore scelto, come in iOS;
//  3. lo SCORRIMENTO (sopra, trasparente): una colonna di righe vuote che
//     scorre in modo nativo e si aggancia riga per riga. L'inerzia del dito è
//     quella di iOS e Android, non una nostra imitazione — la stessa scelta
//     del Righello (Righello.jsx, punto 1).
//
// ⚠️ Lo scorrimento si sposta dal codice in due casi soli: all'apertura e a
// ruota FERMA, per riportarla al giro di mezzo (`rigaRicentrata`). Mai mentre
// il dito o l'inerzia lavorano: sul telefono li fermerebbe di colpo.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { battito } from '../lib/aptica'
import {
  ALTEZZA_RIGA as H, ALTEZZA_RUOTA, GIRI, RAGGIO,
  indiceDi, rigaIniziale, rigaRicentrata, aspettoRiga,
} from '../lib/ruotaInfinita'

// Lo spazio sopra la prima riga e sotto l'ultima: la prima si centra nella ruota.
const MARGINE = (ALTEZZA_RUOTA - H) / 2
// Quante righe per lato si disegnano: oltre i 90 gradi il cilindro le nasconde.
const PER_LATO = 5

const menoMovimento = () => {
  try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true } catch { return false }
}

/**
 * @param {object} p
 * @param {number[]} p.valori                 i valori della ruota, in ordine
 * @param {number} p.indice                   quello scelto
 * @param {(i:number) => void} p.onIndice     chiamata a ogni valore che passa sotto la fascia
 * @param {(v:number) => string} p.unita      «ora»/«ore», «min»
 * @param {string} p.etichetta                il nome, per VoiceOver e TalkBack
 */
export default function RuotaInfinita({ valori, indice, onIndice, unita, etichetta }) {
  const n = valori.length
  const pista = useRef(null)
  const [pos, setPos] = useState(() => rigaIniziale(indice, n))
  const ultimo = useRef(indice)
  const ultimoBattito = useRef(0)
  const quadro = useRef(0)
  const fermo = useRef(0)
  const daCodice = useRef(false)

  // All'apertura la ruota si posa sul valore scelto, nel giro di mezzo.
  useLayoutEffect(() => {
    const el = pista.current
    if (!el) return
    daCodice.current = true
    el.scrollTop = rigaIniziale(indice, n) * H
    requestAnimationFrame(() => { daCodice.current = false })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Un valore cambiato da fuori («Togli» rimette 0): la ruota ci va per la
  // strada più corta, senza annunciarlo di nuovo.
  useEffect(() => {
    if (indice === ultimo.current) return
    const el = pista.current
    if (!el) return
    const qui = Math.round(el.scrollTop / H)
    let salto = indice - indiceDi(qui, n)
    if (salto > n / 2) salto -= n
    if (salto < -n / 2) salto += n
    ultimo.current = indice
    el.scrollTo({ top: (qui + salto) * H, behavior: menoMovimento() ? 'auto' : 'smooth' })
  }, [indice, n])

  const aRiposo = useCallback(() => {
    const el = pista.current
    if (!el) return
    const riga = Math.round(el.scrollTop / H)
    const nuova = rigaRicentrata(riga, n)
    if (nuova == null) return
    daCodice.current = true
    el.scrollTop = nuova * H
    setPos(nuova)
    requestAnimationFrame(() => { daCodice.current = false })
  }, [n])

  const scorri = () => {
    const el = pista.current
    if (!el) return
    cancelAnimationFrame(quadro.current)
    quadro.current = requestAnimationFrame(() => setPos(el.scrollTop / H))
    clearTimeout(fermo.current)
    fermo.current = setTimeout(aRiposo, 160)
    if (daCodice.current) return
    const i = indiceDi(el.scrollTop / H, n)
    if (i === ultimo.current) return
    ultimo.current = i
    // Lo scatto di iOS a ogni riga, ma non più di uno ogni 30ms: a inerzia
    // piena sarebbe un ronzio.
    const ora = performance.now()
    if (ora - ultimoBattito.current > 30) { battito(); ultimoBattito.current = ora }
    onIndice(i)
  }

  useEffect(() => {
    const el = pista.current
    if (!el) return undefined
    // `scrollend` arriva quando anche l'inerzia è finita; dove non c'è vale
    // il ritardo di `scorri`.
    el.addEventListener('scrollend', aRiposo)
    return () => {
      el.removeEventListener('scrollend', aRiposo)
      clearTimeout(fermo.current)
      cancelAnimationFrame(quadro.current)
    }
  }, [aRiposo])

  // Un tocco su una riga visibile la porta sotto la fascia, come in iOS.
  const tocca = (e) => {
    const el = pista.current
    const r = el.getBoundingClientRect()
    const righe = Math.round((e.clientY - r.top - r.height / 2) / H)
    if (!righe) return
    el.scrollTo({ top: (Math.round(el.scrollTop / H) + righe) * H, behavior: menoMovimento() ? 'auto' : 'smooth' })
  }

  const tasto = (e) => {
    const passi = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }
    if (!(e.key in passi)) return
    e.preventDefault()
    const el = pista.current
    el.scrollTo({ top: (Math.round(el.scrollTop / H) + passi[e.key]) * H, behavior: menoMovimento() ? 'auto' : 'smooth' })
  }

  const centro = Math.round(pos)
  const righe = []
  for (let k = centro - PER_LATO; k <= centro + PER_LATO; k++) {
    const d = k - pos
    const a = aspettoRiga(d)
    if (!a) continue
    righe.push(
      <div key={k} aria-hidden="true"
        className={`absolute inset-x-0 flex items-center justify-end tabular-nums text-[22px] ${
          Math.abs(d) < 0.5 ? 'text-white font-semibold' : 'text-gray-400'}`}
        style={{
          top: '50%', height: H, marginTop: -H / 2,
          paddingRight: 'calc(50% + 2px)',
          opacity: a.opacita,
          transform: `rotateX(${-a.angolo}deg) translateZ(${RAGGIO}px)`,
          backfaceVisibility: 'hidden',
        }}>
        {valori[indiceDi(k, n)]}
      </div>
    )
  }
  const valore = valori[indiceDi(centro, n)]

  return (
    <div className="relative flex-1 select-none" style={{ height: ALTEZZA_RUOTA }}>
      {/* 1. Il disegno: il cilindro. */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{ perspective: '1000px' }}>
        <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d', transform: `translateZ(${-RAGGIO}px)` }}>
          {righe}
        </div>
      </div>
      {/* 2. L'unità, ferma accanto al valore. */}
      <span aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 text-[17px] font-semibold text-white pointer-events-none"
        style={{ left: 'calc(50% + 8px)' }}>
        {unita(valore)}
      </span>
      {/* 3. Lo scorrimento, trasparente, sopra tutto. */}
      <div ref={pista}
        role="spinbutton" tabIndex={0}
        aria-label={etichetta}
        aria-valuenow={valore}
        aria-valuemin={valori[0]}
        aria-valuemax={valori[n - 1]}
        aria-valuetext={`${valore} ${unita(valore)}`}
        onScroll={scorri} onClick={tocca} onKeyDown={tasto}
        className="absolute inset-0 overflow-y-auto snap-y snap-mandatory overflow-x-hidden overscroll-y-contain hide-scrollbar
                   focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl"
        style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ height: MARGINE }} />
        {Array.from({ length: n * GIRI }, (_, i) => (
          <div key={i} className="snap-center" style={{ height: H, scrollSnapStop: 'normal' }} />
        ))}
        <div style={{ height: MARGINE }} />
      </div>
    </div>
  )
}
