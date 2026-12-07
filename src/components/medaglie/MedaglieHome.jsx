// Home dell'atleta: le medaglie CONQUISTATE, in una fila da scorrere (scelto in
// prova il 07/12/2026). Tutte le altre stanno in Profilo → Medaglie.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Scudo from './Scudo'
import { completa } from './scudoDati'
import FoglioMedaglia from './FoglioMedaglia'

export default function MedaglieHome({ medaglie }) {
  const navigate = useNavigate()
  const [aperta, setAperta] = useState(null)
  const prese = (medaglie || []).map(completa).filter(m => m.livello != null)
  if (!prese.length) return null
  return (
    <section aria-label="Le tue medaglie">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-[17px] font-extrabold text-white">Le tue medaglie</h2>
        <button type="button" onClick={() => navigate('/profile/medaglie')} className="text-[13px] font-bold text-brand">Tutte</button>
      </div>
      <div className="mt-1 -mx-4 px-4 pt-2 flex gap-2 overflow-x-auto hide-scrollbar">
        {prese.map(m => (
          <button key={m.id} type="button" onClick={() => setAperta(m)} className="shrink-0 w-[64px] flex flex-col items-center gap-1 pb-1">
            <Scudo medaglia={m} size={50} />
            <span className="text-[10.5px] font-bold text-center leading-tight text-gray-300">{m.titolo}</span>
          </button>
        ))}
      </div>
      {aperta && <FoglioMedaglia medaglia={aperta} onChiudi={() => setAperta(null)} />}
    </section>
  )
}
