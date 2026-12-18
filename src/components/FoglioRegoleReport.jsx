import { useState } from 'react'
import { createPortal } from 'react-dom'
import { SlidersHorizontal, X, Minus, Plus } from 'lucide-react'
import {
  BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_QUIETO, CARTA_MODALE, LABEL, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA, VETRO,
} from '../lib/stiliCard'
import { LIMITI, REGOLE_PREDEFINITE, SPEGNIBILI, normalizzaRegole, uguali } from '../lib/regoleReport'
import { vibraScelta } from '../lib/aptica'
import { useScorrimentoBloccato } from '../useBottomSheet'

/**
 * «Regole del report» (spec 2026-12-16): le soglie con cui il report propone
 * cosa fare, decise dal coach. Sola presentazione, come gli altri Fogli:
 * `onSalva(regole)` → `{ errore }`; con un errore resta aperto e lo mostra.
 * ⚠️ Il tasto indietro di Android lo chiude: ha la X «Chiudi» e «Annulla».
 */

const virgola = (n) => String(Math.round(n * 100) / 100).replace('.', ',')

// Le frasi delle regole: prima, numero, dopo. Il nome serve ai bottoni −/+.
const RIGHE = [
  { chiave: 'acwrAlto', nome: 'soglia di sovraccarico', prima: 'Ti dico di scaricare quando il carico supera', dopo: 'la sua media', formato: v => `${virgola(v)}×` },
  { chiave: 'acwrBasso', nome: 'soglia di scarico', prima: 'Ti dico che puoi caricare quando il carico è sotto', dopo: 'la sua media', formato: v => `${virgola(v)}×` },
  { chiave: 'aumentoMassimo', nome: 'aumento massimo', prima: 'Ma non ti propongo mai più di', dopo: 'di volume in una settimana', formato: v => `+${v}%` },
  { chiave: 'aderenzaAlta', nome: 'aderenza per caricare', prima: '…e solo se ha seguito almeno', dopo: 'della settimana', formato: v => `${v}%` },
  { chiave: 'aderenzaBassa', nome: 'aderenza minima', prima: 'Ti dico di assegnare meno sedute sotto il', dopo: 'di sedute chiuse', formato: v => `${v}%` },
  { chiave: 'scartoRpe', nome: 'scarto RPE', prima: 'Conta uno scarto fra RPE previsto e sentito da', dopo: 'in su', formato: v => `${virgola(v)} punti` },
  { chiave: 'giorniTrascurato', nome: 'giorni per un esercizio trascurato', prima: 'Un esercizio è trascurato dopo', dopo: 'senza farlo', formato: v => `${v} giorni` },
]

const NOMI_INDICAZIONI = {
  scarica: 'Togli volume', carica: 'Puoi aggiungere volume', piuLeggero: 'Scrivilo più leggero',
  piuDuro: 'Puoi alzare l\'intensità', meno: 'Assegna meno sedute', trascurati: 'Rimetti gli esercizi trascurati',
  rpe: 'Chiedigli di segnare l\'RPE',
}

// Limiti che dipendono dall'altra regola della coppia: le soglie non si incrociano.
function limiti(chiave, r) {
  const { min, max, passo } = LIMITI[chiave]
  if (chiave === 'aderenzaBassa') return { min, max: Math.min(max, r.aderenzaAlta - 5), passo }
  if (chiave === 'aderenzaAlta') return { min: Math.max(min, r.aderenzaBassa + 5), max, passo }
  if (chiave === 'acwrBasso') return { min, max: Math.min(max, r.acwrAlto - 0.05), passo }
  if (chiave === 'acwrAlto') return { min: Math.max(min, r.acwrBasso + 0.05), max, passo }
  return { min, max, passo }
}
const arrotonda = (n) => Math.round(n * 100) / 100

function Stepper({ riga, valore, regole, onCambia }) {
  const { min, max, passo } = limiti(riga.chiave, regole)
  const cambia = (verso) => {
    const n = arrotonda(valore + verso * passo)
    if (n < min - 1e-9 || n > max + 1e-9) return
    vibraScelta()
    onCambia(n)
  }
  const BOTTONE = `w-9 h-9 rounded-full ${VETRO} flex items-center justify-center text-white disabled:opacity-25`
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button type="button" aria-label={`Diminuisci ${riga.nome}`} className={BOTTONE}
        disabled={arrotonda(valore - passo) < min - 1e-9} onClick={() => cambia(-1)}>
        <Minus size={15} aria-hidden="true" />
      </button>
      <button type="button" aria-label={`Aumenta ${riga.nome}`} className={BOTTONE}
        disabled={arrotonda(valore + passo) > max + 1e-9} onClick={() => cambia(1)}>
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  )
}

function Interruttore({ nome, acceso, onCambia }) {
  return (
    <button type="button" role="switch" aria-checked={acceso} aria-label={nome}
      onClick={() => { vibraScelta(); onCambia(!acceso) }}
      className="w-full flex items-center justify-between gap-3 py-2 text-left">
      <span className={`text-[13.5px] font-bold ${acceso ? 'text-white' : 'text-gray-500'}`}>{nome}</span>
      <span aria-hidden="true"
        className={`relative shrink-0 w-11 h-[26px] rounded-full transition-colors ${acceso ? 'bg-brand' : 'bg-[#333]'}`}>
        <span className={`absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white transition-transform ${acceso ? 'translate-x-[18px]' : ''}`} />
      </span>
    </button>
  )
}

export function FoglioRegoleReport({ regole, manca, lettura = 'ok', onSalva, onChiudi }) {
  // La pagina sotto non scorre mentre il foglio è aperto (anche su iOS).
  useScorrimentoBloccato()
  const [bozza, setBozza] = useState(() => normalizzaRegole(regole))
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState(null)

  const imposta = (chiave, v) => setBozza(b => ({ ...b, [chiave]: v }))
  const accendi = (k, acceso) => setBozza(b => ({
    ...b, spente: SPEGNIBILI.filter(x => (x === k ? !acceso : b.spente.includes(x))),
  }))

  const salva = async () => {
    if (salvando) return
    setSalvando(true)
    setErrore(null)
    const esito = await onSalva(bozza)
    if (esito?.errore) {
      setErrore(esito.errore)
      setSalvando(false)
      return
    }
    onChiudi()
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in overscroll-contain touch-none" onClick={onChiudi}>
      <div role="dialog" aria-modal="true" aria-label="Regole del report"
        className={`${CARTA_MODALE} relative max-h-[88vh] overflow-y-auto overscroll-contain touch-pan-y hide-scrollbar`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>
        <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><SlidersHorizontal size={26} aria-hidden="true" /></div>
        <h2 className={TITOLO_MODALE}>Regole del report</h2>
        <p className={TESTO_MODALE}>Decidi tu quando il report ti propone di scaricare, caricare o cambiare. Valgono per tutti i tuoi atleti, nel report e in Analisi.</p>

        <div className="flex flex-col gap-2 text-left">
          {RIGHE.map(riga => (
            <div key={riga.chiave} className="rounded-2xl bg-white/[.035] border border-white/[.06] px-3.5 py-3">
              <div className="flex items-center gap-3">
                <p className="flex-1 min-w-0 text-[13px] font-medium text-gray-300 leading-snug">
                  {riga.prima} <strong className="font-black text-white whitespace-nowrap">{riga.formato(bozza[riga.chiave])}</strong> {riga.dopo}
                </p>
                <Stepper riga={riga} valore={bozza[riga.chiave]} regole={bozza} onCambia={v => imposta(riga.chiave, v)} />
              </div>
            </div>
          ))}
        </div>

        <div className="text-left mt-1">
          <p className={LABEL}>Indicazioni accese</p>
          <div className="mt-1.5 flex flex-col divide-y divide-white/[.06]">
            {SPEGNIBILI.map(k => (
              <Interruttore key={k} nome={NOMI_INDICAZIONI[k]} acceso={!bozza.spente.includes(k)} onCambia={a => accendi(k, a)} />
            ))}
          </div>
        </div>

        <p className="text-[11.5px] text-gray-500 text-left leading-relaxed">
          La previsione mentre crei un workout usa ancora i valori iniziali.
        </p>

        <button type="button" onClick={() => { vibraScelta(); setBozza(normalizzaRegole(REGOLE_PREDEFINITE)) }}
          disabled={uguali(bozza, REGOLE_PREDEFINITE)}
          className="text-[13px] font-bold text-gray-300 underline underline-offset-4 disabled:opacity-30 disabled:no-underline">
          Ripristina i valori iniziali
        </button>

        {manca && (
          <p className="text-[13px] text-orange-300 text-left">Le regole non si possono ancora salvare: manca la tabella nel database.</p>
        )}
        {lettura === 'fallita' && !manca && (
          <p className="text-[13px] text-orange-300 text-left">
            Non sono riuscito a leggere le tue regole. Per non sovrascriverle con i valori iniziali, si salva quando la rete torna.
          </p>
        )}
        {errore && <p role="alert" className="text-[13px] text-red-400 text-left">{errore}</p>}

        <div className="flex gap-3 mt-1">
          <button type="button" onClick={onChiudi} className={BOTTONE_QUIETO}>Annulla</button>
          {!manca && lettura !== 'fallita' && (
            <button type="button" onClick={salva} disabled={salvando || lettura === 'in_corso'} className={BOTTONE_BRAND}>
              {lettura === 'in_corso' ? 'Leggo le regole…' : salvando ? 'Salvo…' : 'Salva'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
