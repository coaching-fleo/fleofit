// Le due card «di festa» della Home atleta (14/12/2026): gli auguri il giorno
// del compleanno e «Il tuo <anno>» dal 28/12 al 07/01. Solo presentazione:
// dati e chiusure li decide FestaAtleta.jsx.
// Spec: docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md
import { X, Cake, Sparkles, ChevronRight } from 'lucide-react'
import { CARD } from '../lib/stiliCard'

/** La chiave del dispositivo: l'ultimo anno per cui la card è stata chiusa con la X. */
export const chiaveAnnoVisto = (uid) => `pushfit_anno_visto_${uid}`

const numero = (n) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 })

/** «48 ore», o i minuti sotto l'ora. */
export const testoTempo = (minuti) => (minuti >= 60
  ? `${numero(Math.round(minuti / 60))} ${Math.round(minuti / 60) === 1 ? 'ora' : 'ore'}`
  : `${minuti} minuti`)

function Chiudi({ onChiudi }) {
  return (
    <button type="button" aria-label="Chiudi" onClick={(e) => { e.stopPropagation(); onChiudi() }}
      className="absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:bg-white/[.06]">
      <X size={17} />
    </button>
  )
}

export function CardCompleanno({ nome, onChiudi }) {
  return (
    <div className={`${CARD} relative overflow-hidden p-5`}>
      <Chiudi onChiudi={onChiudi} />
      <Cake size={72} aria-hidden="true" className="absolute -top-1 -right-2 text-brand opacity-10 -rotate-12" />
      <p className="text-[12px] font-bold uppercase tracking-wide text-brand">Oggi è il tuo giorno</p>
      <h2 className="mt-1 text-[22px] font-black tracking-tight text-white">
        {nome ? `Buon compleanno, ${nome}!` : 'Buon compleanno!'}
      </h2>
      <p className="mt-1 text-[14px] font-medium text-gray-400">Tanti auguri da tutto PUSHFIT. Festeggia, l'allenamento può aspettare.</p>
    </div>
  )
}

export function CardAnno({ resoconto, onApri, onChiudi }) {
  const { anno, allenamenti, minuti, km } = resoconto
  const pezzi = [`${numero(allenamenti)} allenamenti`, testoTempo(minuti)]
  if (km != null) pezzi.push(`${numero(km)} km`)
  return (
    <div role="button" tabIndex={0} onClick={onApri}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onApri() } }}
      className={`${CARD} relative overflow-hidden p-5 text-left cursor-pointer transition hover:border-brand/40 active:scale-[.99]`}>
      <Chiudi onChiudi={onChiudi} />
      <Sparkles size={72} aria-hidden="true" className="absolute -top-1 -right-2 text-brand opacity-10 -rotate-12" />
      <p className="text-[12px] font-bold uppercase tracking-wide text-brand">Il tuo anno con PUSHFIT</p>
      <h2 className="mt-1 text-[24px] font-black tracking-tight text-white">Il tuo {anno}</h2>
      <p className="mt-1 text-[14px] font-medium text-gray-400">{pezzi.join(' · ')}</p>
      <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-bold text-white">
        Guarda e condividi <ChevronRight size={16} aria-hidden="true" />
      </span>
    </div>
  )
}
