// ReportUI.jsx — i pezzi comuni ai report: la testata del telefono, la scelta del
// periodo e lo stato vuoto. SOLA PRESENTAZIONE: numeri e letture stanno altrove.

import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, SlidersHorizontal, Inbox, X } from 'lucide-react'
import { VETRO, META, BOTTONE_BRAND } from '../lib/stiliCard'
import { vibraScelta } from '../lib/aptica'
import { useBottomSheet } from '../useBottomSheet'
import { intervalloLibero, testoIntervallo } from '../lib/periodoReport'

const CustomDatePicker = lazy(() => import('./CustomDatePicker'))

// ── Testata ───────────────────────────────────────────────────────────────

/** Il foglio di «Dal… al…»: due date. `onScegli` le riceve già a posto (`intervalloLibero`). */
function FoglioIntervallo({ intervallo, onScegli, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const [date, setDate] = useState({ da: intervallo?.da || '', a: intervallo?.a || '' })
  const [tagliata, setTagliata] = useState(false)

  // Il calendario lascia toccare anche i giorni che devono venire: lì non c'è
  // niente da leggere, quindi diventano oggi, e il foglio lo dice.
  const metti = (quale) => (giorno) => {
    const oggi = format(new Date(), 'yyyy-MM-dd')
    setTagliata(giorno > oggi)
    setDate(d => ({ ...d, [quale]: giorno > oggi ? oggi : giorno }))
  }
  // Le date toccate restano come sono: chi sposta il periodo indietro cambia
  // «Dal» e poi «Al», e accorciare a metà gli toglierebbe la prima scelta. Il
  // foglio dice intanto da quando partirà il report.
  const scelto = intervalloLibero(date.da, date.a)
  const accorciato = scelto && scelto.da > [date.da, date.a].sort()[0]
  const avviso = [
    tagliata && 'Il periodo arriva al massimo a oggi: ho messo la data di oggi.',
    accorciato && `Puoi vedere al massimo 52 settimane: il report parte dal ${format(parseISO(scelto.da), 'd MMMM yyyy', { locale: it })}.`,
  ].filter(Boolean).join(' ')
  const mostra = () => {
    // `chiudi` risponde true solo la prima volta: il secondo tocco, mentre il
    // foglio esce, non apre il periodo due volte.
    if (!chiudi()) return
    vibraScelta()
    onScegli({ da: scelto.da, a: scelto.a })
  }
  const campo = (quale, etichetta, altra) => (
    <div>
      <p className="mb-1.5 pl-1 text-[12.5px] font-bold text-gray-400">{etichetta}</p>
      <Suspense fallback={<div aria-hidden="true" className="h-[50px]" />}>
        <CustomDatePicker date={date[quale]} onChange={metti(quale)} meseIniziale={date[altra] || null}
          ariaLabel={`${etichetta} giorno${date[quale] ? `: ${format(parseISO(date[quale]), 'd MMMM yyyy', { locale: it })}` : ''}`} placeholder="Scegli il giorno"
          className="h-[50px] bg-[#111] border border-[#333] rounded-xl px-4 hover:border-brand text-base" />
      </Suspense>
    </div>
  )

  return createPortal(
    <div className="fixed inset-0 z-[110] flex flex-col justify-end">
      <div aria-hidden="true" onClick={chiudi} className={`absolute inset-0 bg-black/70 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label="Scegli le date"
        className={`relative bg-[#141416] border-t border-white/[.08] rounded-t-3xl
                    shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}
        style={stileFoglio}>
        <div className="touch-none" onTouchStart={maniglia.onTouchStart} onTouchMove={maniglia.onTouchMove}
          onTouchEnd={maniglia.onTouchEnd} onTouchCancel={maniglia.onTouchCancel}>
          <button type="button" aria-label="Trascina giù per chiudere" onClick={maniglia.onClick}
            className="w-full pt-3 pb-2.5 flex justify-center cursor-grab">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20" />
          </button>
          <div className="w-full max-w-md mx-auto flex items-center gap-2 px-4 pb-3">
            <div className="flex-1 min-w-0 px-1">
              <p className="text-[17px] font-extrabold tracking-[-.015em] text-white truncate">Scegli le date</p>
              <p className="mt-[2px] text-[12.5px] font-medium text-muted">Il report mostra i giorni che scegli</p>
            </div>
            <button type="button" aria-label="Chiudi" onClick={chiudi}
              className={`tocco-ampio shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200`}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="w-full max-w-md mx-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] space-y-3">
          {campo('da', 'Dal', 'a')}
          {campo('a', 'Al', 'da')}
          <p role="status" className="min-h-[18px] pl-1 text-[12.5px] font-medium text-muted">
            {avviso}
          </p>
          <div className="flex">
            <button type="button" onClick={mostra} disabled={!scelto} className={BOTTONE_BRAND}>
              Mostra il periodo
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * Lo zoom nel tempo (17/12/2026): la settimana, o le ultime 4–26 settimane coi
 * grafici che erano di Analisi. Stesso segmentato su telefono e desktop.
 *
 * Con `onIntervallo({ da, a })` (22/12/2026) c'è anche «Dal… al…», con le date
 * di `intervallo` se scelte. ⚠️ Tutto su una riga nei 343px di un telefono:
 * «sett» solo sull'ultimo numero, e le date scelte le scrive la testata qui
 * sopra, non il bottone (tagliate, o su una riga in più).
 */
export function SceltaPeriodo({ periodo, periodi, onCambia, className = '', onIntervallo = null, intervallo = null }) {
  const [foglio, setFoglio] = useState(false)
  const libero = onIntervallo ? intervallo : null
  return (
    <div role="group" aria-label="Periodo" className={`flex bg-[#111] p-1 rounded-2xl border border-[#333] ${className}`}>
      {periodi.map((p, i) => {
        const acceso = !libero && p === periodo
        const settimana = typeof p !== 'number'
        return (
          <button key={p} type="button" aria-pressed={acceso} onClick={() => { if (!acceso) { vibraScelta(); onCambia(p) } }}
            aria-label={settimana ? 'Settimana' : `Ultime ${p} settimane`}
            className={`h-10 rounded-xl text-[12px] font-bold transition-colors whitespace-nowrap
              ${settimana ? 'px-3' : 'flex-1 px-1.5'}
              ${acceso ? 'bg-[#2a2a2a] text-white' : 'text-gray-400 hover:text-white'}`}>
            {settimana ? 'Settimana' : i === periodi.length - 1 ? `${p} sett` : p}
          </button>
        )
      })}
      {onIntervallo && (
        <button type="button" aria-pressed={!!libero} onClick={() => { vibraScelta(); setFoglio(true) }}
          aria-label={libero ? `Dal… al…: ${testoIntervallo(libero)}` : undefined}
          className={`shrink-0 px-2.5 h-10 rounded-xl text-[12px] font-bold transition-colors whitespace-nowrap
            ${libero ? 'bg-[#2a2a2a] text-white' : 'text-gray-400 hover:text-white'}`}>
          Dal… al…
        </button>
      )}
      {foglio && <FoglioIntervallo intervallo={libero} onScegli={onIntervallo} onChiudi={() => setFoglio(false)} />}
    </div>
  )
}

/**
 * La testata con il navigatore di settimana, appiccicata in cima.
 *
 * ⚠️ La safe area la porta QUESTO elemento, non la pagina: un `pt` sul
 * contenitore lascerebbe scorrere il contenuto sotto la barra di stato, perché
 * l'elemento appiccicato si ferma a `top-0`. Stessa nota di `TestataAtleti`.
 *
 * ⚠️ «Successiva» si spegne sul futuro invece di sparire: un comando che
 * compare e scompare sposta l'altro di mezza riga a ogni tocco.
 *
 * `lungo`: quante settimane, al posto della settimana. `date`: il testo delle date libere («1 set – 15 ott»).
 */
export function TestataReport({ etichetta, numero, corrente, avanti, onIndietro, onPrecedente, onSuccessiva, onRegole,
  lungo = null, date = null, sceltaPeriodo = null }) {
  return (
    <>
    <div className="sticky top-0 z-30 -mx-4 px-4 pt-[calc(var(--margine-alto)+0.875rem)] pb-3
                    bg-[#0B0B0B]/85 backdrop-blur-xl border-b border-white/[.06]">
      <div className="flex items-center gap-3">
        <button onClick={onIndietro} aria-label="Torna indietro"
          className={`tocco-ampio shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white`}>
          <ChevronLeft size={19} aria-hidden="true" />
        </button>
        <h1 className="flex-1 min-w-0 text-2xl font-black tracking-[-.03em] text-white leading-none">Report</h1>
        <div className="shrink-0 flex items-center gap-1.5">
          {onRegole && (
            <button onClick={onRegole} aria-label="Regole del report"
              className={`w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white mr-1`}>
              <SlidersHorizontal size={17} aria-hidden="true" />
            </button>
          )}
          {!lungo && (<>
          <button onClick={onPrecedente} aria-label="Settimana precedente"
            className={`w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white`}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button onClick={onSuccessiva} disabled={!avanti} aria-label="Settimana successiva"
            className={`w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-white
                        disabled:opacity-30 disabled:pointer-events-none`}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          </>)}
        </div>
      </div>
      {/* ⚠️ La riga della settimana sta SOTTO e prende tutta la larghezza: in
          mezzo ai quattro bottoni tondi le restavano centoquaranta pixel, e
          «31 ago – 6 set» finiva in «31 ago – …» — cioè spariva proprio la
          data, che è l'unica cosa che dice quale settimana si sta guardando.
          Trovato guardando la pagina a 375px, non leggendo il codice. */}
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

// ── Vuoto ──

export function VuotoReport({ titolo, dettaglio }) {
  return (
    <div className="mt-4 rounded-[22px] border border-dashed border-white/[.12] p-8 flex flex-col items-center text-center gap-3">
      <span className="w-14 h-14 rounded-full bg-white/[.05] border border-white/[.09] flex items-center justify-center text-muted">
        <Inbox size={26} aria-hidden="true" />
      </span>
      <p className="text-[15px] font-extrabold text-white">{titolo}</p>
      <p className="text-[12.5px] font-medium text-muted max-w-xs leading-relaxed">{dettaglio}</p>
    </div>
  )
}
