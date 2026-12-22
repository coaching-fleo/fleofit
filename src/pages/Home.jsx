import { eStaff, eAdmin } from '../lib/ruoli'
import { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react'
import { useNavigate, useNavigationType } from 'react-router-dom'
import { Settings, CheckCircle2, X, Edit, Trash2, AlertTriangle, Bell, BellRing, WifiOff, RefreshCw, Megaphone, RotateCcw } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { traccia } from '../lib/avvioStatistiche'
import { categoriaPerStatistiche } from '../lib/categoriaStatistiche'
import { sincronizzaPigro } from '../useCalendarioTelefono'
import { useAuth } from '../App'
import { startOfWeek, endOfWeek, format, parseISO, differenceInDays, startOfDay } from 'date-fns'
import { it } from 'date-fns/locale'
import { CustomAlert, CustomConfirm } from '../components/CustomModals'
import { createPortal } from 'react-dom'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { battito, vibraPresa, vibraSuccesso } from '../lib/aptica'
import { Network } from '@capacitor/network'
import { titoloOppureGenerato, titoliDelGiorno } from '../lib/workoutTitle'
import { conDurata, durataBreve, durataDaMostrare, durataLibera, sezioniDaSalvare } from '../lib/durataLibera'
import { leggiJson, scriviJson, leggiCoda, accodaSuStorage, chiaveCacheWorkout, CHIAVE_CODA } from '../lib/offlineQueue'
import { mostraErrore } from '../lib/alert'
import { sincronizzaBadge } from '../lib/badge'
const RpeModal = lazy(() => import('../components/RpeModal'))
import { useScarpaCompletamento } from '../useScarpaCompletamento'
import { sfidaDi, useSfideAtleta } from '../useSfideAtleta'
import { useSfidaCompletamento } from '../useSfidaCompletamento'
// Pigre (10/12/2026): servono solo a foglio delle notifiche aperto, e in testa
// pesavano 4,4 KB su `index` (limite 620 KB, CLAUDE.md §2).
const SuggerimentoSwipe = lazy(() => import('../components/RigaNotifica').then(m => ({ default: m.SuggerimentoSwipe })))
const ElencoNotifiche = lazy(() => import('../components/RigaNotifica').then(m => ({ default: m.ElencoNotifiche })))
import { prendiAccenno } from '../lib/accennoNotifiche'
import { mostraAvviso } from '../lib/avviso'
import { prendiAccennoSwipe } from '../lib/accennoSwipe'
// Pigri: si montano solo dentro una modale, fuori dal chunk d'ingresso (07/12/2026)
const CardHaiUnCoach = lazy(() => import('../components/CardHaiUnCoach'))
// «Ieri avevi…» (21/12/2026): pigra, si vede solo il giorno dopo un allenamento non segnato.
const CardInvitoTeam = lazy(() => import('../components/CardInvitoTeam'))
const InvitoSegnaIeri = lazy(() => import('../components/InvitoSegnaIeri'))
// Compleanno e «Il tuo <anno>» (14/12/2026): pigro, fa le sue letture da solo.
const FestaAtleta = lazy(() => import('../components/FestaAtleta'))
const NuovoEvento = lazy(() => import('../components/NuovoEvento'))
import { InvitoRisultato } from '../components/InvitoRisultato'
import RecapAllenamento from '../components/RecapAllenamento'
const VoiceRecorder = lazy(() => import('../components/VoiceRecorder'))
import { durataWorkout, numeroBlocchi, rpeAtteso, mediaRpeCategoria, serieGiorni, barreUltimiGiorni,
         senzaStorico, minutiSettimana, scartoMinutiSettimana, MINIMO_PRECEDENTI } from '../lib/statistiche'
import { categoriaDi, parolaPezzi } from '../lib/categorie'
// La settimana in cima alla Home atleta (02/12/2026): pigra, porta `codiceWorkout`.
const SettimanaAtleta = lazy(() => import('../components/SettimanaAtleta'))
import { parseNotesAndRpe, formatNotesWithRpe, rpeDichiarato } from '../lib/rpe'
import { gradimentoDi } from '../lib/gradimento'
import { useCentroAtleta } from '../useCentroAtleta'
// Pigra: la Home sta nel chunk d'ingresso, e la card serve solo a chi ha anche
// il centro (piano 3). Importata in testa pesava 5 KB su `index` per tutti.
const CardCentro = lazy(() => import('../components/centro/CardCentro'))
import ScheletroCardCentro from '../components/centro/ScheletroCardCentro'
import { HeaderHome, BottoneVetro, HeroOggi, BannerObiettivo, ListaInArrivo, TitoloSezioneHome } from '../components/HomeAtletaUI'
import { eChallenge } from '../lib/segnoChallenge'
import { BannerObiettivoVuoto,
         HeroRiposo, CardSettimanaChiusa, CardDomani, RigaFattoComunque } from '../components/HomeAtletaRiposoUI'
// Il giorno 1 è PIGRO (10/12/2026): si vede una volta nella vita dell'atleta, e
// in testa pesava su `index` per tutti. Con lui la Home senza coach (proposta
// D) e i suoi «primi passi», che restano nella prima settimana di chi non ha
// un coach. `HomeChunk.test.jsx` controlla che non torni in testa.
const HomeGiornoUno = lazy(() => import('../components/HomeGiornoUno'))
const PrimiPassi = lazy(() => import('../components/HomeGiornoUno').then(m => ({ default: m.PrimiPassi })))
import { etichettaLibero } from '../lib/primiPassi'
const ModaleAllenamentoLibero = lazy(() => import('../components/ModaleAllenamentoLibero'))
import { coachSalvato, haCoachSalvato, leggiMioCoach, eSenzaCoach, EVENTO_COACH_COLLEGATO, ATTESA_MIO_COACH_MS } from '../lib/coach'
import { iscrizioneLibera } from '../lib/ruoli'
import { inAnteprimaAtleta } from '../lib/anteprimaAtleta'
import { useFunzione } from '../useFunzione'
import { HeaderCoach, BarraRicerca, BannerLive } from '../components/HomeCoachUI'
import SwitchVisuale from '../components/SwitchVisuale'
import { useVisualeHome } from '../useVisualeHome'
import { haVisteAdmin } from '../lib/vistaAdmin'
import { atletiFermi, allenamentiScaduti, copertura, feedbackNuovi, squadraDelGiorno,
         contaInPausa, FINESTRA_STORICO, GIORNI_COPERTURA, GIORNI_GARE, GIORNI_SEGNALI } from '../lib/statisticheCoach'
import { useMedaglie } from '../useMedaglie'
import { invitoMostrato, orologioMostrato, segnaMedagliaMostrata, usaApertura } from '../lib/promemoriaNotifiche'
import { leggiEstrattiDal } from '../lib/noteEstratte'
import { escludiDallaRubrica } from '../lib/constants'
import { eAtletaTest } from '../lib/pausa'
// Pigri (avvio, 22/12/2026): la card si legge dopo i workout. `messaggiCoach` e
// `recuperoGarmin` si importano dove servono, più sotto.
const CardDalCoach = lazy(() => import('../components/MessaggiUI').then(m => ({ default: m.CardDalCoach })))
import { daRiaprire } from '../lib/ricercaSospesa'
// Pigro: la ricerca è solo del coach, e il chunk d'ingresso non deve portarsela
// dietro per ogni atleta che apre l'app (CLAUDE.md §2, peso di `index`).
const RicercaCoach = lazy(() => import('../components/RicercaCoach'))
// Le medaglie (07/12/2026, docs/memoria/medaglie.md): pigre, il chunk d'ingresso non cresce.
const MedaglieHome = lazy(() => import('../components/medaglie/MedaglieHome'))
const FoglioNuovaMedaglia = lazy(() => import('../components/medaglie/FoglioNuovaMedaglia'))
// La PUSHFIT CHALLENGE in Home (21/12/2026): prima stava solo nel profilo.
const CardChallengeHome = lazy(() => import('../components/challenge/CardChallengeHome'))
const DagliExtra = lazy(() => import('../components/DagliExtra'))
const DatiAtleta = lazy(() => import('../components/DatiAtleta')) // Garmin o settimana, 02/12/2026
import { AvvisoAnnulla } from '../components/AvvisoAnnulla'
import AttesaTrio from '../components/AttesaTrio' // il suo posto mentre carica, 20/12/2026
import { useSchermoLargo, eDesktop } from '../useDesktop'
// La Home coach «Riepilogo» (10/11/2026): numeri che aprono liste. Pigra, sul
// desktop e sul telefono: i conti del cruscotto pesano e l'atleta non deve
// scaricarli (src/useCruscottoCoach.js). La Home di prima («Home classica») è
// stata tolta il 05/12/2026: non serviva più.
// La card del tutorial (capitolo 2): pigra, la Home sta nel chunk d'ingresso
// e l'avvio è al limite dei 700 KB (src/components/tutorial/CartaTutorial.jsx).
const CartaTutorial = lazy(() => import('../components/tutorial/CartaTutorial'))
const HomeRiepilogoDesktop = lazy(() => import('../components/HomeRiepilogoDesktop'))
const HomeRiepilogoTelefono = lazy(() => import('../components/HomeRiepilogoTelefono'))
// La Home del centro (09/12/2026): pigra, la scarica solo chi lavora in un centro.
const HomeCentro = lazy(() => import('../components/centro/HomeCentro'))
// Su computer: la Home del titolare è la gestione del box; per il coach del box, il tasto che ci porta.
const ProgrammaCentro = lazy(() => import('../components/centro/ProgrammaCentro'))
const TastoBox = lazy(() => import('../components/centro/TastoBox'))
// «Il tuo allenamento» (18/11/2026): pigra perché la vede solo il coach e porta
// `codiceWorkout` (stima, archivio…), che in testa finiva in `index` (+8 kB
// all'avvio anche per l'atleta). Test: HomeChunk.test.jsx.
// L'avviso «IA disattivata» del coach non ancora abilitato (18/12/2026): pigro, sta col foglio.
const AvvisoIaNonAbilitata = lazy(() => import('../useIaAbilitata').then(m => ({ default: m.AvvisoIaNonAbilitata })))
const CartaMioAllenamento = lazy(() => import('../components/CartaMioAllenamento'))
import { scegliMioAllenamento } from '../lib/mioAllenamento'
import { segnalaMomentoNotifiche } from '../lib/permessoNotifiche'
import { haAllenamentiDaFare } from '../lib/promemoriaNotifiche'
import { BOLLA_MODALE, BOTTONE_PERICOLO, BOTTONE_QUIETO, CARD_BASE, CARTA_MODALE,
         TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA } from '../lib/stiliCard'
import { percorsoSeduta } from '../lib/assegnazioneScelta'

/**
 * Quanti giorni di storico la Home carica insieme alla settimana corrente.
 *
 * 60 è il compromesso fra due esigenze opposte: l'RPE medio di categoria vuole
 * abbastanza precedenti per dire qualcosa (serve almeno una manciata di
 * allenamenti per categoria), la Home vuole aprirsi in fretta. Una riga di
 * athlete_workouts è piccola — è il join su `workouts.sections` a pesare — e a
 * 60 giorni restiamo sotto il centinaio di righe per un atleta normale.
 */
const GIORNI_STORICO = 60

// Il foglio delle notifiche sul telefono: si chiude trascinato oltre un quarto
// della sua altezza, o con uno strappo verso il basso più veloce di 0,4 px/ms.
// L'uscita dura 200 ms contro i 300 dell'entrata.
const SOGLIA_NOTIFICHE = 0.25
const VELOCITA_NOTIFICHE = 0.4
const USCITA_NOTIFICHE_MS = 200

// «Segna da fare» non chiede più conferma: l'avviso con «Annulla» resta su
// per questo tempo, e solo allo scadere si scrive davvero (20/12/2026).
const DA_FARE_ATTESA_MS = 5000

/**
 * Le assegnazioni che il coach ha già lette.
 *
 * ⚠️ Sta in localStorage e non nel database perché lo schema è congelato fino
 * all'approvazione su App Store (CLAUDE.md regola 0-bis) e `athlete_workouts`
 * non ha nemmeno un `created_at` su cui appoggiarsi. Conseguenza da conoscere:
 * il "letto" è per dispositivo, non per account.
 */
const chiaveFeedbackVisti = (uid) => `pushfit_feedback_visti_${uid}`

/**
 * «scaduto mercoledì» finché il giorno della settimana è ancora univoco, poi
 * la data. Oltre la settimana il nome del giorno indica sette date diverse.
 */
const quandoScaduto = (s) => s.giorni <= 6
  ? format(parseISO(s.data), 'EEEE', { locale: it })
  : format(parseISO(s.data), 'd MMMM', { locale: it })

// Il dettaglio del titolo «Oggi»: la data, e quanti sono se più di uno.
function dettaglioOggi(n) {
  const data = format(new Date(), 'EEEE d MMMM', { locale: it })
  const giorno = data.charAt(0).toUpperCase() + data.slice(1)
  return n > 1 ? `${n} allenamenti · ${giorno}` : giorno
}

export default function Home() {
  const navigate = useNavigate()
  const [stats, setStats] = useState({ workouts: 0, athletes: 0 })
  const { role, user, nome, schedaAtleta } = useAuth()
  const desktop = eDesktop(useSchermoLargo(), role)
  // Chi è titolare o coach di un centro ha due Home, «Centro» e «Coach»
  // (spec docs/superpowers/specs/2026-12-09-home-centro-design.md).
  // Su computer (10/12/2026, richiesta del committente) le due visuali non ci
  // sono: la Home è sempre quella coach, e il box ha la sua voce in BarraAlta,
  // subito dopo «Home», che apre la sua pagina (/centro/:id). Il selettore
  // [Centro | Coach] resta solo sul telefono.
  const visuale = useVisualeHome()
  const inCentro = !desktop && visuale.staffCentro && visuale.visuale === 'centro'
  const cambiaVisuale = (v) => { visuale.cambiaVisuale(v); window.scrollTo(0, 0) }
  // Su computer (10/12/2026, decisione del committente): il TITOLARE ha come Home
  // il box (oggi, «Da fare», la settimana da programmare; Classi · Iscritti ·
  // Coach nella barra in alto); il COACH del box ha la Home coach con in cima un
  // tasto verso la pagina del box.
  // Eccezione (11/12/2026): admin@pushfit.it sceglie la Home dalla riga «Vista»
  // di Impostazioni, l'unico posto dove la sceglie su computer: con «Coach» ha
  // la Home coach pulita, senza box (src/lib/vistaAdmin.js).
  const vistaCoachAdmin = haVisteAdmin(user?.email) && visuale.visuale === 'coach'
  const boxTitolare = desktop && !vistaCoachAdmin
    ? (visuale.centro?.ruolo === 'titolare' ? visuale.centro : (visuale.centri || []).find(c => c.ruolo === 'titolare')) || null
    : null
  const boxDaCoach = desktop && !boxTitolare && !vistaCoachAdmin ? (visuale.centri || []) : []
  const selettore = visuale.staffCentro && !desktop
    ? <SwitchVisuale attiva={visuale.visuale} onCambia={cambiaVisuale} />
    : null
  const tipoCentro = useCentroAtleta()?.tipo
  // Le medaglie dell'atleta: la fila in Home e «Nuova medaglia» una volta.
  const medaglie = useMedaglie(role === 'athlete' ? user?.id : null)
  // La card del tutorial (capitolo 2): solo coach, non admin.
  const carta = role === 'coach' && user?.id && <Suspense fallback={null}><CartaTutorial uid={user.id} ruolo={role} /></Suspense>
  const [medaglieNuove, setMedaglieNuove] = useState(null)
  useEffect(() => {
    if (!medaglie || !user?.id) return undefined
    let t, vivo = true
    import('../lib/medaglie').then(({ chiaveViste, fotografia, nuoveMedaglie }) => {
      if (!vivo) return
      const viste = leggiJson(chiaveViste(user.id), null)
      // Prima volta su questo dispositivo: si ricorda lo stato, senza festeggiare.
      if (viste === null) { scriviJson(chiaveViste(user.id), fotografia(medaglie)); return }
      const nuove = nuoveMedaglie(medaglie, viste)
      if (!nuove.length) return
      // Un attimo di attesa: invito alle notifiche e «Collega il tuo orologio»
      // decidono all'avvio. Se uno dei due è salito, la medaglia aspetta la
      // prossima apertura (la fotografia NON si scrive).
      t = setTimeout(() => {
        if (invitoMostrato() || orologioMostrato()) return
        usaApertura()
        segnaMedagliaMostrata()
        setMedaglieNuove(nuove)
      }, 1500)
    }).catch(() => {})
    return () => { vivo = false; clearTimeout(t) }
  }, [medaglie, user?.id])
  const chiudiMedaglieNuove = () => {
    setMedaglieNuove(null)
    if (medaglie && user?.id) {
      import('../lib/medaglie').then(({ chiaveViste, fotografia }) => scriviJson(chiaveViste(user.id), fotografia(medaglie))).catch(() => {})
    }
  }
  const [loading, setLoading] = useState(true)
  const [loadingRecent, setLoadingRecent] = useState(true)
  
  const [todayWorkouts, setTodayWorkouts] = useState([])
  const [upcomingWorkouts, setUpcomingWorkouts] = useState([])
  // Il prossimo allenamento e la lista «In arrivo» mostrano solo i workout, mai
  // le gare (committente, 18/11/2026): la gara ha il suo banner, «Prossimo
  // obiettivo». I primi tre, come prima.
  const prossimiWorkout = useMemo(
    () => upcomingWorkouts.filter(w => categoriaDi(w.workouts?.sections) !== 'Event').slice(0, 3),
    [upcomingWorkouts])
  const [nextEventHome, setNextEventHome] = useState(null)
  // L'ultima gara HYROX già corsa senza un tempo: la Home chiede «com'è
  // andata?» e porta alla scheda, dove la ricerca parte da sola.
  const [garaDaChiudere, setGaraDaChiudere] = useState(null)
  const [weeklyStatus, setWeeklyStatus] = useState(() => {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
    const week = []
    const todayStr = format(new Date(), 'yyyy-MM-dd')
    for(let i=0; i<7; i++) {
      const d = new Date(weekStart)
      d.setDate(d.getDate() + i)
      week.push({
        date: d,
        dayName: format(d, 'EEEEE', { locale: it }).toUpperCase(),
        fullDayName: format(d, 'EEEE', { locale: it }),
        isToday: format(d, 'yyyy-MM-dd') === todayStr,
        workouts: []
      })
    }
    return week
  })
  // Le righe grezze su cui la Home coach calcola TUTTO: atleti fermi,
  // allenamenti scaduti, copertura, feedback e attività recente. Una query
  // sola invece di cinque — la tabella intera sono poche centinaia di righe, e
  // cinque `select` sullo stesso intervallo sarebbero cinque round trip per
  // gli stessi dati.
  const [assegnazioniCoach, setAssegnazioniCoach] = useState([])
  const [atletiCoach, setAtletiCoach] = useState([])
  // Il coach si allena anche lui (18/11/2026): il suo allenamento di oggi o il
  // prossimo, per la card in testa alla Home (src/lib/mioAllenamento.js).
  const [mioAllenamento, setMioAllenamento] = useState(null)
  // Il cruscotto (14/10/2026, src/lib/cruscottoCoach.js): le risposte di oggi a
  // «Come stai», gli estratti delle note delle ultime settimane e le gare dei
  // prossimi due mesi. Tre letture a parte perché nessuna delle tre sta nella
  // finestra di `assegnazioniCoach`, e ciascuna che fallisce lascia `[]`: la
  // sezione che ne dipende si spegne, la Home no.
  const [comeStaiCoach, setComeStaiCoach] = useState([])
  const [giornateCoach, setGiornateCoach] = useState(null) // { righe, segnali }: `segnali` è `segnaliTeam`, arrivata col suo file. Garmin · Recupero: righe di garmin_giornate e apple_giornate fuse (leggiGiornateFra), ultimi 31 giorni
  const [estrattiCoach, setEstrattiCoach] = useState([])
  const [gareCoach, setGareCoach] = useState([])
  // Si torna con il tasto indietro da un risultato della ricerca: il foglio si
  // riapre con la conversazione di prima (src/lib/ricercaSospesa.js). Solo su
  // POP — arrivare in Home dalla tab bar non deve spalancare niente.
  const tipoNavigazione = useNavigationType()
  const [ricercaAperta, setRicercaAperta] = useState(() => tipoNavigazione === 'POP' && daRiaprire())
  // ⚠️ `distance` e `reps` sono usciti il 23/09/2026: nessuno li leggeva, e
  // tenevano in vita i due parser locali che sbagliavano i minuti.
  const [weeklyStats, setWeeklyStats] = useState({ time: 0, completed: 0, avgRpe: '-' })
  // Le stesse righe che alimentano la settimana, tenute intere: la serie di
  // giorni, lo sparkline e l'RPE medio guardano indietro, non solo alla settimana.
  const [storicoAtleta, setStoricoAtleta] = useState([])

  const [autonomousModalOpen, setAutonomousModalOpen] = useState(false)
  // «Hai una gara in programma?»: la stessa modale del calendario (gara HYROX
  // dalla lista ufficiale, o un evento scritto a mano), docs/memoria/calendario.md.
  const [eventoModalOpen, setEventoModalOpen] = useState(false)
  const [autonomousForm, setAutonomousForm] = useState({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
  const [savingAutonomous, setSavingAutonomous] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)
  const [confirmInfo, setConfirmInfo] = useState(null)
  const [notifications, setNotifications] = useState([])
  // Quante notifiche sono arrivate in tempo reale con la Home aperta: il «pop» della campanella.
  const [arriviNotifiche, setArriviNotifiche] = useState(0)
  // ⚠️ unreadCount NON è uno stato: è derivato da `notifications`.
  //
  // Prima era uno stato separato tenuto allineato a mano in sei punti, e
  // bastava dimenticarne uno perché il numero mostrato e le notifiche divergessero.
  // Un caso lo faceva già: l'INSERT realtime deduplicava le notifiche ma
  // incrementava comunque il contatore, quindi un evento consegnato due volte
  // gonfiava il badge.
  const recuperoCoach = useMemo(() => (giornateCoach ? giornateCoach.segnali(atletiCoach, giornateCoach.righe) : []), [atletiCoach, giornateCoach])

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.is_read).length,
    [notifications]
  )
  // Segna che le notifiche sono state caricate almeno una volta: senza, l'effetto
  // sul badge scriverebbe badge_count = 0 al montaggio, prima di sapere quante ce
  // ne sono davvero.
  const notificheCaricate = useRef(false)

  // «Dal coach»: letto DOPO i workout, fuori dal percorso del primo fotogramma.
  // Un errore lascia la Home com'era (nessuna card, nessun avviso).
  const [messaggioDalCoach, setMessaggioDalCoach] = useState(null)
  useEffect(() => {
    if (role !== 'athlete' || !user?.id || loading) return undefined
    let attivo = true
    ;(async () => {
      try {
        const { data, error } = await supabase.from('messaggi_coach')
          .select('id, testo, fissato, autore, creato_at, modificato_at')
          .order('creato_at', { ascending: false })
          .limit(50)
        if (error || !Array.isArray(data) || !attivo) return
        // Anche la card si carica QUI, dentro il try: se il suo file non arriva non
        // c'è la card. Al primo disegno farebbe cadere la Home (22/12/2026).
        const [{ visibiliPer, daMostrareInHome, CHIAVE_VISTO }] = await Promise.all([
          import('../lib/messaggiCoach'), import('../components/MessaggiUI'),
        ])
        if (!attivo) return
        const visti = visibiliPer(data, { iscrittoIl: user.created_at, coach: false })
        setMessaggioDalCoach(daMostrareInHome(visti, leggiJson(CHIAVE_VISTO, null)))
      } catch { /* la card è un di più */ }
    })()
    return () => { attivo = false }
  }, [role, user?.id, user?.created_at, loading])
  const cardDalCoach = messaggioDalCoach
    ? <Suspense fallback={null}><CardDalCoach messaggio={messaggioDalCoach} onApri={() => navigate('/messaggi')} /></Suspense>
    : null

  // L'UNICO punto in cui si scrive il badge. Prima erano cinque in questo file,
  // sette contando App.jsx e WorkoutDetail.jsx, tutti da tenere allineati a mano.
  // Ora chi cambia le notifiche cambia solo `notifications`: il badge segue.
  useEffect(() => {
    if (!notificheCaricate.current) return
    sincronizzaBadge(unreadCount, user?.id, supabase)
  }, [unreadCount, user?.id])
  const [showNotifications, setShowNotifications] = useState(false)
  const [isClosingNotifications, setIsClosingNotifications] = useState(false)
  const [isOpeningNotifications, setIsOpeningNotifications] = useState(false)
  // Il trascinamento del foglio notifiche NON passa dallo stato (20/12/2026):
  // con due useState a ogni touchmove si ridisegnava l'intera Home a ogni
  // fotogramma del dito. Come lo swipe della card di oggi, si scrive sul nodo.
  const foglioNotifiche = useRef(null)
  const trascinoNotifiche = useRef(null)

  const [showRpeModal, setShowRpeModal] = useState(false)
  // «Scarpe da corsa» (spec §5): la scarpa da legare a una corsa completata.
  // Solo l'atleta, sui suoi allenamenti; il coach non ne sa niente.
  const scarpaCompletamento = useScarpaCompletamento(role === 'athlete' ? user?.id : null, { setAlertInfo })
  // L'assegnazione appena chiusa, per il recap in stile storie che si apre
  // subito dopo la modale RPE. `null` = nessun recap aperto.
  const [recapAw, setRecapAw] = useState(null)
  const [workoutToRemove, setWorkoutToRemove] = useState(null)
  // Rilancia il fetch dei dati senza ricaricare l'intera app (vedi confirmRemoveWorkout)
  const [refreshTick, setRefreshTick] = useState(0)
  // Swipe verso destra sulla card di oggi per completare. È un ACCELERATORE:
  // il bottone visibile resta la via principale, quindi nessuna funzione dipende
  // da un gesto che non si vede. Serve anche a evitare la mira su un bersaglio
  // piccolo quando si ha fretta.
  // Swipe verso destra per completare, con il comportamento di iOS.
  //
  // Il gesto NON passa dallo stato React: la prima versione faceva setState a
  // ogni touchmove e ridisegnava l'intera Home a ogni frame del dito — da lì
  // lo scatto. Qui si scrive direttamente sul nodo, così il movimento resta
  // sul compositor e il dito comanda i pixel a 1:1.
  //
  // Sotto la card c'è un pannello verde che si rivela man mano: senza, il
  // movimento non dice cosa sta per succedere.
  const SOGLIA_SWIPE = 120
  const swipeRef = useRef(null)

  // Definita a livello di componente: la usa sia il caricamento iniziale sia il
  // listener appStateChange al ritorno in primo piano. Prima viveva dentro
  // fetchData, quindi al risveglio dell'app lanciava ReferenceError e le
  // notifiche non si aggiornavano mai.
  const fetchNotifications = async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) {
      setNotifications(data);
      notificheCaricate.current = true;
      // Il badge lo allinea l'effetto su unreadCount, più sotto: un punto solo.
    }
  };

  const swipeInizio = (e) => {
    const el = e.currentTarget
    const t = e.touches[0]
    swipeRef.current = {
      el,
      pannello: el.parentElement?.querySelector('[data-swipe-panel]') || null,
      x0: t.clientX, y0: t.clientY, attivo: false, oltre: false,
    }
    el.style.transition = 'none'
  }

  const swipeMuovi = (e) => {
    const s = swipeRef.current
    if (!s || !s.el) return
    const t = e.touches[0]
    const dx = t.clientX - s.x0
    const dy = t.clientY - s.y0

    if (!s.attivo) {
      // Se il dito va in verticale è uno scroll di pagina: molliamo il gesto.
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { s.el = null; return }
      if (dx > 12 && dx > Math.abs(dy) * 1.5) s.attivo = true
      else return
    }

    // Oltre la soglia la card cede sempre meno: è la resistenza che fa capire
    // al dito di aver superato il punto di conferma.
    const grezzo = Math.max(0, dx)
    const x = grezzo <= SOGLIA_SWIPE ? grezzo : SOGLIA_SWIPE + (grezzo - SOGLIA_SWIPE) * 0.28
    s.el.style.transform = `translate3d(${x}px,0,0)`

    const avanzamento = Math.min(1, grezzo / SOGLIA_SWIPE)
    if (s.pannello) {
      s.pannello.style.opacity = String(Math.min(1, avanzamento * 1.6))
      const contenuto = s.pannello.firstElementChild
      if (contenuto) contenuto.style.transform = `scale(${0.72 + avanzamento * 0.28})`
    }

    const oltre = grezzo >= SOGLIA_SWIPE
    if (oltre !== s.oltre) {
      s.oltre = oltre
      // Un colpetto quando si attraversa la soglia: lo senti prima di lasciare.
      if (oltre) battito()
    }
  }

  const swipeFine = (workout) => {
    const s = swipeRef.current
    swipeRef.current = null
    if (!s || !s.el) return
    const el = s.el
    const pannello = s.pannello

    if (!s.oltre) {
      // Sotto la soglia: ritorno elastico, non succede nulla.
      el.style.transition = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
      el.style.transform = 'translate3d(0,0,0)'
      if (pannello) {
        pannello.style.transition = 'opacity 0.3s ease-out'
        pannello.style.opacity = '0'
      }
      setTimeout(() => { el.style.transition = ''; el.style.transform = '' }, 500)
      return
    }

    // Oltre la soglia: l'animazione VA FINO IN FONDO. La card esce di scena e il
    // pannello verde riempie tutto lo spazio; solo a movimento concluso si apre
    // la richiesta dell'RPE. Aprirla subito interrompeva il gesto a metà.
    vibraPresa()
    if (pannello) { pannello.style.transition = 'opacity 0.12s ease-out'; pannello.style.opacity = '1' }
    el.style.transition = 'transform 0.34s cubic-bezier(0.32, 0.72, 0, 1)'
    el.style.transform = `translate3d(${el.offsetWidth}px,0,0)`

    setTimeout(() => {
      toggleTodayWorkout({ stopPropagation: () => {} }, workout)
      // La card torna al suo posto senza animazione, nascosta dal pannello ancora
      // pieno; poi il verde svanisce e la scopre nel suo nuovo stato.
      el.style.transition = 'none'
      el.style.transform = ''
      requestAnimationFrame(() => {
        el.style.transition = ''
        if (pannello) {
          pannello.style.transition = 'opacity 0.35s ease-out'
          pannello.style.opacity = '0'
        }
      })
    }, 340)
  }
  const [workoutToComplete, setWorkoutToComplete] = useState(null)
  // Team (spec §4): se l'allenamento che si completa è in una sfida aperta, il
  // foglio RPE chiede il risultato. Legge solo a foglio aperto, solo l'atleta.
  const sfideAtleta = useSfideAtleta(role === 'athlete' ? user?.id : null)
  const sfidaCompletamento = useSfidaCompletamento(
    role === 'athlete' ? user?.id : null,
    workoutToComplete?.workouts?.id || null,
    workoutToComplete?.completed_date || null,
    { setAlertInfo })
  const [rpeScore, setRpeScore] = useState('5')
  const [rpeNotes, setRpeNotes] = useState('')
  const [savingRpe, setSavingRpe] = useState(false)
  const [liveAthletes, setLiveAthletes] = useState([])
  const [spectatingAthlete, setSpectatingAthlete] = useState(null)

  const [isOffline, setIsOffline] = useState(false)
  const [syncingQueue, setSyncingQueue] = useState(false)

  const meta = user?.user_metadata || {}
  const fallbackName = localStorage.getItem(`pushfit_name_${user?.id}`) || meta.first_name || meta.full_name?.split(' ')[0] || user?.email?.split('@')[0] || ''
  // ⚠️ `nome` arriva dall'AuthContext, che l'ha già letto all'avvio: qui c'era
  // una TERZA `select` su `athletes` per lo stesso dato (§9-noviesdecies).
  // Il ripiego resta perché i test montano la pagina senza contesto completo.
  const userName = nome || fallbackName

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Buongiorno'
    if (hour < 18) return 'Buon pomeriggio'
    return 'Buonasera'
  }

  useEffect(() => {
    const initNetwork = async () => {
      const status = await Network.getStatus()
      setIsOffline(!status.connected)
      if (status.connected) processOfflineQueue()
    }
    initNetwork()

    // Anche all'avvio: se la rete è tornata mentre l'app era chiusa o l'utente era
    // su un'altra schermata, la coda restava ferma fino al rientro in Home.
    Network.getStatus().then(s => { if (s.connected) processOfflineQueue() }).catch(() => {})

    const listener = Network.addListener('networkStatusChange', status => {
      setIsOffline(!status.connected)
      if (status.connected) {
        processOfflineQueue()
      }
    })

    return () => { listener.then(l => l.remove()) }
  }, [])

  // Deduplica e tolleranza ai valori corrotti stanno in src/lib/offlineQueue.js,
  // dove sono coperte da test: qui è l'unico punto dell'app in cui un guasto
  // costa dati veri (un workout completato senza rete vive solo in localStorage).
  const accodaOffline = (payload) => accodaSuStorage(payload)

  const processOfflineQueue = async () => {
    // leggiCoda si ripara da sola: un valore illeggibile viene rimosso invece di
    // restare a far fallire ogni sincronizzazione successiva, per sempre.
    const queue = leggiCoda()
    if (queue.length === 0) return

    setSyncingQueue(true)
    const remaining = []
    try {
      for (const action of queue) {
        // Una voce malformata è JSON valido, quindi leggiCoda la lascia passare:
        // bastava un `null` nell'array perché `action.type` lanciasse. E siccome
        // niente lo intercettava, il ciclo moriva lì — la coda non si svuotava
        // più, il workout valido che seguiva non partiva mai, e il banner
        // "Sincronizzazione in corso..." restava a girare per sempre.
        // Una voce irrecuperabile si SCARTA (riprovarla fallirebbe uguale);
        // una voce valida che il server rifiuta si TIENE, per riprovare dopo.
        if (action?.type !== 'UPDATE_WORKOUT' || !action.payload?.id) {
          console.warn('Azione offline illeggibile, la scarto:', action)
          continue
        }
        const { id, status, notes } = action.payload
        try {
          const { error } = await supabase.from('athlete_workouts').update({ status, notes }).eq('id', id)
          if (error) remaining.push(action)
        } catch (e) {
          // Errore inatteso su un'azione valida: si conserva. Perderla
          // significherebbe perdere un allenamento completato.
          console.warn('Sincronizzazione fallita, riproverò:', e)
          remaining.push(action)
        }
      }
    } finally {
      // Nel finally perché il banner deve spegnersi comunque: se resta acceso
      // l'atleta vede "Sincronizzazione in corso..." all'infinito.
      scriviJson(CHIAVE_CODA, remaining)
      setSyncingQueue(false)
    }
  }

  // Riempie la Home partendo dallo storico dell'atleta: allenamento di oggi,
  // prossimi, evento, settimana e statistiche settimanali.
  //
  // 🔴 Vive FUORI dal fetch perché la chiamano in due momenti diversi: subito,
  // con quello che c'è in cache, e di nuovo quando la risposta del server
  // arriva. Finché era dentro il `.then`, l'unico modo di avere i riquadri
  // pieni era aspettare la rete — e i riquadri vuoti in attesa sono la ragione
  // per cui l'app non sembrava pronta (§9-noviesdecies).
  const applicaStoricoAtleta = useCallback((data) => {
    if (!data) return
    // ⚠️ Le tre date si ricalcolano qui: prima venivano dallo scope del fetch,
    // e una Home lasciata aperta oltre la mezzanotte le avrebbe usate vecchie.
    const todayStr = format(new Date(), 'yyyy-MM-dd')
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
    const weekStartStr = format(weekStart, 'yyyy-MM-dd')

    setStoricoAtleta(data)

    const todayWs = data.filter(w => w.completed_date === todayStr)
    setTodayWorkouts(todayWs)

    // Tutti i prossimi, gare comprese: a `senzaStorico` basta sapere se c'è
    // qualcosa. Quello che si MOSTRA come prossimo allenamento è `prossimiWorkout`.
    const upcoming = data.filter(w => w.completed_date > todayStr && w.status !== 'completed')
    setUpcomingWorkouts(upcoming)

    const events = data.filter(w => (w.workouts?.sections?.category === 'Event') && w.completed_date >= todayStr).sort((a, b) => a.completed_date.localeCompare(b.completed_date))
    setNextEventHome(events[0] || null)

    // Pigro (07/12/2026): risultatoGara pesa ~12 KB e serve solo dopo una gara.
    // Le risposte di import() arrivano nell'ordine delle chiamate: vince l'ultima lettura.
    import('../lib/risultatoGara').then(({ daChiedere, leggiIgnorate }) => {
      const ignorate = leggiIgnorate()
      const passate = data
        .filter(w => daChiedere({ sections: w.workouts?.sections, giorno: w.completed_date, note: w.notes, awId: w.id }, todayStr, ignorate))
        .sort((a, b) => b.completed_date.localeCompare(a.completed_date))
      setGaraDaChiudere(passate[0] || null)
    }).catch(() => {})

    const week = []
    for(let i=0; i<7; i++) {
      const d = new Date(weekStart)
      d.setDate(d.getDate() + i)
      const dStr = format(d, 'yyyy-MM-dd')
      
      const dayWorkouts = data.filter(w => w.completed_date === dStr)
      
      week.push({
        date: d,
        dayName: format(d, 'EEEEE', { locale: it }).toUpperCase(),
        fullDayName: format(d, 'EEEE', { locale: it }),
        isToday: dStr === todayStr,
        workouts: dayWorkouts.map(w => ({
          id: w.id,
          workoutId: w.workouts?.id,
          title: w.workouts?.title,
          status: w.status,
          category: w.workouts?.sections?.category || (w.workouts?.sections?.steps ? 'Running' : 'Hyrox')
        }))
      })
    }
    setWeeklyStatus(week)

    // ── Le statistiche della settimana ────────────────────────────────────
    //
    // 🔴 I MINUTI VENGONO DA `minutiSettimana`, NON DA UN CALCOLO LOCALE.
    // Fino al 23/09/2026 qui dentro viveva una QUARTA copia dello stimatore di
    // durata, con due parser scritti apposta — e il suo `parseTime` non
    // riconosceva le distanze: su una fase `repeat` con `runDuration: '800m'`
    // faceva `parseInt('800m')` = 800 e lo contava come 800 MINUTI per giro.
    // Misurato nell'ambiente di prova su «Ripetute 6×800»: la Home dichiarava
    // **4876 minuti** per la settimana, e il recap post-allenamento — due
    // tocchi più in là — ne diceva **105**. È lo stesso difetto che
    // `src/lib/statistiche.js` aveva già corretto il 26/08 (BACKLOG #30) e che
    // qui era rimasto: l'ultima copia.
    //
    // ⚠️ `minutiSettimana` è anche la funzione su cui è costruito
    // `scartoMinutiSettimana`, che produce lo scarto stampato ACCANTO a questo
    // numero. Due sorgenti diverse darebbero una differenza calcolata fra due
    // scale — aritmetica giusta e informazione falsa.
    // ⚠️ Le si passa `weekStart`, non `new Date()`: è la settimana che la
    // funzione ha già usato per l'anello e per i sette giorni, e una Home
    // lasciata aperta oltre la mezzanotte ne userebbe due diverse.
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 6)
    const weekEndStr = format(weekEnd, 'yyyy-MM-dd')

    const weekData = data.filter(w => w.completed_date >= weekStartStr && w.completed_date <= weekEndStr)
    const fattiSettimana = weekData.filter(w => w.status === 'completed')

    // ⚠️ `rpeDichiarato` e non `parseNotesAndRpe`: il secondo torna **5**
    // quando il marcatore manca, e quel 5 entrerebbe nella media come se fosse
    // una misura — chi non compila mai l'RPE leggerebbe «5,0» come la propria
    // media settimanale. È la regola di §9-octies, ed è anche ciò che rende
    // questo numero uguale a quello del recap e della scheda atleta, che
    // `rpeDichiarato` lo usano già. Senza nessun RPE segnato la cella scrive
    // «-», che `CellaVolume` sa mostrare.
    const rpeSegnati = fattiSettimana
      .map(w => rpeDichiarato(w.notes))
      .filter(v => v != null)

    setWeeklyStats({
      time: Math.round(minutiSettimana(data, weekStart)),
      completed: fattiSettimana.length,
      avgRpe: rpeSegnati.length > 0
        ? (rpeSegnati.reduce((a, b) => a + b, 0) / rpeSegnati.length).toFixed(1)
        : '-',
    })
  }, [])

  // «Il tuo allenamento»: una lettura sua, piccola, indipendente dai conti del
  // cruscotto (pigri e limitati a due settimane). Solo il coach: l'atleta ha la
  // sua Home. Il filtro su `athlete_id` si ripete qui perché la card non deve
  // mai mostrare l'allenamento di un altro, nemmeno se la query cambiasse.
  useEffect(() => {
    if (!user?.id || !role || role === 'athlete') return
    let vivo = true
    const oggiStr = format(new Date(), 'yyyy-MM-dd')
    supabase.from('athlete_workouts')
      .select('id, athlete_id, completed_date, status, workouts(id, title, sections)')
      .eq('athlete_id', user.id)
      .is('lezione_id', null)
      .gte('completed_date', oggiStr)
      .order('completed_date', { ascending: true })
      .limit(20)
      .then(({ data }) => {
        if (!vivo) return
        setMioAllenamento(scegliMioAllenamento((data || []).filter(r => r.athlete_id === user.id), oggiStr))
      }, () => {})
    return () => { vivo = false }
  }, [user?.id, role])

  useEffect(() => {
    if (!role || !user) return

    const fetchData = async () => {
      // 🔴 La pagina si dipinge PRIMA di chiedere qualcosa alla rete, con lo
      // storico dell'ultima volta. La cache era già scritta a ogni fetch
      // riuscito, ma si rileggeva SOLO se la rete falliva: online i riquadri
      // restavano vuoti ad aspettare, ed è quello che si vedeva all'apertura.
      // La risposta del server, quando arriva, riscrive tutto.
      //
      // ⚠️ La chiave porta l'uid (`chiaveCacheWorkout`), quindi non può mai
      // mostrare i dati di un altro atleta: cambiando account cambia chiave.
      // C'è un test che lo prende.
      // ⚠️ Solo l'atleta: la Home coach non ha una cache propria, e `loading`
      // lì governa altre celle.
      const daCache = role === 'athlete' && user?.id
        ? leggiJson(chiaveCacheWorkout(user.id), null)
        : null
      const cacheUtile = Array.isArray(daCache) && daCache.length > 0
      if (cacheUtile) applicaStoricoAtleta(daCache)

      // ⚠️ Con la cache in pagina NON si torna allo scheletro: rimetterlo
      // sarebbe un passo indietro visibile a ogni apertura, e i dati che si
      // stanno guardando sono già quelli giusti a meno di un aggiornamento.
      setLoading(!cacheUtile)
      setLoadingRecent(true)

      let wCountCoach = 0
      let aCountCoach = 0
      let wCountAthlete = 0

      // ⚠️ La query dell'atleta partiva dal lunedì di questa settimana, e per la
      // Home vecchia bastava. La serie di giorni, lo sparkline e l'RPE medio di
      // categoria guardano invece INDIETRO: con la vecchia finestra la serie
      // avrebbe letto zero ogni lunedì mattina, che si legge come un guasto.
      const storicoStr = format(new Date(Date.now() - GIORNI_STORICO * 86400000), 'yyyy-MM-dd')

      const promises = []


      // ⚠️ Qui c'erano DUE cose che non ci sono più. Un `update({ deleted_at:
      // null })` senza condizioni a ogni caricamento — un atleta eliminato dal
      // coach si ripristinava da solo aprendo l'app — e una `select('name')`
      // su `athletes`, la terza lettura della stessa riga in un solo avvio: il
      // nome ora arriva dall'AuthContext (§9-noviesdecies).
      if (user?.id) {
        promises.push(fetchNotifications())
      }

      if (eStaff(role)) {
        // La finestra della Home coach: indietro fino a FINESTRA_STORICO per
        // sapere da quanto un atleta è fermo, avanti di GIORNI_COPERTURA per
        // sapere chi è già programmato. Attività di oggi e ieri, allenamenti
        // scaduti e feedback stanno tutti dentro questo intervallo.
        const coachDaStr = format(new Date(Date.now() - FINESTRA_STORICO * 86400000), 'yyyy-MM-dd')
        // Fino a domenica, per la griglia della settimana — o fino a dopodomani,
        // se la settimana finisce prima dei tre giorni del telefono.
        const domenica = endOfWeek(new Date(), { weekStartsOn: 1 })
        const coachA = Math.max(domenica.getTime(), Date.now() + (GIORNI_COPERTURA - 1) * 86400000)
        const coachAStr = format(new Date(coachA), 'yyyy-MM-dd')
        const oggiCoachStr = format(new Date(), 'yyyy-MM-dd')
        promises.push(
          // Pigro: comeStai.js non serve al primo fotogramma (avvio, 20/12/2026).
          // Senza rete il file non arriva: come una lettura fallita, nessuna risposta.
          import('../lib/comeStai').then(m => m.leggiComeStaiFra(oggiCoachStr, oggiCoachStr))
            .catch(() => []).then(setComeStaiCoach),
          // Garmin · Recupero: 31 giorni (28 di riferimento + la fila). Un errore dà [].
          // Pigro come comeStai: lo usa solo il coach.
          import('../lib/recuperoGarmin').then(async m => setGiornateCoach({
            segnali: m.segnaliTeam,
            righe: await m.leggiGiornateFra(supabase, format(new Date(Date.now() - 31 * 86400000), 'yyyy-MM-dd'), m.oggiItalia()),
          })).catch(() => setGiornateCoach(null)),
          leggiEstrattiDal(format(new Date(Date.now() - (GIORNI_SEGNALI - 1) * 86400000), 'yyyy-MM-dd')).then(setEstrattiCoach),
          // Le gare: tutte le assegnazioni dei prossimi due mesi, e il filtro sulla
          // categoria si fa qui. Due mesi di programmazione futura sono poche righe.
          supabase.from('athlete_workouts')
            .select('id, athlete_id, completed_date, status, workouts(id, title, sections)')
            .gte('completed_date', oggiCoachStr)
            .lte('completed_date', format(new Date(Date.now() + GIORNI_GARE * 86400000), 'yyyy-MM-dd'))
            .limit(1000)
            .then(({ data }) => setGareCoach(data || []))
        )
        promises.push(
          Promise.all([
            supabase.from('workouts').select('*', { count: 'exact', head: true }),
            // `notes` serve alla pausa: lo stato «in pausa» vive dentro la nota che
            // il coach scrive per l'atleta, perché lo schema è congelato (§9-decies).
            supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
            supabase.from('athlete_workouts')
              .select('id, athlete_id, completed_date, status, notes, voice_note_url, athletes(id, name, surname, photo_url), workouts(id, title, sections)')
              .gte('completed_date', coachDaStr)
              .lte('completed_date', coachAStr)
              .order('completed_date', { ascending: false })
              .limit(1000)
          ]).then(([wRes, aRes, awRes]) => {
            wCountCoach = wRes.count || 0
            // ⚠️ Il profilo storico del coach (coaching@) è una riga di
            // `athletes` come le altre, ma non è un atleta che si segue: se
            // resta dentro falsa il totale e la copertura. Stesso filtro di
            // Athletes.jsx (chi guarda resta: un coach può allenarsi anche lui).
            const atleti = escludiDallaRubrica(aRes.data)
            aCountCoach = atleti.length
            setAtletiCoach(atleti)
            // Le righe degli atleti test (centro demo, `[TEST]`) fuori anche da qui:
            // i loro feedback arriverebbero nella Home di tutti gli admin.
            const idTest = new Set((aRes.data || []).filter(eAtletaTest).map(a => a.id))
            setAssegnazioniCoach((awRes.data || []).filter(r => !idTest.has(r.athlete_id)))
            setLoadingRecent(false)
          })
        )
      } else {
        setLoadingRecent(false)
      }

      // Solo l'atleta: dal 28/08/2026 la Home coach non mostra più il proprio
      // storico (§9-nonies), quindi queste due query non alimentano niente.
      if (role === 'athlete') {
        promises.push(
          Promise.all([
            // Le lezioni del centro stanno nella sua sezione, non qui (piano 3, spec §9).
            supabase.from('athlete_workouts').select('*', { count: 'exact', head: true }).eq('athlete_id', user.id).is('lezione_id', null),
            supabase.from('athlete_workouts')
              .select('id, completed_date, status, notes, workouts (id, title, sections)')
              .eq('athlete_id', user.id)
              .is('lezione_id', null)
              .gte('completed_date', storicoStr)
              .order('completed_date', { ascending: true })
              .limit(400)
          ]).then(([wRes, dataRes]) => {
            wCountAthlete = wRes.count || 0
            let data = dataRes.data
            if (dataRes.error || !data) {
              data = leggiJson(chiaveCacheWorkout(user.id), data)
            } else {
              scriviJson(chiaveCacheWorkout(user.id), data)
            }

            if (data) applicaStoricoAtleta(data)
            // Il momento giusto per proporre le notifiche (src/components/InvitoNotifiche.jsx).
            if (haAllenamentiDaFare(data, format(new Date(), 'yyyy-MM-dd'))) segnalaMomentoNotifiche('athlete')
          })
        )
      }

      await Promise.all(promises)

      if (role === 'athlete') {
        setStats({ workouts: wCountAthlete, athletes: 0 })
      } else {
        setStats({ workouts: wCountCoach, athletes: aCountCoach })
      }
      setLoading(false)
    }

    fetchData()

    // Rende le notifiche in Home in "Tempo Reale"
    let notifSub;
        let stateListener;

    if (user?.id) {
      notifSub = supabase.channel('public:notifications')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
          // Il pallino della campanella fa un «pop» (BottoneVetro, 21/12/2026).
          if (!payload.new?.is_read) setArriviNotifiche(a => a + 1)
          setNotifications(prev => {
            if (prev.find(n => n.id === payload.new.id)) return prev;
            return [payload.new, ...prev].slice(0, 30);
          });

        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
          // ⚠️ Qui dentro c'erano setUnreadCount e due scritture di rete: effetti
          // collaterali dentro un updater di stato, che React può rieseguire.
          // Ora l'updater calcola e basta.
          setNotifications(prev => prev.map(n => n.id === payload.new.id ? payload.new : n));
        })
        .subscribe();
        if (Capacitor.isNativePlatform()) {
        CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) fetchNotifications();
        }).then(l => stateListener = l);
      }
    }

       // Rende visibili gli atleti LIVE nella dashboard
    let presenceRoom;
    if (eStaff(role)) {
      presenceRoom = supabase.channel('global_live_workouts', {
        config: {
          presence: {
            key: user.id,
          },
        },
      });
      presenceRoom.on('presence', { event: 'sync' }, () => {
        const state = presenceRoom.presenceState();
        const active = [];
        for (const id in state) {
          if (state[id][0].athleteWorkoutId) {
            active.push(state[id][0]);
          }
        }
        setLiveAthletes(active);
      }).subscribe();
    }
    return () => {
      if (notifSub) supabase.removeChannel(notifSub);
            if (stateListener) stateListener.remove();

      if (presenceRoom) supabase.removeChannel(presenceRoom);
    }
  }, [role, user, refreshTick])

  // Desktop: quando la finestra torna in primo piano si rilegge, così «Ultime
  // sedute chiuse» non resta ferma a quando la scheda è stata aperta (piano
  // desktop fase 2, #4). Al massimo una volta al minuto: un coach che passa da
  // una finestra all'altra non deve rifare tutte le letture a ogni clic.
  // Il telefono ha già il suo `appStateChange` qui sopra.
  useEffect(() => {
    if (!desktop) return
    let ultima = Date.now()
    const rientra = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < 60000) return
      ultima = Date.now()
      setRefreshTick(t => t + 1)
    }
    document.addEventListener('visibilitychange', rientra)
    return () => document.removeEventListener('visibilitychange', rientra)
  }, [desktop])

  useEffect(() => {
    if (showNotifications) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'auto'
    }
    return () => { document.body.style.overflow = 'auto' }
  }, [showNotifications])

  // La prima non letta fa da sola un mezzo swipe, una volta per avvio: è
  // così che si scopre che si può trascinare (components/RigaNotifica.jsx).
  const [accennoNotifiche, setAccennoNotifiche] = useState(false)
  // `letta = false` la rimette da leggere (swipe a destra su una già letta).
  const segnaNotificaLetta = async (id, letta = true) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: letta } : n))
    await supabase.from('notifications').update({ is_read: letta }).eq('id', id)
  }

  /**
   * «Segna come lette», con «Annulla» (21/12/2026): rimette da leggere proprio le
   * notifiche che ha toccato, anche quelle oltre le 30 caricate (le id tornano dal
   * server con `.select`), e nessuna arrivata dopo.
   */
  const segnaTutteLette = async () => {
    const prima = new Set(notifications.filter(n => !n.is_read).map(n => n.id))
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    const { data, error } = await supabase.from('notifications').update({ is_read: true })
      .eq('user_id', user.id).eq('is_read', false).select('id')
    if (error) {
      setNotifications(prev => prev.map(n => prima.has(n.id) ? { ...n, is_read: false } : n))
      return
    }
    const toccate = [...new Set([...(data || []).map(r => r.id), ...prima])]
    mostraAvviso({
      testo: toccate.length === 1 ? 'Notifica segnata come letta' : 'Notifiche segnate come lette',
      onAnnulla: async () => {
        const ids = new Set(toccate)
        setNotifications(prev => prev.map(n => ids.has(n.id) ? { ...n, is_read: false } : n))
        await supabase.from('notifications').update({ is_read: false }).in('id', toccate)
      },
    })
  }

  const openNotifications = () => {
    setAccennoNotifiche(!desktop && unreadCount > 0 && prendiAccenno())
    setIsOpeningNotifications(true)
    setShowNotifications(true)
    setTimeout(() => {
      setIsOpeningNotifications(false)
    }, 10) // 10ms permettono al browser di preparare l'elemento prima di scivolare
  }

  // Si chiude più in fretta di come si apre (300 ms): chi chiude ha già finito.
  const closeNotifications = () => {
    trascinoNotifiche.current = null
    // Lo stile scritto dal dito lascia il posto alla classe di uscita, che
    // riparte dal punto in cui il foglio è stato lasciato.
    const el = foglioNotifiche.current
    if (el) { el.style.transition = ''; el.style.transform = '' }
    setIsClosingNotifications(true)
    setTimeout(() => {
      setShowNotifications(false)
      setIsClosingNotifications(false)
    }, USCITA_NOTIFICHE_MS)
  }

  // Desktop: Esc chiude il pannello delle notifiche, come ogni pannello da
  // scrivania. Sul telefono non c'è una tastiera da cui premerlo.
  useEffect(() => {
    if (!desktop || !showNotifications) return
    const suTasto = (e) => { if (e.key === 'Escape') closeNotifications() }
    window.addEventListener('keydown', suTasto)
    return () => window.removeEventListener('keydown', suTasto)
    // Senza `closeNotifications` fra le dipendenze: è una funzione nuova a ogni
    // render, e l'ascolto si rifarebbe a ogni render senza cambiare niente.
  }, [desktop, showNotifications])

  // Si chiude per distanza (un quarto del foglio) O per velocità (uno strappo
  // verso il basso oltre 0,4 px/ms, misurato sugli ultimi 100 ms): uno strappo
  // corto chiude anche se il foglio si è mosso poco.
  const handleTouchStart = (e) => {
    const el = foglioNotifiche.current
    if (!el || isClosingNotifications) return
    const y = e.touches[0].clientY
    trascinoNotifiche.current = { y0: y, dy: 0, oltre: false, punti: [{ y, t: e.timeStamp }] }
    el.style.transition = 'none'
  }
  const handleTouchMove = (e) => {
    const g = trascinoNotifiche.current
    const el = foglioNotifiche.current
    if (!g || !el) return
    const y = e.touches[0].clientY
    g.dy = Math.max(0, y - g.y0)
    el.style.transform = `translateY(${g.dy}px)`
    g.punti.push({ y, t: e.timeStamp })
    while (g.punti.length > 2 && e.timeStamp - g.punti[0].t > 100) g.punti.shift()
    // Un colpetto quando si passa la soglia, nei due versi: come useBottomSheet.
    const oltre = g.dy > el.offsetHeight * SOGLIA_NOTIFICHE
    if (oltre !== g.oltre) { g.oltre = oltre; battito() }
  }
  const handleTouchEnd = () => {
    const g = trascinoNotifiche.current
    const el = foglioNotifiche.current
    trascinoNotifiche.current = null
    if (!g || !el) return
    const primo = g.punti[0], ultimo = g.punti[g.punti.length - 1]
    const velocita = ultimo.t > primo.t ? (ultimo.y - primo.y) / (ultimo.t - primo.t) : 0
    if (g.dy > el.offsetHeight * SOGLIA_NOTIFICHE || (velocita > VELOCITA_NOTIFICHE && g.dy > 8)) {
      closeNotifications()
      return
    }
    // Sotto soglia: torna su con la curva dell'entrata, poi comanda di nuovo la classe.
    el.style.transition = 'transform 300ms cubic-bezier(.16,1,.3,1)'
    el.style.transform = 'translateY(0)'
    setTimeout(() => {
      if (trascinoNotifiche.current) return
      el.style.transition = ''; el.style.transform = ''
    }, 300)
  }

  let countdownDays = null
  if (nextEventHome) {
    countdownDays = differenceInDays(parseISO(nextEventHome.completed_date), startOfDay(new Date()))
  }

  // Le due celle piccole del bento. Sono derivate, non stato: un useEffect che
  // le ricalcolasse con setState aggiungerebbe un render e potrebbe restare
  // indietro rispetto ai dati — è il difetto corretto in Calendar e
  // AthleteDetail il 26/08 (CLAUDE.md §9-septies).
  const serie = useMemo(() => serieGiorni(storicoAtleta), [storicoAtleta])

  // ── I tre stati senza storico (09/09/2026) ──────────────────────────────
  //
  // 🔴 La regola che li tiene insieme: *nessuna cella mostra uno zero. Al posto
  // di un dato che non esiste ancora va la cosa che lo farà esistere.* Prima,
  // un atleta al primo giorno apriva l'app su un anello 0/0, una serie a «0
  // giorni» e un volume a «0 min» — tre numeri veri che gli dicevano di essere
  // già indietro. E il `weeklyStatus.length > 0` che avvolge il bento non
  // proteggeva da niente: `weeklyStatus` nasce con sette giorni, quindi quella
  // condizione è SEMPRE vera (è lo stesso difetto trovato sulla Home coach il
  // 28/08, CLAUDE.md §9-nonies).

  /** Giorno 1: niente di fatto, niente in settimana, niente in arrivo. */
  const vuoto = useMemo(
    () => senzaStorico({ storico: storicoAtleta, weeklyStatus, upcoming: upcomingWorkouts }),
    [storicoAtleta, weeklyStatus, upcomingWorkouts]
  )

  // Il nome del coach del giorno 1 («Mario Rossi ti segue da oggi»): si chiede
  // solo quando la card c'è, e solo all'atleta. Prima l'ultimo salvato su
  // questo dispositivo, poi la risposta di `mio-coach` (src/lib/coach.js).
  const [nomeCoach, setNomeCoach] = useState(() => coachSalvato(user?.id))
  const [haCoach, setHaCoach] = useState(() => haCoachSalvato(user?.id))
  // `mio-coach` ha già risposto (anche «non so»)? Con un valore salvato sì.
  const [coachRisposto, setCoachRisposto] = useState(() => haCoachSalvato(user?.id) !== null)
  // Home «senza coach» (registrazione aperta): vedi `eSenzaCoach`.
  const aperta = useFunzione('registrazione_aperta')
  const challengeAccesa = useFunzione('challenge') === true
  const libera = iscrizioneLibera(user)
  // Lo staff in «Anteprima come atleta» (10/12/2026, richiesta del committente)
  // non è seguito da nessuno: «il tuo coach ti segue da oggi» sarebbe falso
  // anche per lui. Vede la Home senza coach, senza chiedere niente a mio-coach;
  // la card «Hai un coach?» solo con la registrazione aperta accesa, come
  // l'atleta vero, e in anteprima non collega (CardHaiUnCoach `anteprima`).
  // Nell'ambiente di prova con un atleta finto (VITE_DEMO_ATLETA) l'anteprima è
  // il solo modo di vedere il lato atleta: la sessione È quell'atleta, col suo
  // coach — si tratta come un atleta vero (stessa eccezione di EntraCentro).
  const inAnteprima = role === 'athlete' && inAnteprimaAtleta() && !import.meta.env.VITE_DEMO_ATLETA
  const senzaCoach = role === 'athlete'
    && (inAnteprima || eSenzaCoach({ acceso: aperta, libera, haCoach, tipoCentro }))
  const cardHaiUnCoach = senzaCoach && (!inAnteprima || aperta === true)
  // Chi si è iscritto libero NON vede mai, nemmeno per un istante, «il tuo coach
  // ti segue da oggi»: finché una delle due letture (interruttore,
  // mio-coach) è in corso si mostra lo scheletro. Appena ha risposto — anche con
  // «non so» — si smette di aspettare. Il centro NON si aspetta: è più veloce di
  // `mio-coach`, e se arrivasse dopo basta un lampo, mai uno scheletro infinito.
  const inAttesaCoach = role === 'athlete' && !inAnteprima && libera && aperta !== false
    && (aperta === null || !coachRisposto)
  useEffect(() => {
    if (role !== 'athlete' || inAnteprima || !(vuoto || (libera && aperta)) || !user?.id) return
    let vivo = true
    const leggi = () => leggiMioCoach(supabase, user.id).then(r => {
      if (vivo) { setNomeCoach(r.nome); setHaCoach(r.haCoach); setCoachRisposto(true) }
    })
    leggi()
    // Mai uno scheletro fino al timeout del sistema: passato il limite si smette
    // di aspettare, come per un «non so» (M9).
    const basta = setTimeout(() => { if (vivo) setCoachRisposto(true) }, ATTESA_MIO_COACH_MS)
    // Collegato a un coach adesso (foglio «Collega coach»): si rilegge.
    window.addEventListener(EVENTO_COACH_COLLEGATO, leggi)
    return () => { vivo = false; clearTimeout(basta); window.removeEventListener(EVENTO_COACH_COLLEGATO, leggi) }
  }, [role, inAnteprima, vuoto, libera, aperta, user?.id])

  // ⚠️ Si contano i COMPLETATI, non le righe di `storicoAtleta`: quelle
  // comprendono gli assegnati ancora da fare. Un atleta con cinque allenamenti
  // in programma e nessuno completato ha `storicoAtleta.length === 5` — non è
  // al giorno 1, ma i suoi numeri sono tutti zero, ed è esattamente il caso che
  // questo ramo deve prendere.
  const completati = useMemo(
    () => storicoAtleta.filter(w => w?.status === 'completed'),
    [storicoAtleta]
  )
  const primaSettimana = !vuoto && completati.length < MINIMO_PRECEDENTI

  // ⚠️ Ordine ASCENDENTE (`.order('completed_date', { ascending: true })` nel
  // fetch): `[0]` è il più VECCHIO, che è proprio «il primo dato». Con l'ordine
  // opposto qui servirebbe `.at(-1)`, e nessuno se ne accorgerebbe finché
  // l'atleta non ha due allenamenti.

  // I due numeri della settimana, contati una volta sola invece che dentro il
  // JSX: `AnelloSettimana` fa la stessa riduzione al suo interno, e una terza
  // copia inline sarebbe il modo in cui i due cominciano a divergere.
  const settimana = useMemo(() => ({
    fatti: weeklyStatus.reduce((a, d) => a + d.workouts.filter(w => w.status === 'completed').length, 0),
    assegnati: weeklyStatus.reduce((a, d) => a + d.workouts.length, 0),
  }), [weeklyStatus])

  const scartoSettimana = useMemo(() => scartoMinutiSettimana(storicoAtleta), [storicoAtleta])
  const barreSettimana = useMemo(() => barreUltimiGiorni(storicoAtleta, 7), [storicoAtleta])

  // ── I numeri della Home coach ───────────────────────────────────────────
  // Tutti derivati dalle stesse due liste con useMemo, per la stessa ragione
  // di sopra: uno stato ricalcolato da un effetto è un render in più e un dato
  // che può restare indietro.
  // Chi il coach sta davvero seguendo: la rubrica meno chi è in pausa. È il
  // denominatore onesto dell'eroe — «2 di 7» quando due dei nove si sono fermati.
  const inPausa = useMemo(() => contaInPausa(atletiCoach), [atletiCoach])
  const fermi = useMemo(() => atletiFermi(atletiCoach, assegnazioniCoach), [atletiCoach, assegnazioniCoach])
  const coperturaTre = useMemo(() => copertura(atletiCoach, assegnazioniCoach), [atletiCoach, assegnazioniCoach])
  // ⚠️ L'elenco dei già letti si legge QUI e non in un useEffect con setState.
  // Non è pigrizia: un effetto che scrive stato al montaggio è un render in più
  // (`react-hooks/set-state-in-effect`), e soprattutto avrebbe l'effetto
  // collaterale sbagliato — scrivendo i letti la lista aperta sparirebbe sotto
  // le dita del coach. Così il valore si rilegge solo quando cambiano i dati,
  // cioè al prossimo caricamento della Home, che è quando il contatore deve
  // scendere. `leggiJson` non lancia mai e ripara da sé un valore corrotto (§9-quater).
  const uid = user?.id
  const feedback = useMemo(
    () => feedbackNuovi(assegnazioniCoach, uid ? (leggiJson(chiaveFeedbackVisti(uid), []) || []) : []),
    [assegnazioniCoach, uid]
  )
  /**
   * Chi si sta allenando ADESSO, in `athlete_id`.
   *
   * La presenza Realtime della Live Coach Cam è indicizzata per
   * `athleteWorkoutId` (è la chiave con cui WorkoutDetail fa `track`), quindi
   * l'atleta si ricava dall'assegnazione già caricata. È l'unica fonte che
   * distingua «non ha ancora finito» da «lo sta facendo in questo momento»:
   * senza, i due casi collassano su «da fare».
   */
  /**
   * Gli atleti in diretta che QUESTO coach può vedere.
   *
   * 🔴 Il canale di presenza `global_live_workouts` è uno solo per tutta l'app:
   * ci entra ogni atleta che si allena, di qualunque coach. Un admin li vede
   * tutti; un coach solo quelli la cui assegnazione è fra le sue (che il
   * database, con la RLS multi-coach, già restringe ai suoi atleti) e il cui
   * atleta è nella sua rubrica. La presenza porta solo `athleteWorkoutId`
   * (WorkoutDetail fa `track` così, anche nelle versioni già sugli Store),
   * quindi l'atleta si ricava dall'assegnazione.
   * ⚠️ È un filtro di VISTA: il canale resta apribile da ogni client
   * autenticato (BACKLOG, canali privati e Realtime Authorization).
   */
  const liveVisibili = useMemo(() => {
    if (eAdmin(role)) return liveAthletes
    const miei = new Set(atletiCoach.map(a => a.id))
    const assegnazioniMie = new Set(assegnazioniCoach.filter(a => miei.has(a.athlete_id)).map(a => a.id))
    return liveAthletes.filter(la => assegnazioniMie.has(la.athleteWorkoutId))
  }, [role, liveAthletes, atletiCoach, assegnazioniCoach])
  /** Apre la Live Coach Cam, ma solo su un atleta che questo coach può vedere. */
  const guardaLive = (la) => {
    if (liveVisibili.some(x => x.athleteWorkoutId === la?.athleteWorkoutId)) setSpectatingAthlete(la)
  }

  const inCorsoOra = useMemo(() => {
    const perId = new Map(assegnazioniCoach.map(a => [a.id, a.athlete_id]))
    return liveVisibili.map(la => perId.get(la.athleteWorkoutId)).filter(Boolean)
  }, [liveVisibili, assegnazioniCoach])

  const squadra = useMemo(
    () => squadraDelGiorno(atletiCoach, assegnazioniCoach, { inCorso: inCorsoOra }),
    [atletiCoach, assegnazioniCoach, inCorsoOra]
  )

  const apriMioAllenamento = () => {
    if (mioAllenamento) navigate(`/workout/${mioAllenamento.workoutId}?athlete_id=${user.id}`)
  }
  // La Home riceve le liste INTERE (fermi e scaduti): dietro ogni numero c'è la lista completa.
  const scadutiCoach = useMemo(() => allenamentiScaduti(atletiCoach, assegnazioniCoach, { limite: Infinity })
    .map(x => ({ ...x, quando: quandoScaduto(x) })), [atletiCoach, assegnazioniCoach])
  const creaPer = ({ atletaId, data }) => navigate(`/create?athlete_id=${atletaId}&date=${data}`)
  const apriSeduta = (x) => navigate(percorsoSeduta(x.workoutId, { atletaId: x.atletaId, awId: x.awId }))
  // Gli scaduti sono righe di `athlete_workouts`: `id` è l'assegnazione (14/12/2026).
  const apriScaduto = (x) => apriSeduta({ ...x, awId: x.id })

  /**
   * Apre UN feedback, e nello stesso gesto lo segna come letto.
   *
   * Un contatore che non scende non è un'inbox, è un ornamento. Prima il gesto
   * era «apro la lista, li leggo tutti», perché la lista era chiusa e il
   * numero era l'unica cosa visibile. Ora le citazioni sono in pagina e la
   * lettura vera è aprire la scheda: segnare tutto letto al primo tocco
   * cancellerebbe tre feedback che il coach non ha ancora guardato.
   */
  const apriFeedback = (f) => {
    if (user?.id) {
      // Si tengono solo gli id ancora dentro la finestra caricata: gli altri non
      // verranno mai più contati, e senza questa potatura la lista cresce per sempre.
      const nellaFinestra = new Set(assegnazioniCoach.map(a => a.id))
      const precedenti = (leggiJson(chiaveFeedbackVisti(user.id), []) || []).filter(id => nellaFinestra.has(id))
      scriviJson(chiaveFeedbackVisti(user.id), Array.from(new Set([...precedenti, f.id])))
    }
    navigate(percorsoSeduta(f.workoutId, { atletaId: f.atletaId, awId: f.id }))
  }

  /**
   * I tre metadati dell'eroe: durata, blocchi, RPE atteso.
   *
   * L'RPE ha due fonti in ordine di onestà: la media che QUESTO atleta ha
   * davvero segnato su questa categoria, e solo se i precedenti non bastano la
   * stima ricavata dall'intensità dichiarata dal coach o dai tipi di blocco.
   * Se non c'è nulla su cui basarsi la voce sparisce: meglio due riquadri che
   * un numero inventato.
   */
  const metaEroe = (sections, categoria, onSegnaDurata = null) => {
    // Un libero (o un Custom) non ha blocchi da stimare: fino al 21/12/2026
    // qui c'erano «45′» di ripiego, presentati come veri, e «0 blocchi». Ora
    // c'è la durata segnata dall'atleta; senza, quella INDICATIVA con l'avviso,
    // e un tocco apre la modifica per segnarla (src/lib/durataLibera.js).
    // Oltre l'ora in ore e minuti: «1 h 55′», non «115′».
    const mostrata = durataDaMostrare(sections)
    const breve = mostrata && durataBreve(mostrata.minuti)
    const voci = categoria === 'Custom'
      ? (mostrata ? [{ etichetta: 'Durata', valore: breve.valore, unita: breve.unita,
           indicativa: mostrata.indicativa, onClick: mostrata.indicativa ? onSegnaDurata : null }] : [])
      : [
          { etichetta: 'Durata', valore: durataWorkout(sections), unita: '′' },
          { etichetta: categoria === 'Gym' ? 'Esercizi' : 'Blocchi', valore: numeroBlocchi(sections) },
        ]
    const rpe = mediaRpeCategoria(storicoAtleta, categoria) ?? rpeAtteso(sections)
    if (rpe != null) voci.push({ etichetta: 'RPE', valore: rpe, evidenza: true })
    return voci
  }

  /**
   * La riga compressa del prossimo allenamento: «6 blocchi · 52′».
   *
   * ⚠️ Misura con `durataWorkout` e `numeroBlocchi`, cioè con gli STESSI
   * strumenti di `metaEroe` e di `weeklyStats.time`. `metaWorkout` di
   * `rigaArchivio.js` direbbe la stessa cosa in italiano migliore, ma misura
   * con `stimaWorkout` — l'altra scala, che su un «For Time» diverge fino
   * all'89% (CLAUDE.md §9-quatervicies, BACKLOG #40). Su questa schermata i
   * minuti della settimana stanno due card più su: due stimatori diversi
   * darebbero due numeri che non si possono confrontare, e nessuno dei due
   * sarebbe sbagliato preso da solo.
   *
   * ⚠️ Custom ed Evento non hanno blocchi da contare né una durata da stimare:
   * lì la riga resta vuota, che è la stessa regola di `metaWorkout` e di
   * `DurataBlocco` — «0 blocchi · 0′» è una bugia con l'aria di un dato.
   */
  const metaProssimo = (sections) => {
    const s = sections || {}
    const cat = s.category || (s.steps ? 'Running' : 'Hyrox')
    if (cat === 'Custom' || cat === 'Event' || s.isAutonomous === true || cat === 'Autonomo') return ''
    const blocchi = numeroBlocchi(s)
    if (blocchi === 0) return ''
    return `${blocchi} ${parolaPezzi(cat, blocchi)} · ${durataWorkout(s)}′`
  }

  // Riporta un allenamento a "da fare". Prima era un tap singolo, silenzioso e
  // irreversibile: un tocco storto lo scompletava senza chiedere niente. E il
  // ramo offline non esisteva, quindi senza rete falliva e faceva rollback senza
  // spiegazione — al contrario del completamento, che invece era già in coda.
  //
  // Dal 20/12/2026 niente più conferma: si torna «da fare» subito, con un
  // avviso e «Annulla» per DA_FARE_ATTESA_MS. Il tocco storto si rimedia con un
  // tocco, e chi lo voleva davvero non risponde a una domanda. ⚠️ La scrittura
  // vera parte solo allo scadere dell'avviso (o se si lascia la Home): così
  // «Annulla» non deve disfare niente sul server, scarpa compresa.
  const statoOggi = (id, stato) => {
    setTodayWorkouts(prev => prev.map(w => w.id === id ? { ...w, status: stato } : w))
    setWeeklyStatus(prev => prev.map(d => d.isToday
      ? { ...d, workouts: d.workouts.map(dw => dw.id === id ? { ...dw, status: stato } : dw) }
      : d))
  }

  const annullaCompletamento = async (workout) => {
    const applica = (stato) => statoOggi(workout.id, stato)
    applica('pending')

    const rete = await Network.getStatus()
    if (!rete.connected) {
      accodaOffline({ id: workout.id, status: 'pending', notes: workout.notes })
      const cache = leggiJson(chiaveCacheWorkout(user.id), [])
      scriviJson(chiaveCacheWorkout(user.id),
        cache.map(w => w.id === workout.id ? { ...w, status: 'pending' } : w))
      return
    }

    const { error } = await supabase.from('athlete_workouts').update({ status: 'pending' }).eq('id', workout.id)
    if (error) {
      applica(workout.status)
      mostraErrore(error.message)
      return
    }
    // Non conta più nei km della scarpa (non blocca, non rilancia).
    scarpaCompletamento.annulla(workout.id)
  }

  // L'allenamento appena rimesso «da fare», finché l'avviso con «Annulla» è su.
  const attesaDaFare = useRef(null)
  const [daFareInAttesa, setDaFareInAttesa] = useState(null)
  const confermaDaFare = () => {
    const a = attesaDaFare.current
    if (!a) return
    attesaDaFare.current = null
    clearTimeout(a.timer)
    setDaFareInAttesa(null)
    annullaCompletamento(a.workout)
  }
  const annullaDaFare = () => {
    const a = attesaDaFare.current
    if (!a) return
    attesaDaFare.current = null
    clearTimeout(a.timer)
    setDaFareInAttesa(null)
    statoOggi(a.workout.id, a.workout.status)
  }
  // L'accenno dello scorrimento (src/lib/accennoSwipe.js): la prima volta che
  // la card di oggi si può scorrere, fa da sola un mezzo passo a destra e
  // mostra il verde. Web Animations senza `fill`: a fine corsa la card torna
  // allo stile di prima, e lo swipe vero continua a scriverci sopra.
  const scorrevoleOggi = role === 'athlete' && !loading
    && todayWorkouts.some(w => w.status !== 'completed' && !eChallenge(w.workouts))
  useEffect(() => {
    if (!scorrevoleOggi || !user?.id || desktop) return undefined
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined } catch { /* si va avanti */ }
    const t = setTimeout(() => {
      const card = document.querySelector('[data-hero-swipe]')
      if (!card || typeof card.animate !== 'function' || swipeRef.current) return
      if (!prendiAccennoSwipe(user.id)) return
      const pannello = card.parentElement?.querySelector('[data-swipe-panel]')
      const tempi = { duration: 900, easing: 'cubic-bezier(.65,0,.35,1)' }
      card.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(36px,0,0)', offset: 0.4 }, { transform: 'translate3d(0,0,0)' }], tempi)
      pannello?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], tempi)
    }, 1200)
    return () => clearTimeout(t)
  }, [scorrevoleOggi, user?.id, desktop])

  // Il timer e l'uscita dalla Home chiamano la versione di QUESTO render, non
  // quella del primo (dove `user` poteva non esserci ancora).
  const confermaDaFareRef = useRef(confermaDaFare)
  useEffect(() => { confermaDaFareRef.current = confermaDaFare })
  useEffect(() => () => confermaDaFareRef.current(), [])

  const toggleTodayWorkout = async (e, workout) => {
    e.stopPropagation()

    if (workout.status === 'completed') {
      // Uno già in attesa si scrive adesso: l'avviso ne segue uno alla volta.
      confermaDaFare()
      statoOggi(workout.id, 'pending')
      const timer = setTimeout(() => confermaDaFareRef.current(), DA_FARE_ATTESA_MS)
      attesaDaFare.current = { workout, timer }
      setDaFareInAttesa(workout)
      return
    }

    setWorkoutToComplete(workout)
    const parsed = parseNotesAndRpe(workout.notes)
    setRpeNotes(parsed.text)
    setRpeScore(parsed.rpe)
    setShowRpeModal(true)
  }

  const handleRpeSubmitHome = async () => {
    setSavingRpe(true)
    const newStatus = 'completed'
    // ⚠️ Il gradimento di un completamento precedente si conserva: il recap
    // richiede il parere, ma chi lo chiude prima di arrivarci non deve perderlo.
    const finalNote = formatNotesWithRpe(rpeScore, rpeNotes, gradimentoDi(workoutToComplete.notes))
    
    const status = await Network.getStatus()
    if (!status.connected) {
      accodaOffline({ id: workoutToComplete.id, status: newStatus, notes: finalNote })
      
      // ⚠️ Qui prima c'era un JSON.parse nudo. Con la cache corrotta lanciava
      // DOPO setSavingRpe(true) e prima di setSavingRpe(false): la modale RPE
      // restava a girare per sempre e il completamento appena inserito spariva.
      const cached = leggiJson(chiaveCacheWorkout(user.id), [])
      scriviJson(chiaveCacheWorkout(user.id),
        cached.map(w => w.id === workoutToComplete.id ? { ...w, status: newStatus, notes: finalNote } : w))
    } else {
      const { error } = await supabase.from('athlete_workouts').update({ 
        status: newStatus,
        notes: finalNote
      }).eq('id', workoutToComplete.id)

      if (error) {
        setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
        setSavingRpe(false)
        return
      }
      // La scarpa scelta nel foglio (spec §5), solo online: offline il
      // completamento va in coda e la scarpa si assegna dopo dalla scheda.
      // Un suo errore dà un avviso e non annulla il completamento.
      scarpaCompletamento.registra(workoutToComplete.id, workoutToComplete.workouts?.sections)
      // Il risultato della sfida, se c'è: stesso patto della scarpa.
      sfidaCompletamento.registra()
    }

    setSavingRpe(false)
    // Dalla Home non si registra la nota vocale (sta nella scheda): `con_nota_vocale` è no.
    traccia('workout_completato', {
      categoria: categoriaPerStatistiche(workoutToComplete.workouts?.sections),
      con_rpe: Number.isFinite(parseInt(rpeScore, 10)),
      con_nota_vocale: false,
    })

    setTodayWorkouts(prev => prev.map(w => w.id === workoutToComplete.id ? { ...w, status: newStatus, notes: finalNote } : w))
    // Anche lo storico: da qui si segna pure l'allenamento di ieri («Ieri avevi…»),
    // e la card deve sparire, la settimana contarlo (21/12/2026).
    setStoricoAtleta(prev => prev.map(w => w.id === workoutToComplete.id ? { ...w, status: newStatus, notes: finalNote } : w))
    setWeeklyStatus(prev => prev.map(d => (
      d.workouts.some(dw => dw.id === workoutToComplete.id)
        ? { ...d, workouts: d.workouts.map(dw => dw.id === workoutToComplete.id ? { ...dw, status: newStatus } : dw) }
        : d
    )))

    setShowRpeModal(false)
    // L'allenamento è chiuso: è l'esito più atteso dell'app, e si sente.
    vibraSuccesso()

    // Il recap è dell'ATLETA che si è appena allenato, non di chi guarda: il
    // coach che spunta un allenamento in anteprima non ha niente da
    // festeggiare, e la schermata parlerebbe di uno storico che non è suo.
    if (role === 'athlete') {
      setRecapAw({ ...workoutToComplete, status: newStatus, notes: finalNote })
      supabase.functions.invoke('send-reminders', {
        body: { mode: 'coach_notification', action: 'completed', athleteName: userName, workoutTitle: workoutToComplete.workouts?.title || workoutToComplete.title, route: `/workout/${workoutToComplete.workouts?.id || workoutToComplete.id}?athlete_id=${user.id}` }
      }).catch(console.error)
    }
    setWorkoutToComplete(null)
  }


  // L'allenamento libero di una tessera della Home senza coach (10/12/2026):
  // la disciplina scelta dà il nome al titolo generato («Corsa · mer 10 dic»,
  // `etichettaLibero`). Il libero resta Custom: vedi src/lib/primiPassi.js.
  const apriLibero = (disciplina) => {
    setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null, disciplina })
    setAutonomousModalOpen(true)
  }

  // `apriDurata`: aperta dalla tessera «Durata stimata», con le ruote già aperte.
  const openEditAutonomous = (aw, { apriDurata = false } = {}) => {
    setAutonomousForm({
      apriDurata,
      title: aw.workouts?.title || '',
      date: aw.completed_date,
      notes: aw.notes || '',
      id: aw.workouts?.id,
      awId: aw.id,
      durataMin: durataLibera(aw.workouts?.sections),
      sezioni: aw.workouts?.sections,
    })
    setAutonomousModalOpen(true)
  }

  // L'atleta si segna da solo anche i prossimi allenamenti, ma solo come liberi:
  // con una data futura restano «da fare» finché non li segna come completati.
  const statoLibero = (giorno) => (giorno > format(new Date(), 'yyyy-MM-dd') ? 'pending' : 'completed')

  const handleSaveAutonomous = async () => {
    setSavingAutonomous(true)
    const titoloFinale = titoloOppureGenerato(
      autonomousForm.title,
      autonomousForm.date,
      await titoliDelGiorno(supabase, autonomousForm.date),
      etichettaLibero(autonomousForm.disciplina)
    )
    try {
      if (autonomousForm.id) {
        const sezioni = sezioniDaSalvare(autonomousForm.sezioni, autonomousForm.durataMin)
        const { error: wError } = await supabase.from('workouts').update({
          title: titoloFinale,
          date: autonomousForm.date,
          // La durata segnata dall'atleta (src/lib/durataLibera.js).
          ...(sezioni && { sections: sezioni }),
        }).eq('id', autonomousForm.id)
        if (wError) throw wError

        const { error: awError } = await supabase.from('athlete_workouts').update({
          completed_date: autonomousForm.date,
          notes: autonomousForm.notes,
          // Spostato nel futuro torna da fare; riportato a oggi o prima, è fatto.
          status: statoLibero(autonomousForm.date),
        }).eq('id', autonomousForm.awId)
        if (awError) throw awError
      } else {
        const { data: newW, error: wError } = await supabase.from('workouts').insert({
          title: titoloFinale,
          date: autonomousForm.date,
          sections: conDurata(null, autonomousForm.durataMin)
        }).select().single()

        if (wError) throw wError

        const { error: awError } = await supabase.from('athlete_workouts').insert({
          athlete_id: user.id,
          workout_id: newW.id,
          completed_date: autonomousForm.date,
          // Un giorno che deve ancora venire è un allenamento in programma, non fatto.
          status: statoLibero(autonomousForm.date),
          notes: autonomousForm.notes
        })
        if (awError) throw awError
      
        // Chi non ha un coach non avvisa nessuno (nemmeno gli admin).
        if (role === 'athlete' && !senzaCoach) {
          // Con una data futura il coach legge «ha programmato … per mer 28 ott».
          const programmato = statoLibero(autonomousForm.date) === 'pending'
          supabase.functions.invoke('send-reminders', {
            body: { mode: 'coach_notification', action: 'custom_workout', athleteName: userName, workoutTitle: titoloFinale, route: `/workout/${newW.id}?athlete_id=${user.id}`,
              ...(programmato && { programmato: true, quando: format(parseISO(autonomousForm.date), 'EEE d MMM', { locale: it }) }) }
          }).catch(console.error)
        }
      }

      setAutonomousModalOpen(false)
      setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
      setRefreshTick(t => t + 1)
      // Il calendario del telefono non aspetta la prossima apertura (non fa nulla se è spento).
      if (role === 'athlete') sincronizzaPigro(user.id)
    } catch (err) {
      mostraErrore("Errore: " + err.message)
    }
    setSavingAutonomous(false)
  }

  const confirmRemoveWorkout = async () => {
    if (!workoutToRemove) return
    try {
      const { error } = await supabase.from('athlete_workouts').delete().eq('id', workoutToRemove)
      if (error) throw error
      setWorkoutToRemove(null)
      setRefreshTick(t => t + 1)
    } catch (err) {
      mostraErrore("Errore: " + err.message)
    }
  }

  return (
    /* ⚠️ Niente `page-transition` qui, ed è deliberato: la pagina intera che
       sale MENTRE i suoi figli salgono è movimento doppio, e nel riferimento il
       contenitore è fermo — si muovono solo gli elementi. L'entrata la fanno
       `cascata-voce` sulla testata e `cascata` sui due rami. */
    // Su desktop niente `min-h-screen`: questo contenitore sta sotto BarraAlta
    // (80 px), e uno schermo intero più la barra faceva scorrere la Home di una
    // riga anche quando il contenuto ci stava. Lo sfondo pieno lo dà già App.jsx.
    <div className={desktop ? '' : `px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)] pt-[calc(var(--margine-alto)+1rem)]
                    min-h-screen bg-[radial-gradient(120%_60%_at_50%_0%,#17160f_0%,#0B0B0B_58%)]`}>
      {/* ── HOME COACH, DESKTOP ─────────────────────────────────────────────
          Al posto della testata e del ramo coach qui sotto: stessi dati, stesse
          callback, un'altra disposizione (src/components/HomeRiepilogoDesktop.jsx).
          Le modali in fondo a questa pagina restano condivise. */}
      {boxTitolare && (
        <div className="px-6 xl:px-8 pt-6 pb-[var(--fondo-pagina)] flex justify-center">
          <div className="w-full max-w-[1320px] desktop-largo">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-gray-400 first-letter:uppercase">{format(new Date(), 'EEEE d MMMM', { locale: it })}</p>
                <h1 className="text-[34px] leading-tight font-black tracking-tight text-white truncate">{boxTitolare.nome}</h1>
              </div>
              <BottoneVetro
                label={unreadCount > 0 ? `Apri il centro notifiche, ${unreadCount} da leggere` : 'Apri il centro notifiche'}
                title="Centro Notifiche" onClick={openNotifications} badge={unreadCount > 0} arrivi={arriviNotifiche}>
                <Bell size={18} />
              </BottoneVetro>
            </div>
            <Suspense fallback={<div className="rounded-[22px] bg-[#1e1e1e] h-40 animate-pulse" />}>
              <ProgrammaCentro key={boxTitolare.id} centro={boxTitolare} ruolo="titolare" onCentro={visuale.cambiaCentro}
                centri={(visuale.centri || []).filter(c => c.ruolo === 'titolare')} />
            </Suspense>
          </div>
        </div>
      )}
      {desktop && boxDaCoach.length > 0 && (
        <div className="px-6 xl:px-8 pt-6 flex justify-center">
          <div className="w-full max-w-[1320px] desktop-largo flex flex-wrap gap-3">
            <Suspense fallback={null}>
              {boxDaCoach.map(c => <TastoBox key={c.id} centro={c} onApri={() => navigate(`/centro/${c.id}`)} />)}
            </Suspense>
          </div>
        </div>
      )}
      {desktop && !boxTitolare && (
        <Suspense fallback={<div className="min-h-screen" />}>
          <HomeRiepilogoDesktop
            saluto={getGreeting()} nome={nome || userName}
            dataOggi={format(new Date(), 'EEEE d MMMM', { locale: it })}
            intestazione={`${atletiCoach.length} atleti${inPausa > 0 ? ` · ${inPausa} in pausa` : ''}`}
            caricamento={loadingRecent}
            atleti={atletiCoach} assegnazioni={assegnazioniCoach} comeStai={comeStaiCoach}
            estratti={estrattiCoach} righeGare={gareCoach} copertura={coperturaTre}
            feedback={feedback.elementi} recupero={recuperoCoach}
            fermi={fermi}
            scaduti={scadutiCoach}
            squadra={squadra}
            onCrea={creaPer}
            onAnalisi={() => navigate('/report?periodo=8')}
            onReport={() => navigate('/report')}
            live={liveVisibili}
            notificheDaLeggere={unreadCount}
            onNotifiche={openNotifications}
            onCalendario={() => navigate('/calendar')}
            onGuardaLive={guardaLive}
            onApriFeedback={apriFeedback}
            onApriAtleta={(a) => navigate(`/athletes/${a.id}`)}
            onApriScaduto={apriScaduto}
            onApriSeduta={apriSeduta}
            onMessaggio={() => navigate('/messaggi')}
            mio={<>{carta}{mioAllenamento && <Suspense fallback={null}><CartaMioAllenamento mio={mioAllenamento} onApri={apriMioAllenamento} /></Suspense>}</>}
          />
        </Suspense>
      )}

      {/* Header */}
      {!desktop && (() => {
        // Le due azioni sono identiche nei due rami: si scrivono una volta.
        // Il conteggio delle non lette vive nell'aria-label perché il badge è
        // un pallino: senza, chi usa VoiceOver non saprebbe che ce ne sono.
        const azioni = (
          <>
            {/* La bacheca «Dal coach» per il coach: sempre a portata, in testata
                (prima era una riga in fondo alla Home, che non si trovava). */}
            {role !== 'athlete' && (
              <BottoneVetro label="Apri la bacheca dei messaggi" onClick={() => navigate('/messaggi')}>
                <Megaphone size={18} />
              </BottoneVetro>
            )}
            <BottoneVetro
              label={unreadCount > 0 ? `Apri il centro notifiche, ${unreadCount} da leggere` : 'Apri il centro notifiche'}
              title="Centro Notifiche" onClick={openNotifications} badge={unreadCount > 0} arrivi={arriviNotifiche}>
              <Bell size={18} />
            </BottoneVetro>
            <BottoneVetro label="Apri le impostazioni" onClick={() => navigate('/settings')} guida="nav-impostazioni">
              <Settings size={18} />
            </BottoneVetro>
          </>
        )

        // ⚠️ Il ruolo che esiste davvero è `admin`: l'onboarding di `coach` è
        // disattivato in App.jsx. Fino al 28/08/2026 questo ramo guardava
        // la coppia atleta/admin (solo quella), quindi il coach vedeva la
        // TESTATA DELL'ATLETA — «Buongiorno, Federico», la settimana ISO e la
        // frase motivazionale del giorno — sopra una pagina che parla di
        // dodici persone. `HeaderCoach` esisteva già, ed era codice
        // irraggiungibile. Ora la regola è una sola, la stessa del corpo
        // (§9-nonies): atleta di qua, tutti gli altri di là.
        // Chi vuole la vista dell'atleta passa da Impostazioni → «Anteprima
        // come atleta», che mette `adminRoleOverride` e rende `role` 'athlete'
        // per l'intera pagina, testata compresa.
        if (role === 'athlete') {
          return (
            <div className="mb-3.5 cascata-voce">
              <HeaderHome
                saluto={getGreeting()} nome={userName}
                azioni={azioni}
              />
              {/* Il centro, per chi ha anche il coach personal (piano 3). */}
              {tipoCentro === 'entrambi' && <Suspense fallback={<ScheletroCardCentro />}><CardCentro /></Suspense>}
            </div>
          )
        }

        return (
          <div className="mb-3.5 cascata-voce">
            <HeaderCoach azioni={azioni} selettore={selettore} />
            <BarraRicerca onApri={() => setRicercaAperta(true)} />
          </div>
        )
      })()}

      {/* OFFLINE E SINCRONIZZAZIONE (20/12/2026): una pillola ferma sopra la
          navbar, non più due blocchi in cima. In cima comparivano e sparivano
          spingendo giù tutta la Home, anche mentre il dito stava per toccare;
          e l'offline pulsava per tutto il tempo senza linea. */}
      {(isOffline || syncingQueue) && (
        <div className="fixed inset-x-0 bottom-[calc(var(--altezza-navbar)+.5rem)] z-40 px-4 flex justify-center pointer-events-none">
          {isOffline ? (
            <div role="status" className="max-w-sm w-full flex items-center gap-3 rounded-2xl px-4 py-3 bg-[#2a1a0c]/95 border border-orange-500/40 backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,.9)]">
              <WifiOff size={20} className="text-orange-500 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-orange-500 text-xs font-bold uppercase tracking-wider">Modalità Offline</p>
                <p className="text-orange-500/80 text-[11px] font-medium leading-tight">Puoi allenarti e salvare. Sincronizzeremo tutto appena torna la linea.</p>
              </div>
            </div>
          ) : (
            <div role="status" className="flex items-center gap-2 rounded-full px-4 py-2.5 bg-[#0f2416]/95 border border-green-500/40 backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,.9)]">
              <RefreshCw size={16} className="text-green-500 animate-spin" aria-hidden="true" />
              <p className="text-green-500 text-xs font-bold uppercase tracking-wider">Sincronizzazione in corso...</p>
            </div>
          )}
        </div>
      )}

      {/* ── HOME COACH ─────────────────────────────────────────────────
          Il cruscotto del 14/10/2026 (src/lib/cruscottoCoach.js). Prima ancora
          questa pagina non conteneva un solo dato — era un menù (logo,
          CTA, lista di ieri, due card verso destinazioni già in navbar), e
          l'unica informazione presente, chi ha fatto cosa ieri, è la meno utile
          la mattina perché guarda indietro. */}
      {/* ── HOME DEL CENTRO (09/12/2026) ── al posto del corpo coach, sotto la
          stessa testata: src/components/centro/HomeCentro.jsx. */}
      {role !== 'athlete' && !desktop && inCentro && (
        <div style={{ '--cascata-da': 1 }} className="mb-6 cascata">
          <Suspense fallback={<div className="rounded-[22px] bg-[#1e1e1e] h-40 animate-pulse" />}>
            <HomeCentro key={visuale.centro?.id} centro={visuale.centro} centri={visuale.centri} onCentro={visuale.cambiaCentro} />
          </Suspense>
        </div>
      )}

      {role !== 'athlete' && !desktop && !inCentro && (
        /* ⚠️ `--cascata-da: 1` lascia la voce 0 alla testata, che sta fuori da
            questo contenitore ed è il primo elemento che si vede. Senza, la
            testata e la prima card partirebbero insieme. */
        <div style={{ '--cascata-da': 1 }} className="flex flex-col gap-3.5 mb-6 cascata">

          {/* Il tutorial, capitolo 2 (19/12/2026): finché non è fatto o chiusa. */}
          {carta}

          {/* Il coach si allena anche lui (18/11/2026): il suo allenamento in un tocco. */}
          {mioAllenamento && (
            <Suspense fallback={null}><CartaMioAllenamento mio={mioAllenamento} onApri={apriMioAllenamento} /></Suspense>
          )}

          {/* La Live Coach Cam dura quanto un allenamento: è una barra, non una
              sezione con un titolo che per 23 ore al giorno sta sopra il vuoto. */}
          {liveVisibili.map(la => (
            <BannerLive key={la.athleteWorkoutId}
              nome={la.athleteName} dettaglio={la.workoutTitle}
              onGuarda={() => guardaLive(la)} />
          ))}

          {/* Il corpo: pigro, src/components/HomeRiepilogoTelefono.jsx. */}
          <Suspense fallback={<div className="rounded-[20px] border border-[#2a2a2a] bg-[#1e1e1e] h-[104px] animate-pulse" />}>
            <HomeRiepilogoTelefono
              caricamento={loadingRecent}
              atleti={atletiCoach} assegnazioni={assegnazioniCoach} comeStai={comeStaiCoach}
              estratti={estrattiCoach} righeGare={gareCoach} copertura={coperturaTre}
              squadra={squadra}
              feedback={feedback.elementi} recupero={recuperoCoach} fermi={fermi} scaduti={scadutiCoach}
              onCrea={creaPer}
              onCalendario={() => navigate('/calendar')}
              onApriAtleta={(a) => navigate(`/athletes/${a.id}`)}
              onApriFeedback={apriFeedback}
              onApriScaduto={apriScaduto}
              onApriSeduta={apriSeduta}
              onReport={() => navigate('/report')} />
          </Suspense>
        </div>
      )}

      {/* ── HOME ATLETA ───────────────────────────────────────────────────
          Un solo eroe sopra la piega, poi una griglia bento dove la dimensione
          della cella dichiara l'importanza. L'ordine risponde alle tre domande
          nell'ordine in cui l'atleta se le fa: cosa devo fare oggi, come sta
          andando la settimana, cosa arriva dopo.
          Prima erano otto sezioni dello stesso peso e l'allenamento di oggi —
          l'unica ragione per cui l'app si apre — arrivava dopo due schermate. */}
      {role === 'athlete' && (
        /* ⚠️ `cascata` (src/index.css): i figli di questo contenitore entrano
            uno dopo l'altro invece che tutti insieme. Il ritardo lo decide
            `nth-child`, quindi i figli non sanno di essere in una cascata e
            non c'è niente da passare loro. I tre che avevano `hero-transition`
            sulla radice l'hanno perso: due animazioni di pari specificità
            sullo stesso elemento non si sommano — a decidere sarebbe l'ordine
            nel foglio di stile, in silenzio (è la trappola di `CARTA_RIGA`,
            CLAUDE.md §9-octodecies). */
        <div style={{ '--cascata-da': 1 }} className="flex flex-col gap-3.5 cascata">

          {/* Gli auguri e «Il tuo <anno>»: niente finché non è il giorno giusto. */}
          {!inAnteprima && <Suspense fallback={null}><FestaAtleta userId={user?.id} scheda={schedaAtleta} /></Suspense>}

          {/* 🔴 IL GIORNO 1 ESCE PRIMA DI TUTTO, E CHIUDE LA PAGINA.
              Non è una card in più sopra l'albero esistente: al giorno 1 non
              c'è nient'altro da mostrare, e ogni cella che restasse sotto
              direbbe zero. Il ramo si chiude qui — niente anello 0/0, niente
              serie a 0 giorni, niente «In arrivo» vuoto. */}
          {(loading || (vuoto && inAttesaCoach)) ? (
            <div className="rounded-[26px] border border-white/[.07] bg-[#1a1a1c] h-60 animate-pulse" />
          ) : vuoto ? (
            /* Pigro (HomeGiornoUno.jsx): con il coach il blocco giallo, senza
               la proposta D (10/12/2026). Lo scheletro è lo stesso del
               caricamento qui sopra: chi aspetta vede una cosa sola. */
            <Suspense fallback={<div className="rounded-[26px] border border-white/[.07] bg-[#1a1a1c] h-60 animate-pulse" />}>
              <HomeGiornoUno senzaCoach={senzaCoach} conCardCoach={cardHaiUnCoach} anteprima={inAnteprima}
                userId={user?.id} nomeCoach={nomeCoach}
                // Chi non ha un coach non vede «Dal coach» (10/12/2026).
                cardDalCoach={senzaCoach ? null : cardDalCoach}
                settimana={senzaCoach ? (
                  <Suspense fallback={<div className="rounded-[16px] bg-[#1a1a1c] h-[150px] animate-pulse" />}>
                    <SettimanaAtleta storico={storicoAtleta}
                      onApri={(w) => navigate(percorsoSeduta(w.workouts.id, { atletaId: user.id, awId: w.id }))} />
                  </Suspense>
                ) : null}
                primo={completati.length > 0} obiettivo={!!nextEventHome}
                onLibero={apriLibero} onObiettivo={() => setEventoModalOpen(true)}
                onProfilo={() => navigate('/profile')} onOrologio={() => navigate('/profile/dispositivi')} />
            </Suspense>
          ) : (
          <>
          {cardHaiUnCoach && <Suspense fallback={<div className="h-[92px]" />}><CardHaiUnCoach anteprima={inAnteprima} userId={user?.id} /></Suspense>}
          {sfideAtleta.inviti.map(t => <Suspense key={t.id} fallback={<div className="h-[140px]" />}><CardInvitoTeam invito={t} /></Suspense>)}
          {/* La settimana in cima (02/12/2026), la stessa «rotaia» della Home
              coach (SettimanaInVista). Sotto i giorni l'elenco del giorno scelto,
              ma non per oggi: oggi ha la card grande subito sotto. */}
          <Suspense fallback={<div className="rounded-[16px] bg-[#1a1a1c] h-[150px] animate-pulse" />}>
            <SettimanaAtleta storico={storicoAtleta}
              onApri={(w) => navigate(percorsoSeduta(w.workouts.id, { atletaId: user.id, awId: w.id }))} />
          </Suspense>
          {/* «Oggi» è una sezione sua, con il titolo (21/12/2026): sotto i sette
              giorni la card grande sembrava far parte della settimana. */}
          <section aria-label="Oggi" className="flex flex-col gap-3 mt-1.5">
          <TitoloSezioneHome titolo="Oggi" livello="h2" dettaglio={dettaglioOggi(todayWorkouts.length)} />
          {todayWorkouts.length > 0 ? (
            todayWorkouts.map((todayWorkout) => {
              const sections = todayWorkout.workouts?.sections
              const rawCat = sections?.category || (sections?.steps ? 'Running' : 'Hyrox')
              const todayIsAuto = sections?.isAutonomous === true || rawCat === 'Autonomo'
              const category = rawCat === 'Event' ? 'Event' : (rawCat === 'Custom' || todayIsAuto) ? 'Custom' : rawCat
              const completato = todayWorkout.status === 'completed'
              // La PUSHFIT CHALLENGE è fatta solo dallo STOP del suo cronometro:
              // niente «Completa» né scorrimento, il bottone apre la scheda.
              const challenge = eChallenge(todayWorkout.workouts)
              const scorrevole = !completato && !challenge
              const sfida = sfidaDi(sfideAtleta.aperte, todayWorkout.workouts?.id, todayWorkout.completed_date)

              return (
                <div key={todayWorkout.id} className="relative overflow-hidden rounded-[26px]">
                  {/* Pannello rivelato sotto la card mentre si scorre. Senza,
                      il movimento non dice cosa sta per succedere. Nascosto ai
                      lettori di schermo: il bottone visibile è la via ufficiale. */}
                  {scorrevole && (
                    <div data-swipe-panel aria-hidden="true" style={{ opacity: 0 }}
                      className="absolute inset-0 rounded-[26px] bg-green-500 flex items-center pl-7 pointer-events-none">
                      <div className="flex items-center gap-2.5 text-black font-black origin-left"
                        style={{ transform: 'scale(0.72)' }}>
                        <CheckCircle2 size={30} />
                        <span className="text-base">Completato</span>
                      </div>
                    </div>
                  )}
                  <HeroOggi
                    titolo={todayWorkout.workouts.title}
                    categoria={category}
                    sfida={sfida ? { nome: sfida.gruppo.nome, onApri: () => navigate(`/team/${sfida.gruppo.id}/sfida/${sfida.id}`) } : null}
                    completato={completato}
                    stato={completato ? 'Completato oggi' : category === 'Event' ? 'Oggi è il grande giorno' : 'Allenamento di oggi'}
                    meta={metaEroe(sections, category,
                      todayIsAuto && role === 'athlete' ? () => openEditAutonomous(todayWorkout, { apriDurata: true }) : null)}
                    onOpen={() => navigate(percorsoSeduta(todayWorkout.workouts.id, { atletaId: user.id, awId: todayWorkout.id }))}
                    onToggle={challenge
                      ? () => navigate(percorsoSeduta(todayWorkout.workouts.id, { atletaId: user.id, awId: todayWorkout.id }))
                      : (e) => toggleTodayWorkout(e, todayWorkout)}
                    etichetta={challenge ? (completato ? 'Fatta' : 'Fai la challenge') : null}
                    azioni={todayIsAuto && role === 'athlete' ? (
                      <>
                        <button aria-label="Modifica l'allenamento libero" title="Modifica"
                          onClick={(e) => { e.stopPropagation(); openEditAutonomous(todayWorkout); }}
                          className="w-11 h-11 flex items-center justify-center text-gray-400 hover:text-brand transition bg-black/40 rounded-full border border-white/[.07]"><Edit size={16} /></button>
                        <button aria-label="Elimina l'allenamento" title="Elimina"
                          onClick={(e) => { e.stopPropagation(); setWorkoutToRemove(todayWorkout.id); }}
                          className="w-11 h-11 flex items-center justify-center text-gray-400 hover:text-red-500 transition bg-black/40 rounded-full border border-white/[.07]"><Trash2 size={16} /></button>
                      </>
                    ) : null}
                    swipe={scorrevole ? {
                      onTouchStart: swipeInizio,
                      onTouchMove: swipeMuovi,
                      onTouchEnd: () => swipeFine(todayWorkout),
                      onTouchCancel: () => swipeFine(todayWorkout),
                      style: { willChange: 'transform' },
                      'data-hero-swipe': true,
                    } : {}}
                  />
                </div>
              )
            })
          ) : (
            /* 🔴 Il riposo non è l'assenza di un allenamento: è una giornata
               con un carico alle spalle e un seguito. Al posto del tratteggio
               «Recupera le energie» ci sono i minuti della settimana, cosa
               arriva dopo, e la riga per chi si è allenato lo stesso.
               ⚠️ Nei dati il rest programmato e «il coach non ha assegnato
               niente» sono la stessa riga, e non esiste un campo che li
               distingua: chi non ha NIENTE in assoluto lo prende il ramo del
               giorno 1, qui sopra. */
            <>
              <HeroRiposo minutiSettimana={weeklyStats.time} giorniAttivi={weeklyStats.completed}
                onRivedi={() => navigate('/calendar')} />
              <CardSettimanaChiusa minuti={weeklyStats.time} scarto={scartoSettimana}
                fatti={settimana.fatti} totale={settimana.assegnati} barre={barreSettimana} />
              {prossimiWorkout[0]?.workouts && (() => {
                const prossimo = prossimiWorkout[0]
                const fra = differenceInDays(parseISO(prossimo.completed_date), startOfDay(new Date()))
                return (
                  <CardDomani
                    workout={prossimo.workouts}
                    etichetta={fra === 1 ? 'Domani' : 'In arrivo'}
                    quando={format(parseISO(prossimo.completed_date), 'EEE d', { locale: it })}
                    meta={metaProssimo(prossimo.workouts.sections)}
                    onOpen={() => navigate(percorsoSeduta(prossimo.workouts.id, { atletaId: user.id, awId: prossimo.id }))} />
                )
              })()}
              <RigaFattoComunque onAggiungi={() => setAutonomousModalOpen(true)} />
            </>
          )}
          </section>

          {/* Ieri non segnato (21/12/2026): dopo oggi, che è l'urgente. La card
              decide da sé se mostrarsi (pigra: la logica resta fuori dall'avvio). */}
          {role === 'athlete' && storicoAtleta.length > 0 && (
            <Suspense fallback={null}>
              <InvitoSegnaIeri storico={storicoAtleta} userId={user?.id}
                onOpen={(w) => navigate(percorsoSeduta(w.workouts.id, { atletaId: user.id, awId: w.id }))}
                onSegna={(e, w) => toggleTodayWorkout(e, w)} />
            </Suspense>
          )}

          {/* Chi non ha un coach (anteprima, iscritto libero) non vede «Dal
              coach»: nessuno lo segue (10/12/2026, richiesta del committente). */}
          {!senzaCoach && cardDalCoach}

          {/* Il bento. La settimana non è più nascosta dietro uno swipe non
              segnalato: l'anello dice quanto manca, i sette punti sotto sono
              la traccia, non il contenuto. */}
          {/* I dati dell'atleta: dal 05/12/2026 la carta «Trio» (tre anelli e una
              frase), del recupero con l'orologio, della settimana senza. Pigro:
              DatiAtleta porta recuperoGarmin e CardTrio, fuori da `index`. */}
          <Suspense fallback={<AttesaTrio />}>
            <DatiAtleta athleteId={user?.id} onApri={() => navigate('/profile/andamento')} settimana={weeklyStatus.length > 0 ? {
              fatti: settimana.fatti, totale: settimana.assegnati, rpe: weeklyStats.avgRpe,
              serie, minuti: weeklyStats.time,
              // Nella prima settimana la media di uno o due RPE non si mostra
              // (`MINIMO_PRECEDENTI`, la stessa soglia di `mediaRpeCategoria`).
              rpeAttiva: !primaSettimana || completati.length >= MINIMO_PRECEDENTI,
            } : null} />
          </Suspense>

          {/* Scende sotto il bento: è importante, non urgente. L'urgente è oggi.
              ⚠️ `BannerObiettivoVuoto` sta SOLO nella prima settimana: al giorno
              1 la stessa domanda la fa già `CampoObiettivo`, e due volte è
              un'insistenza. Dopo, con lo storico in pagina, chiederlo di nuovo
              a chi non ha una gara sarebbe rumore. */}
          {garaDaChiudere && (
            <InvitoRisultato titolo={garaDaChiudere.workouts?.title}
              onOpen={() => navigate(percorsoSeduta(garaDaChiudere.workouts.id, { atletaId: user.id, awId: garaDaChiudere.id }))} />
          )}
          {nextEventHome ? (
            <BannerObiettivo evento={nextEventHome} giorni={countdownDays}
              onOpen={() => navigate(percorsoSeduta(nextEventHome.workouts.id, { atletaId: user.id, awId: nextEventHome.id }))} />
          ) : (primaSettimana && !senzaCoach) ? (
            <BannerObiettivoVuoto onFissa={() => setEventoModalOpen(true)} />
          ) : null}
          {/* Senza coach, nella prima settimana: «Si comincia da qui» resta
              finché i tre passi non sono fatti (10/12/2026). Il primo
              allenamento o una gara chiudono il giorno 1, e senza questa card
              i passi non si vedrebbero mai spuntati. Fa anche la domanda
              dell'obiettivo: per questo qui sopra `BannerObiettivoVuoto` no. */}
          {senzaCoach && primaSettimana && (
            <Suspense fallback={null}>
              <PrimiPassi userId={user?.id} anteprima={inAnteprima}
                primo={completati.length > 0} obiettivo={!!nextEventHome}
                dettaglioPrimo="Anche quello che fai da solo entra nello storico"
                onPrimo={() => apriLibero(null)} onObiettivo={() => setEventoModalOpen(true)}
                onOrologio={() => navigate('/profile/dispositivi')} />
            </Suspense>
          )}

          {medaglie && <Suspense fallback={null}><MedaglieHome medaglie={medaglie} /></Suspense>}

          {role === 'athlete' && challengeAccesa && <Suspense fallback={null}><CardChallengeHome /></Suspense>}

          {loading ? (
            <div className="flex flex-col gap-2.5">
              <div className="rounded-[18px] bg-white/[.035] border border-white/[.06] h-16 animate-pulse" />
              <div className="rounded-[18px] bg-white/[.035] border border-white/[.06] h-16 animate-pulse" />
            </div>
          ) : (
            <ListaInArrivo
              items={prossimiWorkout}
              onOpen={(w) => navigate(percorsoSeduta(w.workouts.id, { atletaId: user.id, awId: w.id }))}
              // Nel giorno di riposo c'è già «Ho fatto qualcosa comunque», più su:
              // lo stesso bottone due volte a poche righe fa chiedere quale sia diverso.
              onAggiungiLibero={role === 'athlete' && todayWorkouts.length > 0 ? () => setAutonomousModalOpen(true) : null}
              azioniRiga={(w) => {
                const isAuto = w.workouts?.sections?.isAutonomous === true || w.workouts?.sections?.category === 'Autonomo'
                if (!isAuto || role !== 'athlete') return null
                return (
                  <>
                    <button aria-label="Modifica l'allenamento libero" title="Modifica"
                      onClick={(e) => { e.stopPropagation(); openEditAutonomous(w); }}
                      className="w-11 h-11 -my-2 flex items-center justify-center rounded-full text-muted hover:text-brand transition"><Edit size={18} /></button>
                    <button aria-label="Elimina l'allenamento" title="Elimina"
                      onClick={(e) => { e.stopPropagation(); setWorkoutToRemove(w.id); }}
                      className="w-11 h-11 -my-2 flex items-center justify-center rounded-full text-muted hover:text-red-500 transition"><Trash2 size={18} /></button>
                  </>
                )
              }}
            />
          )}
          {/* In fondo alla lista, non sopra: la card compare dopo una lettura,
              e sopra la lista spingerebbe in basso gli allenamenti mentre
              l'atleta li sta per toccare. Sotto non sposta niente di ciò che legge. */}
          <Suspense fallback={null}>
            <DagliExtra className="mt-8" />
          </Suspense>
          </>
          )}
        </div>
      )}

      {/* ⚠️ Qui c'erano le card «Calendario» e «Atleti» più la barra «Archivio
          Workout». Le prime due sono uscite il 27/08/2026: erano già due voci
          della navbar coach, e il corollario della Regola dell'Eroe Unico dice
          che a una destinazione già in navbar non si dedica anche una card.
          L'archivio non è sparito — è la riga sotto la CTA, dove è materiale di
          lavoro invece che una destinazione. Per l'atleta erano state nascoste
          il 26/08 per la stessa ragione.
          ⚠️ 28/08/2026 — e qui NON deve tornare il ramo atleta. L'admin lo
          vedeva in fondo alla propria Home (`role === 'athlete' || role ===
          'admin'`): allenamento di oggi o «Giorno di Rest», l'anello della
          settimana, serie e volume/RPE. Sono i numeri di UNA persona in una
          pagina che parla di dodici, e per il coach dicevano sempre rest,
          perché il suo account è escluso da chi si segue (COACHING_ID). Chi
          vuole quella vista passa da Impostazioni → «Anteprima come atleta»,
          che mette `adminRoleOverride` e rende la Home atleta intera.
          Insieme è uscita la riga «Profilo»: /profile resta raggiungibile
          dalla stessa anteprima, dove la navbar ne ha la voce. */}

      {/* MODAL CENTRO NOTIFICHE */}
      {showNotifications && createPortal(
        // Sul desktop è un PANNELLO che entra da destra, alto quanto la
        // finestra: la pagina resta visibile accanto, come nelle app da
        // scrivania. ⚠️ Il velo non usa `items-end`: la regola di `html.desktop`
        // in index.css trasformerebbe il pannello in una finestra centrata.
        // Sul telefono resta il foglio dal fondo di sempre.
        <div 
          className={desktop
            ? `fixed inset-0 z-[100] flex justify-end transition-colors ${isClosingNotifications ? 'duration-200 ease-in' : 'duration-300'} ${isClosingNotifications || isOpeningNotifications ? 'bg-black/0' : 'bg-black/50'}`
            : `fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 transition-colors ${isClosingNotifications ? 'duration-200 ease-in' : 'duration-300'} ${isClosingNotifications || isOpeningNotifications ? 'bg-black/0' : 'bg-black/85'}`}
          onClick={closeNotifications}
        >
          <div 
            role="dialog" aria-modal="true" aria-label="Notifiche"
            data-pannello={desktop ? 'destra' : 'fondo'}
            className={desktop
              ? `bg-[#1e1e1e] w-[420px] max-w-full h-full flex flex-col border-l border-[#2a2a2a] shadow-2xl transition-transform ${isClosingNotifications ? 'duration-200 ease-in' : 'duration-300 ease-out'} ${isClosingNotifications || isOpeningNotifications ? 'translate-x-full' : 'translate-x-0'}`
              : `bg-[#1e1e1e] w-full sm:max-w-sm sm:rounded-3xl rounded-t-3xl h-[80vh] sm:h-[60vh] flex flex-col border border-[#333] shadow-2xl transition-all ${isClosingNotifications ? 'duration-200 ease-in' : 'duration-300 ease-out'} ${isClosingNotifications || isOpeningNotifications ? 'translate-y-full sm:scale-95 sm:opacity-0' : 'translate-y-0 sm:scale-100 sm:opacity-100'}`}
            ref={foglioNotifiche}
            onClick={e => e.stopPropagation()}
          >
            {!desktop && (
              <div className="w-full flex justify-center pt-3 pb-2 touch-none cursor-grab active:cursor-grabbing sm:hidden" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd}>
                <div className="w-12 h-1.5 bg-[#333] rounded-full"></div>
              </div>
            )}
            <div className={`flex items-center justify-between px-5 pb-2 border-b border-[#2a2a2a] ${desktop ? 'pt-[calc(var(--margine-alto)+1rem)]' : 'sm:pt-3'}`}>
              <div className="flex items-center gap-2">
                <p className="text-white font-bold text-lg">Notifiche</p>
                {unreadCount > 0 && <span className="bg-brand text-black text-xs font-bold px-2 py-0.5 rounded-full">{unreadCount} nuove</span>}
              </div>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button onClick={segnaTutteLette} className="min-h-11 px-2 -mx-1 text-[12px] font-semibold text-brand hover:underline whitespace-nowrap">
                    Segna come lette
                  </button>
                )}
                <div className="w-px h-4 bg-[#333]"></div>
                <button aria-label="Chiudi le notifiche" onClick={closeNotifications}
                  className="w-11 h-11 -mr-3 flex items-center justify-center rounded-full text-muted hover:text-white"><X size={20} /></button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 flex flex-col gap-2 flex-1 hide-scrollbar">
              {notifications.length > 0 ? (
                <Suspense fallback={null}>
                  <SuggerimentoSwipe desktop={desktop} daLeggere={unreadCount > 0} />
                  {/* Divise per giorno: Oggi, Ieri, Prima (21/12/2026, RigaNotifica.jsx). */}
                  <ElencoNotifiche notifiche={notifications}
                    accennaId={accennoNotifiche ? notifications.find(n => !n.is_read)?.id : undefined}
                    onLetta={(notif) => segnaNotificaLetta(notif.id)}
                    onDaLeggere={(notif) => segnaNotificaLetta(notif.id, false)}
                    onApri={(notif) => {
                      if (!notif.is_read) segnaNotificaLetta(notif.id)
                      closeNotifications()
                      if (notif.route) setTimeout(() => navigate(notif.route), 300)
                    }} />
                  <div className="mt-2 mb-2 flex justify-center">
                    <button onClick={() => {
                      setConfirmInfo({
                        title: "Svuotare le notifiche?",
                        message: "Tutte le notifiche verranno eliminate per sempre.",
                        confirmLabel: "Svuota notifiche",
                        onConfirm: async () => {
                          setNotifications([])
                          await supabase.from('notifications').delete().eq('user_id', user.id)
                          setConfirmInfo(null)
                        }
                      })
                    }} className="text-xs font-semibold text-muted hover:text-red-400 transition flex items-center gap-1.5 px-4 py-2 rounded-full border border-transparent hover:border-red-500/30 hover:bg-red-900/20">
                      <Trash2 size={14} /> Svuota cronologia
                    </button>
                  </div>
                </Suspense>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center p-6 opacity-50">
                  <BellRing size={48} className="text-muted mb-4" />
                  <p className="text-gray-400 font-medium">Nessuna notifica</p>
                  <p className="text-muted text-xs mt-1">Quando ci saranno novità, le vedrai qui.</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* «Segnato da fare» con «Annulla» (20/12/2026): sopra la pillola offline,
          se c'è, per non coprirla. */}
      {daFareInAttesa && (
        <AvvisoAnnulla testo="Allenamento rimesso da fare" icona={RotateCcw} onAnnulla={annullaDaFare} alzato={isOffline} />
      )}

      {/* Fuori dai rami della Home: preso il turno dell'apertura, deve poter salire sempre. */}
      {role === 'coach' && <Suspense fallback={null}><AvvisoIaNonAbilitata /></Suspense>}
      {medaglieNuove && <Suspense fallback={null}><FoglioNuovaMedaglia nuove={medaglieNuove} onChiudi={chiudiMedaglieNuove} /></Suspense>}

      {eventoModalOpen && createPortal(
        <Suspense fallback={null}><NuovoEvento
          athleteId={user.id}
          dataIniziale={format(new Date(), 'yyyy-MM-dd')}
          onClose={() => setEventoModalOpen(false)}
          onSaved={() => { setEventoModalOpen(false); setRefreshTick(t => t + 1) }}
        /></Suspense>,
        document.body
      )}

      {/* MODAL ALLENAMENTO AUTONOMO — pigro dal 10/12/2026 (ModaleAllenamentoLibero.jsx):
          si apre solo a un tocco, e in testa pesava su `index` per tutti. */}
      {autonomousModalOpen && createPortal(
        <Suspense fallback={null}>
          <ModaleAllenamentoLibero form={autonomousForm} setForm={setAutonomousForm}
            salvando={savingAutonomous} onSalva={handleSaveAutonomous}
            onChiudi={() => setAutonomousModalOpen(false)} />
        </Suspense>,
        document.body
      )}

      {/* MODAL CONFERMA RIMOZIONE WORKOUT */}
      {workoutToRemove && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div role="dialog" aria-modal="true" aria-label="Eliminare l'allenamento?" className={CARTA_MODALE}>
            <div className={`${BOLLA_MODALE} ${TONO_BOLLA.errore}`}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h2 className={TITOLO_MODALE}>Eliminare l'allenamento?</h2>
            <p className={TESTO_MODALE}>
              L'allenamento verrà tolto dal calendario. Non si può annullare.
            </p>
            <div className="flex gap-3 mt-2">
              <button 
                onClick={() => setWorkoutToRemove(null)}
                className={BOTTONE_QUIETO}
              >
                Annulla
              </button>
              <button 
                onClick={confirmRemoveWorkout}
                className={BOTTONE_PERICOLO}
              >
                Elimina allenamento
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {createPortal(
        <>
          {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
          {confirmInfo && <CustomConfirm info={confirmInfo} onClose={() => setConfirmInfo(null)} />}
        </>,
        document.body
      )}
      {showRpeModal && createPortal(
        <Suspense fallback={null}><RpeModal 
          score={rpeScore} 
          onScoreChange={setRpeScore} 
          notes={rpeNotes} 
          onNotesChange={setRpeNotes} 
          onSave={handleRpeSubmitHome} 
          onCancel={() => { setShowRpeModal(false); setWorkoutToComplete(null); }} 
          saving={savingRpe} 
          scarpa={scarpaCompletamento.propRiga(workoutToComplete?.workouts?.sections, workoutToComplete?.id)}
          sfida={sfidaCompletamento.riga}
        /></Suspense>,
        document.body
      )}

      {/* Il recap post-allenamento, in stile storie. Si apre da solo quando
          l'atleta chiude un allenamento; la lettura che lo alimenta parte
          soltanto qui dentro (src/components/RecapAllenamento.jsx). */}
      {recapAw && createPortal(
        <RecapAllenamento
          aw={recapAw}
          atletaId={user?.id}
          onChiudi={() => setRecapAw(null)}
          // Il gradimento riscrive la nota: senza tenerla allineata qui, il
          // prossimo «segna da fare» ripartirebbe dalla nota di prima.
          onNote={(awId, notes) => setTodayWorkouts(prev => prev.map(w => w.id === awId ? { ...w, notes } : w))}
          onApri={(passo) => {
            setRecapAw(null)
            if (passo.workoutId) navigate(percorsoSeduta(passo.workoutId, { atletaId: user.id, awId: passo.id }))
          }}
          onLibero={() => {
            setRecapAw(null)
            setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
            setAutonomousModalOpen(true)
          }}
        />,
        document.body
      )}

      {/* MODAL SPETTATORE LIVE COACH */}
      {spectatingAthlete && createPortal(
        <LiveSpectatorModal 
          athlete={spectatingAthlete} 
          onClose={() => setSpectatingAthlete(null)}
        />, document.body
      )}

      {/* «Cerca con l'IA»: solo coach, caricato al primo tocco. Il portale
          lo apre il componente stesso. */}
      {ricercaAperta && role !== 'athlete' && (
        <Suspense fallback={null}>
          <RicercaCoach onChiudi={() => setRicercaAperta(false)} />
        </Suspense>
      )}
    </div>
  )
}


function LiveSpectatorModal({ athlete, onClose }) {
  const [timerState, setTimerState] = useState(null);
  const [isSendingAudio, setIsSendingAudio] = useState(false);
  const channelRef = useRef(null);

  useEffect(() => {
    const channel = supabase.channel(`live_coach_${athlete.athleteWorkoutId}`);
    channel.on('broadcast', { event: 'timer_state' }, (payload) => {
      setTimerState(payload.payload);
    }).subscribe();
    channelRef.current = channel;
    return () => supabase.removeChannel(channel);
  }, [athlete]);

  const sendReaction = (emoji) => {
    if (channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'reaction', payload: { emoji } });
    }
  };

  const formatT = (totalSeconds) => {
    if (isNaN(totalSeconds)) return '0:00';
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-[150] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD_BASE} border border-red-500/30 w-full max-w-sm flex flex-col overflow-hidden modal-transition`}>
        <div className="bg-red-600 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-white animate-pulse"></div><p className="text-white font-bold">LIVE: {athlete.athleteName}</p></div>
          <button aria-label="Chiudi" onClick={onClose} className="tocco-ampio text-white/80 hover:text-white"><X size={20}/></button>
        </div>
        <div className="p-6 flex flex-col items-center justify-center min-h-[220px] relative">
          {timerState ? (<><p className="text-red-400 font-bold text-sm uppercase tracking-widest mb-1 text-center">{timerState.step?.title || 'Workout'}</p><p className="text-white font-black text-[5rem] tabular-nums tracking-tighter mb-4 leading-none">{formatT(timerState.timeLeft)}</p><div className="bg-[#111] border border-[#333] px-4 py-3 rounded-xl text-center w-full"><p className="text-gray-400 text-xs mb-1 uppercase font-bold tracking-wider">In Esecuzione</p><p className="text-white font-semibold truncate text-lg">{timerState.step?.task || 'Workout libero'}</p></div></>) : (<p className="text-muted font-medium animate-pulse text-center px-4">Connessione al telefono dell'atleta in corso...</p>)}
        </div>
        <div className="bg-[#111] p-5 border-t border-[#333]">
          <p className="text-muted text-xs font-bold text-center uppercase tracking-wider mb-4">Invia Reazione all'Atleta</p>
          <div className="flex justify-center gap-5 mb-6">
            {['🔥', '💪', '🚀', '👏', '💀'].map(emoji => (
              <button key={emoji} onClick={() => sendReaction(emoji)} className="text-4xl hover:scale-125 active:scale-90 hover:-translate-y-2 transition-all">{emoji}</button>
            ))}
          </div>
          <p className="text-muted text-xs font-bold text-center uppercase tracking-wider mb-2">
            {isSendingAudio ? 'Invio in corso...' : 'Walkie Talkie (Audio Live)'}
          </p>
          <Suspense fallback={null}><VoiceRecorder onSave={async (blob, ext) => {
            setIsSendingAudio(true);
            const fileName = `live_audio_${athlete.athleteWorkoutId}_${Date.now()}.${ext}`;
            const { error } = await supabase.storage.from('voice-notes').upload(fileName, blob, { contentType: blob.type });
            if (!error) {
              const { data } = supabase.storage.from('voice-notes').getPublicUrl(fileName);
              if (channelRef.current) {
                channelRef.current.send({ type: 'broadcast', event: 'live_audio', payload: { url: data.publicUrl } });
              }
              // Auto-distruzione del file da Supabase dopo 60 secondi per non occupare spazio
              setTimeout(() => {
                supabase.storage.from('voice-notes').remove([fileName]).catch(() => {});
              }, 60000);
            }
            setIsSendingAudio(false);
          }} /></Suspense>
        </div>
      </div>
    </div>
  );
}

