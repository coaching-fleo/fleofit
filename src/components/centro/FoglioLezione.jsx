// FoglioLezione.jsx — una lezione del centro, toccata nella settimana (piano 2,
// Task 5): chi è prenotato, il workout, e le azioni di chi la gestisce.
// Le azioni di scrittura ci sono solo se la lezione è ancora `assegnabile`
// (né passata, né cominciata, né annullata); «Ripristina» finché non comincia.
// ⚠️ Annullare NON toglie le prenotazioni: l'atleta vedrà «Annullata» (piano 3).

import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { CustomConfirm } from '../CustomModals'
import { leggiPrenotati } from '../../lib/centroDb'
import { assegnabile, oraBreve, testoPosti } from '../../lib/centroSettimana'
import { lezioneIniziata, oggiRoma } from '../../lib/centro'
import { corsia } from '../../lib/categorie'

const BOTTONE = 'h-11 px-4 rounded-xl bg-white/[.07] text-[14px] font-bold text-white disabled:opacity-50'
const quantiPrenotati = (n) => (n === 0
  ? 'Nessuno è prenotato.'
  : n === 1 ? '1 prenotato la vedrà annullata.' : `${n} prenotati la vedranno annullata.`)

export default function FoglioLezione({ lezione: l, nomeClasse, laterale = false, onScegli, onTogli, onAggiorna, onApriWorkout, onChiudi }) {
  const [prenotati, setPrenotati] = useState(null)
  const [conferma, setConferma] = useState(null)
  const [sposta, setSposta] = useState(false)
  const [ora, setOra] = useState(oraBreve(l.ora))
  const [occupato, setOccupato] = useState(false)

  useEffect(() => {
    let vivo = true
    leggiPrenotati(l.id)
      .then(p => { if (vivo) setPrenotati(p) })
      .catch(e => { console.warn('Prenotati non letti:', e); if (vivo) setPrenotati([]) })
    return () => { vivo = false }
  }, [l.id])

  const modificabile = assegnabile(l)
  const ripristinabile = l.annullata && l.data >= oggiRoma() && !lezioneIniziata({ data: l.data, ora: oraBreve(l.ora) })
  const fai = async (azione) => {
    setOccupato(true)
    try { await azione() } finally { setOccupato(false) }
  }

  const titolo = `${nomeClasse} · ${oraBreve(l.ora)}`
  const sottotitolo = `${format(parseISO(l.data), 'EEEE d MMMM', { locale: it })} · ${l.annullata ? 'Annullata' : testoPosti(l)}`

  return (
    <CorniceFoglio titolo={titolo} sottotitolo={sottotitolo} laterale={laterale} onChiudi={onChiudi}>
      <section>
        <h3 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">Workout</h3>
        {l.workout ? (
          <button type="button" onClick={() => onApriWorkout(l.workout.id)}
            className="mt-2 w-full p-3 rounded-2xl bg-white/[.04] border border-white/[.07] flex items-center gap-3 text-left">
            <span className={`w-1 self-stretch rounded-full ${corsia(l.workout.categoria).dot}`} aria-hidden="true" />
            <span className="flex-1 min-w-0 text-[15px] font-bold text-white truncate">{l.workout.title}</span>
            <ChevronRight size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
          </button>
        ) : <p className="mt-2 text-[14px] text-gray-400">Nessun workout.</p>}
        {modificabile && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onScegli} disabled={occupato}
              className="h-11 px-4 rounded-xl bg-brand text-black text-[14px] font-black disabled:opacity-50">
              {l.workout ? 'Cambia' : 'Scegli workout'}
            </button>
            {l.workout && (
              <button type="button" disabled={occupato} className={BOTTONE}
                onClick={() => setConferma({
                  title: 'Togliere il workout?', message: 'La lezione resta, senza workout.',
                  confirmLabel: 'Togli il workout', cancelLabel: 'Lascia così',
                  onConfirm: () => fai(onTogli),
                })}>
                Togli
              </button>
            )}
          </div>
        )}
      </section>

      <section className="mt-5">
        <h3 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">Prenotati</h3>
        {prenotati === null
          ? <p className="mt-2 text-sm text-gray-500">Un attimo…</p>
          : prenotati.length === 0
            ? <p className="mt-2 text-[14px] text-gray-400">Nessuno prenotato.</p>
            : (
              <ul className="mt-2 flex flex-col gap-1">
                {prenotati.map(p => (
                  <li key={p.atleta_id} className="text-[15px] text-white">{`${p.nome || ''} ${p.cognome || ''}`.trim() || 'Senza nome'}</li>
                ))}
              </ul>
            )}
      </section>

      {(modificabile || ripristinabile) && (
        <section className="mt-6 flex flex-col gap-2">
          {modificabile && !sposta && (
            <button type="button" className={BOTTONE} onClick={() => setSposta(true)}>Sposta</button>
          )}
          {modificabile && sposta && (
            <div className="flex items-end gap-2">
              <label className="flex-1">
                <span className="block text-[13px] font-bold text-gray-300 mb-1.5">Nuova ora</span>
                <input type="time" value={ora} onChange={e => setOra(e.target.value)} aria-label="Nuova ora"
                  className="w-full h-11 px-3 rounded-xl bg-[#0f0f10] border border-white/[.07] text-white outline-none focus:border-brand" />
              </label>
              <button type="button" disabled={occupato || !/^\d{2}:\d{2}$/.test(ora)}
                onClick={() => fai(() => onAggiorna({ ora }))}
                className="h-11 px-4 rounded-xl bg-brand text-black text-[14px] font-black disabled:opacity-50">
                Salva l'ora
              </button>
            </div>
          )}
          {modificabile && (
            <button type="button" disabled={occupato}
              className="h-11 px-4 rounded-xl bg-white/[.04] border border-white/[.07] text-[14px] font-bold text-red-400"
              onClick={() => setConferma({
                title: 'Annullare la lezione?', message: quantiPrenotati(l.prenotati ?? 0),
                confirmLabel: 'Annulla la lezione', cancelLabel: 'Lascia così',
                onConfirm: () => fai(() => onAggiorna({ annullata: true })),
              })}>
              Annulla lezione
            </button>
          )}
          {ripristinabile && (
            <button type="button" disabled={occupato} className={BOTTONE}
              onClick={() => fai(() => onAggiorna({ annullata: false }))}>
              Ripristina
            </button>
          )}
        </section>
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </CorniceFoglio>
  )
}
