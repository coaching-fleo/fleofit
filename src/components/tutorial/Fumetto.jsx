// Fumetto.jsx — il riquadro «Faro» che spiega il passo del tutorial: vetro scuro
// compatto, una riga di luce gialla in cima, la punta verso il tasto, «Tocca
// qui» / «Guarda» in alto, freccia tonda gialla e barretta di avanzamento.
//
// Solo presentazione: la posizione, la punta (`freccia`) e la striscia le decide
// la cornice. «Avanti» c'è nei passi «guarda»; nei «fai» la guida va avanti
// quando la cosa è successa. Un passo con `bottoni` li mostra AL POSTO di
// «Avanti»: il primo giallo, il secondo quieto. Cosa fa ogni `azione` lo decide
// il regista (Tutorial.jsx). Con `perso` il coach si è spostato dal passo:
// «Riportami lì» o «Salta questo passo», mai un blocco senza uscita, e senza
// «Tocca qui»/«Guarda» in alto (non c'è un tasto da toccare). `testo`: il testo del
// tasto trovato (`testoPer` del passo, lo sceglie la cornice); senza, quello del passo.
// `esce`: il tasto è coperto da un foglio, il fumetto sfuma (`.modal-esce`) prima
// che la cornice lo smonti.

import { useId } from 'react'
import { ArrowRight, Eye, Hand } from 'lucide-react'

export const TITOLO_PERSO = 'Torniamo al passo.'
export const TESTO_PERSO = 'Ti sei spostato da dove eravamo.'

const BOTTONE = 'min-h-10 px-4 rounded-full text-[13.5px] font-black transition active:scale-[.97]'
const GIALLO = `${BOTTONE} bg-brand text-black hover:brightness-110`
const QUIETO = `${BOTTONE} bg-white/[.06] border border-white/10 text-white hover:bg-white/10`

const VETRO = 'bg-[#18181b]/90 backdrop-blur-xl backdrop-saturate-150 border border-white/[.09] shadow-[0_24px_60px_-12px_rgba(0,0,0,.85),0_0_0_1px_rgba(0,0,0,.4)]'

function Avanzamento({ contatore }) {
  if (!contatore) return null
  return (
    <div className="h-1 rounded-full bg-white/[.08] overflow-hidden" aria-label={`${contatore.n} di ${contatore.di}`}>
      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(contatore.n / contatore.di) * 100}%` }} />
    </div>
  )
}

/** La punta del fumetto verso il tasto: un quadratino ruotato, dello stesso vetro. */
function Punta({ freccia }) {
  if (!freccia) return null
  const su = freccia.lato === 'su'
  return (
    <span
      data-punta=""
      aria-hidden="true"
      className="absolute w-3.5 h-3.5 rotate-45 bg-[#18181b] border-white/[.09]"
      style={{
        left: freccia.x - 7,
        ...(su ? { top: -7, borderLeftWidth: 1, borderTopWidth: 1 } : { bottom: -7, borderRightWidth: 1, borderBottomWidth: 1 }),
      }}
    />
  )
}

export default function Fumetto({
  passo, contatore, perso = false, striscia = false, freccia = null, stile, testo: testoTasto, esce = false,
  onAvanti, onBottone, onRiporta, onSaltaPasso,
}) {
  const idTitolo = useId()
  const fai = passo.tipo === 'fai'
  const guarda = passo.tipo === 'guarda'
  const bottoni = Array.isArray(passo.bottoni) && passo.bottoni.length > 0 ? passo.bottoni : null
  const soloFreccia = guarda && !bottoni && !perso
  const titolo = perso ? TITOLO_PERSO : passo.titolo
  const testo = perso ? TESTO_PERSO : (testoTasto ?? passo.testo)
  return (
    <div
      data-fumetto=""
      role="dialog"
      aria-labelledby={idTitolo}
      style={stile}
      className={`fixed z-[200] rounded-[22px] ${VETRO} ${esce ? 'modal-esce' : 'modal-transition'}`}
    >
      {!striscia && <Punta freccia={freccia} />}
      <span aria-hidden="true" className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-brand/70 to-transparent" />
      <div className="px-4 pt-3.5 pb-3.5">
        {!perso && (
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[.08em] text-brand">
            {fai ? <Hand size={13} strokeWidth={2.6} /> : <Eye size={13} strokeWidth={2.6} />}
            {fai ? 'Tocca qui' : 'Guarda'}
          </div>
        )}
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={idTitolo} className="text-[16px] font-black tracking-tight text-white leading-snug">{titolo}</h2>
            {testo && <p className="mt-0.5 text-[13px] leading-snug text-gray-400 whitespace-pre-line">{testo}</p>}
          </div>
          {soloFreccia && (
            <button
              type="button"
              onClick={onAvanti}
              aria-label="Avanti"
              className="w-10 h-10 shrink-0 rounded-full bg-brand text-black flex items-center justify-center shadow-[0_0_20px_-2px_rgba(241,197,23,.55)] active:scale-[.94] transition"
            >
              <ArrowRight size={19} strokeWidth={2.6} />
            </button>
          )}
        </div>
        {perso ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onRiporta} className={GIALLO}>Riportami lì</button>
            <button type="button" onClick={onSaltaPasso} className={QUIETO}>Salta questo passo</button>
          </div>
        ) : bottoni && (
          <div className="mt-3 flex flex-wrap gap-2">
            {bottoni.map((b, i) => (
              <button key={b.azione} type="button" onClick={() => onBottone?.(b.azione)} className={i === 0 ? GIALLO : QUIETO}>{b.etichetta}</button>
            ))}
          </div>
        )}
        <div className="mt-3"><Avanzamento contatore={contatore} /></div>
      </div>
    </div>
  )
}
