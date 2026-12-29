// ReportAtletaUI.jsx — testata e barra del report del singolo atleta sul telefono.
// Il corpo della pagina (cosa fare, tre colonne, sedute) sta in `components/report/`.
import { ChevronLeft, ChevronRight, User, Plus } from 'lucide-react'
import { VETRO, META } from '../lib/stiliCard'

// ── Pezzi minuti, non esportati ───────────────────────────────────────────

function Volto({ foto, dimensione = 34 }) {
  return (
    <span style={{ width: dimensione, height: dimensione }}
      className="rounded-full bg-surface2 border border-white/[.09] shrink-0 overflow-hidden
                 flex items-center justify-center text-gray-400">
      {foto
        ? <img src={foto} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0 }} />
        : <User size={16} aria-hidden="true" />}
    </span>
  )
}

// ── Testata ───────────────────────────────────────────────────────────────

export function TestataReportAtleta({
  nome, foto, etichetta, numero, corrente, avanti, onIndietro, onPrecedente, onSuccessiva,
  lungo = null, date = null, sceltaPeriodo = null,
}) {
  return (
    <>
    <div className="sticky top-0 z-30 -mx-4 px-4 pt-[calc(var(--margine-alto)+0.875rem)] pb-3
                    bg-[#0B0B0B]/85 backdrop-blur-xl border-b border-white/[.06]">
      <div className="flex items-center gap-2.5">
        <button onClick={onIndietro} aria-label="Torna al report della squadra"
          className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white`}>
          <ChevronLeft size={19} aria-hidden="true" />
        </button>
        <Volto foto={foto} />
        <h1 className="flex-1 min-w-0 text-[19px] font-black tracking-[-.03em] text-white leading-tight truncate">{nome}</h1>
        {!lungo && <div className="shrink-0 flex items-center gap-1.5">
          <button onClick={onPrecedente} aria-label="Settimana precedente"
            className={`w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white`}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button onClick={onSuccessiva} disabled={!avanti} aria-label="Settimana successiva"
            className={`w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white
                        disabled:opacity-30 disabled:pointer-events-none`}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>}
      </div>
      {/* ⚠️ Su una riga sua e a tutta larghezza, come nel report squadra: in
          mezzo ai bottoni tondi «31 ago – 6 set» finiva troncato, e spariva
          proprio la data che dice quale settimana si sta guardando. */}
      {!lungo && (
        <p className={`mt-2 ${META} truncate`}>
          Settimana {numero} · {etichetta}{corrente ? ' · in corso' : ''}
        </p>
      )}
    </div>
    {/* Scorre via: ferma in cima occupava un quarto del telefono (22/12/2026). */}
    {/* A schermo le date le scrive `FiltriAnalisi`, che in stampa non c'è: qui solo sulla carta. */}
    {lungo && <p className={`hidden print:block mt-3 ${META} truncate`}>{date || `Ultime ${lungo} settimane`}</p>}
    {sceltaPeriodo && <div className="mt-2.5">{sceltaPeriodo}</div>}
    </>
  )
}

/**
 * Le due destinazioni in cui questo report va a finire.
 *
 * ⚠️ `bottom-0` la metterebbe SOTTO la navbar, che è `fixed` a z-50: l'offset
 * viene da `--altezza-navbar` in src/index.css, come per `BarraAzioni` del
 * builder — chi cambia la forma della tab bar cambia quel numero e basta.
 */
export function BarraAtleta({ onScheda, onCrea }) {
  return (
    <div className="sticky bottom-[var(--altezza-navbar)] z-30 -mx-4 px-4 py-3 mt-3
                    bg-[#0B0B0B]/[.85] backdrop-blur-xl border-t border-white/[.07] flex items-center gap-2.5">
      <button onClick={onScheda}
        className={`shrink-0 min-h-[50px] px-4 rounded-2xl ${VETRO} text-white text-sm font-extrabold
                    flex items-center gap-2 transition active:scale-[.98]`}>
        <User size={17} aria-hidden="true" /> Scheda
      </button>
      <button onClick={onCrea}
        className="flex-1 min-h-[50px] rounded-2xl bg-brand text-black text-[16px] font-black tracking-[-.01em]
                   flex items-center justify-center gap-2 transition hover:brightness-110 active:scale-[.99]
                   shadow-[0_14px_26px_-10px_rgba(241,197,23,.5),inset_0_1px_0_rgba(255,255,255,.4)]">
        <Plus size={19} strokeWidth={2.6} aria-hidden="true" /> Crea workout
      </button>
    </div>
  )
}
