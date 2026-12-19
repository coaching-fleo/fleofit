import { useState, useEffect, useRef, createContext, useContext, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { traccia } from './lib/avvioStatistiche'
import { fuoriMisura } from './lib/fuoriMisura'
import { creaRilevatoreTocchi, eUnTocco, indietroSubito } from './lib/attrito'
import { supabase } from './supabaseClient'
import { riscattaCodiceInvito } from './lib/codiceInvitoDb'
import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { PushNotifications } from '@capacitor/push-notifications'
import Navbar from './components/Navbar'
import { useSchermoLargo, eDesktop } from './useDesktop'
import { Apertura } from './components/Apertura'
// Pigro (10/12/2026): lo vede solo chi non ha ancora dato il consenso, e `index` sta sotto i 620 KB.
const Consenso = lazy(() => import('./components/Consenso'))
// L'iscrizione guidata e il benvenuto della prima apertura (10/12/2026): pigri,
// li vede una persona una volta sola (docs/memoria/accesso.md, «Iscrizione guidata»).
const Iscrizione = lazy(() => import('./components/onboarding/Iscrizione'))
const Benvenuto = lazy(() => import('./components/onboarding/Benvenuto'))
// La registrazione guidata (pubblica): «Crea il tuo account», con la registrazione aperta.
const Registrati = lazy(() => import('./pages/Registrati'))
const FoglioCollegaCoach = lazy(() => import('./components/FoglioCollegaCoach'))
// Pigri (15/12/2026, peso dell'avvio): compaiono dopo il primo fotogramma, a
// risposta arrivata (versione.json, il permesso delle notifiche, il browser).
const InvitoNotifiche = lazy(() => import('./components/InvitoNotifiche'))
import { usaApertura } from './lib/promemoriaNotifiche'
import { giaVista as orologioGiaVisto } from './lib/collegaOrologio'
// «Collega il tuo orologio»: pigra, e montata solo se la chiave manca
// (src/components/CollegaOrologio.jsx). Porta useDispositivi e i fogli.
const CollegaOrologio = lazy(() => import('./components/CollegaOrologio'))
import { guidaVista } from './lib/guidaVista'
import { serveConsenso, datiConsenso } from './lib/consenso'
import { mostraBenvenuto, segnaBenvenutoVisto, benvenutoVisto } from './lib/benvenuto'
import HomeOCentro from './components/HomeOCentro'
// Statico: sta già nel chunk d'ingresso (HomeOCentro, Navbar); un import() qui non spostava niente
import { azzeraCentroAtleta } from './useCentroAtleta'

// Caricate su richiesta: l'avvio non deve pagare PDF, IA, BLE e TV.
const Calendar = lazy(() => import('./pages/Calendar'))
const TVDashboard = lazy(() => import('./pages/TVDashboard'))
// La pagina ponte del link d'invito (src/lib/linkInvito.js): pubblica.
const Invito = lazy(() => import('./pages/Invito'))
const Conferma = lazy(() => import('./pages/Conferma'))
const CreateWorkout = lazy(() => import('./pages/CreateWorkout'))
const Athletes = lazy(() => import('./pages/Athletes'))
const AthleteDetail = lazy(() => import('./pages/AthleteDetail'))
const ProgrammaAtleta = lazy(() => import('./pages/ProgrammaAtleta'))
// «Così lo vede il tuo atleta»: la Home di Marco, l'atleta di esempio. Pigra, solo staff.
const HomeEsempio = lazy(() => import('./components/tutorial/HomeEsempio'))
function ComeAtletaEsempio() {
  const { role } = useAuth() || {}
  return eStaff(role) ? <HomeEsempio /> : <Navigate to="/" replace />
}
const WorkoutDetail = lazy(() => import('./pages/WorkoutDetail'))

// 🔴 Una scheda per WORKOUT, non una per rotta. React Router riusa lo stesso
// componente quando cambia solo `:id`, quindi tornando da una copia appena
// eliminata all'originale la pagina si portava dietro tutto lo stato della
// copia — finestre aperte comprese. La chiave è il solo `id`: cambiare
// `athlete_id` nella query (l'elenco «Assegnato a», §9-tervicies) resta lo
// stesso workout e NON deve rimontare.
function SchedaWorkout() {
  const { id } = useParams()
  return <WorkoutDetail key={id} />
}
const WorkoutsArchive = lazy(() => import('./pages/WorkoutsArchive'))
const CollegaTV = lazy(() => import('./pages/CollegaTV'))
const WeeklyReport = lazy(() => import('./pages/WeeklyReport'))
const AthleteReport = lazy(() => import('./pages/AthleteReport'))
// Solo desktop coach: fuori dal desktop la pagina rimanda da sé a /report.
const Analisi = lazy(() => import('./pages/Analisi'))
const Settings = lazy(() => import('./pages/Settings'))
const Messaggi = lazy(() => import('./pages/Messaggi'))
const NuovoMessaggio = lazy(() => import('./pages/NuovoMessaggio'))
const Modelli = lazy(() => import('./pages/Modelli'))
const Scheletri = lazy(() => import('./pages/Scheletri'))
const ScheletroModifica = lazy(() => import('./pages/ScheletroModifica'))
// La guida degli scheletri: UN lazy per la rotta `/scheletri/nuovo` e per
// l'apertura da sola (`<GuidaScheletri automatica />`, montata solo per lo staff
// che non l'ha ancora vista: src/components/scheletri/GuidaScheletri.jsx).
const GuidaScheletri = lazy(() => import('./components/scheletri/GuidaScheletri'))
const Riproponi = lazy(() => import('./pages/Riproponi'))
const Scarpe = lazy(() => import('./pages/Scarpe'))
const Extra = lazy(() => import('./pages/Extra'))
const Libreria = lazy(() => import('./pages/Libreria'))
const Cestino = lazy(() => import('./pages/Cestino'))
const Centro = lazy(() => import('./pages/Centro'))
const ProfiloIscritto = lazy(() => import('./pages/ProfiloIscritto'))
const Presenze = lazy(() => import('./pages/Presenze'))
// Il centro dell'atleta (piano 3): pigro come quello del coach.
const CentroAtleta = lazy(() => import('./pages/CentroAtleta'))
const EntraCentro = lazy(() => import('./pages/EntraCentro'))
const DettaglioScarpa = lazy(() => import('./pages/DettaglioScarpa'))
const ModelloScarpa = lazy(() => import('./pages/ModelloScarpa'))
const MieiTeam = lazy(() => import('./pages/MieiTeam'))
const InvitoTeam = lazy(() => import('./pages/InvitoTeam'))
const Team = lazy(() => import('./pages/Team'))
const SchedaTeam = lazy(() => import('./pages/SchedaTeam'))
const DettaglioSfida = lazy(() => import('./pages/DettaglioSfida'))
const Challenge = lazy(() => import('./pages/Challenge'))
const ChallengeStaff = lazy(() => import('./pages/ChallengeStaff'))
// /team ha due facce: i team del coach (staff) o i team dell'atleta. Un admin
// che simula l'atleta ha già `role === 'athlete'` e vede la seconda.
function TeamIndice() {
  const { role } = useAuth() || {}
  return eStaff(role) ? <Team /> : <MieiTeam />
}
const Login = lazy(() => import('./pages/Login'))
const Landing = lazy(() => import('./pages/Landing'))
// La barra in alto del desktop (BarraAlta, dal 02/12/2026; prima laterale) (solo coach, web o app iOS, finestra ≥ 900px): pigra,
// così il chunk d'ingresso del telefono non cresce (CLAUDE.md §2).
const BarraAlta = lazy(() => import('./components/BarraAlta'))





export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Il ruolo coach dipende da questo elenco: un indirizzo che non è qui NON ottiene
// l'accesso coach, per quanti permessi abbia sul database.
// 'demo@fleofit.it', l'account fornito ad App Review, dal 10/12/2026 NON è qui:
// è un COACH (riga in `staff`, tools/admin-pushfit.sql), con tre atleti di prova
// (tools/atleti-demo.sql). L'admin nuovo è admin@pushfit.it.
// ⚠️ La stessa lista è ri-hardcodata in supabase/functions/send-reminders/index.ts:
// se aggiungi un indirizzo qui, aggiungilo anche lì e rideploya la function.
export { ADMIN_EMAILS }
import { AlertHost } from './components/CustomModals'
import { mostraErrore, mostraAlert } from './lib/alert'
import { ADMIN_EMAILS, leggiRuolo, eStaff } from './lib/ruoli'
import { rinfrescaTokenPush } from './lib/pushToken'
import { scriviJson, leggiJson } from './lib/offlineQueue'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { ATTESA_SESSIONE_MS, senzaRete, sessioneSalvata, entro, ruoloSalvato, salvaRuolo } from './lib/avvioSenzaRete'
import { sincronizzaBadge } from './lib/badge'
import { useRiprovaChallenge } from './useRiprovaChallenge'
import { gestisciIndietro, puoTornareIndietro } from './lib/indietroAndroid'
import { eUnLinkDiRecupero, recuperoInCorso, avviaRecupero, chiudiRecupero } from './lib/recuperoPassword'
import { leggiErroreLink, segnalaLinkFallito } from './lib/esitoLink'
import { rottaDaDeepLinkGarmin, recuperaAttivitaGarmin, recuperoPerRuolo } from './lib/garmin'
import { sincronizzaAppleWatch } from './lib/appleWatch'
import { eLinkDelTimer, eLinkDellaTV, rottaDaLinkTV } from './lib/linkTimer'
import { codiceDaLinkApp, loginConCodice } from './lib/linkInvito'
import { codiceDalPlayStore } from './lib/referrerInvito'
import { impostaRuoloFunzioni, statoFunzione } from './lib/funzioniApp'
import { useFunzione } from './useFunzione'
import { impostaUtenteStatistiche, ruoloPerStatistiche } from './lib/avvioStatistiche'
import SoloSeAccesa from './components/SoloSeAccesa'
const AvvisoAggiornamento = lazy(() => import('./components/AvvisoAggiornamento'))
const InvitoApp = lazy(() => import('./components/InvitoApp'))
import { eNostroProtocollo } from './lib/schema'
import { mostraLandingAllaRadice } from './lib/landingRadice'
import { chiudiAnteprimaSeNonStaff } from './lib/anteprimaAtleta'
import { useCalendarioTelefono } from './useCalendarioTelefono'

// La chiave si legge UNA volta per utente, non a ogni render: la schermata la
// scrive appena si chiude, e smontarla toglierebbe anche il foglio di Garmin o
// di Apple Watch aperto da lei.
function OrologioSeServe({ user, role }) {
  // Solo sui telefoni (app nativa): nel browser non compare (richiesta del
  // committente, 09/12/2026). Da lì si collega comunque dal profilo.
  const [serve] = useState(() => Capacitor.isNativePlatform() && !orologioGiaVisto(user?.id))
  if (!serve) return null
  return (
    <Suspense fallback={null}>
      <CollegaOrologio user={user} role={role} />
    </Suspense>
  )
}

// La guida degli scheletri (16/12/2026), una volta per account su questo
// dispositivo, come «Collega il tuo orologio»: la chiave si legge UNA volta.
// Solo staff con la funzione `scheletri` accesa; se in questo avvio c'è la
// schermata dell'orologio, la guida aspetta il prossimo (mai una sopra l'altra).
// Il resto (scheletri, centro) lo decide `GuidaSeServe`, dentro il chunk pigro.
function GuidaScheletriSeServe({ user, role }) {
  const accesa = useFunzione('scheletri')
  const [serve] = useState(() => eStaff(role) && !guidaVista(user?.id)
    && !(Capacitor.isNativePlatform() && !orologioGiaVisto(user?.id)))
  if (!serve || accesa !== true) return null
  return <Suspense fallback={null}><GuidaScheletri automatica /></Suspense>
}

// Il foglio «Vuoi farti seguire da …?» per il codice di un coach tenuto dal
// cancello (`codiceCoachInAttesa`). Solo l'atleta, solo con l'interruttore
// `registrazione_aperta` acceso; si chiude, e il codice si cancella, per ogni
// esito tranne rete giù o funzione non ancora nel database (`tieniCodice`).
export function CollegaCoachSeServe({ role }) {
  const { codiceCoachInAttesa, svuotaCodiceCoach } = useAuth() || {}
  const aperta = useFunzione('registrazione_aperta')
  const [rimandato, setRimandato] = useState(false)
  if (role !== 'athlete' || !aperta || !codiceCoachInAttesa || rimandato) return null
  return (
    <Suspense fallback={null}>
      <FoglioCollegaCoach codice={codiceCoachInAttesa}
        onChiudi={(esito) => { if (esito?.tieniCodice) setRimandato(true); else svuotaCodiceCoach?.() }} />
    </Suspense>
  )
}

// Statistiche d'uso anonime (src/lib/avvioStatistiche.js): il ruolo dell'interfaccia
// (un admin che simula l'atleta conta come atleta) e quello VERO, che decide
// `staff` e l'interruttore `analisi_uso`. L'email serve solo a escludere
// demo@fleofit.it: non esce dal telefono.
function utenteStatistiche(ruolo, ruoloReale, user) {
  impostaUtenteStatistiche({ ruolo: ruoloPerStatistiche(ruolo), ruoloReale: ruoloReale ?? null, email: user?.email ?? null })
}

/**
 * Cancello unico di tutte le pagine private, ed è una route di LAYOUT.
 *
 * 🔴 Fino al 31/08/2026 ogni <Route> aveva il PROPRIO <ProtectedRoute>: cambiare
 * pagina lo smontava e ne montava un altro, che ripartiva da `loading = true` e
 * rifaceva `getSession()` più una `select` su `athletes`. A ogni tocco, prima
 * della pagina, ricompariva la schermata di avvio dell'app — logo e
 * «Caricamento…» — e con essa sparivano Navbar e AuthContext, che stanno qui
 * dentro. Ora il montaggio è UNO solo: la sessione si risolve all'avvio, e da lì
 * in poi cambia soltanto ciò che sta in <Outlet />.
 *
 * ⚠️ Chi aggiunge una pagina privata la mette DENTRO questa route, senza
 * riavvolgerla: un secondo <ProtectedRoute> rimette lo splash sulla sua rotta.
 */
const chiaveCodiceCoach = (uid) => `pushfit_codice_coach_${uid}`
// La registrazione aperta vale solo a stato `tutti`: `funzioneAttiva` guarda
// anche il ruolo di una sessione precedente, che qui non c'entra.
const registrazioneAperta = async () => (await statoFunzione('registrazione_aperta')) === 'tutti'
// «Iniziamo» del benvenuto: quanto si aspetta l'interruttore (con i puntini sul
// bottone) prima di andare al login di sempre. Sbagliare verso il login è
// innocuo: lì «Non ho un codice» porta avanti lo stesso se è acceso.
const ATTESA_INTERRUTTORE_MS = 3000
const dopoIlBenvenuto = () => Promise.race([
  registrazioneAperta().then((aperta) => (aperta ? '/registrati?passo=account' : '/login'), () => '/login'),
  new Promise((fatto) => setTimeout(() => fatto('/login'), ATTESA_INTERRUTTORE_MS)),
])

function ProtectedRoute() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState(null)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)
  // Le tre scelte dell'onboarding (registrazione aperta): solo a chi non ha un codice.
  const [scegliProfilo, setScegliProfilo] = useState(false)
  const [needsConsenso, setNeedsConsenso] = useState(false)
  // Entrato da un invito di un centro: serve al testo del consenso (nessuna lettura in più).
  const [viaCentro, setViaCentro] = useState(false)
  // Registrazione aperta: il codice di un coach arrivato da un link, in attesa
  // del foglio «Collega coach» (Task 7). Sta in una chiave PER UTENTE
  // (`pushfit_codice_coach_<uid>`), mai nella chiave generica: quella la
  // inoltra il login a chiunque entri dopo su questo telefono.
  const [codiceCoachInAttesa, setCodiceCoachInAttesa] = useState(null)
  const svuotaCodiceCoach = () => {
    const uid = session?.user?.id
    if (uid) localStorage.removeItem(chiaveCodiceCoach(uid))
    localStorage.removeItem('pushfit_invite_code')
    setCodiceCoachInAttesa(null)
  }
  const [userName, setUserName] = useState('')
  // Nome e data di nascita della riga `athletes`, letti con la stessa query dell'avvio:
  // li usa il compleanno in Home (FestaAtleta) senza rileggere la riga (15/12/2026).
  const [schedaAtleta, setSchedaAtleta] = useState(null)
  // L'apertura si smonta da sé quando ha finito l'uscita: da lì in poi non
  // deve più tornare, nemmeno se questo componente si ri-renderizza.
  const [aperturaFinita, setAperturaFinita] = useState(false)
  // Il benvenuto della prima apertura: il segno sta in localStorage; questo
  // stato rifà il giro quando si tocca «Iniziamo» e dice dove andare dopo.
  const [dopoBenvenuto, setDopoBenvenuto] = useState(null)
  const [attesaBenvenuto, setAttesaBenvenuto] = useState(false)
  const location = useLocation()
  // PUSHFIT CHALLENGE: i tempi rimasti sul telefono (STOP senza rete) partono
  // all'avvio e quando la rete torna, qualunque pagina sia aperta.
  useRiprovaChallenge(session?.user?.id)
  // Sul benvenuto l'interruttore si chiede SUBITO: quando si tocca «Iniziamo»
  // di solito la risposta c'è già, e si parte senza attesa.
  const conBenvenuto = !session && mostraBenvenuto(location, Capacitor.isNativePlatform())
  useEffect(() => { if (conBenvenuto) registrazioneAperta().catch(() => {}) }, [conBenvenuto])
  const desktop = eDesktop(useSchermoLargo(), role)
  // 🔴 Conta i giri di `handleSession`: vale solo l'ULTIMO. Gli eventi di
  // Supabase (INITIAL_SESSION, USER_UPDATED, TOKEN_REFRESHED…) ne fanno partire
  // più d'uno insieme, e uno vecchio che finisce per ultimo riscriveva lo stato
  // con dati letti prima — è così che l'onboarding tornava dopo la conferma
  // (02/11/2026).
  const giro = useRef(0)
  // Calendario del telefono: promemoria dei workout nel calendario «PUSHFIT» (solo atleta, solo app).
  useCalendarioTelefono(session?.user?.id, role)

  // `html.desktop` azzera l'altezza della tab bar (src/index.css): le pagine e
  // le barre `sticky` che la leggono si adattano da sole, senza saperlo.
  useEffect(() => {
    document.documentElement.classList.toggle('desktop', desktop)
  }, [desktop])

  // Garmin: al login e alla prima apertura del giorno si fa rimandare a Garmin
  // l'ultima settimana di attività, per quelle il cui invio si fosse perso
  // (src/lib/garmin.js, `recuperaAttivitaGarmin`). L'atleta e, dal 18/11/2026,
  // anche lo staff (il coach che si allena: `recuperoPerRuolo`); il giorno
  // lo controlla la funzione, quindi tornare sull'app più volte non costa.
  const utente = session?.user ?? null
  useEffect(() => {
    if (!recuperoPerRuolo(role) || !utente) return
    const prova = () => { recuperaAttivitaGarmin(supabase, utente) }
    prova()
    const quandoTorna = () => { if (document.visibilityState === 'visible') prova() }
    document.addEventListener('visibilitychange', quandoTorna)
    return () => document.removeEventListener('visibilitychange', quandoTorna)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- conta l'utente, non l'oggetto sessione rinnovato a ogni token
  }, [role, utente?.id, utente?.last_sign_in_at])

  // Chi è entrato su questo telefono (anche da un link, o con una versione di
  // prima del benvenuto) non deve vederlo dopo essere uscito: src/lib/benvenuto.js.
  useEffect(() => {
    if (utente?.id && Capacitor.isNativePlatform()) segnaBenvenutoVisto()
  }, [utente?.id])

  // Apple Watch: gli allenamenti nuovi partono all'apertura e quando l'app
  // torna in primo piano (src/lib/appleWatch.js: lo spegne l'interruttore
  // locale, e una pausa di 60 secondi evita le letture ravvicinate).
  useEffect(() => {
    if (!recuperoPerRuolo(role) || !utente) return
    const prova = () => { sincronizzaAppleWatch(supabase, utente) }
    prova()
    const quandoTorna = () => { if (document.visibilityState === 'visible') prova() }
    document.addEventListener('visibilitychange', quandoTorna)
    return () => document.removeEventListener('visibilitychange', quandoTorna)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- conta l'utente, non l'oggetto sessione rinnovato a ogni token
  }, [role, utente?.id, utente?.last_sign_in_at])

  useEffect(() => {
    let sub;
    const initSession = async () => {
      // 🔴 Senza rete `getSession()` può restare quasi un minuto a riprovare il
      // rinnovo del token, con l'apertura ferma davanti (04/11/2026). Chi ha
      // una sessione salvata sul dispositivo entra con quella, e la vera arriva
      // dopo (src/lib/avvioSenzaRete.js).
      const salvata = sessioneSalvata(supabase.auth)
      const richiesta = supabase.auth.getSession()
      const esito = !salvata ? { valore: await richiesta }
        : senzaRete() ? { scaduto: true }
        : await entro(richiesta, ATTESA_SESSIONE_MS)
      const session = esito.valore?.data?.session ?? null
      const reteCaduta = esito.scaduto || (!session && isAuthRetryableFetchError(esito.valore?.error))
      if (salvata && reteCaduta) {
        await handleSession(salvata, true)
        if (esito.scaduto) richiesta.then(({ data }) => { if (data?.session) handleSession(data.session) }).catch(() => {})
      } else {
        await handleSession(session)
      }

      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
        if (event === 'PASSWORD_RECOVERY') avviaRecupero()
        handleSession(s)
      })
      sub = subscription
    }
    initSession()

    return () => sub?.unsubscribe()
  }, [])

  const handleSession = async (session, senzaConnessione = false) => {
    const mio = ++giro.current
    const superato = () => mio !== giro.current
    setSession(session)
    // Uscito (o mai entrato): da qui in poi le statistiche non sanno chi sei.
    if (!session?.user) impostaUtenteStatistiche({ ruolo: 'ospite', ruoloReale: null, email: null })
    if (session?.user) {
      // 🔴 UNA lettura sola della riga atleta, e sta in testa apposta.
      // Erano due `select` sulla STESSA riga, per due domande diverse —
      // «esiste?» e «come si chiama?» — e per giunta in FILA: la seconda
      // partiva solo quando la prima era tornata. Misurato con una latenza di
      // 100 ms per query, l'avvio spendeva ~5 giri di rete di cui 4 in serie
      // prima che la Home cominciasse a chiedere i suoi dati
      // (§9-noviesdecies). `select('id, name, surname')` risponde a entrambe; con
      // `birth_date` risponde anche al compleanno della Home (FestaAtleta, 15/12/2026).
      // Il ruolo viene dalla tabella `staff` (riserva: ADMIN_EMAILS,
      // src/lib/ruoli.js) e parte INSIEME alla riga atleta, non prima: le due
      // letture non dipendono l'una dall'altra, e in fila sarebbero un giro di
      // rete in più prima della Home — la stessa trappola di sopra.
      const [ruoloDb, { data: rigaAtleta, error: erroreAtleta }] = await Promise.all([
        leggiRuolo(supabase, session.user.email),
        supabase.from('athletes').select('id, name, surname, birth_date').eq('id', session.user.id).maybeSingle(),
      ])
      if (superato()) return
      setSchedaAtleta(rigaAtleta ? { name: rigaAtleta.name ?? null, birth_date: rigaAtleta.birth_date ?? null } : null)

      // 🔴 Senza rete la riga atleta NON «manca»: non si è potuta leggere. Qui
      // il cancello mandava l'atleta a riscattare un codice invito, cioè lo
      // disconnetteva. Si entra col ruolo dell'ultimo accesso riuscito, e le
      // pagine mostrano le loro copie in cache (src/lib/avvioSenzaRete.js).
      // ⚠️ Chi è già entrato prima di questa versione non ha il ruolo salvato,
      // ma ha il nome (`pushfit_name_<uid>`): vuol dire che il profilo c'è.
      const nomeSalvato = localStorage.getItem(`pushfit_name_${session.user.id}`)
      const metaRuolo = session.user.user_metadata?.role
      const ricordato = ruoloSalvato(session.user.id)
        ?? (nomeSalvato ? (ruoloDb ?? metaRuolo ?? 'athlete') : null)
      if ((senzaConnessione || erroreAtleta) && ricordato) {
        chiudiAnteprimaSeNonStaff(ricordato)
        const meta = session.user.user_metadata || {}
        const override = localStorage.getItem('adminRoleOverride')
        const ruoloUi = eStaff(ricordato) && override === 'athlete' ? 'athlete' : ricordato
        setRole(ruoloUi)
        utenteStatistiche(ruoloUi, ricordato, session.user)
        setUserName(nomeSalvato || meta.first_name || session.user.email?.split('@')[0] || '')
        setNeedsConsenso(false)
        setNeedsOnboarding(false)
        setLoading(false)
        return
      }
      const isAdmin = ruoloDb !== null
      // La spunta «Anteprima come atleta» vale solo per lo staff vero
      // (src/lib/anteprimaAtleta.js): un atleta entrato dopo non la eredita.
      chiudiAnteprimaSeNonStaff(ruoloDb)

      if (!isAdmin) {
        if (!rigaAtleta) {
          const urlParams = new URLSearchParams(window.location.search)
          const inviteCode = localStorage.getItem('pushfit_invite_code') || urlParams.get('inviteCode')
          let isAuthorized = false;

          if (inviteCode) {
            // Dall'11/11/2026 il riscatto passa da una funzione del database
            // (src/lib/codiceInvitoDb.js), con il ripiego sull'UPDATE di prima.
            isAuthorized = await riscattaCodiceInvito(supabase, inviteCode, session.user)
            // Il link del centro (piano 4) è lo stesso `/invito/<codice>`: se
            // non è un codice dei coach, il centro lo fa entrare da atleta,
            // SENZA coach personal. Import pigro: serve solo qui.
            if (!isAuthorized) {
              const { entraConCodice } = await import('./lib/invitoCentro')
              isAuthorized = !!(await entraConCodice(inviteCode))
              if (isAuthorized) setViaCentro(true)
            }
          }

          if (!isAuthorized) {
            const { data: usedCode } = await supabase.from('invitation_codes').select('id').eq('used_by', session.user.id).maybeSingle()
            if (usedCode) isAuthorized = true;
          }

          // Già atleta di un centro: ha chiuso l'app prima di finire il profilo.
          if (!isAuthorized) {
            const { sonoAtletaDiUnCentro } = await import('./lib/invitoCentro')
            isAuthorized = await sonoAtletaDiUnCentro(supabase, session.user.id)
            if (isAuthorized) setViaCentro(true)
          }

          if (superato()) return

          // Registrazione aperta (09/12/2026): senza un codice buono non si esce,
          // si va all'onboarding. Con l'interruttore spento resta il ramo di sotto.
          if (isAuthorized) setScegliProfilo(false)
          if (!isAuthorized && await registrazioneAperta()) {
            if (superato()) return
            // Un codice tenuto da una sessione precedente (chiave per utente) conta
            // quanto uno appena arrivato: chi ce l'ha è un atleta di quel coach.
            setScegliProfilo(!inviteCode && !leggiJson(chiaveCodiceCoach(session.user.id), null))
            if (inviteCode) {
              const { leggiCodiceCoach } = await import('./lib/iscrizione')
              const { stato } = await leggiCodiceCoach(supabase, inviteCode)
              if (superato()) return
              if (stato === 'non_valido' || stato === 'assente') {
                localStorage.removeItem('pushfit_invite_code')
                // Senza un codice buono è come se non ne avesse: sceglie lui.
                setScegliProfilo(!leggiJson(chiaveCodiceCoach(session.user.id), null))
                mostraAlert({
                  title: 'Codice non valido',
                  message: `Il codice ${inviteCode} non è valido: puoi inserirlo più tardi dal profilo.`,
                  type: 'error',
                })
              } else {
                // Buono (o non verificabile): non si perde, lo apre il foglio dopo il profilo.
                scriviJson(chiaveCodiceCoach(session.user.id), inviteCode)
                localStorage.removeItem('pushfit_invite_code')
                setCodiceCoachInAttesa(inviteCode)
              }
            }
            isAuthorized = true
          }

          if (!isAuthorized) {
            // 🔴 Non è più un vicolo cieco (04/09/2026, rework del login).
            //
            // Fin qui questo ramo faceva `signOut()` e mandava a
            // `/login?error=unauthorized`, che apriva un alert «Accesso
            // Negato: nessun account trovato o codice di invito mancante».
            // Chi ci finiva — cioè chiunque entri con Apple o Google prima di
            // avere un profilo, il caso NORMALE di un nuovo invitato — non
            // aveva nessuna via d'uscita se non chiudere l'app: il codice non
            // gli veniva mai chiesto, e l'alert non diceva né cosa fosse né
            // chi lo dà.
            //
            // Ora si esce sul passo 2 del login, che il codice lo chiede — e
            // lo chiede sapendo per chi, perché l'email e il provider passano
            // di qui. Il signOut resta: senza un profilo non si entra, e
            // questo è ancora il punto che lo decide.
            //
            // ⚠️ `scriviJson` e non `setItem` diretto: regola 0-bis di
            // CLAUDE.md §9. Se fallisce non cambia niente di essenziale — il
            // passo 2 si apre lo stesso, solo senza l'email in testa.
            localStorage.removeItem('pushfit_invite_code')
            scriviJson('pushfit_invito_atteso', {
              email: session.user.email || '',
              provider: session.user.app_metadata?.provider || '',
            })
            await supabase.auth.signOut()
            window.location.href = '/login?serve=invito'
            return;
          }
        } else {
          // Un codice in attesa con il profilo già fatto: è chi ha un account
          // ed è entrato dalla card «<centro> ti ha invitato» del login (ha già
          // detto sì). Prima di buttarlo, il centro lo fa entrare (piano 4).
          // Un codice dei coach qui torna null e basta.
          const inAttesa = localStorage.getItem('pushfit_invite_code')
          const chiave = chiaveCodiceCoach(session.user.id)
          const salvatoQui = leggiJson(chiave, null)
          // L'interruttore (e il modulo pigro) SOLO quando serve: un codice in
          // attesa, uno tenuto per questo utente, o un profilo senza ruolo.
          // L'atleta di tutti i giorni non paga una lettura in più in fila prima
          // della Home (revisione finale M1, §9-noviesdecies): niente da tenere
          // né da scegliere. Il resto sta in src/lib/cancelloRegistrazione.js.
          let esito = { dentro: false, tenuto: null, scegli: false }
          if (inAttesa || (typeof salvatoQui === 'string' && salvatoQui) || !session.user.user_metadata?.role) {
            const { codiciConProfilo } = await import('./lib/cancelloRegistrazione')
            esito = await codiciConProfilo(supabase, session.user, { inAttesa, salvatoQui })
          }
          if (esito.dentro) { azzeraCentroAtleta(); setViaCentro(true) }
          if (superato()) return
          const { tenuto } = esito
          if (tenuto) scriviJson(chiave, tenuto)
          else localStorage.removeItem(chiave)
          // La chiave generica si toglie sempre: non deve passare a chi entra dopo.
          localStorage.removeItem('pushfit_invite_code')
          setCodiceCoachInAttesa(tenuto)
          setScegliProfilo(esito.scegli)
        }
      }

      // Il consenso viene DOPO il codice invito (chi non ha un invito esce
      // prima, e non deve vedere una schermata che non lo riguarda) e PRIMA
      // dell'onboarding: peso e data di nascita sono già dati di salute.
      // Spec 2026-10-14-consenso-privacy-design.md.
      if (serveConsenso(session.user, isAdmin)) {
        setNeedsConsenso(true)
        setLoading(false)
        return
      }
      setNeedsConsenso(false)

      const meta = session.user.user_metadata || {}
      const name = localStorage.getItem(`pushfit_name_${session.user.id}`) || meta.first_name || meta.full_name?.split(' ')[0] || session.user.email?.split('@')[0] || ''
      setUserName(name)

      let r = meta.role

      if (isAdmin) {
        const override = localStorage.getItem('adminRoleOverride')
        if (override === 'athlete' && eStaff(ruoloDb)) {
          r = 'athlete'
          setRole('athlete')
        } else {
          r = ruoloDb
          setRole(ruoloDb)
        }
        utenteStatistiche(r, ruoloDb, session.user)
      } else if (!r) {
        setNeedsOnboarding(true)
        setLoading(false)
        return
      } else {
        setRole(r)
        utenteStatistiche(r, r, session.user)
      }

      if (r === 'athlete' || eStaff(r)) {
        // ⚠️ Nessuna seconda lettura: è la riga presa in testa. Resta `null`
        // anche dopo il riscatto di un codice invito — la riga `athletes` in
        // quel momento non esiste ancora — ed è ciò che manda all'onboarding,
        // esattamente come prima.
        if (!rigaAtleta || !rigaAtleta.name) {
          setNeedsOnboarding(true)
          setLoading(false)
          return
        }
        setUserName(rigaAtleta.name)
        localStorage.setItem(`pushfit_name_${session.user.id}`, rigaAtleta.name)
        // Solo dopo un accesso completo con la rete: è ciò che l'avvio senza
        // rete userà la prossima volta.
        salvaRuolo(session.user.id, isAdmin ? ruoloDb : r)
        // La mail «nuovo coach» che non era partita (rete, deploy): si riprova in
        // silenzio, una volta per avvio, finché il server risponde.
        if (eStaff(isAdmin ? ruoloDb : r)) localStorage.removeItem(`pushfit_richiesta_staff_${session.user.id}`)
        if (eStaff(isAdmin ? ruoloDb : r) && leggiJson(`pushfit_mail_staff_${session.user.id}`, null)) {
          import('./lib/iscrizione').then(({ inviaRichiestaStaff }) => inviaRichiestaStaff(supabase, session.user.id)).catch(() => {})
        }
        if (rigaAtleta.name !== meta.first_name) {
          supabase.auth.updateUser({ data: { first_name: rigaAtleta.name, last_name: rigaAtleta.surname } }).catch(()=>{})
        }
      }
    }
    setNeedsOnboarding(false)
    setLoading(false)
  }

  // 🔴 L'APERTURA NON SOSTITUISCE L'APP, LE STA SOPRA — ed è tutta la
  // differenza. Qui c'era un `if (loading) return <schermata>`: con quella
  // forma, nell'istante in cui i dati arrivano la schermata SMONTA e la Home
  // MONTA nello stesso fotogramma, che è esattamente il «sparisce e basta»
  // segnalato dal committente il 22/09/2026. Una sovrapposizione invece resta
  // viva attraverso quel passaggio, e la sua uscita scopre una Home già
  // montata e già in cascata.
  //
  // ⚠️ E DEVE RESTARE LO STESSO ELEMENTO attraverso i rami di questo
  // componente: renderizzarla in due punti diversi la farebbe smontare e
  // rimontare al cambio di ramo, e l'entrata ripartirebbe a metà uscita.
  const apertura = !aperturaFinita && (
    <Apertura pronto={!loading} onFine={() => setAperturaFinita(true)} />
  )

  // 🔴 Una sessione nata dal link «reimposta password» non apre l'app: prima
  // si sceglie la password nuova (src/lib/recuperoPassword.js).
  if (recuperoInCorso()) return <Navigate to="/login" replace />

  if (loading) return apertura

  if (!session) {
    // Sul sito, la radice nuda mostra la landing a chi non è entrato
    // (dal 18/11/2026, src/lib/landingRadice.js). L'app nativa va al login.
    if (mostraLandingAllaRadice(location, Capacitor.isNativePlatform())) return <Landing />
    // Nell'app nativa, la prima apertura in assoluto: il benvenuto, poi il login
    // (10/12/2026, src/lib/benvenuto.js). Solo sulla radice nuda: i deep link
    // (invito, ritorno da un login, Play Store) portano altrove e lo saltano.
    if (mostraBenvenuto(location, Capacitor.isNativePlatform())) {
      return <>{apertura}<Suspense fallback={null}><Benvenuto attesa={attesaBenvenuto} onInizia={async () => {
        // Con la registrazione aperta si crea l'account (/registrati, il passo
        // «Crea il tuo account»); chiusa, il login di sempre, col codice. Se
        // l'interruttore non ha ancora risposto: i puntini sul bottone, al
        // massimo ATTESA_INTERRUTTORE_MS, poi il login.
        setAttesaBenvenuto(true)
        const dove = await dopoIlBenvenuto()
        // Il segno si scrive solo adesso: scritto prima, `mostraBenvenuto`
        // diventerebbe falso e la schermata se ne andrebbe senza aspettare.
        segnaBenvenutoVisto()
        setDopoBenvenuto(dove)
      }} /></Suspense></>
    }
    if (dopoBenvenuto) return <Navigate to={dopoBenvenuto} replace />
    // ⚠️ Niente apertura qui: si sta uscendo verso il login, e un velo che si
    // dissolve sopra un redirect è un velo che nessuno vede.
    return <Navigate to={`/login${location.search}${location.hash}`} replace />
  }

  // L'ambiente di prova (`npm run demo`) ha sempre una sessione, quindi il ramo
  // del benvenuto qui sopra non lo vede mai: lì il benvenuto si mostra prima del
  // consenso o dell'iscrizione, finché il segno manca (per rivederlo si toglie
  // `pushfit_benvenuto_visto`). In produzione `VITE_DEMO` non c'è e questo ramo sparisce.
  if (import.meta.env.VITE_DEMO && (needsConsenso || needsOnboarding) && !benvenutoVisto()) {
    return <>{apertura}<Suspense fallback={null}><Benvenuto onInizia={() => {
      segnaBenvenutoVisto()
      setDopoBenvenuto('/')
    }} /></Suspense></>
  }

  if (needsConsenso) {
    return <>{apertura}<Suspense fallback={null}><Consenso
      user={session.user} codiceCoach={codiceCoachInAttesa} scegli={scegliProfilo} viaCentro={viaCentro}
      onAccetta={async () => {
        const consenso = datiConsenso()
        const { data, error } = await supabase.auth.updateUser({ data: { consenso } })
        if (error) {
          mostraErrore('Non siamo riusciti a salvare il consenso. Controlla la connessione e riprova.')
          return
        }
        // Si riparte dalla sessione con i metadati nuovi: il resto del
        // cancello (ruolo, onboarding) va avanti da dove si era fermato.
        const user = data?.user
          ?? { ...session.user, user_metadata: { ...session.user.user_metadata, consenso } }
        // Appena dato il consenso, niente foglio delle notifiche in questa apertura.
        usaApertura()
        await handleSession({ ...session, user })
      }}
      onRifiuta={async () => {
        await supabase.auth.signOut()
        window.location.href = '/login'
      }} /></Suspense></>
  }

  if (needsOnboarding) {
    // Finito il profilo si rifà il cancello da capo con l'utente aggiornato,
    // come dopo il consenso: è il giro più recente, quindi vince su quelli
    // partiti prima che la riga atleta esistesse.
    return <>{apertura}<Suspense fallback={null}><Iscrizione user={session.user} scegli={scegliProfilo}
      onComplete={(user) => { usaApertura(); handleSession({ ...session, user }) }} /></Suspense></>
  }

  // Gli interruttori delle funzioni (funzioni_app) chiedono il ruolo anche da
  // fuori React (scarpeDb.js): si fissa qui, PRIMA che i figli lo leggano nei
  // loro effetti (che partono prima di quelli di questo componente).
  impostaRuoloFunzioni(role)

  return (
    // ⚠️ `nome` sta qui perché la Home lo rileggeva dal database una TERZA
    // volta (`athletes.select('name')`), per un dato che questo componente ha
    // già in mano. Chi consuma il contesto deve reggere `nome` mancante: i
    // test montano le pagine da sole e non lo passano (montaPagina.jsx).
    <AuthContext.Provider value={{ user: session.user, role, nome: userName, schedaAtleta, codiceCoachInAttesa, svuotaCodiceCoach }}>
      {apertura}
      {/* Propone le notifiche a chi non le ha, quando la Home o un'assegnazione
          lo segnala (src/components/InvitoNotifiche.jsx). Solo nell'app nativa. */}
      <Suspense fallback={null}><InvitoNotifiche userId={session.user.id} /></Suspense>
      {/* Una volta per account su questo telefono, sopra la Home: invita a
          collegare Garmin e Apple Watch (src/components/CollegaOrologio.jsx). */}
      <OrologioSeServe key={session.user.id} user={session.user} role={role} />
      <GuidaScheletriSeServe key={`guida-${session.user.id}`} user={session.user} role={role} />
      <CollegaCoachSeServe role={role} />
      {/* Lo spazio per la tab bar viene da --altezza-navbar (src/index.css),
          non da un `pb-16` scritto qui: la barra è alta quanto è alta, e
          questo numero deve seguirla da solo. */}
      {desktop ? (
        // Il desktop: la barra con le voci IN ALTO (dal 02/12/2026; prima era
        // laterale), la pagina sotto. Niente tab bar. Le pagine non ancora
        // ridisegnate restano la loro colonna centrata.
        // Il bagliore caldo in alto sta QUI, dietro barra e pagina insieme: se
        // lo disegna la pagina, comincia sotto la barra e fa un taglio netto.
        <div className="min-h-screen bg-[radial-gradient(120%_60%_at_50%_0%,#17160f_0%,#0B0B0B_58%)]">
          <Suspense fallback={<div className="h-20" />}>
            <BarraAlta />
          </Suspense>
          <main className="min-w-0">
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      ) : (
      <div className="pb-[var(--altezza-navbar)]">
        {/* ⚠️ Il Suspense sta ANCHE qui, non solo intorno a <Routes>: a
            sospendere è il confine più vicino, e con il solo confine esterno
            finivano sotto il fallback pure questo componente e la Navbar — la
            tab bar spariva a ogni pagina caricata su richiesta. Così il chunk
            sospende soltanto <Outlet />. */}
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
        <Navbar />
      </div>
      )}
    </AuthContext.Provider>
  )
}

/**
 * Ogni pagina nuova si apre dall'inizio.
 *
 * 🔴 Non c'era, e non è un difetto delle ultime pagine: mancava da sempre in
 * tutta l'app. `BrowserRouter` non tocca lo scorrimento, e le pagine sono
 * figlie di una route di LAYOUT — cioè cambia solo ciò che sta dentro
 * `<Outlet />`, mentre la finestra resta esattamente dov'era. Si nota quando la
 * pagina di partenza è lunga: si scorre la Home fino in fondo, si tocca «Report
 * settimanale», e il report si apre a metà. A schermo non sembra una pagina
 * nuova aperta male — sembra che il tocco non abbia funzionato.
 *
 * ⚠️ **Solo sulle navigazioni nuove (`PUSH`/`REPLACE`), mai su `POP`.** Il
 * ritorno indietro deve riportare la pagina dov'era: chi scorre la Home fino
 * agli allenamenti scaduti, ne apre uno e torna, deve ritrovarsi lì e non in
 * cima. Azzerare anche lì trasforma un difetto in un altro, e più fastidioso —
 * perché è il gesto che si ripete di più.
 *
 * ⚠️ La dipendenza è `key` e non `pathname`: due navigazioni allo stesso
 * percorso con query diverse — `/workout/1?athlete_id=a` e `?athlete_id=b`, che
 * è il formato dei deep link (§8) — sono due pagine diverse, e il pathname non
 * cambia. `key` cambia a ogni navigazione, quale che sia.
 * ⚠️ Quel caso specifico NON è coperto dai test: nell'app non esistono due
 * comandi che portino allo stesso percorso con query diverse senza passare da
 * una pagina in mezzo, quindi non c'è modo di provocarlo montando `App`. Il
 * test sul doppio tocco della voce già attiva copre il caso «stesso percorso»
 * ma passerebbe anche con `pathname`, perché lì cambia il TIPO di navigazione
 * (`PUSH` → `REPLACE`). Chi semplifica questa dipendenza non romperà nessun
 * test.
 *
 * ⚠️ Con `startTransition` (che `BrowserRouter` applica a ogni cambio di rotta)
 * l'effetto scatta al COMMIT della pagina nuova, non al tocco: la pagina
 * precedente resta ferma dov'è finché il chunk arriva, e non fa un salto in
 * cima prima di sparire (§9-noviesdecies).
 */
function ScrollInCima() {
  const { key } = useLocation()
  const tipo = useNavigationType()

  useEffect(() => {
    if (tipo === 'POP') return
    window.scrollTo(0, 0)
  }, [key, tipo])

  return null
}

// Statistiche d'uso: una `schermata_vista` a ogni cambio di rotta, al posto del
// `$pageview` automatico. Il modello della rotta (mai l'indirizzo vero) lo mette il
// motore al momento dell'invio. Restano fuori dalla misura la landing, la TV e la
// pagina ponte dell'invito (spec §5): pagine pubbliche, nessun uso dell'app
// (`src/lib/fuoriMisura.js`).
// ⚠️ All'apertura dell'app questa prima `schermata_vista` parte quando l'utente
// non è ancora noto, e `traccia` la scarta: la rimanda `impostaUtenteStatistiche`
// appena sa chi è (src/lib/avvioStatistiche.js), senza doppioni.
export function SchermataVista() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (fuoriMisura(pathname)) return
    traccia('schermata_vista')
  }, [pathname])
  return null
}

// Statistiche d'uso, segnali di attrito (spec §5.3), logica in `src/lib/attrito.js`:
// - `indietro_subito`: si TORNA indietro (POP: freccia indietro, tasto indietro di
//   Android, swipe) da una schermata meno di 3 s dopo esserci entrati, con la
//   `schermata` di quella lasciata. Andare avanti (Home → workout, tab bar, menù) è
//   navigazione normale e non conta; nemmeno un `replace` (rimando del codice).
//   L'ora d'ingresso è quella del cambio di rotta: la prima schermata non ne ha una
//   (all'avvio dell'app ci sono apertura e accesso di mezzo), quindi non conta.
// - `tocchi_ripetuti`: UN insieme di ascoltatori passivi per tutta l'app. Si conta
//   il tocco FINITO (`pointerup`) senza `pointercancel` e mosso al massimo 10 px:
//   `pointerdown` parte anche all'inizio di ogni scorrimento, e tre colpi di pollice
//   sulla lista non sono attrito. Il rilevatore è nostro (spec §8, niente rage click
//   di PostHog): solo coordinate e tempi, che non escono. Un controllo toccato
//   apposta più volte di fila (avanti/indietro del timer) si esclude con `data-tocchi-ok`.
export function SegnaliAttrito() {
  const { pathname } = useLocation()
  const tipo = useNavigationType()
  const ingresso = useRef(null)
  useEffect(() => {
    const prima = ingresso.current
    if (prima?.percorso === pathname) return
    const ora = Date.now()
    if (prima && tipo === 'POP' && !fuoriMisura(prima.percorso) && indietroSubito(prima.alle, ora)) {
      traccia('indietro_subito', {}, prima.percorso)
    }
    ingresso.current = { percorso: pathname, alle: prima ? ora : null }
  }, [pathname, tipo])

  useEffect(() => {
    const rileva = creaRilevatoreTocchi()
    const giu = new Map()
    const id = (e) => e.pointerId ?? 0
    const suGiu = (e) => { giu.set(id(e), { x: e.clientX, y: e.clientY }) }
    const suAnnulla = (e) => { giu.delete(id(e)) }
    const suSu = (e) => {
      const inizio = giu.get(id(e))
      giu.delete(id(e))
      const fine = { x: e.clientX, y: e.clientY }
      if (!inizio || !eUnTocco(inizio, fine)) return
      if (e.target?.closest?.('[data-tocchi-ok]') || fuoriMisura(window.location.pathname)) return
      if (rileva({ ...fine, t: Date.now() })) traccia('tocchi_ripetuti')
    }
    const ascolti = [['pointerdown', suGiu], ['pointercancel', suAnnulla], ['pointerup', suSu]]
    for (const [nome, fn] of ascolti) document.addEventListener(nome, fn, { passive: true })
    return () => { for (const [nome, fn] of ascolti) document.removeEventListener(nome, fn) }
  }, [])
  return null
}

function DeeplinkHandler() {
  const navigate = useNavigate();
  // 🔴 GLI ASCOLTATORI SI REGISTRANO UNA VOLTA SOLA (02/10/2026).
  // L'effetto dipendeva da `navigate`, che con BrowserRouter cambia identità a
  // OGNI cambio di pagina, e non aveva cleanup: ogni navigazione aggiungeva un
  // altro ascoltatore. Scoperto su Android, dove un tasto indietro tornava di
  // DUE pagine; ma valeva anche su iOS per il tocco su una notifica e per il
  // deep link, gestiti tante volte quante pagine si erano aperte, e per il
  // rinfresco del token push, rifatto a ogni navigazione. Ora `navigate` passa
  // da un ref e l'effetto ha un cleanup che li toglie.
  const vaiA = useRef(navigate);
  useEffect(() => { vaiA.current = navigate }, [navigate]);
  // Dov'è l'app adesso, per il link della TV (stesso motivo: listener unico).
  const posizione = useLocation();
  const posizioneRef = useRef(posizione);
  useEffect(() => { posizioneRef.current = posizione }, [posizione]);

  useEffect(() => {
    const isNative = typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.();
    const ascolti = [];

    if (isNative) {
      ascolti.push(CapacitorApp.addListener('appUrlOpen', async (event) => {
        // 🔴 Il tocco sulla Live Activity del timer: l'app deve solo tornare
        // davanti, dov'era. Senza questo il ramo sotto lo prendeva per un login
        // fallito e mandava a /login, chiudendo il timer (src/lib/linkTimer.js).
        if (eLinkDelTimer(event.url)) return;
        // 🔴 Il link d'invito del coach (fleofit://invito/<codice> dalla pagina
        // ponte, o l'universal link https://…/invito/<codice>): porta alla card
        // dell'invito con il codice già dentro. Prima del ramo OAuth sotto, che
        // senza token lo prenderebbe per un login fallito (src/lib/linkInvito.js).
        const codiceInvito = codiceDaLinkApp(event.url);
        if (codiceInvito) return vaiA.current(loginConCodice(codiceInvito), { replace: true });
        // 🔴 Il QR della TV letto con la fotocamera di sistema
        // (fleofit://tv/<codice>): mai /login. Con un codice valido si apre
        // /collega-tv/<codice> (pagina che sceglie il workout da mandare in TV);
        // senza, l'app torna davanti e basta. Da una scheda si resta sulla
        // scheda (`?tv=…&chiedi=1`) con `replace`: SchedaWorkout ha per chiave
        // il solo id, quindi niente rimontaggio e il timer in corso resta.
        if (eLinkDellaTV(event.url)) {
          const rottaTV = rottaDaLinkTV(event.url, posizioneRef.current);
          if (rottaTV) {
            const stessaPagina = rottaTV.split('?')[0] === posizioneRef.current.pathname;
            vaiA.current(rottaTV, stessaPagina ? { replace: true } : undefined);
          }
          return;
        }

        // 🔴 Il ritorno da Garmin PRIMA di tutto il resto: senza token
        // nell'hash il ramo sotto lo manderebbe a /login con un errore
        // (src/lib/garmin.js, rottaDaDeepLinkGarmin).
        const rotta = rottaDaDeepLinkGarmin(event.url);
        if (rotta) {
          Browser.close().catch(() => {});
          return vaiA.current(rotta, { replace: true });
        }

        const url = new URL(event.url);
        if (eNostroProtocollo(url.protocol)) {
          Browser.close().catch(() => {});
          
          // 1. Estrae eventuale codice invito dalla URL per non perderlo
          const inviteCode = url.searchParams.get('inviteCode');
          if (inviteCode) localStorage.setItem('pushfit_invite_code', inviteCode);

          // 2. Estrae i token di accesso direttamente dall'hash
          const hashParams = new URLSearchParams(url.hash.substring(1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');

          if (accessToken && refreshToken) {
            // 🔴 Il link «reimposta password» porta gli stessi token di un
            // login: senza questo controllo apriva la Home e la password
            // nuova non veniva mai chiesta (src/lib/recuperoPassword.js).
            // Si segna PRIMA di aprire la sessione, perché il login che
            // ascolta `onAuthStateChange` non scappi verso la Home.
            const recupero = eUnLinkDiRecupero(url.hash);
            if (recupero) avviaRecupero();

            // 3. Forza la creazione della sessione in Supabase in modo esplicito
            const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
            if (!error) return vaiA.current(recupero ? '/login' : '/', { replace: true });
            if (recupero) chiudiRecupero();
          }

          // 🔴 Il link è tornato SENZA una sessione: prima il login si apriva
          // muto e l'utente restava fermo sulla schermata di prima
          // (src/lib/esitoLink.js). Ora il login lo dice, con cosa fare.
          segnalaLinkFallito(leggiErroreLink(url.search, url.hash));
          vaiA.current(`/login${url.search}${url.hash}`, { replace: true });
        }
      }));

      // 3-ante. Installata dal link d'invito via Play Store: il codice arriva
      // nel referrer, una volta sola, e porta alla card dell'invito — solo a
      // chi non è ancora entrato (src/lib/referrerInvito.js). Su iOS non fa niente.
      codiceDalPlayStore().then(async (codice) => {
        if (!codice) return;
        const { data } = await supabase.auth.getSession();
        if (!data?.session) vaiA.current(loginConCodice(codice), { replace: true });
      }).catch(() => {});

      // 3-bis. Tiene fresco il token push: i token cambiano da soli e senza
      // questo l'utente smetteva di ricevere le notifiche in silenzio.
      supabase.auth.getSession().then(({ data }) => {
        if (data?.session?.user?.id) rinfrescaTokenPush(data.session.user.id)
      }).catch(() => {})

      // 3-ter. Il tasto indietro di Android: chiude prima la modale aperta, e
      // solo senza modali torna alla pagina precedente (src/lib/indietroAndroid.js).
      if (Capacitor.getPlatform() === 'android') {
        ascolti.push(CapacitorApp.addListener('backButton', () => {
          gestisciIndietro({
            puoTornare: puoTornareIndietro(),
            torna: () => window.history.back(),
            // Dalla prima pagina l'app va in secondo piano invece di chiudersi,
            // come fa Android 12+ con le app di sistema: riaprendola non si
            // rifà tutta l'apertura.
            esci: () => CapacitorApp.minimizeApp().catch(() => CapacitorApp.exitApp()),
          })
        }));
      }

      // 4. Ascolta il "Tap" (tocco) dell'utente su una notifica push in entrata
      ascolti.push(PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
        const data = notification.notification.data;
        if (data && data.route) {
          vaiA.current(data.route);
        }
        const markAsRead = async () => {
          try {
            await PushNotifications.removeAllDeliveredNotifications().catch(() => {});
                const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) return;
            
            if (data && data.notif_id) {
              await supabase.from('notifications').update({ is_read: true }).eq('id', data.notif_id);
              } else if (data && data.route) {
              await supabase.from('notifications').update({ is_read: true }).eq('user_id', session.user.id).eq('route', data.route);
                          }

              const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', session.user.id).eq('is_read', false);
            if (count !== null) await sincronizzaBadge(count, session.user.id, supabase);
          } catch (e) { console.error(e); }
        };
        markAsRead();
      }));
    }
    // ⚠️ `addListener` torna una PROMESSA di handle: si toglie quando arriva.
    return () => ascolti.forEach(p => p.then(h => h.remove()).catch(() => {}));
  }, []);

  return null;
}

function App() {
  useEffect(() => {
    const setupNative = async () => {
      if (typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.()) {
        try {
          // Forza l'orologio bianco e rimuove la barra extra della tastiera web
          await StatusBar.setStyle({ style: Style.Dark })
          // ⚠️ La barra accessoria esiste solo su iOS: su Android la chiamata
          // RIFIUTA, e senza il catch il `try` saltava tutto ciò che segue —
          // compreso l'ascolto di appStateChange che pulisce le notifiche.
          await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {})
          
             PushNotifications.removeAllDeliveredNotifications().catch(() => {});


          CapacitorApp.addListener('appStateChange', ({ isActive }) => {
            if (isActive) {
              PushNotifications.removeAllDeliveredNotifications().catch(() => {});
            }
          });
        } catch {
          // I plugin nativi non sono critici: se non si inizializzano, l'app prosegue.
        }
      }
    }
    setupNative()
  }, [])

  // Chiude la tastiera quando si tocca fuori dai campi di testo
  useEffect(() => {
    const handleTouchOutside = (e) => {
      if (Capacitor.isNativePlatform()) {
        const target = e.target;
        // Controlla se l'elemento toccato è un input, una textarea o un elemento contenteditable
        if (
          target.tagName.toLowerCase() !== 'input' &&
          target.tagName.toLowerCase() !== 'textarea' &&
          target.getAttribute('contenteditable') !== 'true'
        ) {
          Keyboard.hide().catch(() => {});
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
        }
      }
    };

    document.addEventListener('touchstart', handleTouchOutside);
    return () => document.removeEventListener('touchstart', handleTouchOutside);
  }, []);

  return (
    <BrowserRouter>
      <style>{`
        body {
          -webkit-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
        }
        input, textarea, [contenteditable="true"] {
          -webkit-user-select: auto;
          user-select: auto;
          -webkit-touch-callout: default;
        }
      `}</style>
      <DeeplinkHandler />
      <ScrollInCima />
      <SchermataVista />
      <SegnaliAttrito />
      <div className="min-h-screen bg-[#0B0B0B] text-white">
        <AlertHost />
        <Suspense fallback={null}><AvvisoAggiornamento /></Suspense>
        <Suspense fallback={null}><InvitoApp /></Suspense>
        <Suspense fallback={<div className="min-h-screen bg-[#0B0B0B]" />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/tv" element={<TVDashboard />} />
          <Route path="/invito/:codice" element={<Invito />} />
          <Route path="/conferma" element={<Conferma />} />
          {/* Landing pubblica, solo web: nessuno ci arriva dall'app nativa. Dal
              18/11/2026 la stessa pagina si vede anche su «/» a chi non è
              entrato (ProtectedRoute, src/lib/landingRadice.js). */}
          <Route path="/benvenuto" element={<Landing />} />
          {/* La registrazione guidata: con `registrazione_aperta` spenta rimanda a /login. */}
          <Route path="/registrati" element={<Registrati />} />
          {/* Un solo <ProtectedRoute> per tutte le pagine private: è la route
              di layout, e le pagine sono sue figlie. Non riavvolgerne nessuna. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomeOCentro />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/create" element={<CreateWorkout />} />
            <Route path="/athletes" element={<Athletes />} />
            <Route path="/athletes/:id" element={<AthleteDetail />} />
            <Route path="/athletes/:id/programma" element={<ProgrammaAtleta />} />
            <Route path="/athletes/esempio/come-atleta" element={<ComeAtletaEsempio />} />
            {/* Le sotto-pagine del profilo dell'atleta (02/12/2026): andamento, prossimi, record.
                Una rotta sola col segmento facoltativo: passando dal profilo a una sotto-pagina
                la pagina NON si rimonta, e i dati non si ricaricano. */}
            <Route path="/profile/:sezione?" element={<AthleteDetail />} />
            <Route path="/workout/:id" element={<SchedaWorkout />} />
            <Route path="/archive" element={<WorkoutsArchive />} />
            <Route path="/storico" element={<WorkoutsArchive storico />} />
            <Route path="/collega-tv/:codice" element={<CollegaTV />} />
            {/* Riservata al coach: la pagina rimanda l'atleta alla Home da sé,
                come fa /athletes. Non è una guardia di sicurezza — quella la
                fanno le policy RLS — ma di interfaccia. */}
            <Route path="/report" element={<WeeklyReport />} />
            <Route path="/report/:id" element={<AthleteReport />} />
            <Route path="/analisi" element={<Analisi />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/messaggi" element={<Messaggi />} />
            <Route path="/messaggi/nuovo" element={<NuovoMessaggio />} />
            {/* Solo staff: la pagina rimanda l'atleta alla Home da sé, come /analisi. */}
            <Route path="/modelli" element={<Modelli />} />
            {/* Gli scheletri (16/12/2026): interruttore `scheletri`; solo staff (le pagine
                rimandano l'atleta alla Home da sé). `/scheletri/nuovo` è la guida: sta
                prima di `/scheletri/:id` (e un segmento fisso vince comunque su `:id`).
                `/scheletri/:id/riproponi`: il mese da assegnare. */}
            <Route path="/scheletri" element={<SoloSeAccesa nome="scheletri"><Scheletri /></SoloSeAccesa>} />
            <Route path="/scheletri/nuovo" element={<SoloSeAccesa nome="scheletri"><GuidaScheletri /></SoloSeAccesa>} />
            <Route path="/scheletri/:id/riproponi" element={<SoloSeAccesa nome="scheletri"><Riproponi /></SoloSeAccesa>} />
            <Route path="/scheletri/:id" element={<SoloSeAccesa nome="scheletri"><ScheletroModifica /></SoloSeAccesa>} />
            {/* Le Scarpe hanno l'interruttore (funzioni_app): spente, il link porta alla Home. */}
            {/* La sezione Extra: si rimanda da sola alla Home se nessun extra è acceso. */}
            <Route path="/extra" element={<Extra />} />
            {/* Il menù del coach (Archivio, Modelli, Extra): rimanda l'atleta alla Home da sé. */}
            <Route path="/libreria" element={<Libreria />} />
            <Route path="/cestino" element={<Cestino />} />
            {/* Il Centro per titolare e coach (piano 2): dietro l'interruttore `centro`. */}
            <Route path="/centro" element={<SoloSeAccesa nome="centro"><Centro /></SoloSeAccesa>} />
            <Route path="/mio-centro" element={<SoloSeAccesa nome="centro"><CentroAtleta /></SoloSeAccesa>} />
            <Route path="/entra-centro/:codice" element={<SoloSeAccesa nome="centro"><EntraCentro /></SoloSeAccesa>} />
            <Route path="/centro/:id" element={<SoloSeAccesa nome="centro"><Centro /></SoloSeAccesa>} />
            <Route path="/centro/:id/atleta/:atletaId" element={<SoloSeAccesa nome="centro"><ProfiloIscritto /></SoloSeAccesa>} />
            <Route path="/centro/:id/lezione/:lezioneId" element={<SoloSeAccesa nome="centro"><Presenze /></SoloSeAccesa>} />
            <Route path="/scarpe" element={<SoloSeAccesa nome="scarpe"><Scarpe /></SoloSeAccesa>} />
            <Route path="/scarpe/modello/:id" element={<SoloSeAccesa nome="scarpe"><ModelloScarpa /></SoloSeAccesa>} />
            <Route path="/scarpe/:id" element={<SoloSeAccesa nome="scarpe"><DettaglioScarpa /></SoloSeAccesa>} />
            {/* Il Team ha l'interruttore (funzioni_app): spento, il link porta alla Home. */}
            <Route path="/team" element={<SoloSeAccesa nome="team"><TeamIndice /></SoloSeAccesa>} />
            <Route path="/team/invito/:id" element={<SoloSeAccesa nome="team"><InvitoTeam /></SoloSeAccesa>} />
            <Route path="/team/:id" element={<SoloSeAccesa nome="team"><SchedaTeam /></SoloSeAccesa>} />
            <Route path="/team/:id/sfida/:sfidaId" element={<SoloSeAccesa nome="team"><DettaglioSfida /></SoloSeAccesa>} />
            {/* PUSHFIT CHALLENGE: interruttore `challenge` (funzioni_app); spento, il link porta alla Home. */}
            <Route path="/challenge" element={<SoloSeAccesa nome="challenge"><Challenge /></SoloSeAccesa>} />
            {/* Lo staff della challenge: la pagina rimanda a /challenge chi non è admin. */}
            <Route path="/challenge/staff" element={<SoloSeAccesa nome="challenge"><ChallengeStaff /></SoloSeAccesa>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </div>
    </BrowserRouter>
  )
}

export default App