// ScheletroModifica.jsx — la settimana di uno scheletro in modifica (16/12/2026,
// spec 2026-12-16-scheletri §2.2: «Modifica riapre la settimana del passo 3»).
//
// Lo scheletro si cambia in una BOZZA sul dispositivo (`DEPOSITO_SCHELETRO`,
// `{ id, nome, creata, voci }`), finché il coach non tocca «Salva»: il builder
// ritocca una voce alla volta (`/create?bozza_scheletro=<id>&voce=<i>`) e torna
// qui. Al primo ingresso la bozza si fa dallo scheletro letto; se c'è già una
// bozza di questo scheletro si riprende.
//
// 🔴 Le voci non si rinumerano mai mentre un builder può essere aperto su una di
// loro: «Aggiungi seduta» mette la voce in coda; solo «Togli», qui, le rifà da
// capo, e cambia `creata` così un builder aperto altrove se ne accorge.
// Una seduta aggiunta e mai scritta è «Da completare» e blocca «Salva».
//
// `/scheletri/nuovo` non arriva qui: è la guida (GuidaScheletri.jsx), una rotta
// fissa dichiarata prima di `/scheletri/:id`.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarPlus, ChevronLeft, Save } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../App'
import SettimanaScheletro from '../components/scheletri/SettimanaScheletro'
import { FoglioCategoriaSeduta, BottoneDaSettimana, FoglioSettimanaSalvata } from '../components/scheletri/ScheletriUI'
import { CustomConfirm } from '../components/CustomModals'
import { BarraAzioni, CtaPrimaria } from '../components/CreaWorkoutUI'
import {
  DEPOSITO_SCHELETRO, GIORNI_SCHELETRO, MAX_NOME_SCHELETRO, erroreScheletro, giorniDaVoci, vociDaGiorni, conSettimanaCopiata,
  sedutaDaCompletare, puoiAggiungere, conSedutaAggiunta, senzaSeduta, improntaScheletro, ROTTA_SETTIMANE,
} from '../lib/scheletri'
import { leggiScheletro, aggiornaScheletro } from '../lib/scheletriDb'
import { mostraErrore } from '../lib/alert'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { CARD, LABEL, VETRO } from '../lib/stiliCard'
import { chiudiTastieraSuInvio } from '../useTastiera'
import { useIndietro } from '../useIndietro'

const SCHELETRO_SPARITO = 'Questa settimana non c\'è più.'
const SEDUTE_VUOTE = 'Completa o togli le sedute vuote.'

export default function ScheletroModifica() {
  const { id } = useParams()
  const { role } = useAuth() || {}
  if (role === 'athlete') return <Navigate to="/" replace />
  if (!id) return <Navigate to={ROTTA_SETTIMANE} replace />
  return <Settimana key={id} id={id} />
}

function Settimana({ id }) {
  const navigate = useNavigate()
  const indietro = useIndietro(ROTTA_SETTIMANE)
  const [bozza, setBozza] = useState(() => {
    const b = DEPOSITO_SCHELETRO.leggi(id)
    return b?.id === id && Array.isArray(b.voci) ? b : null
  })
  const [giornoNuovo, setGiornoNuovo] = useState(null)
  const [daSettimana, setDaSettimana] = useState(false)
  const [conferma, setConferma] = useState(null)
  const [salvando, setSalvando] = useState(false)

  // Prima volta (o bozza di un altro scheletro): la bozza si fa dallo scheletro.
  useEffect(() => {
    if (bozza) return undefined
    let vivo = true
    leggiScheletro(id)
      .then((s) => {
        if (!vivo) return
        const voci = vociDaGiorni(s.giorni)
        const nuova = { id, nome: s.nome, creata: new Date().toISOString(), voci, originale: improntaScheletro(s.nome, voci) }
        DEPOSITO_SCHELETRO.salva(id, nuova)
        setBozza(nuova)
      })
      .catch((e) => {
        if (!vivo) return
        console.warn('Scheletro non letto:', e)
        mostraErrore(e?.code === 'PGRST116' ? SCHELETRO_SPARITO : 'Non riesco ad aprire la settimana. Controlla la connessione e riprova.')
        navigate(ROTTA_SETTIMANE, { replace: true })
      })
    return () => { vivo = false }
  }, [bozza, id, navigate])

  // Una bozza ripresa senza impronta di partenza (di prima, o scritta da altri):
  // si prende quella dello scheletro salvato. Finché non arriva, non è «modificata».
  const senzaOriginale = !!bozza && !bozza.originale
  useEffect(() => {
    if (!senzaOriginale) return undefined
    let vivo = true
    leggiScheletro(id)
      .then((s) => {
        if (!vivo) return
        const originale = improntaScheletro(s.nome, vociDaGiorni(s.giorni))
        const attuale = DEPOSITO_SCHELETRO.leggi(id) || bozza
        const conOriginale = { ...attuale, originale }
        DEPOSITO_SCHELETRO.salva(id, conOriginale)
        setBozza(conOriginale)
      })
      .catch(e => console.warn('Impronta dello scheletro non letta:', e))
    return () => { vivo = false }
  }, [senzaOriginale, id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!bozza) return null

  const aggiorna = (b) => { DEPOSITO_SCHELETRO.salva(id, b); setBozza(b) }
  const modificata = !!bozza.originale && bozza.originale !== improntaScheletro(bozza.nome, bozza.voci)
  const apriVoce = (indice) => navigate(`/create?bozza_scheletro=${encodeURIComponent(id)}&voce=${indice}`)

  // «Da una settimana salvata»: le sue sedute prendono il posto di queste.
  const copiaSettimana = (scheletro) => {
    setDaSettimana(false)
    if (!scheletro) return
    const via = () => aggiorna(conSettimanaCopiata(bozza, scheletro.giorni))
    if (!bozza.voci.length) return via()
    let deciso = false
    setConferma({
      title: 'Sostituire la settimana?',
      message: `Le sedute di questa settimana lasciano il posto a quelle di «${scheletro.nome}». Finché non salvi, la settimana resta com'era.`,
      confirmLabel: 'Sostituisci',
      onConfirm: () => { if (deciso) return; deciso = true; via() },
    })
  }
  const aggiungi = (seduta) => {
    const giorno = giornoNuovo
    setGiornoNuovo(null)
    if (giorno == null || !puoiAggiungere(bozza.voci, giorno)) return
    const { bozza: nuova, indice } = conSedutaAggiunta(bozza, giorno, seduta)
    aggiorna(nuova)
    apriVoce(indice)
  }

  const togli = (indice) => {
    const voce = bozza.voci[indice]
    if (!voce) return
    const via = () => aggiorna(senzaSeduta(bozza, indice))
    if (sedutaDaCompletare(voce)) return via()
    let deciso = false
    setConferma({
      title: 'Togliere la seduta?',
      message: 'La togli da questa settimana. Finché non salvi, la settimana resta com\'era.',
      confirmLabel: 'Togli',
      onConfirm: () => { if (deciso) return; deciso = true; via() },
    })
  }

  const esci = () => {
    if (!modificata) { DEPOSITO_SCHELETRO.cancella(id); indietro(); return }
    let deciso = false
    setConferma({
      title: 'Uscire senza salvare?',
      message: 'Le modifiche a questa settimana si perdono.',
      confirmLabel: 'Esci',
      onConfirm: () => { if (deciso) return; deciso = true; DEPOSITO_SCHELETRO.cancella(id); indietro() },
    })
  }

  // `poi` (18/12/2026): «Salva e assegna» va alla riproposta invece di tornare indietro.
  const riproponi = () => navigate(`/scheletri/${encodeURIComponent(id)}/riproponi`)
  const salva = async (poi = indietro) => {
    if (salvando) return
    if (bozza.voci.some(sedutaDaCompletare)) { mostraErrore(SEDUTE_VUOTE); return }
    const giorni = giorniDaVoci(bozza.voci)
    const errore = erroreScheletro({ nome: bozza.nome, giorni })
    if (errore) { mostraErrore(errore); return }
    setSalvando(true)
    try {
      await aggiornaScheletro(id, { nome: bozza.nome, giorni })
      DEPOSITO_SCHELETRO.cancella(id)
      vibraSuccesso()
      poi()
    } catch (e) {
      console.warn('Scheletro non salvato:', e)
      if (e?.code === 'PGRST116') {
        DEPOSITO_SCHELETRO.cancella(id)
        mostraErrore(SCHELETRO_SPARITO)
        navigate(ROTTA_SETTIMANE, { replace: true })
        return
      }
      mostraErrore('Non sono riuscito a salvarlo. Controlla la connessione e riprova.')
      setSalvando(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Torna indietro" onClick={esci}
            className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
            <ChevronLeft size={19} />
          </button>
          <h1 className="flex-1 min-w-0 text-[26px] font-black tracking-tight truncate">{bozza.nome || 'Settimana'}</h1>
        </div>
      </div>

      <div className="cascata max-w-2xl mx-auto flex flex-col gap-3 mt-2">
        <label className={`${CARD} px-4 py-3.5 flex flex-col gap-1.5`}>
          <span className={LABEL}>Nome della settimana</span>
          <input aria-label="Nome della settimana" enterKeyHint="done" onKeyDown={chiudiTastieraSuInvio}
            maxLength={MAX_NOME_SCHELETRO} value={bozza.nome} placeholder="Corsa 6 giorni"
            onChange={e => aggiorna({ ...bozza, nome: e.target.value })}
            className="w-full bg-transparent text-[15.5px] font-bold text-white placeholder-[#5b6070] focus:outline-none" />
        </label>

        <BottoneDaSettimana onClick={() => setDaSettimana(true)} />
        <SettimanaScheletro voci={bozza.voci} modifica onApri={apriVoce} onTogli={togli}
          onAggiungi={(g) => setGiornoNuovo(g)} />

        {modificata && <p className="text-center text-[12.5px] font-semibold text-gray-400">Modifiche non salvate</p>}
        {/* La barra delle azioni del builder, ancorata sopra la tab bar (18/12/2026):
            una settimana è lunga, e «Salva» e «Assegna» devono stare in vista. «Salva»
            c'è sempre (il committente); toccata la settimana (o senza impronta, non si
            sa com'era) «Assegna» salva prima: «Salva e assegna». */}
        <BarraAzioni>
          <button type="button" onClick={() => salva()} disabled={salvando} className={`min-h-[52px] shrink-0 px-5 rounded-2xl ${VETRO} text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 hover:border-white/25 transition active:scale-[.97] disabled:opacity-40`}>
            <Save size={18} aria-hidden="true" />Salva
          </button>
          {modificata || !bozza.originale ? (
            <CtaPrimaria onClick={() => salva(riproponi)} disabled={salvando} icona={CalendarPlus}>Salva e assegna</CtaPrimaria>
          ) : (
            <CtaPrimaria onClick={() => { vibraScelta(); riproponi() }} disabled={salvando} icona={CalendarPlus}>Assegna</CtaPrimaria>
          )}
        </BarraAzioni>
      </div>

      {giornoNuovo != null && (
        <FoglioCategoriaSeduta giorno={GIORNI_SCHELETRO[giornoNuovo]}
          onSeduta={aggiungi} onChiudi={() => setGiornoNuovo(null)} />
      )}
      {daSettimana && <FoglioSettimanaSalvata escludi={id} onChiudi={copiaSettimana} />}
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </div>
  )
}
