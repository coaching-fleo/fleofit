// ArchivioDesktop.jsx — l'archivio dei workout sulla versione desktop.
//
// I filtri in una colonna fissa a sinistra (sono gli stessi componenti del
// telefono) e i workout in una griglia di schede, raggruppati per mese.
// Dati, filtri e azioni li prepara WorkoutsArchive.jsx; qui c'è solo il disegno.
// Si carica pigra: il telefono non la scarica mai.

import { ChevronLeft } from 'lucide-react'
import { CardWorkout } from './ArchivioUI'

// ⚠️ La scheda è la STESSA del telefono, `CardWorkout` (18/12/2026). Prima qui
// c'era una copia sua, e quando la card del telefono è cambiata il desktop è
// rimasto com'era: due disegni per la stessa cosa.

export default function ArchivioDesktop({ dettaglio, onIndietro, filtri, loading, gruppi, vuoto, schede }) {
  return (
    <div className="px-10 pt-8 pb-[var(--fondo-pagina)] max-w-[1400px] desktop-largo mx-auto flex gap-8 items-start cascata">
      <aside aria-label="Filtri dell'archivio"
        className="filtri-archivio w-[300px] shrink-0 sticky top-6 max-h-[calc(100vh-48px)] overflow-y-auto pb-4">
        <div className="flex items-center gap-2">
          {onIndietro && (
            <button type="button" onClick={onIndietro} aria-label="Indietro"
              className="w-9 h-9 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] text-gray-300 flex items-center justify-center hover:text-white">
              <ChevronLeft size={17} />
            </button>
          )}
          <h1 className="text-[30px] font-black tracking-[-.03em] text-white">Archivio</h1>
        </div>
        {dettaglio && <p className="mt-1 text-sm font-semibold text-gray-400">{dettaglio}</p>}
        <div className="mt-2 flex flex-col gap-2">{filtri}</div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col gap-8">
        {loading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
            {Array.from({ length: 9 }, (_, i) => <div key={i} className="h-[104px] rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />)}
          </div>
        ) : gruppi.length === 0 ? vuoto : gruppi.map(g => (
          <section key={g.chiave} aria-label={g.etichetta}>
            <div className="flex items-baseline gap-3 mb-3">
              <h2 className="text-lg font-extrabold text-white first-letter:uppercase">{g.etichetta}</h2>
              <span className="text-sm text-gray-400">{g.workouts.length}</span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3 items-start">
              {g.workouts.map(w => <CardWorkout key={w.aw_id || w.id} {...schede(w)} compatta />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
