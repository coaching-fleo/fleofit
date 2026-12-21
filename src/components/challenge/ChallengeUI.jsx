// ChallengeUI.jsx — la presentazione della sezione PUSHFIT CHALLENGE
// (spec docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md):
// il selettore a due voci, i filtri a schede, il podio e la lista della
// classifica, il vuoto.
// Solo disegno: letture e scelte stanno in pages/Challenge.jsx.

import { useLayoutEffect, useRef, useState } from 'react'
import { EyeOff, Medal, Search, X } from 'lucide-react'
import { formatTempoChallenge, siglaClassifica } from '../../lib/challenge'
import { VETRO } from '../../lib/stiliCard'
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

// ── La classifica a podio (committente, 15/12/2026) ───────────────────────
//
// Sul modello che il committente ha mandato (una «leaderboard» col podio),
// rifatto nella lingua dell'app: i primi tre su tre pedane (ordine a schermo
// 2-1-3, nel DOM 1-2-3 per chi legge con VoiceOver), ognuno col suo avatar, la
// medaglia col numero e il tempo in una pillola di vetro; dal quarto in giù una
// lista in un pannello unico, divisa da filetti. Le foto non ci sono: la
// classifica non dà l'id della persona (challenge_classifica, apposta), quindi
// l'avatar è la sigla del nome che si vede (`siglaClassifica`).
// La propria riga ha il giallo (anello sul podio, fondo nella lista) e «Tu».
// Oro = il giallo del marchio; argento e bronzo sono solo delle medaglie.

const ARGENTO = '#C9CDD3'
const BRONZO = '#CB8A5C'
const MEDAGLIA = { 1: 'var(--color-brand)', 2: ARGENTO, 3: BRONZO }
// Le pedane: alta la prima, poi la seconda, poi la terza.
const PEDANA = { 1: 'h-[112px]', 2: 'h-[84px]', 3: 'h-[64px]' }
// Ordine a schermo 2-1-3, con la colonna scritta: il primo sta SEMPRE in
// mezzo, anche se il podio ha un tempo solo (con `order` finiva a sinistra).
const ORDINE = { 1: 'col-start-2 row-start-1', 2: 'col-start-1 row-start-1', 3: 'col-start-3 row-start-1' }

function AvatarClassifica({ nome, dimensione = 40, posizione = null, mio = false }) {
  const colore = posizione ? MEDAGLIA[posizione] : null
  return (
    <span className="relative shrink-0" style={{ width: dimensione, height: dimensione }}>
      <span aria-hidden="true"
        style={{ width: dimensione, height: dimensione, fontSize: Math.max(13, Math.round(dimensione * 0.32)),
          boxShadow: colore ? `0 0 0 2px ${mio ? 'var(--color-brand)' : colore}, 0 0 0 5px #121214` : undefined }}
        className="rounded-full bg-gradient-to-b from-[#3a3a40] to-[#25252a] text-gray-100 font-black tracking-tight flex items-center justify-center">
        {siglaClassifica(nome)}
      </span>
      {posizione && (
        <span aria-hidden="true" style={{ background: colore }}
          className="absolute -top-1 -right-1.5 w-[22px] h-[22px] rounded-full flex items-center justify-center text-[11.5px] font-black text-black ring-[3px] ring-[#121214] tabular-nums">
          {posizione}
        </span>
      )}
    </span>
  )
}

function Etichette({ riga }) {
  return (
    <>
      {riga.ospite && (
        <span className="shrink-0 px-2 py-0.5 rounded-full bg-white/[.08] text-gray-200 border border-white/15 text-[11px] font-bold leading-none">
          Ospite
        </span>
      )}
      {riga.mio && <PillolaTu />}
    </>
  )
}

function TastoNascondi({ riga, onNascondi, piccolo = false }) {
  return (
    <button type="button" onClick={() => onNascondi(riga)} aria-label={`Nascondi il tempo di ${riga.nome}`}
      className={`shrink-0 rounded-full flex items-center justify-center text-gray-500 hover:text-red-400 transition-colors ${piccolo ? 'w-8 h-8' : '-mr-2 w-10 h-10'}`}>
      <EyeOff size={piccolo ? 15 : 17} aria-hidden="true" />
    </button>
  )
}

/** Uno dei primi tre: avatar, nome, tempo, pedana. */
function GradinoPodio({ riga, onNascondi }) {
  const p = riga.posizione
  return (
    <li aria-current={riga.mio ? 'true' : undefined} className={`${ORDINE[p]} min-w-0 flex flex-col items-center`}>
      <AvatarClassifica nome={riga.nome} dimensione={p === 1 ? 76 : 60} posizione={p} mio={riga.mio} />
      <span className="sr-only">{p}° posto</span>
      <span className="mt-3 max-w-full px-1 flex items-center justify-center gap-1.5 min-w-0">
        <span className="truncate text-[14px] font-bold text-white">{riga.nome}</span>
      </span>
      {(riga.ospite || riga.mio) && <span className="mt-1 flex items-center gap-1"><Etichette riga={riga} /></span>}
      <span className="mt-2 flex items-center gap-0.5">
        <span className={`px-2.5 py-1 rounded-full ${VETRO} text-[13.5px] font-black tabular-nums whitespace-nowrap ${p === 1 ? 'text-brand' : 'text-white'}`}>
          {formatTempoChallenge(riga.tempo_ms)}
        </span>
        {onNascondi && <TastoNascondi riga={riga} onNascondi={onNascondi} piccolo />}
      </span>
      {/* La pedana: la faccia di sopra più chiara, il fronte che sfuma nel
          fondo, il numero grande e tenue (come nel modello). */}
      <span aria-hidden="true" className={`mt-3 w-full ${PEDANA[p]} flex flex-col`}>
        <span className={`h-2.5 rounded-t-md ${p === 1 ? 'bg-brand/25' : 'bg-white/[.13]'}`} />
        <span className={`flex-1 flex items-start justify-center pt-1.5 bg-gradient-to-b ${
          p === 1 ? 'from-brand/[.13] to-transparent' : 'from-white/[.07] to-transparent'}`}>
          <span className={`text-[46px] leading-none font-black tabular-nums ${p === 1 ? 'text-brand/30' : 'text-white/[.12]'}`}>{p}</span>
        </span>
      </span>
    </li>
  )
}

/** Dal quarto in giù (e la propria riga in fondo): posizione, avatar, nome, tempo. */
function RigaLista({ riga, onNascondi }) {
  return (
    <li aria-current={riga.mio ? 'true' : undefined}
      className={`flex items-center gap-3 px-4 py-3 ${riga.mio ? 'bg-brand/[.07]' : ''}`}>
      <span className={`w-7 shrink-0 text-[15px] font-black tabular-nums ${riga.mio ? 'text-brand' : 'text-gray-400'}`}>
        {riga.posizione}
      </span>
      <AvatarClassifica nome={riga.nome} dimensione={40} />
      <span className="flex-1 min-w-0 flex items-center gap-2">
        <span className="truncate text-[15px] font-bold text-white">{riga.nome}</span>
        <Etichette riga={riga} />
      </span>
      <span className="shrink-0 text-[16px] font-black tabular-nums text-white">{formatTempoChallenge(riga.tempo_ms)}</span>
      {onNascondi && <TastoNascondi riga={riga} onNascondi={onNascondi} />}
    </li>
  )
}

/**
 * La classifica mentre si carica (review UX del 20/12/2026): podio e lista con
 * le stesse misure di quelli veri — avatar, nome, tempo, pedane alte 112, 84 e
 * 64, righe da 64. Prima erano tre righe da 56: arrivando i dati la pagina si
 * allungava di colpo di quasi mezzo schermo.
 */
export function ScheletroClassifica() {
  const grigio = 'bg-white/[.07] animate-pulse motion-reduce:animate-none'
  return (
    <div aria-hidden="true" data-scheletro-classifica className="flex flex-col">
      <div className="-mx-4 px-4 pt-6">
        <div className="grid grid-cols-3 items-end gap-2">
          {[2, 1, 3].map(p => (
            <div key={p} className="flex flex-col items-center">
              <span className={`rounded-full ${grigio}`} style={{ width: p === 1 ? 76 : 60, height: p === 1 ? 76 : 60 }} />
              <span className={`mt-3 h-[21px] w-16 rounded-md ${grigio}`} />
              <span className={`mt-2 h-[28px] w-20 rounded-full ${grigio}`} />
              <span className={`mt-3 w-full ${PEDANA[p]} rounded-t-md bg-gradient-to-b from-white/[.08] to-transparent`} />
            </div>
          ))}
        </div>
      </div>
      <div className="relative -mt-3 rounded-3xl bg-gradient-to-b from-[#1e1e21] to-[#18181a] border border-white/[.07] divide-y divide-white/[.06] overflow-hidden">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <span className="w-7 shrink-0" />
            <span className={`w-10 h-10 rounded-full shrink-0 ${grigio}`} />
            <span className={`flex-1 h-[18px] rounded-md ${grigio}`} />
            <span className={`w-14 h-[18px] rounded-md ${grigio}`} />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * La classifica col suo titolo: i primi tre sul podio, gli altri in lista.
 * `dopo`: la propria riga, ripetuta in fondo se non è fra quelle mostrate.
 * `onNascondi` (solo admin): il tasto per far sparire quel tempo.
 */
export function SezioneClassifica({ titolo, righe, dopo = null, onNascondi = null }) {
  const podio = righe.slice(0, 3)
  const resto = righe.slice(3)
  return (
    <section aria-label={titolo} className="flex flex-col">
      <h2 className="sr-only">{titolo}</h2>
      {/* Il bagliore dietro al podio: il giallo del marchio, appena. */}
      <div className="relative -mx-4 px-4 pt-6">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none
          bg-[radial-gradient(closest-side_at_50%_55%,rgba(241,197,23,.11),transparent)]" />
        <ol aria-label="Podio" className="relative grid grid-cols-3 items-end gap-2">
          {podio.map(r => <GradinoPodio key={r.chiave} riga={r} onNascondi={onNascondi} />)}
        </ol>
      </div>
      {(resto.length > 0 || dopo) && (
        <ol className="relative -mt-3 rounded-3xl bg-gradient-to-b from-[#1e1e21] to-[#18181a] border border-white/[.07]
          divide-y divide-white/[.06] overflow-hidden shadow-[0_-12px_30px_rgba(0,0,0,.45)]">
          {resto.map(r => <RigaLista key={r.chiave} riga={r} onNascondi={onNascondi} />)}
          {dopo && (
            <>
              <li aria-hidden="true" role="presentation" className="py-1 text-center text-gray-600 font-black leading-none">⋯</li>
              <RigaLista riga={dopo} onNascondi={onNascondi} />
            </>
          )}
        </ol>
      )}
    </section>
  )
}

/**
 * I filtri della classifica (variante A scelta dal committente, 15/12/2026):
 * «Uomini» e «Donne» come due parole grandi, l'attiva bianca con la barretta
 * gialla sotto che SCORRE dall'una all'altra; a destra l'interruttore «Solo
 * ospiti». La barretta si misura sul bottone attivo (larghezze diverse) e si
 * muove con la curva morbida di iOS; la prima misura non si anima.
 * `sesso`/`ospiti`: { valore, onScegli }; `ospiti.valore` è 'globale' o 'ospiti'.
 */
const VOCI_SESSO = [['uomo', 'Uomini'], ['donna', 'Donne']]
const CURVA_MORBIDA = 'cubic-bezier(.32,.72,0,1)'

export function FiltriClassifica({ sesso, ospiti }) {
  const bottoni = useRef({})
  const [barra, setBarra] = useState(null)

  useLayoutEffect(() => {
    const misura = () => {
      const b = bottoni.current[sesso.valore]
      if (b) setBarra((prima) => ({ x: b.offsetLeft, w: b.offsetWidth, anima: !!prima }))
    }
    misura()
    window.addEventListener('resize', misura)
    return () => window.removeEventListener('resize', misura)
  }, [sesso.valore])

  const acceso = ospiti.valore === 'ospiti'
  return (
    <div className="flex items-end justify-between gap-3 border-b border-white/[.08]">
      <div role="radiogroup" aria-label="Classifica di" className="relative flex gap-6">
        {VOCI_SESSO.map(([v, t]) => {
          const attivo = sesso.valore === v
          return (
            <button key={v} ref={(el) => { bottoni.current[v] = el }} type="button" role="radio" aria-checked={attivo}
              onClick={() => sesso.onScegli(v)}
              style={{ transitionTimingFunction: CURVA_MORBIDA }}
              className={`pb-2.5 text-[22px] font-black tracking-tight transition-[color,transform] duration-[400ms] active:scale-[.96]
                ${attivo ? 'text-white' : 'text-gray-600 hover:text-gray-400'}`}>
              {t}
            </button>
          )
        })}
        {barra && (
          <span aria-hidden="true"
            style={{ width: barra.w, transform: `translateX(${barra.x}px)`, transitionTimingFunction: CURVA_MORBIDA }}
            className={`absolute left-0 -bottom-px h-[3px] rounded-full bg-brand shadow-[0_0_12px_rgba(241,197,23,.55)]
              ${barra.anima ? 'transition-[transform,width] duration-[450ms]' : ''}`} />
        )}
      </div>
      <button type="button" role="switch" aria-checked={acceso} onClick={() => ospiti.onScegli(acceso ? 'globale' : 'ospiti')}
        className={`mb-2.5 shrink-0 flex items-center gap-2 text-[13px] font-bold transition-colors duration-300 ${acceso ? 'text-brand' : 'text-gray-400'}`}>
        Solo ospiti
        <span style={{ transitionTimingFunction: CURVA_MORBIDA }}
          className={`w-9 h-[22px] rounded-full p-0.5 transition-colors duration-[400ms] ${acceso ? 'bg-brand' : 'bg-[#333]'}`}>
          <span style={{ transitionTimingFunction: CURVA_MORBIDA }}
            className={`block w-[18px] h-[18px] rounded-full bg-white shadow transition-transform duration-[400ms] ${acceso ? 'translate-x-[14px]' : ''}`} />
        </span>
      </button>
    </div>
  )
}

/**
 * La ricerca per nome (committente, 15/12/2026): il campo, sotto i filtri,
 * si apre dalla lente in testata. La X lo svuota e lo chiude; anche Esc.
 */
export function CampoCerca({ valore, onCambia, onChiudi }) {
  return (
    <div role="search" className="relative flex items-center">
      <Search size={17} aria-hidden="true" className="absolute left-4 text-gray-500 pointer-events-none" />
      <input type="search" value={valore} autoFocus autoComplete="off" enterKeyHint="search"
        aria-label="Cerca un nome in classifica" placeholder="Cerca un nome"
        onChange={(e) => onCambia(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') onChiudi() }}
        className="w-full min-h-[46px] rounded-full bg-[#111] border border-[#333] pl-11 pr-12 text-[15px] font-semibold text-white
          placeholder:text-gray-600 focus:outline-none focus:border-brand/60 transition-colors [&::-webkit-search-cancel-button]:hidden" />
      <button type="button" onClick={onChiudi} aria-label="Chiudi la ricerca"
        className="tocco-ampio absolute right-1.5 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  )
}

/**
 * I risultati della ricerca al posto del podio: le righe trovate con la loro
 * posizione vera, nella stessa lista del quarto posto in giù.
 */
export function RisultatiRicerca({ righe, onNascondi = null }) {
  return (
    <section aria-label="Risultati della ricerca" className="flex flex-col gap-2.5">
      <p aria-live="polite" className="px-1 text-[13px] font-semibold text-gray-500">
        {righe.length === 0 ? 'Nessuno con questo nome in questa classifica' : righe.length === 1 ? '1 persona trovata' : `${righe.length} persone trovate`}
      </p>
      {righe.length > 0 && (
        <ol className="rounded-3xl bg-gradient-to-b from-[#1e1e21] to-[#18181a] border border-white/[.07] divide-y divide-white/[.06] overflow-hidden">
          {righe.map(r => <RigaLista key={r.chiave} riga={r} onNascondi={onNascondi} />)}
        </ol>
      )}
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
