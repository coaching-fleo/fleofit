// «Regole del report» (spec 2026-12-16), versione col righello scelta dal
// committente il 18/12/2026 nella copia di prova e portata in app il 21/12/2026:
// elenco corto con la descrizione di ogni voce; il tocco apre la voce,
// spiegata, con un righello per numero. Le versioni A/B/C e il foglio a
// stepper sono state scartate («troppa roba scritta, non si capisce come
// cambiare i numeri»). Sola presentazione: `onSalva(regole)` → `{ errore }`;
// con un errore resta aperto e lo mostra.
// ⚠️ Il tasto indietro di Android lo chiude: ha la X «Chiudi».

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft, ChevronRight, TrendingDown, TrendingUp, Gauge, Minus, RotateCcw, MessageSquareText } from 'lucide-react'
import { VETRO } from '../lib/stiliCard'
import Righello from './Righello'
import { LIMITI, REGOLE_PREDEFINITE, SPEGNIBILI, normalizzaRegole, uguali } from '../lib/regoleReport'
import { vibraScelta } from '../lib/aptica'
import { useBottomSheet, useScorrimentoBloccato } from '../useBottomSheet'

const virgola = (n) => String(Math.round(n * 100) / 100).replace('.', ',')
const arrotonda = (n) => Math.round(n * 100) / 100
const FORMATO = {
  acwrAlto: v => `${virgola(v)}×`, acwrBasso: v => `${virgola(v)}×`, aumentoMassimo: v => `+${v}%`,
  aderenzaAlta: v => `${v}%`, aderenzaBassa: v => `${v}%`, scartoRpe: v => `±${virgola(v)}`,
  giorniTrascurato: v => `${v} gg`,
}

// Il passo del righello (più fitto di LIMITI) e la precisione di un numero
// scritto a mano. ⚠️ scarto_rpe nel database è numeric(2,1): un decimale solo.
const PASSO = { acwrAlto: 0.05, acwrBasso: 0.05, aumentoMassimo: 1, aderenzaAlta: 1, aderenzaBassa: 1, scartoRpe: 0.1, giorniTrascurato: 1 }
const PRECISIONE = { acwrAlto: 0.01, acwrBasso: 0.01, aumentoMassimo: 1, aderenzaAlta: 1, aderenzaBassa: 1, scartoRpe: 0.1, giorniTrascurato: 1 }
// Ogni quanto il righello scrive il numero sotto la tacca.
const ETICHETTA_OGNI = { acwrAlto: 0.1, acwrBasso: 0.1, aumentoMassimo: 5, aderenzaAlta: 10, aderenzaBassa: 10, scartoRpe: 0.5, giorniTrascurato: 7 }

function limiti(chiave, r) {
  const { min, max } = LIMITI[chiave]
  const passo = PASSO[chiave]
  const g = PRECISIONE[chiave]
  if (chiave === 'aderenzaBassa') return { min, max: Math.min(max, r.aderenzaAlta - g), passo }
  if (chiave === 'aderenzaAlta') return { min: Math.max(min, r.aderenzaBassa + g), max, passo }
  if (chiave === 'acwrBasso') return { min, max: Math.min(max, arrotonda(r.acwrAlto - g)), passo }
  if (chiave === 'acwrAlto') return { min: Math.max(min, arrotonda(r.acwrBasso + g)), max, passo }
  return { min, max, passo }
}

/** Un numero scritto a mano → valore valido, o null. Accetta «1,25», «1.25x», «80%». */
function leggiScritto(chiave, testo, r) {
  const n = Number(String(testo).replace(',', '.').replace(/[^\d.]/g, ''))
  if (!String(testo).trim() || !Number.isFinite(n)) return null
  const { min, max } = limiti(chiave, r)
  const p = PRECISIONE[chiave]
  return arrotonda(Math.min(max, Math.max(min, Math.round(n / p) * p)))
}

// Le voci: una per cosa che il report propone, con cosa fa e cosa vuol dire
// ogni numero. Il primo livello mostra solo nome, descrizione e stato.
const COLORE = { rosso: '249 115 22', verde: '34 197 94', giallo: '241 197 23', grigio: '161 161 170' }
const ore = (min) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}`
const sedute = (v) => Math.round(20 * v / 100)

// Ogni numero: cosa misura (`cosa`), cosa succede col valore scelto — un
// esempio che cambia mentre si scorre (`effetto`) — e cosa vuol dire
// alzarlo o abbassarlo (`verso`).
const CARTE = [
  { nome: 'Togli volume', icona: TrendingDown, colore: 'rosso', interruttori: ['scarica'],
    dice: 'Ti avviso quando l\'atleta sta facendo molto più del solito, prima che si sovraccarichi.',
    numeri: [{ k: 'acwrAlto', titolo: 'Quanto più del solito',
      cosa: 'Confronto il carico di questa settimana (minuti × fatica) con la sua media delle ultime quattro.',
      effetto: v => `Se di solito fa un carico di 300, ti dico di togliere volume quando supera ${Math.round(300 * v)}.`,
      verso: 'Più basso: ti avviso prima, sei più prudente. Più alto: lo lasci spingere di più.' }] },
  { nome: 'Aggiungi volume', icona: TrendingUp, colore: 'verde', interruttori: ['carica'],
    dice: 'Ti dico quando puoi dargli di più: sta facendo meno del solito e non salta le sedute.',
    numeri: [
      { k: 'acwrBasso', titolo: 'Quanto meno del solito',
        cosa: 'Te lo propongo solo se il carico è sceso sotto la sua media.',
        effetto: v => `Se di solito fa 300, te lo propongo quando resta sotto ${Math.round(300 * v)}.`,
        verso: 'Più alto: te lo propongo più spesso. Più basso: solo quando è proprio scarico.' },
      { k: 'aderenzaAlta', titolo: 'Sedute fatte, almeno',
        cosa: 'E solo se è costante: deve aver chiuso questa parte delle sedute assegnate.',
        effetto: v => `Su 20 sedute assegnate deve averne fatte almeno ${sedute(v)}.`,
        verso: 'Più alto: aggiungi solo a chi non ne salta quasi nessuna.' },
      { k: 'aumentoMassimo', titolo: 'Di quanto aumentare, al massimo',
        cosa: 'Quanto volume in più ti suggerisco per la settimana dopo.',
        effetto: v => `Se questa settimana fa 4h00, la prossima ti suggerisco al massimo ${ore(240 * (1 + v / 100))}.`,
        verso: 'Più basso: progressione più graduale. Più alto: sale più in fretta.' }] },
  { nome: 'Intensità', icona: Gauge, colore: 'giallo', interruttori: ['piuLeggero', 'piuDuro'],
    dice: 'Confronto la fatica che l\'atleta segna (RPE) con quella che avevi previsto tu.',
    numeri: [{ k: 'scartoRpe', titolo: 'Differenza di fatica',
      cosa: 'Di quanti punti l\'RPE segnato deve allontanarsi da quello previsto.',
      effetto: v => `Se avevi previsto RPE 6: «più leggero» quando segna ${virgola(6 + v)} o più, «più duro» quando segna ${virgola(6 - v)} o meno.`,
      verso: 'Più basso: ti avviso anche per piccole differenze. Più alto: solo quando sbagli di molto.' }] },
  { nome: 'Meno sedute', icona: Minus, colore: 'giallo', interruttori: ['meno'],
    dice: 'Se l\'atleta salta troppe sedute, ti propongo di assegnargliene meno ma farle tutte.',
    numeri: [{ k: 'aderenzaBassa', titolo: 'Sedute fatte, sotto',
      cosa: 'La parte di sedute chiuse sotto cui te lo propongo.',
      effetto: v => `Su 20 sedute assegnate, se ne fa meno di ${sedute(v)} ti propongo di assegnarne meno.`,
      verso: 'Più alto: te lo propongo prima. Più basso: solo a chi ne salta tante.' }] },
  { nome: 'Esercizi trascurati', icona: RotateCcw, colore: 'grigio', interruttori: ['trascurati'],
    dice: 'Ti ricordo gli esercizi che l\'atleta faceva e che da un po\' non trovi più nelle sue sedute.',
    numeri: [{ k: 'giorniTrascurato', titolo: 'Fermo da',
      cosa: 'Dopo quanto tempo senza farlo un esercizio conta come trascurato.',
      effetto: v => `Un esercizio che non fa da ${v} giorni${v % 7 === 0 ? ` (${v / 7} ${v === 7 ? 'settimana' : 'settimane'})` : ''} te lo ricordo.`,
      verso: 'Più basso: te li ricordo prima. Più alto: solo quelli fermi da tanto.' }] },
  { nome: 'Chiedi l\'RPE', icona: MessageSquareText, colore: 'grigio', interruttori: ['rpe'],
    dice: 'Ti avviso se l\'atleta non segna la fatica (RPE) su metà delle sedute.',
    numeri: [] },
]
const NOME_INTERRUTTORE = { piuLeggero: 'Più leggero', piuDuro: 'Più duro' }

function Interruttore({ nome, acceso, onCambia }) {
  return (
    <button type="button" role="switch" aria-checked={acceso} aria-label={nome} onClick={() => onCambia(!acceso)}
      className={`relative shrink-0 w-[42px] h-[25px] rounded-full transition-colors ${acceso ? 'bg-brand' : 'bg-white/[.12]'}`}>
      <span className={`absolute top-[2.5px] left-[2.5px] w-5 h-5 rounded-full bg-white shadow transition-transform ${acceso ? 'translate-x-[17px]' : ''}`} />
    </button>
  )
}

/**
 * Le tacche del righello per una soglia, dentro i suoi limiti.
 * ⚠️ Lo stesso array finché i limiti non cambiano: il Righello, quando riceve
 * voci NUOVE, si riposiziona da solo — e con un array nuovo a ogni render
 * (cioè a ogni tacca) combatteva il dito mentre scorreva.
 */
const cacheVoci = new Map()
function vociDi(chiave, bozza) {
  const { min, max, passo } = limiti(chiave, bozza)
  const id = `${chiave}|${min}|${max}|${passo}`
  if (cacheVoci.has(id)) return cacheVoci.get(id)
  const voci = []
  for (let v = min, n = 0; v <= max + 1e-9; v = arrotonda(min + ++n * passo)) {
    const ogni = ETICHETTA_OGNI[chiave]
    const tonda = Math.abs(v / ogni - Math.round(v / ogni)) < 1e-6
    voci.push({ valore: v, etichetta: FORMATO[chiave](v), tacca: tonda ? FORMATO[chiave](v) : null })
  }
  cacheVoci.set(id, voci)
  return voci
}

const accesaDi = (carta, bozza) => carta.interruttori.some(k => !bozza.spente.includes(k))

function IconaVoce({ carta, accesa, grande = false }) {
  const I = carta.icona
  const rgb = COLORE[carta.colore]
  return (
    <span aria-hidden="true" className={`${grande ? 'w-12 h-12' : 'w-10 h-10'} rounded-full flex items-center justify-center shrink-0`}
      style={{ background: accesa ? `rgb(${rgb} / .16)` : 'rgba(255,255,255,.05)', color: accesa ? `rgb(${rgb})` : '#52525b' }}>
      <I size={grande ? 22 : 18} strokeWidth={2.4} />
    </span>
  )
}

/** Primo livello: solo nome, cosa fa e se è accesa. */
function RigaElenco({ carta, bozza, onApri }) {
  const accesa = accesaDi(carta, bozza)
  return (
    <button type="button" onClick={onApri}
      className="w-full flex items-center gap-3 py-3.5 border-b border-white/[.06] last:border-0 text-left active:opacity-70">
      <IconaVoce carta={carta} accesa={accesa} />
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-extrabold tracking-[-.01em] ${accesa ? 'text-white' : 'text-gray-500'}`}>{carta.nome}</span>
        <span className="block text-[12.5px] text-muted leading-snug mt-0.5">{accesa ? carta.dice : 'Spenta'}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="text-gray-600 shrink-0" />
    </button>
  )
}

/** Secondo livello: una voce sola, spiegata, con un righello per numero. */
/** Il valore grande: si tocca e si scrive, su telefono e su computer. */
function ValoreScrivibile({ chiave, bozza, titolo, onCambia }) {
  const [testo, setTesto] = useState(null)
  const fine = () => {
    const n = leggiScritto(chiave, testo, bozza)
    if (n != null) { vibraScelta(); onCambia(n) }
    setTesto(null)
  }
  if (testo == null) {
    return (
      <button type="button" aria-label={`Scrivi ${titolo}`} onClick={() => setTesto(String(bozza[chiave]).replace('.', ','))}
        className="text-[24px] font-black text-brand tabular-nums tracking-[-.02em] border-b-2 border-dashed border-brand/40 leading-tight">
        {FORMATO[chiave](bozza[chiave])}
      </button>
    )
  }
  const decimali = PRECISIONE[chiave] < 1
  return (
    <input autoFocus value={testo} aria-label={titolo} inputMode={decimali ? 'decimal' : 'numeric'} enterKeyHint="done"
      onFocus={e => e.target.select()} onChange={e => setTesto(e.target.value)} onBlur={fine}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setTesto(null) } }}
      className="w-[96px] text-right text-[24px] font-black text-brand tabular-nums bg-white/[.06] border border-brand/60 rounded-xl px-2 py-0.5 outline-none" />
  )
}

function Dettaglio({ carta, bozza, setBozza }) {
  const accesa = accesaDi(carta, bozza)
  const accendi = (k, si) => { vibraScelta(); setBozza(b => ({ ...b, spente: SPEGNIBILI.filter(x => (x === k ? !si : b.spente.includes(x))) })) }
  return (
    <div className="pb-2">
      <div className="flex items-center gap-3">
        <IconaVoce carta={carta} accesa={accesa} grande />
        <p className="flex-1 text-[15px] text-gray-300 leading-snug">{carta.dice}</p>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        {carta.interruttori.map(k => {
          const on = !bozza.spente.includes(k)
          const nome = NOME_INTERRUTTORE[k] ? `Proponi «${NOME_INTERRUTTORE[k]}»` : 'Proponila nel report'
          return (
            <div key={k} className="flex items-center justify-between rounded-2xl bg-white/[.05] border border-white/[.08] px-4 py-3">
              <span className="text-[14.5px] font-bold text-white">{nome}</span>
              <Interruttore nome={nome} acceso={on} onCambia={(si) => accendi(k, si)} />
            </div>
          )
        })}
      </div>
      {accesa && carta.numeri.map(({ k, titolo, cosa, effetto, verso }) => {
        const voci = vociDi(k, bozza)
        const indice = voci.reduce((m, v, i) => (Math.abs(v.valore - bozza[k]) < Math.abs(voci[m].valore - bozza[k]) ? i : m), 0)
        return (
          <div key={k} className="mt-6">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-extrabold text-white">{titolo}</span>
              <ValoreScrivibile chiave={k} bozza={bozza} titolo={titolo} onCambia={(n) => setBozza(b => ({ ...b, [k]: n }))} />
            </div>
            <p className="text-[12.5px] text-muted leading-snug mt-1">{cosa}</p>
            <Righello voci={voci} indice={indice} etichetta={titolo} testoValore={FORMATO[k](bozza[k])}
              onScelta={(i) => setBozza(b => ({ ...b, [k]: voci[i].valore }))} />
            <p aria-live="polite" className="mt-2 rounded-2xl bg-brand/[.08] border border-brand/20 px-3.5 py-2.5 text-[13.5px] text-white leading-snug">
              {effetto(bozza[k])}
            </p>
            <p className="mt-1.5 px-1 text-[12px] text-muted leading-snug">{verso}</p>
          </div>
        )
      })}
    </div>
  )
}

export function FoglioRegoleReport({ regole, manca, lettura = 'ok', onSalva, onChiudi }) {
  useScorrimentoBloccato()
  const [bozza, setBozza] = useState(() => normalizzaRegole(regole))
  const [aperta, setAperta] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState(null)
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const carta = CARTE.find(c => c.nome === aperta)
  // Col mouse il foglio si trascina come col dito: useBottomSheet ascolta solo
  // il tocco, quindi qui il mouse si traduce nei suoi stessi gesti.
  const trascinaColMouse = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button[aria-label="Chiudi"], button[aria-label="Indietro"]')) return
    const tocco = (ev) => ({ touches: [{ clientY: ev.clientY }] })
    let mosso = false
    maniglia.onTouchStart(tocco(e))
    const muovi = (ev) => { mosso = true; maniglia.onTouchMove(tocco(ev)) }
    const fine = () => {
      window.removeEventListener('pointermove', muovi); window.removeEventListener('pointerup', fine)
      maniglia.onTouchEnd()
      // Dopo un trascinamento il clic sulla maniglia non deve chiudere.
      if (mosso) {
        const ferma = (ev) => ev.stopPropagation()
        window.addEventListener('click', ferma, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', ferma, { capture: true }), 0)
      }
    }
    window.addEventListener('pointermove', muovi); window.addEventListener('pointerup', fine)
  }
  const iniziali = uguali(bozza, REGOLE_PREDEFINITE)
  const salva = async () => {
    if (salvando) return
    setSalvando(true)
    setErrore(null)
    const esito = await onSalva(bozza)
    setSalvando(false)
    if (esito?.errore) { setErrore(esito.errore); return }
    chiudi()
  }

  return createPortal(
    <div className="fixed inset-0 z-[110] flex flex-col justify-end">
      <div aria-hidden="true" onClick={chiudi} className={`absolute inset-0 bg-black/70 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label="Regole del report"
        className={`relative bg-[#141416] border-t border-white/[.08] rounded-t-3xl h-[min(86vh,760px)] flex flex-col
                    shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}
        style={stileFoglio}>
        {/* Tutta la testata trascina il foglio giù, non solo la maniglia. */}
        <div className="touch-none" onTouchStart={maniglia.onTouchStart} onTouchMove={maniglia.onTouchMove}
          onTouchEnd={maniglia.onTouchEnd} onTouchCancel={maniglia.onTouchCancel} onPointerDown={trascinaColMouse}>
        <button type="button" aria-label="Trascina giù per chiudere" onClick={maniglia.onClick}
          className="w-full pt-3 pb-2.5 flex justify-center cursor-grab">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20" />
        </button>
        <div className="flex items-center gap-2 px-4 pb-2">
          {carta && (
            <button type="button" aria-label="Indietro" onClick={() => setAperta(null)}
              className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200`}>
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
          )}
          <div className="flex-1 min-w-0 px-1">
            <p className="text-[17px] font-extrabold tracking-[-.015em] text-white truncate">{carta ? carta.nome : 'Regole del report'}</p>
            {!carta && <p className="mt-[2px] text-[12.5px] font-medium text-muted">Cosa ti propone il report, e quando</p>}
          </div>
          <button type="button" aria-label="Chiudi" onClick={chiudi}
            className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        </div>

        <div key={aperta || 'elenco'} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar px-4 modal-transition">
          {carta
            ? <Dettaglio carta={carta} bozza={bozza} setBozza={setBozza} />
            : CARTE.map(c => <RigaElenco key={c.nome} carta={c} bozza={bozza} onApri={() => { vibraScelta(); setAperta(c.nome) }} />)}
          {!carta && !iniziali && (
            <button type="button" onClick={() => { vibraScelta(); setBozza(normalizzaRegole(REGOLE_PREDEFINITE)) }}
              className="w-full py-3 text-[12.5px] font-bold text-muted">
              Torna ai valori iniziali
            </button>
          )}
          {!carta && (
            <p className="pb-3 text-[11.5px] text-gray-500 leading-relaxed">
              Valgono per tutti i tuoi atleti, nel report e in Analisi. La previsione mentre crei un workout usa ancora i valori iniziali.
            </p>
          )}
        </div>

        <div className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {!carta && manca && (
            <p className="mb-2 text-[13px] text-orange-300">Le regole non si possono ancora salvare: manca la tabella nel database.</p>
          )}
          {!carta && lettura === 'fallita' && !manca && (
            <p className="mb-2 text-[13px] text-orange-300">
              Non sono riuscito a leggere le tue regole. Per non sovrascriverle con i valori iniziali, si salva quando la rete torna.
            </p>
          )}
          {!carta && errore && <p role="alert" className="mb-2 text-[13px] text-red-400">{errore}</p>}
          {carta ? (
            <button type="button" onClick={() => setAperta(null)}
              className={`w-full min-h-[52px] rounded-2xl ${VETRO} text-white text-[16px] font-bold active:scale-[.99] transition`}>
              Fatto
            </button>
          ) : (manca || lettura === 'fallita') ? (
            <button type="button" onClick={chiudi}
              className={`w-full min-h-[52px] rounded-2xl ${VETRO} text-white text-[16px] font-bold active:scale-[.99] transition`}>
              Chiudi
            </button>
          ) : (
            <button type="button" disabled={salvando || lettura === 'in_corso'} onClick={salva}
              className="w-full min-h-[52px] rounded-2xl bg-brand text-black text-[16.5px] font-black hover:brightness-110 active:scale-[.99] transition disabled:opacity-50
                         shadow-[0_14px_26px_-10px_rgba(241,197,23,.5),inset_0_1px_0_rgba(255,255,255,.4)]">
              {lettura === 'in_corso' ? 'Leggo le regole…' : salvando ? 'Salvo…' : 'Salva'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
