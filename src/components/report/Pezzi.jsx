import { lazy, Suspense, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { leggiDettagliCorsa } from '../../lib/attivitaGarmin'
import { CARD } from '../../lib/stiliCard'
import CorniceFoglio from '../CorniceFoglio'
import Grafico, { Volto } from './Grafici'
import { ValoreDurata } from '../ValoreDurata'

// Pigro: lo storico serve solo a chi apre «Chili».
const StoricoEsercizio = lazy(() => import('../StoricoEsercizio'))

// Grafici e tabelle della corsa: solo a chi li apre (CLAUDE.md §2).
const DettagliCorsa = lazy(() => import('../corsa/DettagliCorsa'))

const ATTIVITA_IN_VISTA = 10
export const CARTA = `${CARD} text-left min-w-0`
export const TOCCO = `${CARTA} transition active:scale-[.985] hover:border-white/20`

export const Valore = ({ t, misura = 'text-[34px]', parola = 'text-[25px]' }) => (
  <span className="flex items-baseline gap-1.5 min-w-0">
    <span className={`${/^[≈\d]/.test(t.valore) ? misura : parola} font-black leading-none tracking-[-.03em] text-white tabular-nums whitespace-nowrap`}><ValoreDurata valore={t.valore} unita="text-[13px] font-bold tracking-normal text-gray-400" /></span>
    {t.unita && <span className="text-[13px] font-bold text-gray-400 truncate">{t.unita}</span>}
  </span>
)
export const Frase = ({ t, className = '' }) => (
  <span className={`block text-[13px] font-semibold leading-snug ${t.guarda ? 'text-orange-400' : 'text-gray-400'} ${className}`}>{t.frase}</span>
)

const STATO = { completato: ['Fatto', 'text-gray-400'], saltato: ['Saltato', 'text-orange-400'], 'in programma': ['Da fare', 'text-gray-400'] }
const comeE = (s) => [
  s.dichiarato != null ? `Sforzo ${s.dichiarato}${s.atteso != null ? `, previsto ${s.atteso}` : ''}` : s.stato === 'completato' ? 'Sforzo non segnato' : null,
  s.haVocale ? 'nota vocale' : null,
].filter(Boolean).join(', ')

/** Una seduta del diario: si tocca e si apre il suo workout. */
export function RigaSeduta({ s, onSeduta }) {
  const [parola, colore] = STATO[s.stato]
  const dettaglio = comeE(s)
  return (
    <li className="border-t border-white/[.07]">
      <button type="button" onClick={() => onSeduta(s)} aria-label={`${s.giorno}, ${s.titolo}: ${parola}`} className="w-full min-h-[56px] py-2.5 flex items-start gap-3 text-left">
        <span className="w-[52px] shrink-0 pt-px text-[13px] font-semibold text-gray-400 first-letter:uppercase">{s.giorno}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14px] font-bold leading-snug text-white">{s.titolo}</span>
          {dettaglio && <span className="block mt-0.5 text-[13px] font-medium leading-snug text-gray-400">{dettaglio}</span>}
          {s.testo && <span className="block mt-1 text-[13px] font-medium leading-snug text-gray-300">«{s.testo}»</span>}
        </span>
        <span className={`shrink-0 pt-px text-[13px] font-bold ${colore}`}>{parola}</span>
      </button>
    </li>
  )
}

const VoceValore = ({ nome, children }) => (
  <li className="min-h-11 py-2 flex items-center justify-between gap-3 border-t border-white/[.07] text-[14px]">
    <span className="font-semibold text-gray-300 first-letter:uppercase">{nome}</span>
    <span className="shrink-0 font-black text-white tabular-nums">{children}</span>
  </li>
)

/** Un atleta e il perché: si tocca e si apre il suo report. */
export const RigaPersona = ({ p, onPersona }) => (
  <li className="border-t border-white/[.07]">
    <button type="button" onClick={() => onPersona(p)} className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left">
      <Volto foto={p.foto} />
      <span className="flex-1 min-w-0">
        <span className="block text-[14px] font-bold leading-snug text-white">{p.nome}</span>
        <span className="block mt-0.5 text-[13px] font-medium leading-snug text-gray-400">{p.motivo}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
    </button>
  </li>
)

const leggiDettagli = (a) => leggiDettagliCorsa(supabase, a)

/** «Grafico, giri e parziali» di una corsa, anche fuori programma. */
function GraficoCorsaVoce({ attivita }) {
  const [aperto, setAperto] = useState(false)
  return (
    <>
      <button type="button" aria-expanded={aperto} onClick={() => setAperto(x => !x)}
        className="mb-3 w-full min-h-11 rounded-xl bg-white/[.09] text-[14px] font-bold text-white hover:bg-white/[.13]">
        {aperto ? 'Nascondi grafico, giri e parziali' : 'Grafico, giri e parziali'}
      </button>
      {aperto && <div className="mb-4 flex flex-col gap-4">
        <Suspense fallback={<div aria-hidden="true" className="h-24 rounded-xl bg-white/[.05] animate-pulse" />}>
          <DettagliCorsa attivita={attivita} leggiDettagli={leggiDettagli} senzaNumeri />
        </Suspense>
      </div>}
    </>
  )
}

/** Le attività dell'orologio, coi numeri di ognuna. Quelle di un workout lo aprono. */
function Attivita({ voci, onSeduta }) {
  const [tutte, setTutte] = useState(false)
  const viste = tutte ? voci : voci.slice(0, ATTIVITA_IN_VISTA)
  return (
    <>
      <h3 className="mt-6 mb-2 text-[15px] font-black text-white">Dall’orologio, una per una</h3>
      <ul>{viste.map(v => {
        const corpo = <>
          <span className="w-[52px] shrink-0 pt-px text-[13px] font-semibold text-gray-400 first-letter:uppercase">{v.giorno}</span>
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-bold leading-snug text-white">{v.titolo}</span>
            {v.nota && <span className="block mt-0.5 text-[13px] font-semibold text-gray-300">{v.nota}</span>}
            <span className="block mt-0.5 text-[13px] font-medium leading-snug text-gray-400 tabular-nums">{v.numeri}</span>
          </span>
        </>
        const forma = 'w-full min-h-[56px] py-2.5 flex items-start gap-3 text-left'
        return <li key={v.chiave} className="border-t border-white/[.07]">{v.workoutId ? <button type="button" onClick={() => onSeduta(v)} className={forma}>{corpo}</button> : <div className={forma}>{corpo}</div>}{v.corsa && <GraficoCorsaVoce attivita={v.corsa} />}</li>
      })}</ul>
      {viste.length < voci.length && <button type="button" onClick={() => setTutte(true)} className="mt-3 w-full min-h-11 rounded-xl bg-white/[.09] text-[14px] font-bold text-white hover:bg-white/[.13]">Vedi tutte ({voci.length})</button>}
    </>
  )
}

/** Il dettaglio: lo stesso dato, grande, con ogni valore scritto. */
export function Dettaglio({ t, periodo, azione, onSeduta, onPersona, onChiudi }) {
  const scrivi = t.scrivi || String
  const voci = (t.punti || []).filter(p => p.valore != null && (t.grafico !== 'barre' || p.valore > 0 || p.resto > 0))
  if (t.grafico === 'sedute') return (
    <CorniceFoglio titolo={t.titolo} sottotitolo={periodo} onChiudi={onChiudi}>
      <ul>{t.sedute.map(s => <RigaSeduta key={s.id} s={s} onSeduta={onSeduta} />)}</ul>
    </CorniceFoglio>
  )
  return (
    <CorniceFoglio titolo={t.titolo} sottotitolo={periodo} onChiudi={onChiudi}>
      <Valore t={t} misura="text-[44px]" /><Frase t={t} className="mt-2" />
      {t.grafico !== 'volti' && <div className="mt-5"><Grafico t={t} altezza={150} etichette colonne="grid-cols-1" /></div>}
      {azione && <button type="button" onClick={azione.vai} className="mt-5 w-full min-h-12 rounded-xl bg-white/[.09] text-[15px] font-bold text-white hover:bg-white/[.13]">{azione.testo}</button>}
      <p className="mt-4 text-[13px] font-medium leading-snug text-gray-400">{t.spiega}{t.fonte && ` Dati da ${t.fonte}.`}</p>
      {voci.length > 0 && (
        <ul className="mt-4">{[...voci].reverse().map((p, i) => (
          <VoceValore key={i} nome={p.nome}>{scrivi(p.valore)}{p.resto > 0 && <span className="font-semibold text-gray-400"> su {p.valore + p.resto}</span>}</VoceValore>))}</ul>
      )}
      {t.persone?.length > 0 && <ul aria-label="Atleti" className="mt-4">{t.persone.map(p => <RigaPersona key={p.id} p={p} onPersona={onPersona} />)}</ul>}
      {t.altri?.length > 0 && <>
        <h3 className="mt-6 mb-2 text-[15px] font-black text-white">Gli altri esercizi, ultima volta</h3>
        <ul>{t.altri.map(e => <VoceValore key={e.nome} nome={e.nome}>{e.valore}</VoceValore>)}</ul>
      </>}
      {t.attivita?.length > 0 && <Attivita voci={t.attivita} onSeduta={onSeduta} />}
      {t.storico && <>
        <h3 className="mt-6 mb-3 text-[15px] font-black text-white">Storico di un esercizio</h3>
        <Suspense fallback={<div aria-hidden="true" className="h-40 rounded-xl bg-white/[.05] animate-pulse" />}><StoricoEsercizio {...t.storico} /></Suspense>
      </>}
    </CorniceFoglio>
  )
}
