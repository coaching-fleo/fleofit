import { createPortal } from 'react-dom'
import { X, Cast, Plus } from 'lucide-react'
import { useBottomSheet } from '../useBottomSheet'
import { MAX_TV } from '../lib/codiceTV'

// Le TV collegate a questo workout (21/12/2026): il telefono manda lo stesso
// timer a tutte, per un box con più schermi
// (docs/superpowers/specs/2026-12-21-piu-tv-in-sincronia.md).
//
// Lo apre il bottone «TV» della testata quando c'è almeno una TV (prima era la
// conferma «Scollegare la TV?»), e la pillola del timer (dal 21/12/2026 anche con una TV sola: prima
// la pillola diceva «Ricollega» e non lasciava aggiungerne). Con una TV sola
// c'è anche «Ricollegala», per la TV riaccesa con un codice nuovo. Ogni riga
// ha il suo «Scollega»: il tocco qui è voluto, quindi niente seconda domanda.
// «Aggiungi un'altra TV» apre il foglio del codice o del QR di sempre.
//
// Stesso stile di FoglioChiediTV; z-[250] perché si apre anche sopra il timer.
// La X (`aria-label="Chiudi"`) la usa il tasto indietro di Android.

export default function FoglioTVCollegate({ codici, onScollega, onAggiungi, onRicollega, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const piena = codici.length >= MAX_TV
  const titolo = codici.length > 1 ? `${codici.length} TV collegate` : 'TV collegata'

  return createPortal(
    <div className="fixed inset-0 z-[250] flex flex-col justify-end">
      <div className={`absolute inset-0 bg-black/70 ${classeVelo}`} style={stileVelo} onClick={chiudi} />
      <div role="dialog" aria-modal="true" aria-labelledby="tv-collegate-titolo"
        className={`relative bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] max-h-[85dvh] overflow-y-auto ${classeFoglio}`} style={stileFoglio}>
        <div {...maniglia} className="-mt-3 pt-3 pb-4 -mx-5 flex justify-center cursor-grab touch-none" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[#383838]" />
        </div>
        <div className="flex items-start justify-between gap-4">
          <h3 id="tv-collegate-titolo" className="text-xl font-black tracking-tight text-white flex items-center gap-2 min-w-0">
            <Cast size={22} className="text-green-400 shrink-0" aria-hidden="true" /> {titolo}
          </h3>
          <button aria-label="Chiudi" onClick={chiudi}
            className="shrink-0 w-11 h-11 -mr-1 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white">
            <X size={20} />
          </button>
        </div>
        <p className="mt-1 text-sm text-gray-400">
          {codici.length > 1 ? 'Il timer va su tutte insieme.' : 'Puoi aggiungere altre TV: il timer andrà su tutte insieme.'}
        </p>

        <ul className="mt-4 flex flex-col gap-2">
          {codici.map(codice => (
            <li key={codice} className="rounded-2xl bg-[#111111] border border-[#333] pl-4 pr-2 py-2 flex items-center justify-between gap-3">
              <span className="text-lg font-black tracking-tight text-white tabular-nums">TV {codice}</span>
              <button onClick={() => onScollega(codice)} aria-label={`Scollega la TV ${codice}`}
                className="min-h-[44px] px-4 rounded-xl bg-[#2a2a2a] text-red-400 font-bold text-sm hover:bg-[#333] active:scale-[.98] transition">
                Scollega
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <button onClick={onAggiungi} disabled={piena}
            className="w-full min-h-[56px] flex items-center justify-center gap-2.5 rounded-2xl font-bold text-[16px] transition active:scale-[.98] bg-brand text-black hover:brightness-110 disabled:opacity-40 disabled:active:scale-100">
            <Plus size={20} aria-hidden="true" /> Aggiungi un'altra TV
          </button>
          {onRicollega && codici.length === 1 && (
            <button onClick={onRicollega}
              className="mt-2 w-full min-h-[48px] rounded-2xl text-sm font-bold text-gray-300 hover:text-white transition">
              La TV mostra un codice nuovo? Ricollegala
            </button>
          )}
          {piena && <p className="mt-2 text-center text-sm text-gray-500">Puoi collegare al massimo {MAX_TV} TV.</p>}
        </div>
      </div>
    </div>,
    document.body
  )
}
