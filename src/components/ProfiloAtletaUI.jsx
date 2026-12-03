// ProfiloAtletaUI.jsx — i pezzi visivi del profilo dell'atleta (`/profile`).
//
// SOLA PRESENTAZIONE, come SchedaAtletaUI: niente supabase, niente effetti.
//
// Il profilo «basic» (02/12/2026, spec docs/superpowers/specs/
// 2026-12-02-scheda-atleta-e-profilo-design.md): il committente lo vuole come
// la pagina profilo di un'app qualunque — titolo, avatar, nome, gruppi di righe.
// È la pagina delle INFORMAZIONI e dell'ACCOUNT (un domani anche
// l'abbonamento); i dati dell'atleta stanno nella Home. Niente fogli dal basso:
// ogni riga apre una pagina. Unica eccezione, «App e dispositivi connessi»
// (03/12/2026): Garmin e Apple Watch aprono i loro fogli di sempre
// (src/useDispositivi.jsx). Icone solo Lucide, monocolore.

import { ChevronRight, MessageSquareText, Pencil } from 'lucide-react'
import { SUPERFICIE } from './SchedaAtletaUI'

const iniziali = (nome = '') => nome.trim().split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase()

/** Titolo, avatar con la matita, nome e coach. */
export function TestaProfilo({ foto, nome, coach, onModifica, onErroreFoto }) {
  return (
    <header className="flex flex-col items-center text-center">
      {/* Non è un heading: il titolo della pagina è il nome, l'<h1> qui sotto. */}
      <p className="self-start px-1 text-[24px] font-black tracking-[-.03em] text-white">Profilo</p>
      <div className="relative mt-4">
        {foto ? (
          <img src={foto} alt="" onError={onErroreFoto} className="w-24 h-24 rounded-full object-cover" />
        ) : (
          <span className="w-24 h-24 rounded-full bg-brand/15 text-brand text-[32px] font-black grid place-items-center" aria-hidden="true">
            {iniziali(nome) || '·'}
          </span>
        )}
        <button type="button" onClick={onModifica} aria-label="Modifica foto e dati"
          className="absolute right-0 bottom-0.5 w-8 h-8 rounded-full bg-brand text-black grid place-items-center border-[3px] border-[#0B0B0B] hover:brightness-110 transition">
          <Pencil size={14} aria-hidden="true" />
        </button>
      </div>
      <h1 className="mt-3 text-[24px] leading-tight font-black tracking-[-.03em] text-white break-words">{nome}</h1>
      {coach && <p className="mt-1 text-[14px] font-semibold text-gray-400">{`Coach ${coach}`}</p>}
    </header>
  )
}

/** «Dal tuo coach»: la nota del coach per l'atleta. Senza nota, niente. */
export function NotaCoach({ testo }) {
  if (!testo?.trim()) return null
  return (
    <section aria-label="Dal tuo coach" className={`${SUPERFICIE} p-4`}>
      <p className="flex items-center gap-2 text-[13px] font-extrabold text-white/85">
        <MessageSquareText size={15} className="text-brand" aria-hidden="true" />Dal tuo coach
      </p>
      <p className="mt-1.5 text-[14px] leading-[1.5] text-gray-200 whitespace-pre-wrap text-pretty">{testo.trim()}</p>
    </section>
  )
}

/** Un gruppo di righe con il suo titolo. */
export function GruppoProfilo({ titolo, children }) {
  return (
    <section aria-label={titolo} className={`${SUPERFICIE} px-4 pt-4 pb-1.5`}>
      <h2 className="text-[17px] font-extrabold tracking-[-.01em] text-white">{titolo}</h2>
      <div className="mt-1 flex flex-col">{children}</div>
    </section>
  )
}

/**
 * Una riga: icona in un cerchio, titolo, freccia.
 * `dettaglio` (facoltativo) è la riga piccola sotto il titolo («Collegato · dal…»).
 * `immagine` (facoltativa) al posto di `icona`: l'icona ufficiale di un'app, a colori.
 * `presto`: la funzione non c'è ancora — niente tocco, niente freccia, la pillola «Presto».
 */
export function RigaProfilo({ icona: Icona, immagine, titolo, dettaglio, presto = false, occupato = false, onClick }) {
  return (
    <button type="button" onClick={presto ? undefined : onClick} disabled={presto || occupato}
      aria-label={dettaglio ? `${titolo}, ${dettaglio}` : presto ? `${titolo}, in arrivo` : undefined}
      className={`w-full -mx-1 px-1 py-2.5 flex items-center gap-3.5 text-left rounded-xl transition ${presto ? 'cursor-default' : 'hover:bg-white/[.04]'}`}>
      {/* `immagine`: l'icona ufficiale di un'app (Garmin Connect, Apple Health),
          a colori e senza ritocchi — niente cerchio, niente filtri (linee guida dei marchi). */}
      {immagine ? (
        <img src={immagine} alt="" aria-hidden="true" className="w-[38px] h-[38px] shrink-0 object-contain" />
      ) : (
        <span className={`w-[38px] h-[38px] shrink-0 rounded-full bg-[#232327] grid place-items-center ${presto ? 'text-gray-500' : 'text-gray-300'}`}>
          <Icona size={18} aria-hidden="true" />
        </span>
      )}
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-bold truncate ${presto ? 'text-gray-400' : 'text-white'}`}>{titolo}</span>
        {dettaglio && <span className="block text-[13px] font-semibold text-muted truncate">{dettaglio}</span>}
      </span>
      {presto ? (
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-white/[.06] border border-white/10 text-[11px] font-bold text-gray-400">Presto</span>
      ) : (
        <ChevronRight size={18} className={`shrink-0 text-muted ${occupato ? 'animate-pulse' : ''}`} aria-hidden="true" />
      )}
    </button>
  )
}
