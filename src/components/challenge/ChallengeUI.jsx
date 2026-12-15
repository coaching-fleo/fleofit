// ChallengeUI.jsx — la presentazione della sezione PUSHFIT CHALLENGE
// (spec docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md):
// il selettore a due voci, le righe della classifica, il vuoto.
// Solo disegno: letture e scelte stanno in pages/Challenge.jsx.

import { EyeOff, Medal } from 'lucide-react'
import { formatTempoChallenge } from '../../lib/challenge'
import { CARTA_RIGA_BASE, LABEL } from '../../lib/stiliCard'
import PillolaTu from '../PillolaTu'

/**
 * Toggle segmentato (CLAUDE.md §6): pozzetto scuro, indicatore che trasla.
 * `voci`: [[valore, etichetta], [valore, etichetta]]. `valore` null = nessuna
 * scelta ancora (l'indicatore non c'è).
 */
export function Selettore({ etichetta, voci, valore, onScegli, piccolo = false }) {
  const indice = voci.findIndex(([v]) => v === valore)
  return (
    <div role="radiogroup" aria-label={etichetta}
      className="relative grid grid-cols-2 bg-[#111] p-1.5 rounded-2xl border border-[#333]">
      {indice >= 0 && (
        <span aria-hidden="true"
          className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-[#2a2a2a] shadow-md
                      transition-transform duration-300 ease-out ${indice === 1 ? 'translate-x-full' : ''}`} />
      )}
      {voci.map(([v, testo]) => (
        <button key={v} type="button" role="radio" aria-checked={valore === v} onClick={() => onScegli(v)}
          className={`relative z-10 ${piccolo ? 'py-2 text-[13px]' : 'py-2.5 text-[15px]'} font-bold rounded-xl transition-colors duration-300
                      ${valore === v ? 'text-brand' : 'text-muted hover:text-gray-300'}`}>
          {testo}
        </button>
      ))}
    </div>
  )
}

/**
 * Una riga: posizione, nome (con «Ospite» e «Tu»), tempo. La propria ha il
 * bordo giallo: dichiarato qui, mai aggiunto sopra un bordo neutro
 * (CARTA_RIGA_BASE, la trappola di stiliCard.js).
 * `onNascondi` (solo admin): il tasto per far sparire quel tempo.
 */
export function RigaClassifica({ riga, onNascondi = null }) {
  return (
    <li aria-current={riga.mio ? 'true' : undefined}
      className={`${CARTA_RIGA_BASE} border flex items-center gap-3 px-4 py-3
                  ${riga.mio ? 'border-brand/50' : 'border-white/[.07]'}`}>
      <span className={`w-8 shrink-0 text-[15px] font-black tabular-nums ${riga.posizione <= 3 ? 'text-brand' : 'text-gray-400'}`}>
        {riga.posizione}
      </span>
      <span className="flex-1 min-w-0 flex items-center gap-2">
        <span className="truncate text-[15px] font-bold text-white">{riga.nome}</span>
        {riga.ospite && (
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-white/[.08] text-gray-200 border border-white/15 text-[11px] font-bold leading-none">
            Ospite
          </span>
        )}
        {riga.mio && <PillolaTu />}
      </span>
      <span className="shrink-0 text-[16px] font-black tabular-nums text-white">{formatTempoChallenge(riga.tempo_ms)}</span>
      {onNascondi && (
        <button type="button" onClick={() => onNascondi(riga)} aria-label={`Nascondi il tempo di ${riga.nome}`}
          className="shrink-0 -mr-2 w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:text-red-400 transition-colors">
          <EyeOff size={17} aria-hidden="true" />
        </button>
      )}
    </li>
  )
}

/** Un gruppo di righe col suo titolo. `dopo`: la propria riga, ripetuta in fondo. */
export function SezioneClassifica({ titolo, righe, dopo = null, onNascondi = null }) {
  return (
    <section aria-label={titolo} className="flex flex-col gap-2.5">
      <h2 className={`${LABEL} px-1`}>{titolo}</h2>
      <ol className="flex flex-col gap-2">
        {righe.map(r => <RigaClassifica key={r.chiave} riga={r} onNascondi={onNascondi} />)}
        {dopo && (
          <>
            <li aria-hidden="true" role="presentation" className="text-center text-gray-600 font-black leading-none">⋯</li>
            <RigaClassifica riga={dopo} onNascondi={onNascondi} />
          </>
        )}
      </ol>
    </section>
  )
}

export function ClassificaVuota() {
  return (
    <div className="rounded-3xl border border-dashed border-[#333] px-6 py-10 flex flex-col items-center gap-4 text-center">
      <span className="w-14 h-14 rounded-full bg-[#1e1e1e] flex items-center justify-center text-gray-500">
        <Medal size={24} aria-hidden="true" />
      </span>
      <p className="text-[14px] text-gray-400 leading-relaxed">Nessuno ancora. Sii il primo</p>
    </div>
  )
}
