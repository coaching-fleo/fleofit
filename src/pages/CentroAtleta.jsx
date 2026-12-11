// Il centro visto dall'atleta (piano docs/superpowers/plans/2026-12-05-centro-3-atleta.md).
//
// /mio-centro              → il primo dei suoi centri; ?centro=<id> sceglie.
// Con `home` è la Home dell'atleta solo centro (HomeOCentro): niente freccia.
//
// Prenotare e cancellare sono una chiamata al database (`prenota`,
// `cancella_prenotazione`) e poi si RILEGGE: posti e righe li decide lui. Gli
// esiti negativi (piena, già cominciata, abbonamento sospeso) si dicono con
// `testoEsito`. La presentazione sta in components/centro/CentroAtletaUI.jsx.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../App'
import { useCentroAtleta } from '../useCentroAtleta'
import { useLezioniDalVivo } from '../useLezioniDalVivo'
import { useClassiMancanti } from '../useClassiMancanti'
import { leggiLezioni, leggiClassi, prenota, cancellaPrenotazione } from '../lib/centroDb'
import { oggiRoma } from '../lib/centro'
import { perGiorno } from '../lib/centroSettimana'
import { prossimaLezione, testoEsito, lezioniVisibiliAtleta } from '../lib/centroAtleta'
import { mostraErrore } from '../lib/alert'
import { vibraScelta, vibraSuccesso, vibraErrore } from '../lib/aptica'
import { CustomConfirm } from '../components/CustomModals'
import CentroAtletaUI from '../components/centro/CentroAtletaUI'

const GIORNO_MS = 86400000
const sposta = (g, n) => new Date(Date.parse(`${g}T12:00:00Z`) + n * GIORNO_MS).toISOString().slice(0, 10)

export default function CentroAtleta({ home = false }) {
  const info = useCentroAtleta()
  const [params, setParams] = useSearchParams()
  if (info === null) {
    return <div className="min-h-screen bg-[#0B0B0B] px-4 pt-[calc(var(--margine-alto)+4rem)]">
      <div className="max-w-2xl mx-auto bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-28 animate-pulse" />
    </div>
  }
  if (info.centri.length === 0) return <Navigate to="/" replace />
  const centro = info.centri.find(c => c.id === params.get('centro')) || info.centri[0]
  const scegli = (id) => {
    vibraScelta()
    setParams(p => { const n = new URLSearchParams(p); n.set('centro', id); return n }, { replace: true })
  }
  return <Lezioni key={centro.id} centri={info.centri} centro={centro} home={home} onScegliCentro={scegli} />
}

function Lezioni({ centri, centro, home, onScegliCentro }) {
  const navigate = useNavigate()
  const { user } = useAuth() || {}
  const oggi = oggiRoma()
  const [lezioni, setLezioni] = useState(null)
  // null = non ancora lette.
  const [classi, setClassi] = useState(null)
  const [occupato, setOccupato] = useState(false)
  const [conferma, setConferma] = useState(null)

  const leggi = useCallback(() => {
    leggiLezioni(centro.id, oggi, sposta(oggi, 6))
      .then(r => setLezioni(lezioniVisibiliAtleta(r.lezioni)))
      // Una rilettura fallita (dopo una prenotazione) tiene quelle che c'erano.
      .catch(e => { console.warn('Lezioni non lette:', e); setLezioni(l => l ?? []); mostraErrore('Non riesco a leggere le lezioni.') })
  }, [centro.id, oggi])
  useEffect(() => { leggi() }, [leggi])
  useLezioniDalVivo(centro.id, leggi)
  const caricaClassi = useCallback(() => {
    leggiClassi(centro.id)
      .then(r => setClassi(r.classi))
      .catch(e => { console.warn('Classi non lette:', e); setClassi(c => c ?? []) })
  }, [centro.id])
  useEffect(() => { caricaClassi() }, [caricaClassi])
  // Una lezione singola nuova (arrivata col tempo reale) porta una classe nuova:
  // senza rileggere, l'atleta leggerebbe «Lezione».
  useClassiMancanti(lezioni, classi, caricaClassi)

  const nomi = useMemo(() => new Map((classi || []).map(c => [c.id, c.nome])), [classi])
  const nomeClasse = (id) => nomi.get(id) || 'Lezione'
  const adesso = new Date()
  const giorni = useMemo(() => {
    const gruppi = perGiorno(lezioni || [])
    return Array.from({ length: 7 }, (_, i) => sposta(oggi, i)).map(g => ({ giorno: g, lezioni: gruppi.get(g) || [] }))
  }, [lezioni, oggi])

  const esegui = async (azione, lezione) => {
    setOccupato(true)
    let esito
    try {
      esito = await (azione === 'prenota' ? prenota(lezione.id) : cancellaPrenotazione(lezione.id))
    } catch (e) {
      console.warn('Prenotazione non riuscita:', e)
      esito = 'rete'
    }
    const testo = testoEsito(esito, { azione, centro: centro.nome })
    if (testo) { vibraErrore(); mostraErrore(testo) } else vibraSuccesso()
    setOccupato(false)
    leggi()
  }

  const cancella = (l) => setConferma({
    title: 'Cancellare la prenotazione?',
    message: `${nomeClasse(l.classe_id)} delle ${String(l.ora).slice(0, 5)}: il posto torna libero.`,
    confirmLabel: 'Cancella', cancelLabel: 'Tienila',
    onConfirm: () => esegui('cancella', l),
  })

  const apri = (l) => {
    if (!l.workout) return
    vibraScelta()
    navigate(l.prenotato
      ? `/workout/${l.workout.id}?athlete_id=${user?.id}&lezione=${l.id}`
      : `/workout/${l.workout.id}`)
  }

  if (lezioni === null) {
    return <div className="min-h-screen bg-[#0B0B0B] px-4 pt-[calc(var(--margine-alto)+4rem)]">
      <div className="max-w-2xl mx-auto bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-28 animate-pulse" />
    </div>
  }

  return (
    <>
      <CentroAtletaUI centri={centri} centro={centro} home={home} onIndietro={() => navigate(-1)}
        onScegliCentro={onScegliCentro} giorni={giorni} nomeClasse={nomeClasse}
        prossima={prossimaLezione(lezioni, adesso)} adesso={adesso} occupato={occupato}
        onPrenota={(l) => esegui('prenota', l)} onCancella={cancella} onApri={apri} />
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </>
  )
}
