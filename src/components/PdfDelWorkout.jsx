import { useCallback, useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { FoglioPdf } from './FoglioPdf'
import { conScelteWorkout, leggiBasePdf, scelteWorkout } from '../lib/templatePdf'
import { CARD, LABEL } from '../lib/stiliCard'
import { battito, vibraSuccesso } from '../lib/aptica'

/**
 * Note aggiuntive e glossario del PDF di QUESTO workout, nel builder
 * (22/12/2026). Partono dalla base del coach (Impostazioni → «PDF delle
 * schede»); `scelte` è ciò che cambia, e finisce in `workouts.sections.pdf`.
 * Pigro: lo carica solo il builder.
 */
export default function PdfDelWorkout({ scelte, onScelte, creatoDa, utente, nomeAccount, titolo }) {
  const [base, setBase] = useState(null)
  const [aperto, setAperto] = useState(false)

  const leggi = useCallback(() => leggiBasePdf(supabase, { creatoDa, utente }), [creatoDa, utente])
  useEffect(() => {
    let vivo = true
    leggi().then(b => { if (vivo) setBase(b) })
    return () => { vivo = false }
  }, [leggi])

  // Base non letta: niente foglio, o «Salva» scambierebbe per scelte i campi vuoti.
  const apri = async () => {
    battito()
    if (!base) return
    if (base.errore) {
      const riletta = await leggi()
      setBase(riletta)
      if (riletta.errore) return
    }
    setAperto(true)
  }

  const attuale = base && !base.errore ? conScelteWorkout(base, scelte) : null
  const riga = !base ? ' '
    : base.errore ? 'Non riesco a leggere la tua base. Tocca per riprovare.'
      : attuale.note || 'Nessuna nota: tocca per scriverla.'

  return (
    <>
      <button type="button" onClick={apri} aria-label="Note aggiuntive e glossario"
        className={`${CARD} w-full px-4 py-[14px] text-left flex items-center gap-3 active:scale-[.99] transition`}>
        <span className="flex-1 min-w-0">
          <span className="flex items-center justify-between gap-2.5">
            <span className={LABEL}>Note aggiuntive</span>
            <span className="text-[11px] font-bold text-[#5b6070]">{scelte ? 'Solo per questo' : 'La tua base'}</span>
          </span>
          <span className={`block mt-2 text-sm font-medium leading-relaxed whitespace-pre-line line-clamp-3 break-words ${attuale?.note ? 'text-white' : 'text-[#8a8f9c]'}`}>{riga}</span>
          <span className="block mt-1.5 text-[12px] font-semibold text-[#8a8f9c]">
            {attuale ? (attuale.glossario ? 'Con il glossario' : 'Senza glossario') : '\u00a0'}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
      </button>
      {aperto && (
        <FoglioPdf base={base} valori={attuale} nomeAccount={nomeAccount} titolo={titolo}
          onSalva={async (valori) => { onScelte(scelteWorkout(base, valori)); vibraSuccesso(); return { errore: null } }}
          onChiudi={() => setAperto(false)} />
      )}
    </>
  )
}
