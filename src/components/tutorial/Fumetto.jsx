// Fumetto.jsx — il riquadro che spiega il passo del tutorial (spec
// 2026-12-19-tutorial-coach §1.1): titolo corto in `font-black`, una o due
// righe, il contatore della tappa in basso a destra. Lo stile è quello delle
// carte dell'app (`#1e1e1e`, `rounded-3xl`); la posizione la decide la cornice.
//
// Solo presentazione: «Avanti» c'è nei passi «guarda»; nei passi «fai» la
// guida va avanti quando la cosa è successa, e il fumetto non ha bottoni —
// tranne «Salta questa tappa» quando il tasto non si trova.

import { useId } from 'react'

export const TESTO_ASSENTE = 'Non trovo il tasto: continua tu, ti aspetto qui'

const BOTTONE = 'min-h-11 px-5 rounded-xl text-[14px] font-black transition active:scale-[.98]'

export default function Fumetto({ passo, contatore, assente, stile, onAvanti, onSaltaTappa }) {
  const idTitolo = useId()
  const guarda = passo.tipo === 'guarda'
  return (
    <div
      role="dialog"
      aria-labelledby={idTitolo}
      style={stile}
      className="fixed z-[200] bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-5 shadow-2xl shadow-black/60 modal-transition"
    >
      <h2 id={idTitolo} className="text-[17px] font-black tracking-tight text-white leading-snug">{passo.titolo}</h2>
      {assente
        ? <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-400">{TESTO_ASSENTE}</p>
        : passo.testo && <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-400 whitespace-pre-line">{passo.testo}</p>}
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex gap-2">
          {guarda && (
            <button type="button" onClick={onAvanti} className={`${BOTTONE} bg-brand text-black hover:brightness-110`}>Avanti</button>
          )}
          {assente && !guarda && (
            <button type="button" onClick={onSaltaTappa} className={`${BOTTONE} bg-[#2a2a2a] border border-[#383838] text-white hover:border-[#444]`}>Salta questa tappa</button>
          )}
        </div>
        {contatore && (
          <span className="text-[12px] font-bold text-gray-500 tabular-nums shrink-0">{contatore.n} di {contatore.di}</span>
        )}
      </div>
    </div>
  )
}
