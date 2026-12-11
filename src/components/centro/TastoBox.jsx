// TastoBox.jsx — su computer, in cima alla Home coach di chi è COACH in un box
// (non titolare): un tasto grande che porta alla pagina del box (10/12/2026,
// decisione del committente). Il titolare invece ha il box come Home.

import { Building2, ArrowRight } from 'lucide-react'

export default function TastoBox({ centro, onApri }) {
  return (
    <button type="button" onClick={onApri} aria-label={`Apri il box ${centro.nome}`}
      className="group flex-1 min-w-[320px] rounded-[22px] p-5 flex items-center gap-4 text-left
        bg-gradient-to-br from-brand/[.14] via-[#1c1c1f] to-[#171719] border border-brand/30
        hover:border-brand/60 active:scale-[.995] transition">
      <span className="w-12 h-12 rounded-2xl bg-brand text-black flex items-center justify-center shrink-0">
        <Building2 size={22} aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[12px] font-bold uppercase tracking-[.1em] text-brand">Il tuo box</span>
        <span className="block text-[22px] font-black tracking-tight text-white truncate">{centro.nome}</span>
        <span className="block text-[13px] text-gray-400">Lezioni di oggi, settimana da programmare, iscritti</span>
      </span>
      <span className="h-10 px-4 rounded-full bg-brand text-black text-[13px] font-black inline-flex items-center gap-1.5 shrink-0 group-hover:brightness-110">
        Apri il box <ArrowRight size={16} aria-hidden="true" />
      </span>
    </button>
  )
}
