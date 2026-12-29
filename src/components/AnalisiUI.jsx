// La riga dei filtri del report (squadra e corsa) e la cornice dei riquadri
// dell'analisi della corsa. Solo presentazione.

import { Download, Printer } from 'lucide-react'
import { CORSIA } from '../lib/categorie'

/** Un gruppo di bottoni: periodo e categoria. */
function Scelta({ etichetta, voci, valore, onCambia }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-gray-500">{etichetta}</span>
      <div className="flex bg-[#111] p-1 rounded-xl border border-[#333]">
        {voci.map(v => (
          <button key={v.valore ?? 'tutte'} type="button" onClick={() => onCambia(v.valore)}
            aria-pressed={valore === v.valore}
            className={`px-3 h-8 rounded-lg text-xs font-bold transition-colors ${
              valore === v.valore ? 'bg-[#2a2a2a] text-white' : 'text-gray-400 hover:text-white'}`}>
            {v.testo}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Sopra il report: l'intervallo (vuoto sulla settimana, che sta in testata), la categoria ed Esporta / Stampa (solo desktop: chi li riceve `null` non li ha).
 * Il periodo lo sceglie la testata del Report, non questa riga.
 */
export function FiltriAnalisi({ intervallo, categorie, categoria, onCategoria, onEsporta, onStampa, onTutti }) {
  return (
    <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between print:hidden">
      {intervallo && <p className="text-[12.5px] font-bold text-gray-400">{intervallo}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {categorie?.length > 0 && <div className="max-w-full overflow-x-auto hide-scrollbar">
          <Scelta etichetta="Categoria" valore={categoria} onCambia={onCategoria}
            voci={[{ valore: null, testo: 'Tutte' }, ...categorie.map(c => ({ valore: c, testo: CORSIA[c].etichetta }))]} />
        </div>}
        {(onEsporta || onStampa || onTutti) && (
          <div className="flex gap-2">
            {onTutti && <button type="button" onClick={onTutti}
              className="h-10 px-3.5 rounded-xl border border-[#333] text-xs font-bold text-gray-300 hover:text-white">Tutti i dati</button>}
            {onEsporta && <button type="button" onClick={onEsporta}
              className="h-10 px-3.5 rounded-xl border border-[#333] text-xs font-bold text-gray-300 hover:text-white flex items-center gap-1.5">
              <Download size={14} aria-hidden="true" /> Esporta CSV
            </button>}
            {onStampa && (
              <button type="button" onClick={onStampa}
                className="h-10 px-3.5 rounded-xl border border-[#333] text-xs font-bold text-gray-300 hover:text-white flex items-center gap-1.5">
                <Printer size={14} aria-hidden="true" /> Stampa
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** Il contenitore di un grafico, con titolo, legenda e una riga di spiegazione. */
export function Riquadro({ titolo, spiega, legenda, className = '', children }) {
  return (
    <section className={`bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-4 md:p-5 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="text-base font-extrabold text-white">{titolo}</h2>
          {spiega && <p className="text-xs text-muted mt-0.5">{spiega}</p>}
        </div>
        {legenda && (
          <ul className="flex flex-wrap gap-3">
            {legenda.map(l => (
              <li key={l.nome} className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: l.colore }} aria-hidden="true" />{l.nome}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="min-w-0 overflow-x-auto hide-scrollbar">{children}</div>
    </section>
  )
}

export function ScheletroAnalisi() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="h-[104px] rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />)}
      </div>
      <div className="flex flex-col md:grid md:grid-cols-2 gap-3">
        <div className="h-[260px] rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />
        <div className="h-[260px] rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />
      </div>
    </div>
  )
}
