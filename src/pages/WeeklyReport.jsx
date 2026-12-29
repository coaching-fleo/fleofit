// Il report della SQUADRA — `/report`: «com'è andata, e chi guardo per primo».
//
// Dal 29/12/2026 è UNA pagina per ogni periodo, nello stile di quello dell'atleta:
// la settimana, le ultime N, «Dal… al…». Solo la categoria Corsa su un periodo lungo
// apre la sua analisi (`ListaCorsaSquadra`), se l'interruttore è acceso.
//
// 🔒 Riservata al coach: l'atleta che ci arriva viene rimandato alla Home e la pagina
// NON legge niente (la pagina vera sta in un componente che non si monta). È una
// guardia di interfaccia: i dati li proteggono le policy RLS.
import { useState, useEffect, lazy, Suspense } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { useAuth } from '../App'
import { traccia } from '../lib/avvioStatistiche'
import { useIndietro } from '../useIndietro'
import { useFunzione } from '../useFunzione'
import { useRegoleReport } from '../useRegoleReport'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { CATEGORIE_ANALISI } from '../lib/analisi'
import { FUNZIONE_ANALISI_CORSA } from '../lib/analisiCorsa'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { esportaTabella } from '../lib/esportaTabella'
import { PERIODI_REPORT, SETTIMANA, leggiIntervallo, leggiPeriodo, percorsoReport, testoIntervallo } from '../lib/periodoReport'
import ErroreCaricamento from '../components/ErroreCaricamento'
import { FiltriAnalisi } from '../components/AnalisiUI'
import { FoglioRegoleReport } from '../components/FoglioRegoleReport'
import { TestataReportDesktop } from '../components/ReportDesktop'
import { SceltaPeriodo, TestataReport, VuotoReport } from '../components/ReportUI'
import { TastoAtleti } from '../components/report/AtletiReport'
import { useScartoReport } from '../components/report/listaAtleti'
import SquadraUnica from '../components/report/SquadraUnica'
import { useQuadroSquadra } from '../components/report/useQuadroSquadra'
// L'analisi della corsa: pigra, il report non la paga.
const ListaCorsaSquadra = lazy(() => import('../components/corsa/analisi/ListaCorsaSquadra'))

export default function WeeklyReport() {
  const navigate = useNavigate()
  const { role } = useAuth()
  useEffect(() => {
    if (role === 'athlete') navigate('/', { replace: true })
    // Statistiche d'uso: il coach ha aperto il report (una volta per apertura della pagina).
    else if (role) traccia('report_aperto', { tipo: 'settimanale' })
  }, [role, navigate])
  if (role === 'athlete') return null
  return <Pagina role={role} />
}

/** Cosa si sta guardando, dall'indirizzo: periodo, date libere, categoria. */
function useQuando() {
  const [parametri] = useSearchParams()
  const periodo = leggiPeriodo(parametri)
  const intervallo = leggiIntervallo(parametri)
  const scritta = parametri.get('categoria')
  return {
    periodo, intervallo, categoria: CATEGORIE_ANALISI.includes(scritta) ? scritta : null,
    lungo: intervallo ? intervallo.settimane : periodo === SETTIMANA ? null : periodo,
  }
}

const Attesa = () => <div aria-busy="true" aria-label="Sto leggendo i dati" className="h-[520px] rounded-[22px] bg-[#1c1c1f] animate-pulse" />

function Pagina({ role }) {
  const navigate = useNavigate()
  const indietro = useIndietro('/')
  const { periodo, intervallo, categoria, lungo } = useQuando()
  const analisiCorsa = useFunzione(FUNZIONE_ANALISI_CORSA)
  const [scarto, setScarto] = useScartoReport()
  // L'istante si fissa all'apertura: da qui dipendono settimana, fermo e finestre.
  const [oggi] = useState(() => new Date())
  const { regole, manca, lettura, salva: salvaRegole } = useRegoleReport()
  const [regoleAperte, setRegoleAperte] = useState(false)
  const desktop = eDesktop(useSchermoLargo(), role)
  const dati = useQuadroSquadra({ attivo: !!role, scarto, lungo: intervallo ? null : lungo, da: intervallo?.da, a: intervallo?.a, categoria, regole, oggi })

  const eLungo = !!lungo
  useEffect(() => { if (eLungo) traccia('report_aperto', { tipo: 'analisi' }) }, [eLungo])

  const settimana = dati.settimane.at(-1)
  const primo = dati.settimane[0].da
  const date = intervallo && testoIntervallo(intervallo)
  const inCorsa = eLungo && categoria === 'Running' && analisiCorsa !== false

  // La settimana non sta nell'indirizzo, la categoria sì: anche lì il filtro resta.
  const vai = ({ periodo: p = SETTIMANA, da = null, a = null, categoria: c = categoria }) => {
    const percorso = percorsoReport({ periodo: p, da, a, categoria: c })
    navigate(percorso === '/report' && c ? `/report?categoria=${c}` : percorso)
  }
  const quando = intervallo ? { da: intervallo.da, a: intervallo.a } : { periodo }
  // Dalla settimana, l'analisi della corsa si apre sulle date di quella settimana.
  const apriCorsa = () => {
    const oggiIso = format(oggi, 'yyyy-MM-dd')
    vai({ ...(eLungo ? quando : { da: settimana.da, a: settimana.a < oggiIso ? settimana.a : oggiIso }), categoria: 'Running' })
  }
  const apriAtleta = (p) => navigate(percorsoReport({ atletaId: p.id, ...quando }))
  const cambiaSettimana = (delta) => setScarto(s => Math.min(0, s + delta))
  const apriFeedback = (f) => navigate(f.workoutId ? percorsoSeduta(f.workoutId, { atletaId: f.atletaId, awId: f.id }) : `/athletes/${f.atletaId}`)

  const contenuto = dati.stato === 'carico' || (inCorsa && analisiCorsa === null) ? <Attesa /> : dati.stato === 'errore' ? (
    <ErroreCaricamento titolo="Non sono riuscito a leggere il report"
      testo="Controlla la connessione e riprova: meglio non dirti niente che mostrarti una squadra ferma che ferma non è." onRiprova={dati.riprova} />
  ) : dati.stato === 'vuoto' ? (
    <VuotoReport titolo="Nessun atleta in rubrica" dettaglio="Il report nasce dagli allenamenti che assegni: aggiungi un atleta per cominciare." />
  ) : inCorsa ? (
    <Suspense fallback={<Attesa />}><ListaCorsaSquadra atleti={dati.atleti} da={primo} a={settimana.a} periodo={periodo} intervallo={intervallo} /></Suspense>
  ) : (
    // La chiave fa ripartire filtro ed elenchi aperti quando cambiano i giorni che si guardano.
    <SquadraUnica key={`${primo}|${settimana.a}`} dati={dati} desktop={desktop} oggi={oggi}
      periodo={date || (lungo ? `Ultime ${lungo} settimane` : `Settimana ${settimana.etichetta}`)}
      onAtleta={apriAtleta} onAssegna={(a) => navigate(`/athletes/${a.id}`)} onCrea={() => navigate('/create')}
      onFeedback={apriFeedback} onCorsa={analisiCorsa ? apriCorsa : null} />
  )
  // Sul computer i filtri stanno nella testata, accanto al periodo: sotto cominciano i riquadri.
  const giorni = lungo ? testoIntervallo({ da: primo, a: settimana.a }, oggi) : ''
  const filtri = (
    <FiltriAnalisi intervallo={desktop ? '' : giorni}
      categorie={CATEGORIE_ANALISI} categoria={categoria} onCategoria={(c) => vai({ ...quando, categoria: c })}
      onEsporta={desktop && dati.stato === 'pronto' ? () => esportaTabella(dati.righe, dati.settimane.length) : null} onStampa={desktop ? () => window.print() : null} />
  )

  const comuni = {
    avanti: scarto < 0, lungo, date,
    onPrecedente: () => cambiaSettimana(-1), onSuccessiva: () => cambiaSettimana(1),
    onRegole: inCorsa ? null : () => setRegoleAperte(true),
    sceltaPeriodo: <SceltaPeriodo periodo={periodo} periodi={PERIODI_REPORT} onCambia={(p) => vai({ periodo: p })} intervallo={intervallo} onIntervallo={vai} />,
  }
  // `key={lettura}` sul foglio: se le regole arrivano a foglio aperto, riparte da quelle vere.
  const foglioRegole = regoleAperte && (
    <FoglioRegoleReport key={lettura} regole={regole} manca={manca} lettura={lettura} onSalva={salvaRegole} onChiudi={() => setRegoleAperte(false)} />
  )

  if (desktop) return (
    <div data-disposizione="desktop" className="contents">
      <TestataReportDesktop {...comuni} titolo="Report" strumenti={filtri}
        giorni={giorni || `Settimana ${settimana.numero} · ${settimana.etichetta}${settimana.corrente ? ' · in corso' : ''}`} />
      <TastoAtleti />
      <div className="cascata col-start-2 row-start-2 min-w-0 mt-3 flex flex-col gap-3">{contenuto}</div>
      {foglioRegole}
    </div>
  )
  return (
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      {/* La testata è `sticky`, è la cornice della pagina: resta fuori dalla cascata. */}
      <TestataReport {...comuni} etichetta={settimana.etichetta} numero={settimana.numero} corrente={settimana.corrente} onIndietro={indietro} />
      <TastoAtleti />
      <div className="cascata mt-3 flex flex-col gap-3">{filtri}{contenuto}</div>
      {foglioRegole}
    </div>
  )
}
