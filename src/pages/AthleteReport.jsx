// Il report del SINGOLO atleta — `/report/:id`.
//
// Accanto a `/report` («com'è andata la squadra»), questa risponde a «cosa gli
// faccio fare adesso». Dal 26/12/2026 è UNA pagina per ogni periodo: la
// settimana, le ultime N, «Dal… al…». Resta a parte solo l'analisi della corsa.
//
// Riservata al coach: l'atleta che ci arriva viene rimandato alla Home e la
// pagina NON legge niente (la pagina vera sta in un componente che non si monta).
// È una guardia di interfaccia: i dati li proteggono le policy RLS.
import { useState, useEffect, lazy, Suspense } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { useAuth } from '../App'
import { traccia } from '../lib/avvioStatistiche'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import { useRegoleReport } from '../useRegoleReport'
import { useFunzione } from '../useFunzione'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { settimanaReport } from '../lib/reportSettimanale'
import { nomeAtleta } from '../lib/rigaAtleta'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { FUNZIONE_ANALISI_CORSA } from '../lib/analisiCorsa'
import { PERIODI_REPORT, SETTIMANA, leggiIntervallo, leggiPeriodo, percorsoReport, testoIntervallo } from '../lib/periodoReport'
import { FoglioRegoleReport } from '../components/FoglioRegoleReport'
import { FiltriAnalisi } from '../components/AnalisiUI'
import { TestataReportDesktop } from '../components/ReportDesktop'
import { SceltaPeriodo } from '../components/ReportUI'
import { TestataReportAtleta, BarraAtleta } from '../components/ReportAtletaUI'
import { TastoAtleti } from '../components/report/AtletiReport'
import { useScartoReport } from '../components/report/listaAtleti'
import ReportUnico from '../components/report/ReportUnico'
import { useQuadroAtleta } from '../components/report/useQuadroAtleta'
// L'analisi della corsa: pigra, il report non la paga.
const AnalisiPeriodo = lazy(() => import('../components/AnalisiPeriodo'))

const SETTIMANE_CORSA = 8

export default function AthleteReport() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { role } = useAuth()
  useEffect(() => {
    if (role === 'athlete') navigate('/', { replace: true })
    // Statistiche d'uso: il coach ha aperto il report (una volta per apertura della pagina).
    else if (role) traccia('report_aperto', { tipo: 'atleta' })
  }, [role, navigate])
  if (role === 'athlete' || !id) return null
  return <Pagina key={id} id={id} role={role} />
}

/** Cosa si sta guardando, dall'indirizzo. Marco ha solo la settimana, dai dati locali. */
function useQuando(id, analisiCorsa) {
  const [parametri] = useSearchParams()
  const esempio = eEsempio(id)
  const periodo = esempio ? SETTIMANA : leggiPeriodo(parametri)
  const intervallo = esempio ? null : leggiIntervallo(parametri)
  const lungo = intervallo ? intervallo.settimane : periodo === SETTIMANA ? null : periodo
  return { parametri, esempio, periodo, intervallo, lungo, inCorsa: !!lungo && analisiCorsa !== false && parametri.get('categoria') === 'Running' }
}

/** Sul computer «Tutti i dati» sta nella testata (`onTutti` nullo): sotto cominciano i riquadri. */
function Corsa({ id, onNomi, onTutti }) {
  return (
    <>
      {onTutti && <button type="button" onClick={onTutti} className="mt-3 h-11 px-4 rounded-full bg-white/[.08] text-[13px] font-bold text-white print:hidden">Tutti i dati</button>}
      <Suspense fallback={<div aria-hidden="true" className="mt-3 h-64 rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />}><AnalisiPeriodo atletaId={id} onNomi={onNomi} /></Suspense>
    </>
  )
}

function Pagina({ id, role }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const indietro = useIndietro('/report')
  const analisiCorsa = useFunzione(FUNZIONE_ANALISI_CORSA)
  const { parametri, esempio, periodo, intervallo, lungo, inCorsa } = useQuando(id, analisiCorsa)
  const [scarto, setScarto] = useScartoReport()
  // L'istante si fissa all'apertura: da qui dipendono settimana, fermo e finestre.
  const [oggi] = useState(() => new Date())
  // [lui, l'altro] quando la corsa mette a confronto due atleti: la testata li dice tutti e due.
  const [nomi, setNomi] = useState(null)
  const { regole, manca, lettura, salva: salvaRegole } = useRegoleReport()
  const [regoleAperte, setRegoleAperte] = useState(false)
  const desktop = eDesktop(useSchermoLargo(), role)
  const dati = useQuadroAtleta(id, { scarto, lungo: intervallo ? null : lungo, da: intervallo?.da, a: intervallo?.a, regole, oggi, uid: user?.id })

  const settimana = settimanaReport(oggi, scarto)
  const date = intervallo && testoIntervallo(intervallo)
  const nome = dati.atleta ? nomeAtleta(dati.atleta) : dati.stato === 'carico' ? ' ' : 'Atleta'
  const titolo = inCorsa && nomi ? <>{nomi[0]} <span className="text-brand">vs {nomi[1]}</span></> : nome

  // Il confronto (`con`) resta quando si cambia periodo: `percorsoReport` lo toglie da sé sulla settimana.
  const resta = { atletaId: id, categoria: parametri.get('categoria'), con: parametri.get('con') }
  const vai = (cambi) => navigate(percorsoReport({ ...resta, ...cambi }))
  const quando = intervallo ? { da: intervallo.da, a: intervallo.a } : { periodo: lungo || SETTIMANE_CORSA }
  const cambiaSettimana = (delta) => setScarto(s => Math.min(0, s + delta))

  const comuni = {
    avanti: scarto < 0, lungo, date,
    onPrecedente: () => cambiaSettimana(-1), onSuccessiva: () => cambiaSettimana(1),
    sceltaPeriodo: esempio ? null : (
      <SceltaPeriodo periodo={periodo} periodi={PERIODI_REPORT} onCambia={(p) => vai({ periodo: p })}
        intervallo={intervallo} onIntervallo={({ da, a }) => vai({ da, a })} />
    ),
  }
  const apriScheda = () => navigate(`/athletes/${id}`)
  const crea = () => navigate('/create')
  const tuttiIDati = () => vai({ ...quando, categoria: null, con: null })
  const corpo = inCorsa ? <Corsa id={id} onNomi={setNomi} onTutti={desktop ? null : tuttiIDati} /> : (
    <ReportUnico atletaId={id} desktop={desktop} dati={dati} oggi={oggi} onRegole={() => setRegoleAperte(true)}
      periodo={date || (lungo ? `Ultime ${lungo} settimane` : `Settimana ${settimana.etichetta}`)}
      onSeduta={(s) => s.workoutId && navigate(percorsoSeduta(s.workoutId, { atletaId: id, awId: s.id }))}
      onCorsa={analisiCorsa && !esempio ? () => vai({ ...quando, categoria: 'Running' }) : null} />
  )
  // `key={lettura}` sul foglio: se le regole arrivano a foglio aperto, riparte da quelle vere.
  const foglioRegole = regoleAperte && (
    <FoglioRegoleReport key={lettura} regole={regole} manca={manca} lettura={lettura} onSalva={salvaRegole} onChiudi={() => setRegoleAperte(false)} />
  )

  if (desktop) return (
    <div data-disposizione="desktop" className="contents">
      <TestataReportDesktop {...comuni} titolo={titolo} foto={dati.atleta?.photo_url || null}
        giorni={dati.giorni || `Settimana ${settimana.numero} · ${settimana.etichetta}${settimana.corrente ? ' · in corso' : ''}`}
        strumenti={inCorsa ? <FiltriAnalisi onStampa={() => window.print()} onTutti={tuttiIDati} /> : null}
        onScheda={apriScheda} onCrea={crea} onRegole={inCorsa ? null : () => setRegoleAperte(true)} />
      <TastoAtleti />
      <div className="cascata col-start-2 row-start-2 min-w-0">{corpo}</div>
      {foglioRegole}
    </div>
  )
  return (
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      <TestataReportAtleta {...comuni} nome={titolo} foto={dati.atleta?.photo_url} etichetta={settimana.etichetta}
        numero={settimana.numero} corrente={settimana.corrente} onIndietro={indietro} />
      <TastoAtleti />
      <div className="cascata">{corpo}</div>
      {!inCorsa && <BarraAtleta onScheda={apriScheda} onCrea={crea} />}
      {foglioRegole}
    </div>
  )
}
