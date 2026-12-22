// Il foglio «Con chi lo confronti?» del Report della corsa (spec
// 2026-12-21-analisi-corsa-design, «Confronti»). Sola presentazione: chi lo apre
// passa solo atleti che hanno corse nel periodo.

import { ChevronRight } from 'lucide-react'
import CorniceFoglio from '../../CorniceFoglio'
import { AvatarAtleta } from '../../AtletiUI'
import { iniziali, nomeAtleta } from '../../../lib/rigaAtleta'
import { vibraScelta } from '../../../lib/aptica'
import { VETRO } from '../../../lib/stiliCard'

const RIGA = 'w-full min-h-[60px] flex items-center gap-3 px-1 text-left'

/**
 * `esclusi`: gli id da non proporre (l'atleta del report). `inCorso`: chi apre
 * sta ancora cercando chi ha corso; gli atleti già trovati si possono scegliere.
 * `guasti`: di quanti atleti non si sono lette le corse: di loro non si sa, quindi
 * non si dice che nessun altro ha corso. `onRiprova` li rilegge (con `inCorso`).
 * Il tocco chiama `onScegli(id)` e chiude; `onChiudi` arriva a uscita finita.
 */
export default function SceltaAtletaConfronto({ atleti, esclusi = [], onScegli, onChiudi, inCorso = false, guasti = 0, onRiprova = null }) {
  const elenco = atleti.filter(a => !esclusi.includes(a.id))
    .sort((a, b) => nomeAtleta(a).localeCompare(nomeAtleta(b)))

  return (
    <CorniceFoglio titolo="Con chi lo confronti?" sottotitolo="Chi ha corso nello stesso periodo" onChiudi={onChiudi}>
      {(chiudi) => (
        <>
          {elenco.length > 0 && (
            <ul aria-label="Atleti" className="flex flex-col divide-y divide-white/[.06]">
              {elenco.map(a => (
                <li key={a.id}>
                  {/* `chiudi()` è vero solo la prima volta: un doppio tocco non sceglie due volte. */}
                  <button type="button" onClick={() => { if (chiudi()) { vibraScelta(); onScegli(a.id) } }}
                    className={`${RIGA} rounded-xl hover:bg-white/[.04] active:bg-white/[.06] transition-colors`}>
                    <AvatarAtleta foto={a.photo_url} sigla={iniziali(a)} />
                    <span className="flex-1 min-w-0 text-[15px] font-bold text-white line-clamp-2 break-words">{nomeAtleta(a)}</span>
                    <ChevronRight size={16} className="text-gray-600 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {inCorso ? (
            <>
              {elenco.length === 0 && [0, 1, 2].map(i => (
                <div key={i} className={RIGA} aria-hidden="true">
                  <span className="w-[42px] h-[42px] rounded-full bg-white/[.06] animate-pulse" />
                  <span className="h-4 w-36 rounded bg-white/[.06] animate-pulse" />
                </div>
              ))}
              <p role="status" className="py-3 px-1 text-[13px] text-gray-400">Cerco chi ha corso in questo periodo…</p>
            </>
          ) : guasti > 0 ? (
            <div role="alert" className="mt-2 flex items-center gap-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 px-4 py-2.5">
              <p className="flex-1 min-w-0 text-[13px] text-orange-300">
                Non sono riuscito a leggere le corse di {guasti === 1 ? '1 atleta' : `${guasti} atleti`}.
              </p>
              {onRiprova && (
                <button type="button" onClick={() => onRiprova()}
                  className={`shrink-0 min-h-11 px-4 rounded-xl ${VETRO} text-[13px] font-bold text-white`}>
                  Riprova
                </button>
              )}
            </div>
          ) : elenco.length === 0 && (
            <p className="py-6 px-1 text-[14px] text-gray-400">Nessun altro atleta ha corse in questo periodo.</p>
          )}
        </>
      )}
    </CorniceFoglio>
  )
}
