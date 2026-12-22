// Il report settimanale del SINGOLO atleta — `/report/:id`.
//
// Perché esiste accanto a `/report`: quello risponde a «com'è andata la
// squadra», che è triage — chi guardare per primo. Questa risponde a «cosa gli
// faccio fare adesso», e per rispondere serve altro materiale: le sedute una
// per una, i movimenti che ha davvero fatto con che carichi, e le quattro
// settimane precedenti come metro di paragone.
//
// 🔒 Riservata al coach, come `/report`: l'atleta che ci arriva viene rimandato
// alla Home e la pagina NON legge niente. ⚠️ È una guardia di interfaccia, non
// di sicurezza — i dati sono già protetti dalle policy RLS.
//
// Il calcolo sta in `src/lib/reportAtleta.js`, il disegno in
// `src/components/ReportAtletaUI.jsx`, e qui restano la rete e le destinazioni.

import ErroreCaricamento from '../components/ErroreCaricamento'
import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react'
import { traccia } from '../lib/avvioStatistiche'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { format, startOfDay } from 'date-fns'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import { useRegoleReport } from '../useRegoleReport'
import { FoglioRegoleReport } from '../components/FoglioRegoleReport'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { TestataReportDesktop } from '../components/ReportDesktop'
import { FINESTRA_STORICO } from '../lib/statisticheCoach'
import { settimanaReport, SETTIMANE_CRONICO } from '../lib/reportSettimanale'
import { reportAtleta, MOVIMENTI_IN_PAGINA } from '../lib/reportAtleta'
import { nomeAtleta } from '../lib/rigaAtleta'
import { IntestazioneSezione } from '../components/ArchivioUI'
import { VuotoReport } from '../components/ReportUI'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { leggiAttivitaPeriodoEsito } from '../lib/attivitaGarmin'
import { leggiGiornate, GIORNI_RIFERIMENTO } from '../lib/recuperoGarmin'
import { vociRecap, finestraAttivita } from '../lib/recapOrologio'
import { RecapOrologio } from '../components/RecapOrologioUI'
import { leggiDettagliCorsa } from '../lib/attivitaGarmin'
import { SceltaPeriodo } from '../components/ReportUI'
import { PERIODI_REPORT, SETTIMANA, leggiIntervallo, leggiPeriodo, percorsoReport, testoIntervallo } from '../lib/periodoReport'
// I grafici del periodo lungo (quello che era Analisi): pigri, la settimana non li paga.
const AnalisiPeriodo = lazy(() => import('../components/AnalisiPeriodo'))
import {
  TestataReportAtleta, ProposteSettimana, NumeriAtleta, AndamentoSettimane,
  Diario, Movimenti, BarraAtleta, VuotoDiario, ScheletroAtleta,
} from '../components/ReportAtletaUI'

const iso = (d) => format(d, 'yyyy-MM-dd')

export default function AthleteReport() {
  const { id } = useParams()
  // Lo zoom nel tempo: `?periodo=8` mostra le sue ultime 8 settimane (era Analisi).
  const [parametri] = useSearchParams()
  const periodo = leggiPeriodo(parametri)
  // Marco non ha un'analisi sul periodo: solo la settimana, dai dati locali.
  // «Dal… al…» (`?da=&a=`) vince sulle settimane.
  const intervallo = eEsempio(id) ? null : leggiIntervallo(parametri)
  const lungo = intervallo ? intervallo.settimane : periodo === SETTIMANA || eEsempio(id) ? null : periodo
  const date = intervallo && testoIntervallo(intervallo)
  // [lui, l'altro] quando la corsa mette a confronto due atleti: la testata li dice tutti e due.
  const [nomi, setNomi] = useState(null)
  const [atleta, setAtleta] = useState(null)
  const [righe, setRighe] = useState([])
  const [caricato, setCaricato] = useState(false)
  // «Riprova» dopo una lettura fallita (review UX del 20/12/2026): rilegge da capo.
  const [tentativo, setTentativo] = useState(0)
  const riprova = () => { setCaricato(false); setTentativo(t => t + 1) }
  const [errore, setErrore] = useState(false)
  const [caricatoIl, setCaricatoIl] = useState(() => Date.now())
  const [scarto, setScarto] = useState(0)
  const [movimentiEspansi, setMovimentiEspansi] = useState(false)
  const [attivita, setAttivita] = useState([])
  const [orologioGuasto, setOrologioGuasto] = useState(false)
  const [giornate, setGiornate] = useState([])
  const navigate = useNavigate()
  const indietro = useIndietro('/report')
  const { role, user } = useAuth()
  // `key={lettura}` sul foglio: se le regole arrivano a foglio aperto, riparte da quelle vere.
  const { regole, manca, lettura, salva: salvaRegole } = useRegoleReport()
  const [regoleAperte, setRegoleAperte] = useState(false)
  const desktop = eDesktop(useSchermoLargo(), role)

  useEffect(() => {
    if (role === 'athlete') navigate('/', { replace: true })
  }, [role, navigate])

  // Statistiche d'uso: il coach ha aperto il report (una volta per apertura della pagina).
  useEffect(() => {
    if (role && role !== 'athlete') traccia('report_aperto', { tipo: 'atleta' })
  }, [role])

  useEffect(() => {
    if (role === 'athlete' || !id) return
    let vivo = true

    const carica = async () => {
      // Marco, l'atleta di esempio: i dati stanno sul dispositivo, niente database.
      if (eEsempio(id)) {
        const m = await import('../lib/atletaEsempio')
        if (!vivo) return
        setAtleta(m.atletaEsempio())
        setRighe(m.assegnazioniEsempio(new Date(), user?.id))
        setAttivita([])
        setGiornate([])
        setOrologioGuasto(false)
        setErrore(false)
        setCaricatoIl(Date.now())
        setCaricato(true)
        return
      }
      const adesso = new Date()
      const settimana = settimanaReport(adesso, scarto)

      // La stessa finestra del report squadra — indietro fino a
      // FINESTRA_STORICO, così «fermo da oltre» vuol dire la stessa cosa nelle
      // due schermate — e avanti di una settimana, che è la copertura da
      // programmare. Qui però è di UN atleta solo: niente join su `athletes`,
      // e un ordine di grandezza di righe in meno.
      const da = iso(new Date(startOfDay(settimana.inizio).getTime() - FINESTRA_STORICO * 86400000))
      const a = iso(new Date(startOfDay(settimana.fine).getTime() + 7 * 86400000))

      // Il recap: le attività dell'orologio della settimana e le giornate, con
      // i 28 giorni prima per il riferimento personale del recupero.
      const daGiornate = iso(new Date(startOfDay(settimana.inizio).getTime() - GIORNI_RIFERIMENTO * 86400000))
      const fin = finestraAttivita(settimana)
      leggiAttivitaPeriodoEsito(supabase, id, fin.da, fin.a).then(r => { if (vivo) { setAttivita(r.righe); setOrologioGuasto(r.guasto) } })
      leggiGiornate(supabase, id, daGiornate, settimana.a).then(r => { if (vivo) setGiornate(r) }).catch(() => {})

      const [atletaRes, assRes] = await Promise.all([
        supabase.from('athletes').select('id, name, surname, photo_url, notes').eq('id', id).maybeSingle(),
        supabase.from('athlete_workouts')
          .select('id, athlete_id, completed_date, status, notes, voice_note_url, workouts(id, title, sections)')
          .eq('athlete_id', id)
          .gte('completed_date', da).lte('completed_date', a)
          .order('completed_date', { ascending: false })
          .limit(400),
      ])
      if (!vivo) return

      // ⚠️ Una lettura fallita NON si inghiotte (§9-quater): senza righe questa
      // pagina direbbe «non si è allenato» e proporrebbe di sentirlo. Un errore
      // travestito da dato, su una pagina che poi ti fa scrivere l'allenamento.
      const guasto = atletaRes.error || assRes.error
      if (guasto) console.error('Report atleta, lettura fallita:', guasto)
      setErrore(!!guasto)
      if (!guasto) {
        setAtleta(atletaRes.data || null)
        setRighe(assRes.data || [])
      }
      setCaricatoIl(Date.now())
      setCaricato(true)
    }

    carica()
    return () => { vivo = false }
  }, [role, id, scarto, user?.id, tentativo])

  // L'istante si fissa quando i dati arrivano, non durante il render: da qui
  // dipendono la settimana, il fermo e ogni finestra della pagina.
  const oggi = useMemo(() => new Date(caricatoIl), [caricatoIl])
  const report = useMemo(() => reportAtleta(righe, { oggi, scarto, regole }), [righe, oggi, scarto, regole])

  const apriSeduta = useCallback((s) => {
    // Il formato del deep link ai workout, lo stesso di `notifications.route`.
    if (s.workoutId) navigate(percorsoSeduta(s.workoutId, { atletaId: id, awId: s.id }))
  }, [navigate, id])

  const cambiaSettimana = (delta) => {
    setScarto(s => Math.min(0, s + delta))
    setMovimentiEspansi(false)
  }

  const { settimana, misure, carico, sessioni, movimenti } = report
  const nome = atleta ? nomeAtleta(atleta) : 'Atleta'

  const stato = !caricato ? <ScheletroAtleta /> : errore ? (
    <ErroreCaricamento
      titolo="Non sono riuscito a leggere la settimana"
      testo="Controlla la connessione e riprova: meglio non dirti niente che proporti un allenamento su dati che non sono arrivati."
      onRiprova={riprova} />
  ) : !atleta ? (
    <VuotoReport titolo="Atleta non trovato"
      dettaglio="Potrebbe essere stato eliminato. Torna al report della squadra per vedere chi c'è. 🔎" />
  ) : null

  // I pezzi, scritti una volta: il telefono li impila, il desktop li mette su
  // due colonne — a sinistra cosa proporgli e i numeri, a destra il diario.
  // L'eroe è la PROPOSTA, non il numero: la domanda per cui si apre questa
  // pagina è cosa fargli fare, e i numeri servono a verificarla.
  const pProposte = (
    <ProposteSettimana voci={report.proposte.voci} onRegole={() => setRegoleAperte(true)} />
  )
  const pNumeri = (
    <NumeriAtleta misure={misure} carico={carico}
      corrente={settimana.corrente} trascorsi={settimana.trascorsi} />
  )
  const pAndamento = <AndamentoSettimane settimane={report.settimane} />
  const voci = vociRecap(sessioni, attivita, settimana)
  const pRecap = (
    <RecapOrologio key={settimana.da} voci={voci} settimana={settimana} giornate={giornate} guasto={orologioGuasto}
      saltate={sessioni.filter(s => s.stato === 'saltato').length}
      leggiDettagli={(a) => leggiDettagliCorsa(supabase, a)}
      onApri={(v) => apriSeduta({ id: v.assegnazioneId, workoutId: v.workoutId })} />
  )
  const pDiario = (
    <>
      <IntestazioneSezione etichetta="Seduta per seduta"
        conteggio={sessioni.length > 0 ? `${sessioni.length}` : '—'} />
      {sessioni.length > 0
        ? <Diario sessioni={sessioni} onApri={apriSeduta} />
        : <VuotoDiario corrente={settimana.corrente} />}
    </>
  )
  const pMovimenti = movimenti.length > 0 && (
    <Movimenti righe={movimenti} mostrati={MOVIMENTI_IN_PAGINA} espanso={movimentiEspansi}
      onEspandi={() => setMovimentiEspansi(true)} soglia={regole.giorniTrascurato}
      corseEscluse={report.corseEscluse} />
  )
  const pNota = (
    <p className="mt-3 px-0.5 text-[11px] leading-relaxed text-[#5b6070]">
      Movimenti e carichi vengono dalle sedute <strong className="font-bold text-muted">completate</strong> degli
      ultimi {FINESTRA_STORICO} giorni; il carico è minuti × RPE dichiarato e il moltiplicatore
      confronta la settimana con la media delle ultime {SETTIMANE_CRONICO}.
    </p>
  )

  // Il confronto (`con`) resta quando si cambia periodo: `percorsoReport` lo toglie da sé sulla settimana.
  const resta = { atletaId: id, categoria: parametri.get('categoria'), con: parametri.get('con') }
  const titolo = lungo && nomi ? <>{nomi[0]} <span className="text-brand">vs {nomi[1]}</span></> : nome
  const cambiaPeriodo = (p) => navigate(percorsoReport({ ...resta, periodo: p }))
  const cambiaDate = ({ da, a }) => navigate(percorsoReport({ ...resta, da, a }))
  const pScelta = eEsempio(id) ? null : <SceltaPeriodo periodo={periodo} periodi={PERIODI_REPORT} onCambia={cambiaPeriodo}
    intervallo={intervallo} onIntervallo={cambiaDate} />
  const pPeriodo = lungo && (
    <Suspense fallback={<div aria-hidden="true" className="mt-3 h-64 rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" />}><AnalisiPeriodo atletaId={id} onNomi={setNomi} /></Suspense>
  )

  const pFoglioRegole = regoleAperte && (
    <FoglioRegoleReport key={lettura} regole={regole} manca={manca} lettura={lettura} onSalva={salvaRegole} onChiudi={() => setRegoleAperte(false)} />
  )

  if (desktop) {
    return (
      <div className="px-8 max-w-[1280px] desktop-largo mx-auto pb-[var(--fondo-pagina)]">
        {/* Scheda e Crea stanno in testata: sul telefono sono la barra in fondo. */}
        <TestataReportDesktop
          sopratitolo="Report atleta"
          titolo={caricato ? titolo : ' '}
          foto={atleta?.photo_url || null}
          settimana={`Settimana ${settimana.numero} · ${settimana.etichetta}${settimana.corrente ? ' · in corso' : ''}`}
          avanti={scarto < 0}
          onPrecedente={() => cambiaSettimana(-1)}
          onSuccessiva={() => cambiaSettimana(1)}
          onScheda={() => navigate(`/athletes/${id}`)}
          onCrea={() => navigate('/create')}
          onRegole={() => setRegoleAperte(true)}
          lungo={lungo} date={date} sceltaPeriodo={pScelta}
        />
        {lungo ? <div className="cascata">{pPeriodo}</div> : stato ? <div className="cascata max-w-2xl">{stato}</div> : (
          <div data-disposizione="desktop" className="cascata grid grid-cols-12 gap-x-6 items-start">
            <div className="col-span-7 flex flex-col">
              {pProposte}
              {pNumeri}
              {pAndamento}
              {pMovimenti}
            </div>
            <div className="col-span-5 flex flex-col">
              {pRecap}
              {pDiario}
              {pNota}
            </div>
          </div>
        )}
        {pFoglioRegole}
      </div>
    )
  }

  return (
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      <TestataReportAtleta
        nome={caricato ? titolo : ' '}
        foto={atleta?.photo_url}
        etichetta={settimana.etichetta}
        numero={settimana.numero}
        corrente={settimana.corrente}
        avanti={scarto < 0}
        onIndietro={indietro}
        onPrecedente={() => cambiaSettimana(-1)}
        onSuccessiva={() => cambiaSettimana(1)}
        lungo={lungo} date={date} sceltaPeriodo={pScelta}
      />

      {/* ⚠️ Come nel report della squadra: `TestataReportAtleta` è `sticky` e
          non entra. Vedi WeeklyReport.jsx per il perché dell'involucro. */}
      <div className="cascata">
      {pPeriodo || stato || (
        <>
          {pProposte}
          {pNumeri}
          {pAndamento}
          {pRecap}
          {pDiario}
          {pMovimenti}
          {pNota}
          <BarraAtleta onScheda={() => navigate(`/athletes/${id}`)} onCrea={() => navigate('/create')} />
        </>
      )}
      </div>
      {pFoglioRegole}
    </div>
  )
}
