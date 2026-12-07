// Profilo → Medaglie (/profile/medaglie): la prossima, le conquistate, quelle da sbloccare.
import { useState } from 'react'
import Scudo from './Scudo'
import { completa } from './scudoDati'
import FoglioMedaglia from './FoglioMedaglia'
import { testoAncora } from '../../lib/medaglie'
import { SUPERFICIE } from '../SchedaAtletaUI'

function Barra({ pct, alta }) {
  return (
    <span className={`block ${alta ? 'h-2 bg-black/40' : 'h-1 bg-[#2a2a2e]'} rounded-full overflow-hidden`}>
      <span className="block h-full rounded-full bg-brand" style={{ width: `${pct * 100}%` }} />
    </span>
  )
}

export default function MedagliePagina({ medaglie }) {
  const [aperta, setAperta] = useState(null)
  const tutte = medaglie.map(completa)
  const prese = tutte.filter(m => m.livello != null)
  const daSbloccare = tutte.filter(m => m.livello == null || m.prossimo != null)
  const vicina = [...tutte].filter(m => m.mancano != null).sort((a, b) => b.pct - a.pct)[0]
  const Cella = ({ m, presa }) => (
    <button type="button" onClick={() => setAperta(m)} className="flex flex-col items-center gap-1.5">
      <Scudo medaglia={m} presa={presa} size={54} />
      <span className={`text-[11px] font-bold text-center leading-tight ${presa ? 'text-white' : 'text-gray-400'}`}>{m.titolo}</span>
      {!presa && (m.mancano != null
        ? <span className="w-[58px]"><Barra pct={m.pct} />
            <span className="block mt-1 text-[10px] text-gray-500 text-center leading-tight">{testoAncora(m)}</span></span>
        : <span className="text-[10px] text-gray-500">Da conquistare</span>)}
    </button>
  )
  return (
    <>
      {vicina && (
        <button type="button" onClick={() => setAperta(vicina)}
          className="w-full rounded-2xl p-4 text-left border border-brand/30 bg-gradient-to-br from-brand/15 to-transparent">
          <span className="flex items-center gap-4">
            <Scudo medaglia={vicina} presa={false} size={64} />
            <span className="flex-1 min-w-0">
              <span className="text-[11px] uppercase tracking-wider font-black text-brand">Ci sei quasi</span>
              <span className="block mt-1 text-[19px] font-black text-white tracking-tight">{vicina.titolo} · {vicina.prossimo}</span>
              <span className="block text-[13px] text-gray-300">{testoAncora(vicina)}</span>
              <span className="mt-2.5 block"><Barra pct={vicina.pct} alta /></span>
            </span>
          </span>
        </button>
      )}
      <section aria-label="Conquistate" className={`${SUPERFICIE} p-4`}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[17px] font-extrabold text-white">Conquistate</h2>
          <span className="text-[13px] text-gray-400">{prese.length} di {tutte.length}</span>
        </div>
        {prese.length
          ? <div className="mt-3 grid grid-cols-4 gap-x-1 gap-y-4">{prese.map(m => <Cella key={m.id} m={m} presa />)}</div>
          : <p className="mt-2 text-[13px] text-gray-500">La prima arriva presto: guarda qui sotto quanto manca.</p>}
      </section>
      {daSbloccare.length > 0 && (
        <section aria-label="Da sbloccare" className={`${SUPERFICIE} p-4`}>
          <h2 className="text-[17px] font-extrabold text-white">Da sbloccare</h2>
          <p className="text-[12.5px] text-gray-500 mt-0.5">Il prossimo livello di ogni medaglia.</p>
          <div className="mt-3 grid grid-cols-4 gap-x-1 gap-y-4">{daSbloccare.map(m => <Cella key={m.id} m={m} presa={false} />)}</div>
        </section>
      )}
      {aperta && <FoglioMedaglia medaglia={aperta} onChiudi={() => setAperta(null)} />}
    </>
  )
}
