// La testata dei due report sulla versione desktop (solo coach, src/useDesktop.js).
//
// Due righe, sempre alte uguali: chi si guarda e le azioni, poi il periodo e i filtri.
// Così passando dalla squadra a un atleta la lista e i riquadri sotto non si spostano.
// La freccia «indietro» del telefono qui non serve: c'è la barra in alto.

import { ChevronLeft, ChevronRight, User, Plus, SlidersHorizontal } from 'lucide-react'

const TONDO = 'w-10 h-10 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] flex items-center justify-center text-white transition hover:border-[#444] disabled:opacity-30 disabled:pointer-events-none'
const AZIONE = 'h-10 px-4 rounded-xl text-sm font-bold flex items-center gap-2'
const CONTORNO = `${AZIONE} border border-[#333] text-gray-300 hover:text-white`

function Frecce({ avanti, onPrecedente, onSuccessiva }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onPrecedente} aria-label="Settimana precedente" className={TONDO}><ChevronLeft size={18} aria-hidden="true" /></button>
      <button type="button" onClick={onSuccessiva} disabled={!avanti} aria-label="Settimana successiva" className={TONDO}><ChevronRight size={18} aria-hidden="true" /></button>
    </div>
  )
}

/** `giorni`: le date che si guardano. `strumenti`: i filtri e i bottoni a destra del periodo. */
export function TestataReportDesktop({
  titolo, foto, giorni, avanti, onPrecedente, onSuccessiva, onScheda, onCrea, onRegole,
  lungo = null, sceltaPeriodo = null, strumenti = null,
}) {
  return (
    <header className="col-span-full pt-[calc(var(--margine-alto)+1.5rem)]">
      <div className="min-h-[60px] flex items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {foto !== undefined && (
            <span className="w-14 h-14 rounded-full bg-[#2a2a2a] overflow-hidden shrink-0 flex items-center justify-center text-gray-400">
              {foto
                ? <img loading="lazy" src={foto} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0 }} />
                : <User size={22} aria-hidden="true" />}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-3xl font-black tracking-tight text-white truncate">{titolo}</h1>
            <p className="text-sm text-gray-400 mt-1">{giorni}</p>
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2 print:hidden">
          {onRegole && <button type="button" onClick={onRegole} className={CONTORNO}><SlidersHorizontal size={15} aria-hidden="true" /> Regole</button>}
          {onScheda && <button type="button" onClick={onScheda} className={CONTORNO}><User size={15} aria-hidden="true" /> Scheda atleta</button>}
          {onCrea && <button type="button" onClick={onCrea} className={`${AZIONE} bg-brand text-black hover:brightness-110`}><Plus size={16} strokeWidth={2.6} aria-hidden="true" /> Crea workout</button>}
        </div>
      </div>
      <div className="mt-4 min-h-[50px] flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:hidden">
        <div className="flex items-center gap-4">
          {sceltaPeriodo && <div className="w-[380px]">{sceltaPeriodo}</div>}
          {!lungo && <Frecce avanti={avanti} onPrecedente={onPrecedente} onSuccessiva={onSuccessiva} />}
        </div>
        {strumenti}
      </div>
    </header>
  )
}
