// Scheda atleta, lato coach: gli scudi piccoli delle medaglie prese, solo lettura.
import Scudo from './Scudo'
import { completa } from './scudoDati'
import { GruppoProfilo } from '../ProfiloAtletaUI'

export default function RigaMedaglieCoach({ medaglie }) {
  const prese = (medaglie || []).map(completa).filter(m => m.livello != null)
  if (!prese.length) return null
  return (
    <GruppoProfilo titolo={`Medaglie · ${prese.length}`}>
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pt-1 pb-2">
        {prese.map(m => <span key={m.id} className="shrink-0"><Scudo medaglia={m} size={40} /></span>)}
      </div>
    </GruppoProfilo>
  )
}
