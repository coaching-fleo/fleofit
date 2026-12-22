// «Sta migliorando?»: un punto per corsa, metri fatti a ogni battito, passo o battito.
// Il verdetto c'è solo se la tendenza supera il rumore fra una corsa e l'altra.
import { useState } from 'react'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { Riquadro } from '../../AnalisiUI'
import { formattaPasso } from '../../../lib/corsaGarmin'
import { zonaDi } from '../../../lib/analisiCorsa'
import { metriPerBattito } from '../../../lib/confrontoCorse'
import { RUNNING } from '../../../lib/colori'

const g = (x) => format(new Date(`${x}T12:00:00`), 'd MMM', { locale: it })
const MISURE = {
  metri: ['Metri a battito', 'Quanta strada fa a ogni battito nelle corse facili. Se cresce, va più veloce con lo stesso sforzo.', (c, p, z) => (z !== null && z <= 1 ? metriPerBattito(p, c.fc_media) : null), v => v.toFixed(2).replace('.', ','), 1],
  passo: ['Passo', 'Il passo medio di ogni corsa. Più in alto è più veloce.', (c, p) => p, formattaPasso, -1],
  fc: ['Battito', 'Il battito medio di ogni corsa.', c => c.fc_media, v => Math.round(v), 1],
}
const SERVE = {
  metri: 'Per saperlo servono almeno quattro corse facili da 3 km in su, registrate con il battito.',
  passo: 'Per saperlo servono almeno quattro corse da 3 km in su.',
  fc: 'Per saperlo servono almeno quattro corse da 3 km in su, registrate con il battito.',
}

export default function Andamento({ corse, soglie, onApri }) {
  const [m, setM] = useState('metri')
  const [nome, spiega, calcola, scrivi, verso] = MISURE[m]
  const punti = corse.map(c => ({ c, t: Date.parse(`${c.giorno}T12:00:00`), v: c.distanza_m >= 3000 ? calcola(c, c.durata_s / (c.distanza_m / 1000), zonaDi(c.fc_media, soglie)) : null }))
    .filter(p => Number.isFinite(p.v) && p.v > 0).sort((a, b) => a.t - b.t)
  const scelte = (
    <div role="group" aria-label="Che cosa guardare" className="inline-flex rounded-full bg-[#111] border border-[#333] p-0.5 mb-3">
      {Object.entries(MISURE).map(([c, [t]]) => <button key={c} type="button" aria-pressed={c === m} onClick={() => setM(c)} className={`min-h-9 px-3 rounded-full text-[12px] font-bold ${c === m ? 'bg-[#2f2f31] text-white' : 'text-gray-400'}`}>{t}</button>)}
    </div>
  )
  // Le altre misure possono esserci lo stesso: la scelta resta.
  if (punti.length < 4) return <Riquadro titolo="Sta migliorando?" spiega={spiega}>{scelte}<p className="text-[14px] text-gray-300">{SERVE[m]}</p></Riquadro>
  const vs = punti.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), t0 = punti[0].t, t1 = punti.at(-1).t
  const x = t => ((t - t0) / (t1 - t0 || 1)) * 100
  const y = v => 6 + (verso > 0 ? 1 - (v - lo) / (hi - lo || 1) : (v - lo) / (hi - lo || 1)) * 88
  // La retta che passa meglio fra i punti.
  const n = punti.length, mx = punti.reduce((s, p) => s + p.t, 0) / n, mv = vs.reduce((a, b) => a + b, 0) / n
  const k = punti.reduce((s, p) => s + (p.t - mx) * (p.v - mv), 0) / (punti.reduce((s, p) => s + (p.t - mx) ** 2, 0) || 1)
  const retta = t => mv + k * (t - mx)
  // Con punti molto sparsi la retta viene fuori lo stesso, ma non dice niente: la pendenza
  // conta solo se è almeno il doppio del suo errore.
  const errore = Math.sqrt(punti.reduce((s, p) => s + (p.v - retta(p.t)) ** 2, 0) / (n - 2) / (punti.reduce((s, p) => s + (p.t - mx) ** 2, 0) || 1))
  const sicuro = Math.abs(k) > 2 * errore
  const chiaro = sicuro && Math.abs(retta(t1) / retta(t0) - 1) >= 0.02
  const su = k > 0
  const esito = !chiaro ? 'Nessun cambiamento chiaro' : m === 'metri' ? (su ? 'Sta migliorando' : 'È in calo') : m === 'passo' ? (su ? 'Più lento di prima' : 'Più veloce di prima') : su ? 'Battito più alto di prima' : 'Battito più basso di prima'
  return (
    <Riquadro titolo="Sta migliorando?" spiega={spiega}>
      <p className="text-[30px] leading-none font-black tracking-tight text-white mt-1 mb-4">{esito}</p>
      {scelte}
      <div className="flex">
        <div className="order-last relative w-9 shrink-0 text-[11px] text-gray-400 tabular-nums">{[lo, hi].map((v, i) => <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{scrivi(v)}</span>)}</div>
        <div className="relative flex-1 h-[200px] mx-1" role="group" aria-label={`${nome}, corsa per corsa: da ${scrivi(retta(t0))} a ${scrivi(retta(t1))}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true"><line x1="0" x2="100" y1={y(retta(t0))} y2={y(retta(t1))} stroke="#a1a1aa" strokeWidth="3" strokeDasharray={chiaro ? undefined : '5 6'} vectorEffect="non-scaling-stroke" /></svg>
          {punti.map(p => <button key={p.c.id} type="button" onClick={() => onApri(p.c)} aria-label={`${g(p.c.giorno)}: ${scrivi(p.v)}`} title={`${g(p.c.giorno)}: ${scrivi(p.v)}`} className="absolute w-8 h-8 -m-4 flex items-center justify-center" style={{ left: `${x(p.t)}%`, top: `${y(p.v)}%` }}><i className="w-3.5 h-3.5 rounded-full ring-[3px] ring-[#1e1e1e]" style={{ background: RUNNING }} /></button>)}
        </div>
      </div>
      <div className="flex justify-between mr-9 mt-1.5 text-[11px] text-gray-400"><span>{g(punti[0].c.giorno)}</span><span>{g(punti.at(-1).c.giorno)}</span></div>
      <p className="mt-2 text-[13px] text-gray-300">{chiaro
        ? <>Dall&apos;inizio alla fine del periodo va da <b className="text-white">{scrivi(retta(t0))}</b> a <b className="text-white">{scrivi(retta(t1))}</b>.</>
        : sicuro ? 'Dall\'inizio alla fine del periodo è rimasto quasi lo stesso.' : 'Le corse sono troppo diverse fra loro per dirlo.'} Tocca un punto per vedere la corsa.</p>
    </Riquadro>
  )
}
