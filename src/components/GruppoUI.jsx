// GruppoUI — i pezzi comuni a gruppi e team (22/12/2026): l'etichetta che dice quale
// dei due è, la card dell'elenco e le due azioni.
import { ChevronRight, Dumbbell, Lock, Trophy, Users } from 'lucide-react'
import { CARD, META, VETRO } from '../lib/stiliCard'
import { Avatar } from './TeamUI'
import { contaGruppo } from '../lib/gruppiTeam'

export function EtichettaGruppo({ condiviso }) {
  const Icona = condiviso ? Users : Lock
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold ${
      condiviso ? 'bg-brand/10 border-brand/30 text-brand' : 'bg-white/[.05] border-white/[.1] text-gray-300'}`}>
      <Icona size={12} aria-hidden="true" />{condiviso ? 'Con invito' : 'Lo vedi solo tu'}
    </span>
  )
}

function Facce({ membri, bordo = 'ring-[#19191b]' }) {
  const oltre = membri.length - 4
  return (
    <span className="flex" aria-hidden="true">
      {membri.slice(0, 4).map((a, i) => (
        <span key={a.id} className={`rounded-full ring-[3px] ${bordo} ${i ? '-ml-2.5' : ''}`}>
          <Avatar foto={a.photo_url} nome={a.name} cognome={a.surname} dimensione={36} />
        </span>
      ))}
      {oltre > 0 && <span className={`-ml-2.5 w-9 h-9 rounded-full ring-[3px] ${bordo} bg-[#2f2f35] text-[12px] font-black text-gray-200 flex items-center justify-center`}>+{oltre}</span>}
    </span>
  )
}

export function RigaGruppo({ gruppo, onApri }) {
  return (
    <li>
      <button type="button" onClick={onApri} className={`${CARD} w-full h-full p-4 flex flex-col gap-3.5 text-left hover:border-white/20 transition active:scale-[.99]`}>
        <span className="flex items-center gap-3 w-full">
          <span className="flex-1 min-w-0">
            <span className="block text-[17px] font-black tracking-[-.02em] text-white truncate">{gruppo.nome}</span>
            <span className={`block mt-0.5 ${META}`}>{contaGruppo(gruppo)}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="text-gray-500 shrink-0" />
        </span>
        <span className="flex items-center justify-between gap-3 w-full min-h-9">
          {gruppo.membri.length ? <Facce membri={gruppo.membri} /> : <span className={META}>Nessuno ha ancora accettato</span>}
        </span>
      </button>
    </li>
  )
}

/** Le azioni: la sfida c'è solo nei team (`onSfida`). `nota` spiega perché una è spenta o chi resta fuori. */
export function AzioniGruppo({ onAssegna, onSfida, assegnaSpento, sfidaSpenta, nota }) {
  const base = 'flex-1 min-h-[52px] px-2 rounded-2xl text-[14px] sm:text-[15px] whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition active:scale-[.98] disabled:opacity-40'
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-2.5">
        <button type="button" onClick={onAssegna} disabled={assegnaSpento} className={`${base} bg-brand text-black font-black hover:brightness-110`}>
          <Dumbbell size={18} aria-hidden="true" />Assegna workout
        </button>
        {onSfida && <button type="button" onClick={onSfida} disabled={sfidaSpenta} className={`${base} ${VETRO} text-white font-bold hover:border-white/25`}>
          <Trophy size={17} aria-hidden="true" />Crea una sfida
        </button>}
      </div>
      {nota && <p className="px-1 text-[13px] font-medium leading-snug text-gray-400">{nota}</p>}
    </div>
  )
}
