// BarraMisura.jsx — il righello del DESKTOP: una barra da cliccare.
//
// Scelta del committente il 05/12/2026, fra quattro prove
// (tools/design-righello-desktop): sul computer il righello da trascinare a
// destra e a sinistra era «macchinoso». Qui si clicca dove si vuole e il
// valore salta lì; poi si trascina, o si rifinisce con − e +, la rotella o le
// frecce. Il numero si scrive col clic sul numero grande (FoglioMisure), come
// prima. Sul telefono resta il Righello: lo sceglie FoglioMisure.
//
// Stesse props del Righello (voci, indice, onScelta, etichetta, testoValore,
// colore): le due cose sono intercambiabili.
//
// ⚠️ Le scale lunghe (il tempo ha 1440 voci, fino a 120 minuti) non stanno
// in linea: 5:00 finirebbe nel primo 4% della barra. Sopra le 120 voci la
// posizione è la RADICE della frazione, così i valori piccoli — quelli che si
// usano davvero — hanno spazio. Le scale corte (ripetizioni, round) restano
// lineari: lì la barra si legge come un righello vero.

import { useEffect, useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { battito } from '../lib/aptica'
import { VETRO } from '../lib/stiliCard'
import { mappa, indiceDaClic } from '../lib/barraMisura'

/** Cinque etichette sotto la barra, spaziate a occhio fra le tacche con numero. */
function etichette(voci, pos) {
  const conNumero = voci.map((v, i) => ({ i, tacca: v.tacca })).filter(v => v.tacca)
  const scelte = []
  let ultima = -1
  for (const v of conNumero) {
    const p = pos(v.i)
    if (p - ultima >= 0.17 && p <= 0.97) { scelte.push({ ...v, p }); ultima = p }
  }
  return scelte
}

export default function BarraMisura({ voci, indice, onScelta, etichetta, testoValore, colore = 'var(--color-brand)' }) {
  const barra = useRef(null)
  const { pos, indice: daFrazione } = mappa(voci.length)
  const ultimo = voci.length - 1
  const f = pos(Math.min(ultimo, Math.max(0, indice))) * 100

  // L'ultima scelta: la rotella e il trascinamento ne fanno tante di fila,
  // e non devono aspettare il giro di React per sapere dove sono.
  const corrente = useRef(indice)
  useEffect(() => { corrente.current = indice }, [indice])

  const scegli = (i) => {
    const j = Math.max(0, Math.min(ultimo, i))
    if (j === corrente.current) return
    corrente.current = j
    battito()
    onScelta(j)
  }
  const daPuntatore = (e) => {
    const r = barra.current.getBoundingClientRect()
    if (!r.width) return daFrazione(0)
    return indiceDaClic(voci, (e.clientX - r.left) / r.width, 4 / r.width)
  }

  const premi = (e) => {
    if (e.button !== 0) return
    barra.current.setPointerCapture?.(e.pointerId)
    barra.current.focus()
    scegli(daPuntatore(e))
  }
  const muovi = (e) => {
    if (!barra.current.hasPointerCapture?.(e.pointerId)) return
    scegli(daPuntatore(e))
  }

  const tasto = (e) => {
    const salti = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
    let j = null
    if (e.key in salti) j = corrente.current + salti[e.key]
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = ultimo
    if (j === null) return
    e.preventDefault()
    scegli(j)
  }

  // La rotella: uno scatto = una voce. ⚠️ `passive: false`, come nel Righello:
  // senza `preventDefault` il pannello sotto scorrerebbe insieme.
  const rotella = useRef(0)
  const scegliRef = useRef(scegli)
  useEffect(() => { scegliRef.current = scegli })
  useEffect(() => {
    const el = barra.current
    if (!el) return
    const suRotella = (e) => {
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      if (!d) return
      e.preventDefault()
      let n
      if (e.deltaMode === 1 || Math.abs(d) >= 50) { rotella.current = 0; n = Math.sign(d) }
      else {
        rotella.current += d
        n = Math.trunc(rotella.current / 40)
        if (!n) return
        rotella.current -= n * 40
      }
      // Stesso verso del Righello: la rotella in giù va avanti.
      scegliRef.current(corrente.current + n)
    }
    el.addEventListener('wheel', suRotella, { passive: false })
    return () => el.removeEventListener('wheel', suRotella)
  }, [])

  const segni = etichette(voci, pos)
  const tondo = `shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200
                 hover:text-white hover:border-white/30 transition active:scale-95 disabled:opacity-30 disabled:pointer-events-none`

  return (
    <div className="flex items-center gap-3 select-none" data-barra-misura>
      <button type="button" aria-label={`${etichetta}: meno`} className={tondo}
        disabled={indice <= 0} onClick={() => scegli(corrente.current - 1)}>
        <Minus size={17} aria-hidden="true" />
      </button>

      <div className="flex-1 min-w-0">
        <div
          ref={barra}
          role="slider"
          tabIndex={0}
          aria-label={etichetta}
          aria-valuemin={0}
          aria-valuemax={ultimo}
          aria-valuenow={indice}
          aria-valuetext={testoValore}
          onPointerDown={premi}
          onPointerMove={muovi}
          onKeyDown={tasto}
          className="group relative h-11 cursor-pointer touch-none rounded-full focus:outline-none">
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-white/[.1]" />
          <span aria-hidden="true" className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full"
            style={{ width: `${f}%`, background: colore }} />
          <span aria-hidden="true"
            className="absolute top-1/2 w-6 h-6 -ml-3 -translate-y-1/2 rounded-full bg-white transition-shadow
                       shadow-[0_4px_12px_rgba(0,0,0,.6)] group-hover:ring-8 group-focus-visible:ring-8"
            style={{ left: `${f}%`, '--tw-ring-color': `color-mix(in srgb, ${colore} 30%, transparent)`,
              boxShadow: `0 0 0 5px color-mix(in srgb, ${colore} 35%, transparent), 0 4px 12px rgba(0,0,0,.6)` }} />
        </div>
        <div aria-hidden="true" className="relative h-4 -mt-1">
          {segni.map(s => (
            <span key={s.i} className="absolute -translate-x-1/2 text-[11px] font-bold text-[#6b7080] whitespace-nowrap tabular-nums"
              style={{ left: `${s.p * 100}%` }}>{s.tacca}</span>
          ))}
        </div>
      </div>

      <button type="button" aria-label={`${etichetta}: più`} className={tondo}
        disabled={indice >= ultimo} onClick={() => scegli(corrente.current + 1)}>
        <Plus size={17} aria-hidden="true" />
      </button>
    </div>
  )
}
