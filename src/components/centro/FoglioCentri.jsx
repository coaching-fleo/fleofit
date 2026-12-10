// FoglioCentri.jsx — l'admin crea i centri e li apre (piano 2 del Centro,
// Task 8; spec §9: «il centro lo crea un admin da una schermata piccola in
// Impostazioni»). Si mostra anche con l'interruttore `centro` spento, così si
// prepara un centro prima di accenderlo. Dal 09/12/2026 anche `demo@fleofit.it`
// creava i centri (`centro_demo_2026-12-09.sql`), da admin; dal 10/12/2026 è un
// coach e questo foglio non lo vede più (`centro_crea` vuole `e_admin()`).

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, ChevronRight, Plus } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { leggiCentriAdmin, creaCentro } from '../../lib/centroDb'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { NOME_APP } from '../../lib/marchio'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'

function testoErrore(e) {
  const m = String(e?.message || '')
  if (m.includes('account non trovato')) return `Nessun account con questa email: il titolare deve prima registrarsi a ${NOME_APP}.`
  if (m.includes('non autorizzato')) return 'Solo un admin può creare un centro.'
  return 'Non sono riuscito a creare il centro. Controlla la connessione e riprova.'
}

export default function FoglioCentri({ laterale = false, onChiudi }) {
  const navigate = useNavigate()
  const [stato, setStato] = useState(null)
  const [nuovo, setNuovo] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)

  const leggi = useCallback(() => {
    leggiCentriAdmin()
      .then(setStato)
      .catch(e => { console.warn('Centri non letti:', e); setStato({ disponibile: true, centri: [], errore: true }) })
  }, [])
  useEffect(() => { leggi() }, [leggi])

  const crea = async () => {
    const n = nome.trim()
    if (n.length < 1 || n.length > 60 || !email.trim()) {
      setErrore('Servono il nome del centro (massimo 60 caratteri) e l\'email del titolare.')
      return
    }
    setOccupato(true); setErrore('')
    try {
      await creaCentro(n, email)
      vibraSuccesso()
      setNuovo(false); setNome(''); setEmail('')
      leggi()
    } catch (e) {
      console.warn('Centro non creato:', e)
      setErrore(testoErrore(e))
    } finally {
      setOccupato(false)
    }
  }

  return (
    <CorniceFoglio titolo="Centri" sottotitolo="Box, palestre e studi: spenti per gli altri finché non accendi la funzione"
      laterale={laterale} onChiudi={onChiudi}>
      {stato && !stato.disponibile && (
        <p className="text-[14px] text-gray-400">I centri saranno disponibili dopo l'aggiornamento del database.</p>
      )}
      {stato?.errore && <p className="text-[14px] text-red-400">Non riesco a leggere i centri.</p>}
      {stato?.disponibile && (
        <>
          <ul className="-mx-2">
            {stato.centri.length === 0 && <li className="px-3 py-4 text-sm text-gray-400">Nessun centro ancora.</li>}
            {stato.centri.map(c => (
              <li key={c.id}>
                <button type="button" onClick={() => { vibraScelta(); navigate(`/centro/${c.id}`) }}
                  className="w-full px-2 py-3 rounded-2xl flex items-center gap-3 text-left transition hover:bg-white/[.04]">
                  <span className="w-10 h-10 rounded-full bg-[#2a2a2a] flex items-center justify-center shrink-0">
                    <Building2 size={18} aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0 text-[15px] font-bold text-white truncate">{c.nome}</span>
                  <ChevronRight size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          {!nuovo ? (
            <button type="button" onClick={() => { vibraScelta(); setNuovo(true) }}
              className="mt-3 w-full h-12 rounded-xl bg-brand text-black font-black flex items-center justify-center gap-2">
              <Plus size={18} aria-hidden="true" /> Nuovo centro
            </button>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              <label>
                <span className="block text-[13px] font-bold text-gray-300 mb-1.5">Nome del centro</span>
                <input value={nome} onChange={e => setNome(e.target.value)} maxLength={60} aria-label="Nome del centro"
                  placeholder="CrossFit Torino" className={CAMPO} />
              </label>
              <label>
                <span className="block text-[13px] font-bold text-gray-300 mb-1.5">Email del titolare</span>
                <input type="email" inputMode="email" autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)}
                  aria-label="Email del titolare" placeholder="titolare@esempio.it" className={CAMPO} />
              </label>
              <p className="text-[12.5px] text-gray-500">Il titolare deve avere già un account {NOME_APP}: diventa coach del centro.</p>
              {errore && <p role="alert" className="text-[13px] font-semibold text-red-400">{errore}</p>}
              <button type="button" onClick={crea} disabled={occupato}
                className="h-12 rounded-xl bg-brand text-black font-black disabled:opacity-60">
                Crea il centro
              </button>
            </div>
          )}
        </>
      )}
    </CorniceFoglio>
  )
}
