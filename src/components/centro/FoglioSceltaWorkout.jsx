// FoglioSceltaWorkout.jsx — quale workout dare a una o più lezioni (piano 2,
// Task 5; spec §6.2). Dalla libreria (i miei workout e quelli del centro) o
// «Crea nuovo» col builder di oggi, che poi torna alla settimana.
// Un workout personal scelto qui il database lo COPIA per il centro
// (`centro_assegna`): l'originale resta com'è per i suoi atleti.

import { useEffect, useState } from 'react'
import { Plus, Search, ChevronRight } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { workoutDaScegliere } from '../../lib/centroDb'
import { corsia } from '../../lib/categorie'

export default function FoglioSceltaWorkout({ centroId, quante = 1, laterale = false, onScegli, onCrea, onChiudi }) {
  const [testo, setTesto] = useState('')
  const [elenco, setElenco] = useState(null)
  const [errore, setErrore] = useState(false)

  useEffect(() => {
    let vivo = true
    const t = setTimeout(() => {
      workoutDaScegliere(centroId, testo)
        .then(w => { if (vivo) { setElenco(w); setErrore(false) } })
        .catch(e => { console.warn('Workout non letti:', e); if (vivo) setErrore(true) })
    }, testo ? 250 : 0)
    return () => { vivo = false; clearTimeout(t) }
  }, [centroId, testo])

  return (
    <CorniceFoglio titolo="Scegli il workout" sottotitolo={quante === 1 ? 'Per 1 lezione' : `Per ${quante} lezioni`}
      laterale={laterale} z="z-[110]" onChiudi={onChiudi}>
      <button type="button" onClick={onCrea}
        className="w-full h-12 rounded-xl bg-brand text-black font-black flex items-center justify-center gap-2 hover:brightness-110">
        <Plus size={18} aria-hidden="true" /> Crea nuovo
      </button>
      <label className="mt-3 h-11 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] shadow-[inset_0_1px_3px_rgba(0,0,0,.6)] flex items-center gap-2.5 focus-within:border-brand transition-colors">
        <Search size={17} className="text-gray-500 shrink-0" aria-hidden="true" />
        <input type="search" value={testo} onChange={e => setTesto(e.target.value)}
          placeholder="Cerca per titolo" aria-label="Cerca per titolo"
          className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-gray-500 outline-none" />
      </label>
      {errore && <p role="alert" className="mt-3 text-sm text-red-400">Non riesco a leggere i workout.</p>}
      <ul className="mt-2 -mx-2">
        {elenco === null && !errore && <li className="px-3 py-6 text-center text-sm text-gray-500">Un attimo…</li>}
        {elenco?.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-gray-400">
            {testo.trim() ? 'Nessun workout con questo titolo.' : 'Nessun workout ancora: creane uno.'}
          </li>
        )}
        {elenco?.map(w => (
          <li key={w.id}>
            <button type="button" onClick={() => onScegli(w)}
              className="w-full px-2 py-3 rounded-2xl flex items-center gap-3 text-left transition hover:bg-white/[.04] active:scale-[.99]">
              <span className={`w-1 self-stretch rounded-full ${corsia(w.sections?.category).dot}`} aria-hidden="true" />
              <span className="flex-1 min-w-0 text-[15px] font-bold text-white truncate">{w.title}</span>
              <ChevronRight size={18} className="shrink-0 text-gray-500" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </CorniceFoglio>
  )
}
