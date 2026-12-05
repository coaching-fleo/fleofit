// CoachUI.jsx — la scheda Coach del centro, solo per il titolare (piano 2,
// Task 7). Legge e scrive da sé con centroDb: è una scheda piccola.
//
// L'elenco viene dalla funzione `centro_coach` (centro_coach_2026-12-05.sql,
// da applicare con un sì esplicito). Finché non c'è, resta «Aggiungi».
// Il titolare aggiunge solo account già esistenti; togliere un coach lo fa
// uscire dal centro, la sua riga `staff` resta (i suoi atleti personal sono suoi).

import { useCallback, useEffect, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { CARD } from '../../lib/stiliCard'
import { CustomConfirm } from '../CustomModals'
import { leggiCoachCentro, aggiungiCoach, togliMembro } from '../../lib/centroDb'
import { vibraSuccesso } from '../../lib/aptica'
import { NOME_APP } from '../../lib/marchio'

const nomeDi = (c) => `${c.nome || ''} ${c.cognome || ''}`.trim() || c.email || 'Senza nome'

function testoErrore(e) {
  const m = String(e?.message || '')
  if (m.includes('coach personal')) return 'Questa email è di un atleta seguito in personal: non può diventare coach del centro.'
  if (m.includes('non autorizzato')) return 'Solo il titolare può aggiungere coach.'
  return 'Non sono riuscito ad aggiungere il coach. Controlla la connessione e riprova.'
}

export default function CoachUI({ centro, io }) {
  const [stato, setStato] = useState(null)
  const [email, setEmail] = useState('')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  const [conferma, setConferma] = useState(null)

  const leggi = useCallback(() => {
    leggiCoachCentro(centro.id)
      .then(setStato)
      .catch(e => { console.warn('Coach non letti:', e); setStato({ disponibile: true, coach: [], errore: true }) })
  }, [centro.id])
  useEffect(() => { leggi() }, [leggi])

  const aggiungi = async () => {
    const e = email.trim()
    if (!e) return
    setOccupato(true); setErrore('')
    try {
      const ok = await aggiungiCoach(centro.id, e)
      if (!ok) { setErrore(`Nessun account con questa email: deve prima registrarsi a ${NOME_APP}.`); return }
      vibraSuccesso()
      setEmail('')
      leggi()
    } catch (err) {
      console.warn('Coach non aggiunto:', err)
      setErrore(testoErrore(err))
    } finally {
      setOccupato(false)
    }
  }

  const togli = (c) => setConferma({
    title: `Togliere ${nomeDi(c)}?`,
    message: 'Esce dal centro; i suoi atleti personal restano suoi.',
    confirmLabel: 'Togli dal centro', cancelLabel: 'Lascia così',
    onConfirm: async () => {
      try {
        await togliMembro(centro.id, c.utente_id)
        vibraSuccesso()
      } catch (err) {
        console.warn('Coach non tolto:', err)
        setErrore('Non sono riuscito a togliere il coach.')
      }
      leggi()
    },
  })

  return (
    <>
      <div className={`${CARD} p-4 flex flex-col gap-3`}>
        <label htmlFor="email-coach" className="text-[13px] font-bold text-gray-300">Email del coach</label>
        <div className="flex gap-2">
          <input id="email-coach" type="email" inputMode="email" autoCapitalize="none" value={email}
            onChange={e => setEmail(e.target.value)} placeholder="nome@esempio.it"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#0f0f10] border border-white/[.07] text-white outline-none focus:border-brand" />
          <button type="button" onClick={aggiungi} disabled={occupato || !email.trim()}
            className="h-11 px-4 rounded-xl bg-brand text-black font-black flex items-center gap-1.5 disabled:opacity-50">
            <UserPlus size={16} aria-hidden="true" /> Aggiungi
          </button>
        </div>
        <p className="text-[12.5px] text-gray-500">Deve avere già un account {NOME_APP}.</p>
        {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}
      </div>

      {stato === null && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" />}
      {stato && !stato.disponibile && (
        <p className="text-[13px] text-gray-400 px-1">L'elenco dei coach arriva con il prossimo aggiornamento del database.</p>
      )}
      {stato?.errore && <p className="text-[13px] text-red-400 px-1">Non riesco a leggere i coach.</p>}
      {stato?.disponibile && stato.coach.map(c => (
        <div key={c.utente_id} data-testid="riga-coach" className={`${CARD} p-4 flex items-center gap-3`}>
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-2">
              <span className="text-[15px] font-bold text-white truncate">{nomeDi(c)}</span>
              {c.utente_id === io && <span className="px-2 py-0.5 rounded-full bg-white/[.07] text-[11px] font-bold text-gray-300">Tu</span>}
            </span>
            <span className="block text-[13px] text-gray-400 truncate">
              {c.ruolo === 'titolare' ? 'Titolare' : 'Coach'}{c.nome && c.email ? ` · ${c.email}` : ''}
            </span>
          </span>
          {c.ruolo === 'coach' && (
            <button type="button" onClick={() => togli(c)} aria-label={`Togli ${nomeDi(c)}`}
              className="shrink-0 h-9 px-3.5 rounded-full bg-white/[.04] border border-white/[.07] text-[13px] font-bold text-red-400">
              Togli
            </button>
          )}
        </div>
      ))}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </>
  )
}
