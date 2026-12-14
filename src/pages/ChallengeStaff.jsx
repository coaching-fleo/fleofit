// ChallengeStaff.jsx — /challenge/staff: la schermata degli admin della
// PUSHFIT CHALLENGE (dietro l'interruttore `challenge`, solo admin).
//
// Tre parti: «Da controllare» (i tempi sotto la soglia, con Nascondi/Rimetti:
// un tempo sospetto resta in classifica finché un admin non lo nasconde),
// «Ospiti ufficiali» (chi è ospite, e chi segnare fra chi ha già un tempo) e
// «Tempi a mano» (un ospite senza account, scritto da qui). Un non admin torna
// a /challenge. Errori di rete = avviso calmo con «Riprova», mai alert().
// Si carica in modo pigro (App.jsx).

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate } from 'react-router-dom'
import { ChevronLeft, Plus } from 'lucide-react'
import { useAuth } from '../App'
import LogoChallenge from '../components/LogoChallenge'
import { CustomConfirm } from '../components/CustomModals'
import FoglioTempoManuale from '../components/challenge/FoglioTempoManuale'
import {
  aggiungiManuale, leggiManuali, leggiOspiti, leggiSospetti, nascondi, segnaOspite, togliManuale,
} from '../lib/challengeDb'
import { formatTempoChallenge } from '../lib/challenge'
import { eAdmin } from '../lib/ruoli'
import { mostraErrore } from '../lib/alert'
import { vibraScelta } from '../lib/aptica'
import { BOTTONE_BRAND, CARD, LABEL, META, RIGA, VETRO } from '../lib/stiliCard'
import { useIndietro } from '../useIndietro'

const OROLOGI = { garmin: 'Garmin', apple: 'Apple Watch', apple_watch: 'Apple Watch' }
const BOTTONE_PICCOLO = `min-h-[40px] px-4 rounded-full text-[13.5px] font-bold text-white shrink-0 ${VETRO}`
const SESSO = { uomo: 'Uomo', donna: 'Donna' }

function Sezione({ titolo, children }) {
  return (
    <section aria-label={titolo} className="flex flex-col gap-3">
      <h2 className={`${LABEL} px-1`}>{titolo}</h2>
      {children}
    </section>
  )
}

function Errore({ testo, onRiprova }) {
  return (
    <div className="flex flex-col items-start gap-3 px-1">
      <p role="alert" className="text-sm text-gray-300">{testo}</p>
      <button type="button" onClick={onRiprova} className={BOTTONE_PICCOLO}>Riprova</button>
    </div>
  )
}

export default function ChallengeStaff() {
  const { role } = useAuth() || {}
  const admin = eAdmin(role)
  const indietro = useIndietro('/challenge')
  // Ogni parte: undefined = in lettura · { dati } · { errore: true }
  const [sospetti, setSospetti] = useState()
  const [ospiti, setOspiti] = useState()
  const [manuali, setManuali] = useState()
  const [scelto, setScelto] = useState('')
  const [foglio, setFoglio] = useState(false)
  const [conferma, setConferma] = useState(null)
  const [giri, setGiri] = useState(0)

  const carica = useCallback(() => {
    let vivo = true
    const leggi = (promessa, imposta, cosa) => promessa
      .then(dati => { if (vivo) imposta({ dati }) })
      .catch(e => { console.warn(`${cosa} della challenge non letti:`, e); if (vivo) imposta({ errore: true }) })
    leggi(leggiSospetti(), setSospetti, 'I tempi sospetti')
    leggi(leggiOspiti(), setOspiti, 'Gli ospiti')
    leggi(leggiManuali(), setManuali, 'I tempi a mano')
    return () => { vivo = false }
  }, [])

  useEffect(() => { if (admin) return carica() }, [admin, carica, giri])

  if (!admin) return <Navigate to="/challenge" replace />

  const ricarica = () => { setSospetti(undefined); setOspiti(undefined); setManuali(undefined); setGiri(g => g + 1) }

  // Il cambio si vede subito e, se la scrittura fallisce, torna com'era.
  const cambiaNascosto = async (id, nascosto) => {
    vibraScelta()
    const metti = (v) => setSospetti(s => (s?.dati ? { dati: s.dati.map(r => (r.id === id ? { ...r, nascosto: v } : r)) } : s))
    metti(nascosto)
    try {
      await nascondi(id, nascosto)
    } catch (e) {
      console.warn('Tempo non nascosto:', e)
      metti(!nascosto)
      mostraErrore('Non sono riuscito a salvare la modifica. Controlla la connessione e riprova.')
    }
  }

  const cambiaOspite = async (utenteId, ospite) => {
    vibraScelta()
    try {
      await segnaOspite(utenteId, ospite)
      setScelto('')
      const dati = await leggiOspiti()
      setOspiti({ dati })
    } catch (e) {
      console.warn('Ospite non salvato:', e)
      mostraErrore('Non sono riuscito a salvare la modifica. Controlla la connessione e riprova.')
    }
  }

  const aggiungi = async (voce) => {
    await aggiungiManuale(voce)
    setFoglio(false)
    ricarica()
  }

  const togli = (m) => setConferma({
    title: 'Togliere questo tempo?',
    message: `Il tempo di ${m.nome_libero} (${formatTempoChallenge(m.tempo_ms)}) sparisce dalla classifica. Non si può annullare.`,
    confirmLabel: 'Togli',
    onConfirm: async () => {
      try {
        await togliManuale(m.id)
        setManuali(s => (s?.dati ? { dati: s.dati.filter(r => r.id !== m.id) } : s))
        setSospetti(s => (s?.dati ? { dati: s.dati.filter(r => r.id !== m.id) } : s))
      } catch (e) {
        console.warn('Tempo a mano non tolto:', e)
        mostraErrore('Non sono riuscito a toglierlo. Controlla la connessione e riprova.')
      }
    },
  })

  const lista = sospetti?.dati || []
  const candidati = ospiti?.dati?.candidati || []

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-2 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <button type="button" aria-label="Torna indietro" onClick={indietro}
          className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
          <ChevronLeft size={19} />
        </button>
      </div>

      <div className="cascata max-w-2xl mx-auto flex flex-col gap-7">
        <div className="flex flex-col items-center gap-2 pt-1">
          <h1 className="flex justify-center"><LogoChallenge altezza={30} /></h1>
          <p className={META}>Staff</p>
        </div>

        <Sezione titolo="Da controllare">
          {sospetti === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {sospetti?.errore && <Errore testo="Non riesco a caricare i tempi." onRiprova={ricarica} />}
          {sospetti?.dati && (lista.length === 0
            ? <p className="px-1 text-sm text-gray-400">Nessun tempo da controllare</p>
            : (
              <ul className="flex flex-col gap-2">
                {lista.map(r => (
                  <li key={r.id} className={`${RIGA} p-4 flex items-center gap-3 ${r.nascosto ? 'opacity-60' : ''}`}>
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-white">{r.nome}</span>
                      <span className={META}>
                        {SESSO[r.sesso]}{r.nascosto ? ' · nascosto' : ''}
                        {r.fonte === 'manuale' ? ' · a mano' : ''}
                      </span>
                      {Array.isArray(r.parziali) && r.parziali.length > 0 && (
                        <span className={`${META} tabular-nums`}>{r.parziali.map(formatTempoChallenge).join(' · ')}</span>
                      )}
                      {r.tempo_orologio_ms && (
                        <span className={`${META} tabular-nums`}>
                          {OROLOGI[r.fonte_orologio] || 'Orologio'}: {formatTempoChallenge(r.tempo_orologio_ms)}
                        </span>
                      )}
                    </div>
                    <span className="text-[17px] font-black tabular-nums text-brand shrink-0">{formatTempoChallenge(r.tempo_ms)}</span>
                    <button type="button" onClick={() => cambiaNascosto(r.id, !r.nascosto)} className={BOTTONE_PICCOLO}>
                      {r.nascosto ? 'Rimetti' : 'Nascondi'}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </Sezione>

        <Sezione titolo="Ospiti ufficiali">
          {ospiti === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {ospiti?.errore && <Errore testo="Non riesco a caricare gli ospiti." onRiprova={ricarica} />}
          {ospiti?.dati && (
            <div className={`${CARD} p-4 flex flex-col gap-4`}>
              {ospiti.dati.ospiti.length === 0
                ? <p className="text-sm text-gray-400">Nessun ospite segnato.</p>
                : (
                  <ul className="flex flex-col gap-2">
                    {ospiti.dati.ospiti.map(o => (
                      <li key={o.utenteId} className="flex items-center gap-3">
                        <span className="flex-1 min-w-0 truncate text-[15px] font-bold text-white">{o.nome}</span>
                        <button type="button" aria-label={`Togli ${o.nome}`} onClick={() => cambiaOspite(o.utenteId, false)} className={BOTTONE_PICCOLO}>Togli</button>
                      </li>
                    ))}
                  </ul>
                )}
              {candidati.length > 0 && (
                <div className="flex items-center gap-2">
                  <select aria-label="Chi segnare come ospite" value={scelto} onChange={e => setScelto(e.target.value)}
                    className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-[#111] border border-[#333] px-3 text-[14px] font-semibold text-white focus:outline-none focus:border-brand">
                    <option value="">Scegli una persona</option>
                    {candidati.map(c => <option key={c.utenteId} value={c.utenteId}>{c.nome}</option>)}
                  </select>
                  <button type="button" disabled={!scelto} onClick={() => cambiaOspite(scelto, true)}
                    className={`${BOTTONE_PICCOLO} disabled:opacity-40`}>Segna come ospite</button>
                </div>
              )}
            </div>
          )}
        </Sezione>

        <Sezione titolo="Tempi a mano">
          <button type="button" onClick={() => { vibraScelta(); setFoglio(true) }} className={`${BOTTONE_BRAND} w-full inline-flex items-center justify-center gap-2`}>
            <Plus size={18} aria-hidden="true" />Aggiungi un tempo a mano
          </button>
          {manuali === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {manuali?.errore && <Errore testo="Non riesco a caricare i tempi a mano." onRiprova={ricarica} />}
          {manuali?.dati && manuali.dati.length > 0 && (
            <ul className="flex flex-col gap-2">
              {manuali.dati.map(m => (
                <li key={m.id} className={`${RIGA} p-4 flex items-center gap-3`}>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="truncate text-[15px] font-bold text-white">{m.nome_libero}</span>
                    <span className={META}>{SESSO[m.sesso]}</span>
                  </div>
                  <span className="text-[17px] font-black tabular-nums text-white shrink-0">{formatTempoChallenge(m.tempo_ms)}</span>
                  <button type="button" aria-label={`Togli ${m.nome_libero}`} onClick={() => togli(m)} className={BOTTONE_PICCOLO}>Togli</button>
                </li>
              ))}
            </ul>
          )}
        </Sezione>
      </div>

      <FoglioTempoManuale aperto={foglio} onChiudi={() => setFoglio(false)} onAggiungi={aggiungi} />
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </div>
  )
}
