// Il grafico leggibile: una scala a sinistra, una riga che dice il valore
// toccato (sempre allo stesso posto). Col mouse torna all'ultimo dato uscendo; col dito
// resta quello toccato, se no sparirebbe appena si alza.
import { useState } from 'react'
import { pieno, scalaDi } from '../../lib/riquadri/scala'

const ARANCIO = '#fb923c'
const GIALLO = '#f1c517'
const GRIGIO = '#5b5b63'
const virgola = (v) => String(v).replace('.', ',')
const ore = (minuti) => (minuti ? `${virgola(Math.round(minuti / 6) / 10)} h` : '0')

/** Le etichette che ci stanno senza toccarsi, contando dall'ultima. */
const siScrive = (i, n, massime) => (n - 1 - i) % Math.ceil(n / massime) === 0

export default function GraficoGrande({ t, altezza = 220, etichette = 8 }) {
  const [toccato, setToccato] = useState(null)
  const { punti, grafico, guarda, soglia, scrivi = String } = t
  if (!punti?.some(pieno)) return null
  const minuti = t.chiave === 'tempo'
  const { da, a, tacche } = scalaDi({ ...t, minuti })
  const n = punti.length
  const y = (v) => (v - da) / (a - da) * 100
  const x = (i) => (i + 0.5) / n * 100
  const ultimo = punti.reduce((u, p, i) => (pieno(p) ? i : u), -1)
  const scelto = toccato ?? ultimo
  const p = punti[scelto]
  const colore = (i) => (i !== scelto ? GRIGIO : toccato != null ? '#fff' : guarda ? ARANCIO : GIALLO)
  const veri = punti.map((q, i) => ({ ...q, i })).filter(q => q.valore != null)
  return (
    <figure onPointerLeave={(e) => { if (e.pointerType === 'mouse') setToccato(null) }}>
      <figcaption className="h-6 flex gap-1.5 text-[13px] font-semibold text-gray-400 whitespace-nowrap">
        <span className="min-w-0 truncate first-letter:uppercase">{p.nome}</span>
        <strong className="font-black text-white tabular-nums">{p.valore == null ? '—' : scrivi(p.valore)}{p.resto > 0 && ` su ${p.valore + p.resto}`}</strong>
      </figcaption>
      <div className="mt-4 flex">
        <div className="relative w-[44px] shrink-0 text-[12px] font-medium text-gray-400 tabular-nums" style={{ height: altezza }} aria-hidden="true">
          {tacche.map(v => <span key={v} className="absolute left-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${y(v)}%` }}>{minuti ? ore(v) : virgola(v)}</span>)}
        </div>
        <div className="relative flex-1 min-w-0" style={{ height: altezza }}>
          {tacche.map(v => <i key={v} className="absolute inset-x-0 h-px bg-white/[.08]" style={{ bottom: `${y(v)}%` }} />)}
          {grafico !== 'barre' && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
              {soglia != null && <line x1="0" x2="100" y1={100 - y(soglia)} y2={100 - y(soglia)} stroke="#a1a1aa" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
              <polyline points={veri.map(q => `${x(q.i)},${100 - y(q.valore)}`).join(' ')} fill="none" stroke="#a1a1aa" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <div className="absolute inset-0 flex">
            {punti.map((q, i) => (
              <span key={i} onPointerEnter={() => setToccato(i)} onPointerDown={() => setToccato(i)}
                className={`relative flex-1 h-full flex flex-col items-center justify-end gap-[2px] ${toccato === i ? 'bg-white/[.05]' : ''}`}>
                {grafico === 'barre' ? <>
                  {q.resto > 0 && <i className="w-[64%] max-w-[44px] rounded-t-[4px] border border-[#7a7a83]" style={{ height: `${y(q.resto)}%` }} />}
                  {q.valore > 0 && <i className="w-[64%] max-w-[44px] rounded-t-[4px]" style={{ height: `${y(q.valore)}%`, background: colore(i) }} />}
                </> : q.valore != null && (i === scelto || n <= 13) && (
                  <i className="absolute left-1/2 w-2.5 h-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-[#19191b]" style={{ bottom: `${y(q.valore)}%`, background: i === scelto ? colore(i) : '#a1a1aa' }} />
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 ml-[44px] flex text-[12px] font-medium text-gray-400" aria-hidden="true">
        {punti.map((q, i) => <span key={i} className={`flex-1 min-w-0 flex whitespace-nowrap ${n > 13 && i === n - 1 ? 'justify-end' : 'justify-center'}`}>{siScrive(i, n, etichette) ? q.breve : ''}</span>)}
      </div>
    </figure>
  )
}
