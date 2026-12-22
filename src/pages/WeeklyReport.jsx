// Il report settimanale del coach — BACKLOG #27 («Coach Copilot»).
//
// Perché esiste: l'app dice al coach cosa succede OGGI (la Home) e com'è andato
// UN atleta (la scheda). La settimana della squadra — la domanda su cui si
// programma quella dopo — non la diceva nessuno: si ricavava aprendo una
// scheda alla volta e tenendo a mente i numeri.
//
// 🔒 È l'unica schermata dell'app riservata al coach in senso stretto: non
// esiste una versione «atleta» di questa pagina, e l'atleta che ci arriva viene
// rimandato alla Home (stessa guardia di `Athletes`). ⚠️ La guardia è di
// interfaccia, non di sicurezza: i dati sono già protetti dalle policy RLS, e
// un atleta che chiamasse l'API riceverebbe le sue righe e basta.
//
// Nessun campo di Supabase cambia forma, nessuna colonna nuova: tutto il
// report esce da due letture su tabelle esistenti. Il calcolo sta in
// `src/lib/reportSettimanale.js`, il disegno in `src/components/ReportUI.jsx`,
// e qui restano la rete e le destinazioni.

import ErroreCaricamento from '../components/ErroreCaricamento'
import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react'
import { traccia } from '../lib/avvioStatistiche'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { format, startOfDay } from 'date-fns'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import { useRegoleReport } from '../useRegoleReport'
import { FoglioRegoleReport } from '../components/FoglioRegoleReport'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { TestataReportDesktop } from '../components/ReportDesktop'
import { escludiDallaRubrica } from '../lib/constants'
import { FINESTRA_STORICO } from '../lib/statisticheCoach'
import {
  reportSettimanale, settimanaReport, SETTIMANE_CRONICO, FEEDBACK_IN_REPORT,
} from '../lib/reportSettimanale'
import { IntestazioneSezione } from '../components/ArchivioUI'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import {
  TestataReport, EroeSettimana, BentoSettimana, FasciaAzioni, NessunaAzione,
  RigaReport, NotaCarico, MixCorsie, SezioneProgramma, FeedbackReport,
  SezionePausa, VuotoReport, ScheletroReport,
  SceltaPeriodo,
} from '../components/ReportUI'
import { PERIODI_REPORT, SETTIMANA, leggiIntervallo, leggiPeriodo, percorsoReport, testoIntervallo } from '../lib/periodoReport'
// I grafici del periodo lungo (quello che era Analisi): pigri, la settimana non li paga.
const AnalisiPeriodo = lazy(() => import('../components/AnalisiPeriodo'))

const iso = (d) => format(d, 'yyyy-MM-dd')

export default function WeeklyReport() {
  const [atleti, setAtleti] = useState([])
  const [assegnazioni, setAssegnazioni] = useState([])
  const [caricato, setCaricato] = useState(false)
  // «Riprova» dopo una lettura fallita (review UX del 20/12/2026): rilegge da capo.
  const [tentativo, setTentativo] = useState(0)
  const riprova = () => { setCaricato(false); setTentativo(t => t + 1) }
  const [errore, setErrore] = useState(false)
  const [caricatoIl, setCaricatoIl] = useState(() => Date.now())
  const [scarto, setScarto] = useState(0)
  const [soloAzioni, setSoloAzioni] = useState(false)
  const [feedbackEspanso, setFeedbackEspanso] = useState(false)
  const navigate = useNavigate()
  const indietro = useIndietro('/')
  // Lo zoom nel tempo: `?periodo=8` mostra le ultime 8 settimane (era Analisi).
  const [parametri] = useSearchParams()
  const periodo = leggiPeriodo(parametri)
  // «Dal… al…» (`?da=&a=`) vince sulle settimane.
  const intervallo = leggiIntervallo(parametri)
  const lungo = intervallo ? intervallo.settimane : periodo === SETTIMANA ? null : periodo
  const date = intervallo && testoIntervallo(intervallo)
  const cambiaPeriodo = (p) => navigate(percorsoReport({ periodo: p, categoria: p === SETTIMANA ? null : parametri.get('categoria') }))
  const cambiaDate = ({ da, a }) => navigate(percorsoReport({ da, a, categoria: parametri.get('categoria') }))
  const { role, user } = useAuth()
  // `key={lettura}` sul foglio: se le regole arrivano a foglio aperto, riparte da quelle vere.
  const { regole, manca, lettura, salva: salvaRegole } = useRegoleReport()
  const [regoleAperte, setRegoleAperte] = useState(false)
  // Sul desktop (solo coach) la stessa pagina va su due colonne: i pezzi sono
  // gli stessi del telefono, cambia solo come sono disposti.
  const desktop = eDesktop(useSchermoLargo(), role)

  useEffect(() => {
    if (role === 'athlete') navigate('/', { replace: true })
  }, [role, navigate])

  // Statistiche d'uso: il coach ha aperto il report (una volta per apertura della pagina).
  useEffect(() => {
    if (role && role !== 'athlete') traccia('report_aperto', { tipo: 'settimanale' })
  }, [role])

  useEffect(() => {
    if (role === 'athlete') return
    let vivo = true

    const carica = async () => {
      const adesso = new Date()
      const settimana = settimanaReport(adesso, scarto)

      // Una finestra sola per tutte le domande del report: indietro fino a
      // FINESTRA_STORICO — la stessa della Home coach, così «fermo da oltre»
      // vuol dire la stessa cosa nelle due schermate — e avanti di una
      // settimana intera, che è la copertura da programmare.
      const da = iso(new Date(startOfDay(settimana.inizio).getTime() - FINESTRA_STORICO * 86400000))
      const a = iso(new Date(startOfDay(settimana.fine).getTime() + 7 * 86400000))

      const [atletiRes, assRes] = await Promise.all([
        // `notes` serve alla pausa: lo stato vive dentro la nota che il coach
        // scrive per l'atleta, perché lo schema è congelato (§9-decies).
        supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
        supabase.from('athlete_workouts')
          .select('id, athlete_id, completed_date, status, notes, voice_note_url, workouts(id, title, sections)')
          .gte('completed_date', da).lte('completed_date', a)
          .order('completed_date', { ascending: false })
          .limit(1500),
      ])
      if (!vivo) return

      // ⚠️ Una lettura fallita NON si inghiotte (§9-quater): senza righe il
      // report direbbe «nessun allenamento questa settimana», che è la stessa
      // immagine di una settimana davvero vuota. Un errore travestito da dato
      // è il difetto peggiore di questa pagina.
      const guasto = atletiRes.error || assRes.error
      if (guasto) console.error('Report settimanale, lettura fallita:', guasto)
      setErrore(!!guasto)
      if (guasto) { setCaricato(true); return }

      // ⚠️ L'account del coach è una riga di `athletes` come le altre, ma non è
      // un atleta che si segue: se resta dentro compare fra chi «richiede
      // attenzione» ogni volta che il coach non si allena, e falsa aderenza,
      // carico e copertura. Stesso filtro di `Athletes` e della Home coach.
      setAtleti(escludiDallaRubrica(atletiRes.data).filter(x => x?.id))
      setAssegnazioni(assRes.data || [])
      // L'istante si fissa quando i dati arrivano, non durante il render: da
      // qui dipendono la settimana, chi è fermo e ogni finestra del report, e
      // `Date.now()` nel render darebbe due render con conteggi diversi.
      setCaricatoIl(Date.now())
      setCaricato(true)
    }

    carica()
    return () => { vivo = false }
  }, [role, scarto, user?.id, tentativo])

  const oggi = useMemo(() => new Date(caricatoIl), [caricatoIl])

  const report = useMemo(
    () => reportSettimanale(atleti, assegnazioni, { oggi, scarto, regole }),
    [atleti, assegnazioni, oggi, scarto, regole]
  )

  /**
   * Chi chiede un'azione ADESSO.
   *
   * ⚠️ «Senza programma» resta fuori di proposito: a quella condizione risponde
   * la sezione «Settimana prossima», che dice cosa fare e come farlo. Metterla
   * anche qui vorrebbe dire due allarmi per lo stesso atleta con due risposte
   * diverse, ed è il modo in cui un allarme smette di significare qualcosa.
   */
  const azioni = useMemo(
    () => [...report.gruppi.fermo, ...report.gruppi.scarica, ...report.gruppi.aderenza],
    [report]
  )

  const dettaglioAzioni = useMemo(() => [
    report.gruppi.fermo.length ? `${report.gruppi.fermo.length} da richiamare` : null,
    report.gruppi.scarica.length ? `${report.gruppi.scarica.length} da scaricare` : null,
    report.gruppi.aderenza.length ? `${report.gruppi.aderenza.length} con aderenza bassa` : null,
  ].filter(Boolean).join(' · '), [report])

  // ⚠️ Due destinazioni diverse, e non è un dettaglio. Una riga della lista
  // porta al report DI QUELL'ATLETA — è il seguito naturale della domanda «chi
  // guardo per primo». Il bottone «Assegna» porta invece alla sua scheda, che è
  // il posto in cui si assegna: mandare «Assegna» al report vorrebbe dire un
  // bottone che promette un'azione e apre una lettura.
  const apriReport = useCallback((a) => navigate(`/report/${a.id}`), [navigate])
  const apriAtleta = useCallback((a) => navigate(`/athletes/${a.id}`), [navigate])
  const apriFeedback = useCallback((f) => {
    // Il formato del deep link ai workout, lo stesso di `notifications.route`.
    if (f.workoutId) navigate(percorsoSeduta(f.workoutId, { atletaId: f.atletaId, awId: f.id }))
    else navigate(`/athletes/${f.atletaId}`)
  }, [navigate])

  const cambiaSettimana = (delta) => {
    setScarto(s => Math.min(0, s + delta))
    setSoloAzioni(false)
    setFeedbackEspanso(false)
  }

  const { settimana, squadra, prossima, feedback } = report
  const righe = soloAzioni ? azioni : report.righe
  const vuota = squadra.assegnati === 0 && squadra.daVenire === 0 && report.righe.length > 0

  // I pezzi della pagina, scritti una volta (stesso schema della scheda
  // atleta): il telefono li impila nell'ordine di sempre, il desktop li
  // dispone su due colonne — a sinistra la settimana e gli atleti, a destra
  // ciò che si fa dopo (programmare, leggere i feedback).
  const pEroe = (
    <EroeSettimana
      percentuale={squadra.percentuale}
      completati={squadra.completati}
      assegnati={squadra.assegnati}
      daVenire={squadra.daVenire}
      trascorsi={settimana.trascorsi}
      corrente={settimana.corrente}
      atleti={squadra.atleti}
      frase={report.frase}
    />
  )
  const pBento = !vuota && <BentoSettimana squadra={squadra} />
  const pAzioni = azioni.length > 0 ? (
    <FasciaAzioni
      attiva={soloAzioni}
      onApri={() => setSoloAzioni(v => !v)}
      testo={`${azioni.length} ${azioni.length === 1 ? 'atleta richiede' : 'atleti richiedono'} un'azione`}
      dettaglio={dettaglioAzioni}
    />
  ) : (
    <NessunaAzione atleti={squadra.atleti} />
  )
  const pRighe = (
    <>
      <IntestazioneSezione
        etichetta={soloAzioni ? 'Da fare adesso' : 'Atleta per atleta'}
        conteggio={soloAzioni ? `${righe.length}` : 'Fatti / assegnati'}
      />
      <div className="flex flex-col gap-2">
        {righe.map(r => <RigaReport key={r.id} riga={r} onApri={apriReport} />)}
      </div>
      <NotaCarico settimane={SETTIMANE_CRONICO} />
    </>
  )
  const pMix = <MixCorsie corsie={report.corsie} totale={squadra.assegnati + squadra.daVenire} />
  const pProgramma = prossima.utile && (
    <SezioneProgramma prossima={prossima} onApriAtleta={apriAtleta} onCrea={() => navigate('/create')} />
  )
  const pFeedback = feedback.length > 0 && (
    <FeedbackReport
      elementi={feedback}
      mostrate={FEEDBACK_IN_REPORT}
      espanso={feedbackEspanso}
      onEspandi={() => setFeedbackEspanso(true)}
      onApri={apriFeedback}
    />
  )
  const pPausa = report.inPausa.length > 0 && <SezionePausa righe={report.inPausa} />

  const stato = !caricato ? <ScheletroReport /> : errore ? (
    <ErroreCaricamento
      titolo="Non sono riuscito a leggere la settimana"
      testo="Controlla la connessione e riprova: meglio non dirti niente che dirti una settimana vuota che vuota non è."
      onRiprova={riprova} />
  ) : report.righe.length === 0 ? (
    <VuotoReport titolo="Nessun atleta in rubrica"
      dettaglio="Il report nasce dagli allenamenti che assegni: aggiungi un atleta per cominciare. 🏃" />
  ) : null

  const pScelta = <SceltaPeriodo periodo={periodo} periodi={PERIODI_REPORT} onCambia={cambiaPeriodo}
    intervallo={intervallo} onIntervallo={cambiaDate} />
  const pPeriodo = lungo && (
    <Suspense fallback={<div aria-hidden="true" className="mt-3 h-64 rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />}><AnalisiPeriodo /></Suspense>
  )

  const pFoglioRegole = regoleAperte && (
    <FoglioRegoleReport key={lettura} regole={regole} manca={manca} lettura={lettura} onSalva={salvaRegole} onChiudi={() => setRegoleAperte(false)} />
  )

  if (desktop) {
    return (
      <div className="px-8 max-w-[1280px] desktop-largo mx-auto pb-[var(--fondo-pagina)]">
        <TestataReportDesktop
          titolo="Report"
          settimana={`Settimana ${settimana.numero} · ${settimana.etichetta}${settimana.corrente ? ' · in corso' : ''}`}
          avanti={scarto < 0}
          onPrecedente={() => cambiaSettimana(-1)}
          onSuccessiva={() => cambiaSettimana(1)}
          onRegole={() => setRegoleAperte(true)}
          lungo={lungo} date={date} sceltaPeriodo={pScelta}
        />
        {pFoglioRegole}
        {lungo ? <div className="cascata">{pPeriodo}</div> : stato ? <div className="cascata max-w-2xl">{stato}</div> : (
          <div data-disposizione="desktop" className="cascata grid grid-cols-12 gap-x-6 items-start">
            <div className="col-span-7 flex flex-col">
              {pEroe}
              {pBento}
              {pAzioni}
              {pRighe}
            </div>
            <div className="col-span-5 flex flex-col">
              {pProgramma}
              {pFeedback}
              {pMix}
              {pPausa}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      <TestataReport
        etichetta={settimana.etichetta}
        numero={settimana.numero}
        corrente={settimana.corrente}
        avanti={scarto < 0}
        onIndietro={indietro}
        onPrecedente={() => cambiaSettimana(-1)}
        onSuccessiva={() => cambiaSettimana(1)}
        onRegole={() => setRegoleAperte(true)}
        lungo={lungo} date={date} sceltaPeriodo={pScelta}
      />
      {pFoglioRegole}

      {/* ⚠️ L'involucro esiste perché `TestataReport` è `sticky`: è la cornice
          della pagina, non il contenuto, e non deve entrare (stessa regola di
          archivio e rubrica). Mettere `cascata` sulla radice la includerebbe
          fra i figli. Un div nudo non cambia il layout: la radice non è flex,
          quindi i margini dei figli attraversano l'involucro come prima. */}
      <div className="cascata">
      {pPeriodo || stato || (
        <>
          {pEroe}
          {pBento}
          {pAzioni}
          {pRighe}
          {pMix}
          {pProgramma}
          {pFeedback}
          {pPausa}
        </>
      )}
      </div>
    </div>
  )
}
