// FoglioLezione.jsx — una lezione del centro, toccata nella settimana o fra le
// lezioni di oggi (piano 2, Task 5; ridisegnato l'11/12/2026).
//
// Dall'alto: lo stato (posti, in corso, annullata), il WORKOUT con la sua
// anteprima (durata, intensità, i blocchi in fila — gli stessi pezzi del foglio
// «In allenamento oggi», SedutaUI), i PRENOTATI con le presenze, e in fondo la
// gestione (sposta, annulla, ripristina).
//
// Le azioni sul workout e sulla lezione ci sono solo se la lezione è ancora
// `assegnabile` (né passata, né cominciata, né annullata); «Ripristina» finché
// non comincia. ⚠️ Annullare NON toglie le prenotazioni (piano 3).
//
// Prenotati (11/12/2026): un pallino per posto (verde presente, giallo
// prenotato, vuoto libero) e il tasto che apre la schermata dedicata
// «Presenze» (pages/Presenze.jsx): «Segna presenze» da 30 minuti prima
// dell'inizio (`presenzeAperte`), «Vedi chi è prenotato» prima. Con 50 persone
// l'elenco nel foglio non reggeva (decisione del committente).

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { segnaRiapertura } from '../../lib/lezioneRiaperta'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight, Clock, Dumbbell, UserCheck } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { CustomConfirm } from '../CustomModals'
import { NumeriSeduta, SequenzaSeduta } from '../SedutaUI'
import { leggiPrenotati, leggiPresenze, leggiWorkoutLezione } from '../../lib/centroDb'
import { assegnabile, oraBreve, testoPosti } from '../../lib/centroSettimana'
import { lezioneIniziata, oggiRoma, presenzeAperte, oraPresenze } from '../../lib/centro'
import { anteprimaSeduta } from '../../lib/anteprimaSeduta'
import { coloreCategoria } from '../../lib/colori'
import { separaCodice } from '../../lib/codiceWorkout'
import { vibraScelta } from '../../lib/aptica'

const SEZIONE = 'text-[12px] font-bold uppercase tracking-[.1em] text-gray-500'
const SECONDARIO = 'h-11 px-4 rounded-xl bg-white/[.07] text-[14px] font-bold text-white disabled:opacity-50'
const quantiPrenotati = (n) => (n === 0
  ? 'Nessuno è prenotato.'
  : n === 1 ? '1 prenotato la vedrà annullata.' : `${n} prenotati la vedranno annullata.`)

function Pillola({ children, tono = 'neutro' }) {
  const toni = {
    neutro: 'bg-white/[.06] text-gray-300 border-white/[.08]',
    vivo: 'bg-brand/10 text-brand border-brand/30',
    rosso: 'bg-red-500/10 text-red-400 border-red-500/30',
  }
  return <span className={`h-7 px-2.5 rounded-full border text-[12px] font-bold flex items-center gap-1.5 ${toni[tono]}`}>{children}</span>
}

/** Il workout della lezione: titolo, numeri e blocchi in fila. */
function CartaWorkout({ lezione: l, onApri, children }) {
  const [dettaglio, setDettaglio] = useState(null)
  useEffect(() => {
    let vivo = true
    leggiWorkoutLezione(l.workout.id)
      .then(w => { if (vivo) setDettaglio(w) })
      .catch(e => console.warn('Workout della lezione non letto:', e))
    return () => { vivo = false }
  }, [l.workout.id])
  const colore = coloreCategoria(l.workout.categoria)
  const { nome } = separaCodice(l.workout.title)
  const { righe, minuti } = dettaglio ? anteprimaSeduta(dettaglio.sections) : { righe: [], minuti: null }
  const intensita = Number(dettaglio?.sections?.intensity) || null
  return (
    <div className="rounded-2xl bg-white/[.04] border border-white/[.08] overflow-hidden">
      <button type="button" onClick={() => onApri(l.workout.id)} aria-label={`Apri il workout ${l.workout.title}`}
        className="w-full px-4 pt-4 pb-3 flex items-start gap-3 text-left">
        <span className="mt-1 w-1 h-9 rounded-full shrink-0" style={{ background: colore }} aria-hidden="true" />
        <span className="flex-1 min-w-0">
          <b className="block text-[17px] leading-tight font-black text-white">{nome || l.workout.title}</b>
          <span className="block mt-1 text-[13px] font-bold text-gray-400">Apri la scheda</span>
        </span>
        <ChevronRight size={20} className="mt-1 text-gray-500 shrink-0" aria-hidden="true" />
      </button>
      {(minuti || intensita || righe.length > 0) && (
        <div className="px-4 pb-4 flex flex-col gap-4">
          <NumeriSeduta minuti={minuti} intensita={intensita} colore={colore} compatto />
          {righe.length > 0 && <SequenzaSeduta righe={righe} colore={colore} massimo={5} />}
        </div>
      )}
      {children && <div className="px-4 pb-4 flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export default function FoglioLezione({ lezione: l, nomeClasse, laterale = false, onScegli, onTogli, onAggiorna, onApriWorkout, onPrimaDiUscire, onChiudi }) {
  const navigate = useNavigate()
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
  const iniziata = lezioneIniziata({ data: l.data, ora: oraBreve(l.ora) })
  const ripristinabile = l.annullata && l.data >= oggiRoma() && !iniziata
  const fai = async (azione) => {
    setOccupato(true)
    try { await azione() } finally { setOccupato(false) }
  }

  // ── Prenotati e presenze ──────────────────────────────────────────────
  const aperte = !l.annullata && presenzeAperte({ data: l.data, ora: oraBreve(l.ora) })
  const presenza = aperte && !!l.workout
  const [fatti, setFatti] = useState(null)
  useEffect(() => {
    if (!presenza) return
    let vivo = true
    leggiPresenze(l.id)
      .then(r => { if (vivo) setFatti(r.fatti) })
      .catch(e => { console.warn('Presenze non lette:', e); if (vivo) setFatti(new Set()) })
    return () => { vivo = false }
  }, [l.id, presenza])
  const quantiPresenti = prenotati && fatti ? prenotati.filter(p => fatti.has(p.atleta_id)).length : 0
  const liberi = Math.max(0, (l.posti || 0) - (prenotati?.length || 0))
  const apriPresenze = () => {
    vibraScelta()
    onPrimaDiUscire?.()
    segnaRiapertura(l.id)
    navigate(`/centro/${l.centro_id}/lezione/${l.id}?data=${l.data}`)
  }

  const titolo = `${nomeClasse} · ${oraBreve(l.ora)}`
  const sottotitolo = format(parseISO(l.data), 'EEEE d MMMM', { locale: it })

  return (
    <CorniceFoglio titolo={titolo} sottotitolo={sottotitolo} laterale={laterale} onChiudi={onChiudi}>
      <div className="flex flex-wrap gap-2">
        {l.annullata
          ? <Pillola tono="rosso">Annullata</Pillola>
          : testoPosti(l) === 'Piena' && <Pillola tono="vivo">Piena</Pillola>}
        {!l.annullata && iniziata && <Pillola tono="vivo"><Clock size={13} aria-hidden="true" />{l.data < oggiRoma() ? 'Passata' : 'Iniziata'}</Pillola>}
        {l.spostata && !l.annullata && <Pillola>Spostata</Pillola>}
      </div>

      <section className="mt-5" aria-label="Workout">
        <h3 className={SEZIONE}>Workout</h3>
        <div className="mt-2">
          {l.workout ? (
            <CartaWorkout lezione={l} onApri={onApriWorkout}>
              {modificabile && (
                <>
                  <button type="button" onClick={onScegli} disabled={occupato} className={SECONDARIO}>Cambia</button>
                  <button type="button" disabled={occupato} className={SECONDARIO}
                    onClick={() => setConferma({
                      title: 'Togliere il workout?', message: 'La lezione resta, senza workout.',
                      confirmLabel: 'Togli il workout', cancelLabel: 'Lascia così',
                      onConfirm: () => fai(onTogli),
                    })}>
                    Togli
                  </button>
                </>
              )}
            </CartaWorkout>
          ) : (
            <div className="p-5 rounded-2xl border border-dashed border-[#333] flex flex-col items-center text-center gap-3">
              <span className="w-11 h-11 rounded-full bg-[#2a2a2a] grid place-items-center text-gray-400"><Dumbbell size={20} aria-hidden="true" /></span>
              <p className="text-[14px] text-gray-400">Nessun workout.</p>
              {modificabile && (
                <button type="button" onClick={onScegli} disabled={occupato}
                  className="h-11 px-5 rounded-xl bg-brand text-black text-[14px] font-black disabled:opacity-50">
                  Scegli workout
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="mt-6" aria-label="Prenotati">
        <h3 className={SEZIONE}>Prenotati</h3>
        {prenotati === null
          ? <div className="mt-2 h-28 rounded-2xl bg-white/[.03] animate-pulse" />
          : (
            <div className="mt-2 p-4 rounded-2xl bg-white/[.04] border border-white/[.08]">
              <p className="text-[28px] leading-none font-black tracking-[-.03em] tabular-nums">
                {prenotati.length}<span className="text-[16px] font-bold text-gray-500"> su {l.posti} posti</span>
              </p>
              {/* Un pallino per posto: verde presente, giallo prenotato, vuoto libero. */}
              <div className="mt-3 flex flex-wrap gap-[5px]" aria-hidden="true">
                {Array.from({ length: Math.max(l.posti || 0, prenotati.length) }, (_, i) => {
                  const p = prenotati[i]
                  const si = p && fatti?.has(p.atleta_id)
                  return <i key={i} data-posto={si ? 'presente' : p ? 'prenotato' : 'libero'}
                    className={`w-3 h-3 rounded-full ${si ? 'bg-green-500' : p ? 'bg-brand' : 'border border-white/20'}`} />
                })}
              </div>
              <p className="mt-3 text-[13px] font-bold text-gray-400">
                {presenza && fatti
                  ? `${quantiPresenti} presenti · ${prenotati.length - quantiPresenti} da segnare · ${liberi} liberi`
                  : liberi === 1 ? '1 posto libero' : `${liberi} posti liberi`}
              </p>
              {prenotati.length > 0 && !l.annullata && (
                <button type="button" onClick={apriPresenze}
                  className={`mt-4 w-full h-12 rounded-2xl text-[15px] font-black flex items-center justify-center gap-2 ${presenza
                    ? 'bg-brand text-black' : 'bg-white/[.07] text-white'}`}>
                  <UserCheck size={18} aria-hidden="true" /> {presenza ? 'Segna presenze' : 'Vedi chi è prenotato'}
                </button>
              )}
              {aperte && !l.workout && prenotati.length > 0 && (
                <p className="mt-2 text-[12px] text-gray-500 text-center">Senza workout la presenza non si segna.</p>
              )}
              {!aperte && prenotati.length > 0 && !l.annullata && (
                <p className="mt-2 text-[12px] text-gray-500 text-center">Le presenze si segnano dalle {oraPresenze(l.ora)}.</p>
              )}
            </div>
          )}
      </section>

      {(modificabile || ripristinabile) && (
        <section className="mt-6 pt-5 border-t border-white/[.06]" aria-label="Gestione">
          {modificabile && sposta ? (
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
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {modificabile && (
                <button type="button" className={SECONDARIO} onClick={() => setSposta(true)}>Sposta</button>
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
                <button type="button" disabled={occupato} className={`${SECONDARIO} col-span-2`}
                  onClick={() => fai(() => onAggiorna({ annullata: false }))}>
                  Ripristina
                </button>
              )}
            </div>
          )}
        </section>
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </CorniceFoglio>
  )
}
