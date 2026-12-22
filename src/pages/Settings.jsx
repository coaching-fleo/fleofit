import { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react'
import { chiudiAnteprima } from '../lib/anteprimaAtleta'
import { createPortal } from 'react-dom'
import { useNavigate, useLocation } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { UserCheck, HardDriveDownload, Eye, EyeOff, KeyRound, X, Bell, BellRing, Ticket, Wrench, Trash2, LifeBuoy, Users, ShieldCheck, ShieldOff, ChartNoAxesColumn, Watch, Timer, UsersRound, FileText, Send, Building2, Megaphone, AlarmClock, MessageSquare, Activity } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { registraTokenPush, notificheSpente, segnaNotificheSpente, spegniNotificheTelefono } from '../lib/pushToken'
import Verifica from '../components/Verifica'
import { conCaptcha, eErroreCaptcha, MESSAGGIO_CAPTCHA } from '../lib/captcha'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CustomAlert, CustomConfirm } from '../components/CustomModals'
import { useAuth } from '../App'
import { eStaff, eAdmin } from '../lib/ruoli'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { esportaTutto, scriviTutta } from '../lib/backup'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { PushNotifications } from '@capacitor/push-notifications'
import { FCM } from '@capacitor-community/fcm'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { CHIAVE_ULTIMO_EXPORT, etichettaRuolo, riassuntoBackup, riassuntoCodici, senzaPassword } from '../lib/rigaImpostazioni'
import { CARD } from '../lib/stiliCard'
import { tokenDiQuestoDispositivo, esitoNotificaTest } from '../lib/notificaTest'
import { leggiPreferenze, salvaPreferenza } from '../lib/preferenzeNotifiche'
import {
  BottoneEsci, CartaAccount, EtichettaSezione, FoglioCodici, PiediPagina, RigaAzione, RigaInterruttore, SezioneGuida,
  RigaPericolo, RigaPieghevole, RigaVista, Separatore, Sezione, TestataImpostazioni, EtichettaInterna,
} from '../components/ImpostazioniUI'
import FoglioSegnalazione from '../components/FoglioSegnalazione'
import FoglioAvviso from '../components/FoglioAvviso'
import { FoglioPdf } from '../components/FoglioPdf'
import { vibraSuccesso, vibraErrore } from '../lib/aptica'
import { leggiMioTemplatePdf, salvaTemplatePdf } from '../lib/templatePdf'
import { FoglioGestioneCoach } from '../components/FoglioCoach'
import FoglioCentri from '../components/centro/FoglioCentri'
import { testoErroreCentro as erroreCentro } from '../lib/centro'
import { creaCentro, leggiMieiCentri } from '../lib/centroDb'
import { haVisteAdmin, vistaAttiva, centroDaAprire, NOME_CENTRO_DEMO } from '../lib/vistaAdmin'
import { chiaveVisuale, chiaveCentri } from '../lib/visualeHome'
import { statoFunzione, funzioneVisibile } from '../lib/funzioniApp'
// Pigro: l'indice non lo porta (registrazione aperta, «Hai un codice del coach?»).
const FoglioCollegaCoach = lazy(() => import('../components/FoglioCollegaCoach'))
import { aggiungiCoach, togliCoach, normalizzaEmail, abilitaCoach } from '../lib/coachAtleti'
import { liveActivityPossibile, preferenzaLiveActivity, salvaPreferenzaLiveActivity, liveActivityConsentite } from '../lib/liveActivity'
import { datiTecnici } from '../lib/segnalazione'
import { dataConsenso } from '../lib/consenso'
import { apriInformativa } from '../lib/informativa'
import PiedeLegale from '../components/PiedeLegale'
import { leggiCoda, leggiJson, scriviJson } from '../lib/offlineQueue'
import { useFunzione } from '../useFunzione'
import { useDispositivi } from '../useDispositivi'
import { useMieiCentri } from '../useMieiCentri'
import { linkInvito } from '../lib/linkInvito'
import { NOME_APP } from '../lib/marchio'
import { apriTutorial } from '../lib/tutorialEventi'
// Solo la memoria di Marco (poche righe, nessun dato finto): i suoi allenamenti stanno altrove.
import { memoriaEsempio, nascondiEsempio } from '../lib/atletaEsempio/memoria'
import { rifiutoScelto, rifiutoDalBrowser, impostaRifiutoStatistiche } from '../lib/avvioStatistiche'
// Gli esiti si dicono con un avviso breve, non con un dialogo da chiudere (review UX del 20/12/2026).
import { mostraAvviso } from '../lib/avviso'

export default function Settings() {
  const navigate = useNavigate()
  const location = useLocation()
  const indietro = useIndietro('/')
  // ⚠️ Un solo stato per «cosa sta girando», e NON un booleano: è ciò che
  // permette alla rotella di stare nella riga che l'ha causata invece che nel
  // banner giallo «Operazione in corso, attendere prego...» in cima alla
  // pagina. Con nove comandi in pagina, uno stato di caricamento staccato
  // dalla causa costringe a ricordarsi cosa si è appena premuto.
  const [operazione, setOperazione] = useState(null)
  const loading = operazione !== null
  // Statistiche d'uso: opporsi (art. 21 GDPR), su questo dispositivo. Il segnale
  // del browser (GPC, Do Not Track) le tiene spente comunque (avvioStatistiche.js).
  const [statisticheSi, setStatisticheSi] = useState(() => !rifiutoScelto())
  const statisticheNoDalBrowser = rifiutoDalBrowser()
  const cambiaStatistiche = () => {
    if (statisticheNoDalBrowser) return
    const si = !statisticheSi
    impostaRifiutoStatistiche(!si)
    setStatisticheSi(si)
  }
  const [alertInfo, setAlertInfo] = useState(null)
  const [confirmInfo, setConfirmInfo] = useState(null)
  const athleteImportRef = useRef(null)
  const { role, user, nome } = useAuth()
  // «Team» e «I miei team», con l'interruttore acceso (funzioni_app).
  const teamAcceso = useFunzione('team')
  // «Hai un codice del coach?»: per l'atleta vero, con la registrazione aperta.
  const registrazioneAperta = useFunzione('registrazione_aperta')
  const [foglioCollegaAperto, setFoglioCollegaAperto] = useState(false)
  // «Diventa coach»: c'è solo se la richiesta fatta all'iscrizione non è partita
  // (memoria del dispositivo `pushfit_richiesta_staff_<uid>`: tipo e nome del centro).
  const chiaveRichiesta = `pushfit_richiesta_staff_${user?.id}`
  const [richiestaStaff, setRichiestaStaff] = useState(() => leggiJson(chiaveRichiesta, null))
  const riprovaRichiestaStaff = async () => {
    if (!richiestaStaff) return
    setOperazione('richiestaStaff')
    const nonPartita = () => {
      vibraErrore()
      setAlertInfo({ title: 'Richiesta non partita', message: 'La richiesta da coach non è partita: puoi riprovare dal profilo.', type: 'error' })
    }
    try {
      const { iscrivimiStaff, inviaRichiestaStaff } = await import('../lib/iscrizione')
      const { esito } = await iscrivimiStaff(supabase, richiestaStaff.tipo || 'coach', richiestaStaff.nomeCentro ?? null)
      if (esito === 'chiusa') {
        // Iscrizioni chiuse dal server: la riga «Diventa coach» si toglie, riprovare non serve.
        localStorage.removeItem(chiaveRichiesta)
        setRichiestaStaff(null)
        vibraErrore()
        setAlertInfo({ title: 'Iscrizioni chiuse', message: 'Le iscrizioni da coach e da centro sono chiuse in questo momento.', type: 'error' })
        return
      }
      if (esito === 'fatto' || esito === 'gia_staff') {
        // Anche su `gia_staff`: la risposta di un tentativo precedente può essersi persa.
        const { risposto } = await inviaRichiestaStaff(supabase, user.id)
        localStorage.removeItem(chiaveRichiesta)
        setRichiestaStaff(null)
        vibraSuccesso()
        // Il ruolo si rilegge dal cancello a ogni cambio di sessione: nessun riavvio.
        await supabase.auth.refreshSession?.()
        setAlertInfo(risposto
          ? { title: 'Fatto', message: 'La richiesta è partita: ti scriviamo noi appena è tutto pronto.', type: 'success' }
          : { title: 'Fatto', message: 'Sei dentro, ma la mail a noi non è ancora partita: riproviamo da soli al prossimo avvio.', type: 'success' })
      } else {
        nonPartita()
      }
    } catch {
      nonPartita()
    } finally {
      setOperazione(null)
    }
  }
  // Sul desktop (solo coach, src/useDesktop.js) la pagina va su due colonne.
  const desktop = eDesktop(useSchermoLargo(), role)
  const isSimulatingAthlete = localStorage.getItem('adminRoleOverride') === 'athlete'
  // Mentre si simula l'atleta il ruolo è `athlete`, ma l'interruttore deve
  // restare per tornare indietro.
  // Dal 09/12/2026 l'anteprima è di tutto lo staff (coach compresi): App.jsx
  // applica l'override solo a admin e coach, quindi se c'è chi guarda è staff.
  const staffReale = eStaff(role) || (role === 'athlete' && isSimulatingAthlete)
  // L'informativa per tutti; il consenso solo per l'atleta vero (non
  // l'admin in anteprima, che il consenso non lo dà: src/lib/consenso.js, e
  // che non deve collegare il proprio Garmin a un atleta per sbaglio).
  const atletaVero = role === 'athlete' && !isSimulatingAthlete
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  // Marco, l'atleta di esempio: visibile o nascosto su questo dispositivo.
  const [esempioVisibile, setEsempioVisibile] = useState(() => !memoriaEsempio(user?.id).nascosto)
  const cambiaEsempio = () => {
    const visibile = !esempioVisibile
    nascondiEsempio(user?.id, !visibile)
    setEsempioVisibile(visibile)
  }
  // Account nato da Apple o Google: niente password attuale da chiedere, e la
  // riga spiega a cosa serve sceglierne una (lib/rigaImpostazioni.js).
  const primaPassword = senzaPassword(user)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  // Le notifiche per categoria (21/12/2026): una scelta dell'ACCOUNT, non del
  // dispositivo (`user_metadata.notifiche`, src/lib/preferenzeNotifiche.js).
  const [preferenze, setPreferenze] = useState(() => leggiPreferenze(user?.user_metadata))
  const cambiaPreferenza = async (chiave, valore) => {
    const prima = preferenze
    setPreferenze(p => ({ ...p, [chiave]: valore }))
    const { error } = await salvaPreferenza(supabase, { notifiche: prima }, chiave, valore)
    if (error) {
      setPreferenze(prima)
      setAlertInfo({ title: 'Errore', message: 'Non siamo riusciti a salvare la scelta: ' + error.message, type: 'error' })
    }
  }
  // La Live Activity del timer (blocco schermo e Dynamic Island): una scelta del
  // dispositivo, come le notifiche. Solo su iPhone, solo con l'app che porta il
  // plugin. `consentite` è false se iOS le ha spente per FLEOFIT.
  const laPossibile = liveActivityPossibile()
  const [laAttiva, setLaAttiva] = useState(() => preferenzaLiveActivity() === true)
  const [laConsentite, setLaConsentite] = useState(null)
  useEffect(() => { if (laPossibile) liveActivityConsentite().then(setLaConsentite) }, [laPossibile])
  const cambiaLiveActivity = () => {
    const nuovo = !laAttiva
    salvaPreferenzaLiveActivity(nuovo)
    setLaAttiva(nuovo)
  }

  const [sviluppoAperto, setSviluppoAperto] = useState(false)
  // `?codici=1`: si apre già sui codici (la fine del capitolo 2 del tutorial, «Manda il codice a un atleta»).
  const [foglioCodiciAperto, setFoglioCodiciAperto] = useState(() => new URLSearchParams(location.search).get('codici') === '1')
  // Chiudendo si toglie anche `?codici=1`: tornando qui il foglio non si riapre da solo.
  const chiudiCodici = () => {
    setFoglioCodiciAperto(false)
    const p = new URLSearchParams(location.search)
    if (p.has('codici')) {
      p.delete('codici')
      const resto = p.toString()
      navigate(`${location.pathname}${resto ? `?${resto}` : ''}`, { replace: true })
    }
  }
  const [foglioSegnalazioneAperto, setFoglioSegnalazioneAperto] = useState(false)
  const [foglioAvvisoAperto, setFoglioAvvisoAperto] = useState(false)
  // «PDF delle schede»: il template si legge solo quando si apre il foglio
  // (src/lib/templatePdf.js). `null` = non ancora letto.
  const [templatePdf, setTemplatePdf] = useState(null)
  const [foglioPdfAperto, setFoglioPdfAperto] = useState(false)
  const [codici, setCodici] = useState(null)
  // Gestione dei coach (solo admin): `staff` è null finché non è letto.
  const [foglioCoachAperto, setFoglioCoachAperto] = useState(false)
  // Un tocco alla volta per coach: la ref blocca il secondo tocco sincrono, lo stato disabilita l'interruttore.
  const abilitaInVolo = useRef(new Set())
  // Gli ascolti che l'accensione delle notifiche aggiunge: si tolgono SOLO questi,
  // mai tutti (quello del tocco su una push vive in App.jsx, 21/12/2026).
  const ascoltiAccensione = useRef([])
  const [abilitaInVoloLista, setAbilitaInVoloLista] = useState([])
  // I centri (box, palestre, studi): li crea l'admin (piano 2 del Centro).
  const [foglioCentriAperto, setFoglioCentriAperto] = useState(false)
  const [staff, setStaff] = useState(null)
  const [conteggiCoach, setConteggiCoach] = useState({})
  const [erroreStaff, setErroreStaff] = useState(null)
  const [occupatoCoach, setOccupatoCoach] = useState(false)
  // Parte già a `true` per il coach: la lista si chiede al montaggio, e
  // accenderlo dentro `caricaCodici` renderebbe quella funzione un setState
  // sincrono dentro un effetto (react-hooks/set-state-in-effect).
  const [codiciInCaricamento, setCodiciInCaricamento] = useState(eStaff(role))

  // Il coach di un centro SENZA atleti personal invita dal centro, non genera
  // codici personal (spec del Centro §9, decisa dal committente; piano 4).
  // Chi ha atleti personal li ha tutti e due: è la scelta «personal o centro».
  // La lettura di coach_atleti parte solo per chi ha un centro; se fallisce
  // «Genera» resta (non si toglie una funzione per un errore di rete).
  const centriMiei = useMieiCentri()
  // La risposta si tiene a parte e il «solo centro» si ricava: niente
  // setState dentro l'effetto quando le condizioni non valgono.
  const cercaSoloCentro = role === 'coach' && centriMiei?.length > 0 && !!user?.id
  const [senzaPersonal, setSenzaPersonal] = useState(false)
  const soloCentro = cercaSoloCentro && senzaPersonal ? centriMiei[0] : null
  useEffect(() => {
    if (!cercaSoloCentro) return undefined
    let vivo = true
    supabase.from('coach_atleti').select('athlete_id').eq('coach_id', user.id).limit(1)
      .then(({ data, error }) => {
        if (!vivo) return
        setSenzaPersonal(!error && (data || []).length === 0)
      })
    return () => { vivo = false }
  }, [cercaSoloCentro, user?.id])
  const [conteggi, setConteggi] = useState({ atleti: null, workout: null })
  const [ultimoExport, setUltimoExport] = useState(() => {
    try { return localStorage.getItem(CHIAVE_ULTIMO_EXPORT) } catch { return null }
  })
  const [versione, setVersione] = useState(null)
  // Garmin e Apple Watch (src/useDispositivi.jsx). Dal 03/12/2026 l'atleta li
  // ha in cima al profilo: qui restano per il coach che si allena. Il ritorno
  // da Garmin arriva sempre qui (lo scrive il server): l'atleta lo si gira a /profile/dispositivi.
  const dispositivi = useDispositivi({
    user, role, attivo: role !== 'athlete', percorso: '/settings',
    riceviEsito: role !== 'athlete', setAlertInfo, setConfirmInfo,
  })
  const esitoGarmin = new URLSearchParams(location.search).get('garmin')
  useEffect(() => {
    if (role === 'athlete' && esitoGarmin) navigate(`/profile/dispositivi${location.search}`, { replace: true })
  }, [role, esitoGarmin, location.search, navigate])

  useEffect(() => {
    const checkSubscription = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const permStatus = await PushNotifications.checkPermissions()
          // Spente da qui su questo telefono: il permesso del sistema resta, ma no.
          setNotificationsEnabled(permStatus.receive === 'granted' && !notificheSpente(user?.id))
        } catch (e) {
          console.error(e)
        }
      } else {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const registration = await navigator.serviceWorker.getRegistration()
          if (registration) {
            const subscription = await registration.pushManager.getSubscription()
            setNotificationsEnabled(!!subscription)
          }
        }
      }
    }
    checkSubscription()
  }, [user?.id])

  /**
   * La versione arriva dal bundle NATIVO, non da una costante scritta qui.
   * `package.json` dice `0.0.0` e il numero vero vive nel `pbxproj`, che Xcode
   * incrementa da solo a ogni archive (CLAUDE.md §9-ter): una copia a mano qui
   * sarebbe un numero destinato a essere sbagliato. Sul web la riga non compare.
   */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    CapApp.getInfo()
      .then(info => setVersione(`${NOME_APP} ${info.version} · build ${info.build}`))
      .catch(e => console.error('Versione app non letta:', e))
  }, [])

  /**
   * I due conteggi che la riga «Esporta database» mostra: sono quelli GREZZI
   * delle tabelle, cioè esattamente ciò che finisce nel .json. Due `head: true`,
   * quindi nessuna riga scaricata.
   */
  useEffect(() => {
    if (!eAdmin(role)) return
    let vivo = true
    Promise.all([
      supabase.from('athletes').select('id', { count: 'exact', head: true }),
      supabase.from('workouts').select('id', { count: 'exact', head: true }),
    ]).then(([a, w]) => {
      if (!vivo) return
      setConteggi({ atleti: a?.count ?? null, workout: w?.count ?? null })
    }).catch(e => console.error('Conteggi per la riga di export non letti:', e))
    return () => { vivo = false }
  }, [role])

  /**
   * I codici invito si leggono una volta all'apertura della pagina, non
   * all'apertura del foglio: il numero della riga («3 attivi · 11 usati») deve
   * esserci PRIMA che qualcuno la tocchi, o la riga non dice niente più di
   * quanto dicesse la card di prima.
   *
   * ⚠️ Le due colonne mostrate nel foglio (chi ha riscattato, quando) sono già
   * formattate qui: `FoglioCodici` è sola presentazione e non deve conoscere
   * né `date-fns` né lo schema di `invitation_codes`.
   */
  const mioId = user?.id
  const caricaCodici = useCallback(async () => {
    // 🔴 Il coach chiede SOLO i suoi codici. La RLS da sola non basta: la
    // policy «Authenticated users can select codes» (serve all'atleta per
    // riscattare un codice) lascia leggere a chiunque abbia fatto login tutti
    // i codici liberi, e si somma a quella dello staff. Senza questo filtro un
    // coach vedeva i codici degli altri, e un atleta invitato con uno di quelli
    // finiva assegnato all'altro coach. L'admin li vede tutti, come prima.
    let query = supabase.from('invitation_codes').select('*')
    if (!eAdmin(role)) query = query.eq('created_by', mioId)
    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
      setCodiciInCaricamento(false)
      return
    }

    const righe = data || []
    const idRiscattati = righe.filter(c => c.used_by).map(c => c.used_by)
    let nomi = {}
    if (idRiscattati.length > 0) {
      const { data: atleti } = await supabase.from('athletes').select('id, name, surname').in('id', idRiscattati)
      ;(atleti || []).forEach(a => { nomi[a.id] = `${a.name} ${a.surname}` })
    }

    setCodici(righe.map(c => ({
      ...c,
      riscattato_da: nomi[c.used_by] || c.used_by_email || null,
      riscattato_il: dataRiscatto(c.used_at),
    })))
    setCodiciInCaricamento(false)
  }, [role, mioId])

  useEffect(() => {
    if (eStaff(role)) caricaCodici()
  }, [role, caricaCodici])
  const handleExportFull = async () => {
    setOperazione('export')
    try {
      // A pagine e con «Come stai oggi» (src/lib/backup.js): prima `.limit(10000)`
      // si fermava a mille righe senza dirlo, e il file usciva troncato.
      const backup = await esportaTutto()

      // Salviamo in un file JSON
      const dataStr = JSON.stringify(backup, null, 2)
      const fileName = `${NOME_APP}_Full_Backup_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.json`

      if (Capacitor.isNativePlatform()) {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: dataStr,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        })
        await Share.share({ title: `Backup ${NOME_APP}`, files: [result.uri] })
      } else {
        const blob = new Blob([dataStr], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = fileName
        link.click()
        URL.revokeObjectURL(url)
      }
      // ⚠️ Memoria LOCALE, non un registro dei backup: dice «l'hai esportato
      // da questo iPhone», che è l'unica cosa che si possa sapere senza una
      // colonna nuova (schema congelato, CLAUDE.md regola 0-bis).
      const quando = new Date().toISOString()
      try { localStorage.setItem(CHIAVE_ULTIMO_EXPORT, quando); setUltimoExport(quando) } catch (err) {
        // Un localStorage pieno o negato non è una ragione per dire che
        // l'export è fallito: il file è già stato scritto.
        console.error('Data dell\'ultimo export non salvata:', err)
      }
    } catch (e) {
      setAlertInfo({ title: 'Errore', message: "Errore esportazione: " + e.message, type: 'error' })
    }
    setOperazione(null)
  }

  const handleImportAthlete = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setOperazione('importAtleta')
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      if (!data.athlete || !data.athlete.id) throw new Error("File atleta non valido o corrotto.")
      
      const { error: errA } = await supabase.from('athletes').upsert([data.athlete], { onConflict: 'id' })
      if (errA) throw new Error("Errore salvataggio atleta: " + errA.message)
      
      if (data.workouts?.length) {
        const awRecords = data.workouts.map(w => ({
          id: w.id,
          athlete_id: data.athlete.id,
          workout_id: w.workouts?.id,
          completed_date: w.completed_date,
          notes: w.notes,
          status: w.status
        })).filter(aw => aw.workout_id)
        
        if (awRecords.length > 0) {
          const { error: errW } = await supabase.from('athlete_workouts').upsert(awRecords, { onConflict: 'id' })
          if (errW) throw new Error("Errore salvataggio assegnazioni: " + errW.message)
        }
      }
      // «Come stai oggi», presente nei file esportati dal 13/10/2026.
      if (data.come_stai?.length) await scriviTutta('come_stai', data.come_stai)
      
      setAlertInfo({ title: 'Completato', message: `Profilo di ${data.athlete.name} ${data.athlete.surname} ripristinato con successo!`, type: 'success' })
    } catch (err) {
      setAlertInfo({ title: 'Errore', message: "Errore importazione atleta: " + err.message, type: 'error' })
    }
    setOperazione(null)
    e.target.value = ''
  }

  // ── La riga «Vista» di admin@pushfit.it (src/lib/vistaAdmin.js) ──────────
  // Si decide dall'EMAIL, non da `role`: in anteprima atleta `role` è 'athlete'.
  // E il Centro si guarda col ruolo vero (admin): con l'interruttore `centro` a
  // «admin» useFunzione direbbe spento proprio mentre si è in anteprima.
  const visteAdmin = haVisteAdmin(user?.email)
  const [centroAcceso, setCentroAcceso] = useState(null)
  const [cambioVista, setCambioVista] = useState(false)
  useEffect(() => {
    if (!visteAdmin) return undefined
    let vivo = true
    statoFunzione('centro').then(st => { if (vivo) setCentroAcceso(funzioneVisibile(st, 'admin')) })
    return () => { vivo = false }
  }, [visteAdmin])
  const vistaOra = visteAdmin ? vistaAttiva({
    anteprima: isSimulatingAthlete,
    salvata: user?.id ? leggiJson(chiaveVisuale(user.id), null) : null,
    centri: centriMiei,
  }) : null

  /** Apre la Home del centro (memoria di useVisualeHome) e ricarica. */
  const apriCentro = (centro, centri) => {
    localStorage.removeItem('adminRoleOverride')
    scriviJson(chiaveCentri(user.id), centri.map(({ id, nome, ruolo }) => ({ id, nome, ruolo })))
    scriviJson(chiaveVisuale(user.id), { visuale: 'centro', centroId: centro.id })
    window.location.href = '/'
  }

  const cambiaVista = async (vista) => {
    if (vista === 'atleta') {
      localStorage.setItem('adminRoleOverride', 'athlete')
      window.location.href = '/'
      return
    }
    if (vista === 'coach') {
      localStorage.removeItem('adminRoleOverride')
      // Sempre, anche senza centri in lista: in anteprima atleta `centriMiei` è
      // vuoto (ruolo 'athlete'), e una visuale `centro` rimasta riaprirebbe il centro.
      const salvata = leggiJson(chiaveVisuale(user.id), null)
      scriviJson(chiaveVisuale(user.id), { visuale: 'coach', centroId: salvata?.centroId ?? null })
      window.location.href = '/'
      return
    }
    // Centro: quello demo se c'è, se no il primo di cui è titolare; se nessuno, si crea.
    setCambioVista(true)
    try {
      const { centri } = await leggiMieiCentri()
      const centro = centroDaAprire(centri)
      if (centro) return apriCentro(centro, centri)
      setConfirmInfo({
        title: 'Creare il centro di prova?',
        message: `Verrà creato «${NOME_CENTRO_DEMO}», con te come titolare.`,
        confirmLabel: 'Crea centro',
        onConfirm: async () => {
          setCambioVista(true)
          try {
            const id = await creaCentro(NOME_CENTRO_DEMO, user.email)
            const nuovo = { id, nome: NOME_CENTRO_DEMO, ruolo: 'titolare' }
            apriCentro(nuovo, [...centri, nuovo])
          } catch (e) {
            setAlertInfo({ title: 'Centro non creato', message: erroreCentro(e), type: 'error' })
          } finally { setCambioVista(false) }
        },
      })
    } catch (e) {
      console.warn('Centri non letti:', e)
      setAlertInfo({ title: 'Errore', message: 'Non riesco a leggere i tuoi centri. Controlla la connessione e riprova.', type: 'error' })
    } finally { setCambioVista(false) }
  }

  const toggleSimulateAthlete = () => {
    if (isSimulatingAthlete) {
      localStorage.removeItem('adminRoleOverride')
    } else {
      localStorage.setItem('adminRoleOverride', 'athlete')
    }
    window.location.href = '/'
  }

  const handleLogout = async () => {
    setConfirmInfo({
      title: "Uscire dall'account?",
      message: `Esci da ${user?.email || 'questo account'}. Per rientrare dovrai accedere di nuovo.`,
      confirmLabel: "Esci",
      onConfirm: async () => {
        await supabase.auth.signOut()
        chiudiAnteprima()
        navigate('/login')
      }
    })
  }

  /**
   * 🔴 LA CANCELLAZIONE DELL'ACCOUNT STA QUI PERCHÉ QUI LA SI CERCA.
   *
   * Fino al 09/09/2026 esisteva solo dentro la modale «Modifica profilo» della
   * scheda atleta: c'era, funzionava, e nessuno l'avrebbe trovata. La linea
   * guida 5.1.1(v) di App Store non chiede che esista, chiede che sia «easy to
   * find» — e il posto in cui un revisore la cerca sono le Impostazioni, sopra
   * «Esci dall'account».
   *
   * ⚠️ Si mostra a TUTTI i ruoli, coach compreso. Nasconderla a chi è in
   * ADMIN_EMAILS vorrebbe dire nasconderla a `demo@fleofit.it`, cioè
   * esattamente all'account con cui il revisore entra.
   *
   * ⚠️ Riaccedere entro i 7 giorni NON annulla niente: `ProtectedRoute` non
   * filtra `deleted_at`, quindi si rientra e la riga resta comunque marcata.
   * Il solo modo di tornare indietro è Atleti → «Eliminati di recente», che ce
   * l'ha il coach — ed è per questo che il messaggio dice quello e non «puoi
   * annullare riaccedendo», che sarebbe falso.
   */
  const eliminaAccount = () => {
    setConfirmInfo({
      title: 'Eliminare il tuo account?',
      confirmLabel: 'Elimina account',
      message: 'Il profilo e tutto il tuo storico — allenamenti, note e record — verranno eliminati definitivamente fra 7 giorni. Entro quel termine solo il coach può annullare l\'operazione.',
      onConfirm: async () => {
        setConfirmInfo(null)
        setOperazione('eliminaAccount')
        const { error } = await supabase.from('athletes')
          .update({ deleted_at: Date.now() }).eq('id', user.id)
        setOperazione(null)
        if (error) {
          setAlertInfo({ title: 'Errore', message: "Eliminazione non riuscita: " + error.message, type: 'error' })
          return
        }
        await supabase.auth.signOut()
        chiudiAnteprima()
        navigate('/login')
      }
    })
  }

  /**
   * Ritirare il consenso (GDPR art. 7.3: facile quanto darlo). Senza consenso
   * nell'app non si entra, quindi si esce: al prossimo accesso `ProtectedRoute`
   * ripropone la schermata. I dati restano — per cancellarli c'è «Elimina il
   * mio account», ed è il messaggio a dirlo.
   */
  const ritiraConsenso = () => {
    setConfirmInfo({
      title: 'Ritirare il consenso?',
      confirmLabel: 'Ritira consenso',
      message: `Senza consenso non puoi usare ${NOME_APP}: uscirai dall'account, e al prossimo accesso ti verrà chiesto di nuovo. I tuoi dati restano finché non elimini l'account.`,
      onConfirm: async () => {
        setConfirmInfo(null)
        setOperazione('consenso')
        const { error } = await supabase.auth.updateUser({ data: { consenso: null } })
        setOperazione(null)
        if (error) {
          setAlertInfo({ title: 'Errore', message: 'Non siamo riusciti a ritirare il consenso: ' + error.message, type: 'error' })
          return
        }
        await supabase.auth.signOut()
        chiudiAnteprima()
        navigate('/login')
      }
    })
  }

  const handleEnableNotifications = async () => {
    if (Capacitor.isNativePlatform()) {
      setOperazione('notifiche')
      try {
        let permStatus = await PushNotifications.checkPermissions();
        if (permStatus.receive === 'prompt') {
          permStatus = await PushNotifications.requestPermissions();
        }
        if (permStatus.receive !== 'granted') {
          setOperazione(null)
          setAlertInfo({ title: 'Permesso negato', message: 'Devi autorizzare le notifiche dalle impostazioni di iOS.', type: 'error' });
          return;
        }

        segnaNotificheSpente(user.id, false)
        // Prima si tolgono gli ascolti di un'accensione precedente, e solo quelli:
        // `removeAllListeners` toglieva anche il tocco sulle push di App.jsx.
        const vecchi = ascoltiAccensione.current
        ascoltiAccensione.current = []
        await Promise.all(vecchi.map(h => Promise.resolve(h).then(x => x?.remove?.()).catch(() => {})))

        ascoltiAccensione.current.push(PushNotifications.addListener('registration', async (token) => {
          let deviceToken = token.value;
          try {
             const fcmRes = await FCM.getToken();
             if (fcmRes.token) deviceToken = fcmRes.token;
          } catch (e) {
             // Senza token FCM si ripiega sul token APNs grezzo, che viene però
             // salvato con auth: 'capacitor_ios' e quindi trattato da
             // send-reminders come se fosse FCM: la push non arriverà mai.
             // È il guasto silenzioso descritto in CLAUDE.md, va visto nei log.
             console.error('FCM.getToken fallito, resta il token APNs grezzo:', e)
          }

          const { error } = await registraTokenPush(supabase, {
            userId: user.id,
            endpoint: deviceToken,
            auth: 'capacitor_ios',
            p256dh: 'capacitor_ios'
          });
          
          setOperazione(null)
          if (error) setAlertInfo({ title: 'Errore DB', message: error.message, type: 'error' });
          else {
            setNotificationsEnabled(true)
            mostraAvviso({ testo: 'Notifiche attive su questo telefono' });
          }
        }));

        ascoltiAccensione.current.push(PushNotifications.addListener('registrationError', (error) => {
          setOperazione(null)
          setAlertInfo({ title: 'Errore', message: 'Errore di registrazione ad APNs: ' + error.error, type: 'error' });
        }));

        await PushNotifications.register();
      } catch (err) {
        setOperazione(null)
        setAlertInfo({ title: 'Errore', message: err.message, type: 'error' });
      }
      return;
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setAlertInfo({ title: 'Non supportato', message: 'Il tuo browser/dispositivo non supporta le notifiche push. Su iPhone ricordati di aggiungere l\'app alla schermata Home.', type: 'error' });
      return;
    }

    try {
      setOperazione('notifiche')
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setOperazione(null)
        setAlertInfo({ title: 'Permesso negato', message: 'Hai negato il permesso per le notifiche. Sbloccalo dalle impostazioni del browser.', type: 'error' });
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      // ==============================================================
      // INSERISCI QUI LA PUBLIC KEY GENERATA CON npx web-push
      // ==============================================================
      const publicVapidKey = 'BFgnButtc-yZHbR6KCXV4khQDQkVRYUmVDekW5aeqQ-LEVFYBlYtGXvjLA7U0ObA9OqaX8Os5cDkEfZFpfsr-MQ'; 
      
      const urlBase64ToUint8Array = (base64String) => {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) { outputArray[i] = rawData.charCodeAt(i); }
        return outputArray;
      };

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicVapidKey)
      });

      const subData = JSON.parse(JSON.stringify(subscription));
      const { error } = await registraTokenPush(supabase, { userId: user.id, endpoint: subData.endpoint, auth: subData.keys.auth, p256dh: subData.keys.p256dh });
      
      setOperazione(null)
      if (error) throw error;
      setNotificationsEnabled(true)
      mostraAvviso({ testo: 'Notifiche attive su questo dispositivo' });
    } catch (err) {
      setOperazione(null)
      setAlertInfo({ title: 'Errore', message: err.message, type: 'error' });
    }
  }

  /**
   * Si spegne subito, con «Annulla» (21/12/2026): si riaccende dalla stessa riga,
   * quindi niente «Sei sicuro?». Solo QUESTO dispositivo, e senza toccare il
   * tocco sulle push. Il segno «spente» tiene spento anche dopo il riavvio.
   */
  const handleDisableNotifications = async () => {
    setNotificationsEnabled(false)
    setOperazione('notifiche')
    try {
      let testo = 'Notifiche disattivate su questo dispositivo'
      if (Capacitor.isNativePlatform()) {
        const { error, tutti } = await spegniNotificheTelefono(supabase, user.id)
        if (error) throw error
        testo = tutti ? 'Notifiche disattivate sui tuoi telefoni' : 'Notifiche disattivate su questo telefono'
      } else {
        const registration = await navigator.serviceWorker.getRegistration()
        const subscription = registration ? await registration.pushManager.getSubscription() : null
        if (subscription) {
          const subData = JSON.parse(JSON.stringify(subscription))
          await supabase.from('push_subscriptions').delete().eq('endpoint', subData.endpoint)
          await subscription.unsubscribe()
        }
      }
      setOperazione(null)
      mostraAvviso({ testo, onAnnulla: () => handleEnableNotifications() })
    } catch (e) {
      setOperazione(null)
      setNotificationsEnabled(true)
      if (Capacitor.isNativePlatform()) segnaNotificheSpente(user.id, false)
      setAlertInfo({ title: 'Errore', message: 'Non siamo riusciti a disattivare le notifiche: ' + e.message, type: 'error' })
    }
  }


  const testMorningReminder = async () => {
    setOperazione('testMattina')
    await supabase.functions.invoke('send-reminders', { body: { mode: 'morning' } })
    setOperazione(null)
  }
  const testEveningReminder = async () => {
    setOperazione('testSera')
    await supabase.functions.invoke('send-reminders', { body: { mode: 'evening' } })
    setOperazione(null)
  }

  // «Notifica di prova» (20/11/2026): una push vera solo a QUESTO telefono,
  // dopo 5 secondi, per vederla come la vede un atleta (src/lib/notificaTest.js).
  /** «Avviso dell'app»: solo admin, a tutti o (prova) a sé. Torna la risposta della funzione. */
  const inviaAvviso = async (testo, { prova, id }) => {
    const { data, error } = await supabase.functions.invoke('send-reminders', {
      body: { mode: 'avviso', testo, avviso_id: id, prova },
    })
    if (error || data?.error) throw new Error(data?.error || 'Invio non riuscito. Riprova: chi l\'ha già ricevuto non lo riceve due volte.')
    return data
  }

  const provaNotifica = async () => {
    if (operazione) return
    setOperazione('notificaTest')
    try {
      const endpoint = await tokenDiQuestoDispositivo()
      let esito
      if (!endpoint) esito = esitoNotificaTest(null, { senzaToken: true })
      else {
        const { data, error } = await supabase.functions.invoke('send-reminders', { body: { mode: 'notifica_test', endpoint } })
        esito = esitoNotificaTest(error ? null : data)
      }
      setAlertInfo({ title: esito.errore ? 'Notifica di prova' : 'Notifica in arrivo', message: esito.testo, type: esito.errore ? 'error' : 'success' })
    } finally {
      setOperazione(null)
    }
  }

  /**
   * L'interruttore delle notifiche. I due percorsi esistevano già: quello che
   * non esisteva era un comando che dicesse dov'è, invece di dire dove andrà.
   */
  const toggleNotifiche = () => {
    if (loading) return
    if (notificationsEnabled) handleDisableNotifications()
    else handleEnableNotifications()
  }

  // ── Segnala un problema ─────────────────────────────────────────────────

  /**
   * Spedisce con la Edge Function `segnalazione`, che verifica l'utente dal
   * JWT e manda la mail al coach (nessuna tabella: regola 0-bis). Un errore
   * detto dal server (`data.error`, es. il limite orario) arriva com'è a chi
   * scrive; uno di rete senza parole diventa un messaggio che dice cosa fare.
   */
  const inviaSegnalazione = async (corpo) => {
    const { data, error } = await supabase.functions.invoke('segnalazione', { body: corpo })
    if (data?.error) throw new Error(data.error)
    if (error) {
      console.error('Segnalazione non inviata:', error)
      // ⚠️ Su un non-2xx (400, 429, 502) supabase-js lascia `data` vuoto e mette
      // la Response in `error.context`: il messaggio del server sta lì dentro.
      let messaggio = null
      try { messaggio = (await error.context?.json?.())?.error } catch { /* resta il generico */ }
      throw new Error(messaggio || 'Invio non riuscito. Riprova tra poco.')
    }
  }

  /** Calcolati mentre il foglio è aperto, non al montaggio: la rete e la coda cambiano. */
  const tecniciSegnalazione = () => datiTecnici({
    versione,
    piattaforma: Capacitor.getPlatform(),
    userAgent: navigator.userAgent,
    ruolo: etichettaRuolo(role, { anteprimaAtleta: isSimulatingAthlete }),
    online: navigator.onLine,
    inCoda: leggiCoda().length,
    ora: new Date(),
    lingua: navigator.language,
    fuso: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })

  // ── I codici invito ─────────────────────────────────────────────────────

  const generaCodice = async () => {
    setOperazione('codice')
    const nuovo = [...Array(8)].map(() => Math.random().toString(36)[2]).join('').toUpperCase()
    const { error } = await supabase.from('invitation_codes').insert({ code: nuovo, created_by: user.id })
    if (error) setAlertInfo({ title: 'Errore', message: 'Errore nella generazione del codice: ' + error.message, type: 'error' })
    else await caricaCodici()
    setOperazione(null)
  }

  const copiaTesto = async (testo, tipo) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(testo)
      } else {
        // Ripiego per i WebView senza Clipboard API: senza, «Copia» non fa
        // niente e non lo dice.
        const area = document.createElement('textarea')
        area.value = testo
        area.style.position = 'fixed'
        document.body.appendChild(area)
        area.focus(); area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setAlertInfo({ title: 'Copiato!', message: `${tipo} copiato negli appunti.`, type: 'success' })
    } catch {
      setAlertInfo({ title: 'Errore', message: 'Impossibile copiare il testo.', type: 'error' })
    }
  }

  /**
   * Lo staff con account e nome arriva da `elenco_staff()` (il client non legge
   * auth.users). Prima della migrazione multi-coach la funzione non c'è: il
   * foglio lo dice e il resto della pagina non cambia.
   */
  const caricaStaff = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('elenco_staff')
      if (error || !Array.isArray(data)) throw error || new Error('elenco_staff vuoto')
      // Se coach_atleti non si legge i numeri non si sanno: `null`, e il foglio
      // scrive «—». Mai 0: «0 atleti» direbbe che si può togliere il coach.
      const { data: coppie, error: erroreCoppie } = await supabase.from('coach_atleti').select('coach_id')
      if (erroreCoppie || !Array.isArray(coppie)) {
        if (erroreCoppie) console.error('Atleti dei coach non letti:', erroreCoppie)
        setConteggiCoach(null)
      } else {
        const conteggi = {}
        for (const c of coppie) conteggi[c.coach_id] = (conteggi[c.coach_id] || 0) + 1
        setConteggiCoach(conteggi)
      }
      setStaff(data)
      setErroreStaff(null)
    } catch (e) {
      console.error('Elenco staff non letto:', e)
      setErroreStaff('La gestione dei coach sarà disponibile dopo l\'aggiornamento del database')
    }
  }, [])

  const apriGestioneCoach = () => { setFoglioCoachAperto(true); caricaStaff() }

  // «PDF delle schede»: si legge la SUA riga, poi si apre. 🔴 Se la lettura
  // fallisce il foglio NON si apre: vuoto, un salvataggio del solo nome
  // cancellerebbe le note già salvate. Senza tabella si apre, e il salvataggio
  // dirà che manca.
  const apriFoglioPdf = async () => {
    if (operazione) return
    setOperazione('pdf')
    const letto = await leggiMioTemplatePdf(supabase, user?.id)
    setOperazione(null)
    if (letto.errore) {
      setAlertInfo({ title: 'Errore', message: 'Non riesco a leggere il PDF delle schede. Controlla la connessione e riprova.', type: 'error' })
      return
    }
    setTemplatePdf({ nome: letto.nome || '', note: letto.note || '' })
    setFoglioPdfAperto(true)
  }
  const salvaFoglioPdf = async (valori) => {
    const esito = await salvaTemplatePdf(supabase, user?.id, valori)
    if (!esito.errore) {
      setTemplatePdf({ nome: valori.nome.trim(), note: valori.note.trim() })
      vibraSuccesso()
    } else {
      vibraErrore()
    }
    return esito
  }

  const aggiungiUnCoach = async (email) => {
    if (!normalizzaEmail(email)) {
      return setAlertInfo({ title: 'Indirizzo non valido', message: 'Scrivi un indirizzo email completo.', type: 'error' })
    }
    setOccupatoCoach(true)
    const { error } = await aggiungiCoach(supabase, email)
    setOccupatoCoach(false)
    if (error) {
      const doppio = error?.code === '23505'
      return setAlertInfo({ title: 'Coach non aggiunto', message: doppio ? 'Questo indirizzo è già nello staff.' : (error.message || String(error)), type: 'error' })
    }
    caricaStaff()
  }

  // Ottimistico, con rollback all'errore. Il demo non scrive (lo rifiuta anche il database).
  const abilitaUnCoach = async (membro, abilitato) => {
    if (abilitaInVolo.current.has(membro.email)) return
    abilitaInVolo.current.add(membro.email)
    setAbilitaInVoloLista([...abilitaInVolo.current])
    const prima = membro.abilitato_il
    const cambia = (v) => setStaff(l => l && l.map(r => r.email === membro.email ? { ...r, abilitato_il: v } : r))
    cambia(abilitato ? new Date().toISOString() : null)
    let risposta
    try {
      risposta = await abilitaCoach(supabase, membro.email, abilitato)
    } catch (e) {
      risposta = { error: e }
    } finally {
      // Il tocco si libera SEMPRE, anche se abilitaCoach lanciasse (T10-b).
      abilitaInVolo.current.delete(membro.email)
      setAbilitaInVoloLista([...abilitaInVolo.current])
    }
    const { error, nonDisponibile } = risposta
    if (error || nonDisponibile) {
      cambia(prima)
      vibraErrore()
      return setAlertInfo({
        title: 'Interruttore non cambiato',
        message: nonDisponibile ? 'Sarà disponibile dopo l\'aggiornamento del database.' : (typeof error === 'string' ? error : (error.message || String(error))),
        type: 'error',
      })
    }
    vibraSuccesso()
  }

  const toglieUnCoach = (membro, atleti) => {
    if (atleti > 0) {
      return setAlertInfo({ title: 'Ha ancora atleti', message: 'Prima sposta i suoi atleti a un altro coach dalla loro scheda.', type: 'error' })
    }
    setConfirmInfo({
      title: 'Togliere il coach?',
      confirmLabel: 'Togli coach',
      message: `${membro.nome || membro.email} non potrà più accedere come coach.`,
      onConfirm: async () => {
        setOccupatoCoach(true)
        const { error } = await togliCoach(supabase, membro.email, membro.user_id)
        setOccupatoCoach(false)
        if (error) {
          return setAlertInfo({ title: 'Coach non tolto', message: typeof error === 'string' ? error : (error.message || String(error)), type: 'error' })
        }
        caricaStaff()
      },
    })
  }

  const eliminaCodice = (codice) => {
    setConfirmInfo({
      title: 'Eliminare il codice?',
      message: `Il codice ${codice.code} verrà eliminato e non servirà più per iscriversi.`,
      confirmLabel: 'Elimina codice',
      onConfirm: async () => {
        setConfirmInfo(null)
        const { error } = await supabase.from('invitation_codes').delete().eq('id', codice.id)
        if (error) setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
        await caricaCodici()
      }
    })
  }


  // I pezzi della pagina, scritti una volta: il telefono li impila nell'ordine
  // di sempre, il desktop mette a destra gli strumenti del coach.
  // ⚠️ Una sezione nuova va in ENTRAMBE le disposizioni.
  const pCarta = (
    <>
      {/* ── L'eroe: con quale account sei dentro, e cosa è acceso qui ────── */}
      <CartaAccount
        nome={nome || user?.email?.split('@')[0] || 'Il tuo profilo'}
        email={user?.email}
        ruolo={etichettaRuolo(role, { anteprimaAtleta: isSimulatingAthlete })}
        etichettaDispositivo={Capacitor.isNativePlatform() ? 'Su questo iPhone' : 'Su questo dispositivo'}>

        <RigaInterruttore
          icona={notificationsEnabled ? BellRing : Bell} tono="brand"
          titolo="Notifiche push"
          dettaglio={notificationsEnabled ? 'Attive su questo dispositivo' : 'Spente su questo dispositivo'}
          attivo={notificationsEnabled} onCambia={toggleNotifiche}
          occupato={operazione === 'notifiche'} />

        {/* Per categoria (21/12/2026): valgono su tutti i dispositivi dell'account.
            Spenta una categoria, la notifica resta nella campanella dell'app. */}
        {notificationsEnabled && role === 'athlete' && (
          <>
            <Separatore />
            <EtichettaInterna>Su tutti i tuoi dispositivi</EtichettaInterna>
            <RigaInterruttore
              icona={AlarmClock} tono="brand"
              titolo="Promemoria"
              dettaglio="La mattina, e la sera se non hai segnato l'allenamento"
              attivo={preferenze.promemoria} onCambia={() => cambiaPreferenza('promemoria', !preferenze.promemoria)} />
            <Separatore />
            <RigaInterruttore
              icona={MessageSquare} tono="brand"
              titolo="Dal coach"
              dettaglio={preferenze.dal_coach ? 'Allenamenti nuovi o spostati, note vocali e messaggi'
                : 'Spente: le trovi comunque nella campanella'}
              attivo={preferenze.dal_coach} onCambia={() => cambiaPreferenza('dal_coach', !preferenze.dal_coach)} />
          </>
        )}
        {notificationsEnabled && role !== 'athlete' && !isSimulatingAthlete && (
          <>
            <Separatore />
            <EtichettaInterna>Su tutti i tuoi dispositivi</EtichettaInterna>
            <RigaVista
              icona={Activity}
              titolo="Allenamenti degli atleti"
              dettaglio={preferenze.allenamenti === 'subito'
                ? 'Una notifica per ogni allenamento fatto'
                : 'Un riepilogo alle 21. Le note arrivano subito'}
              voci={[{ valore: 'riepilogo', etichetta: 'La sera' }, { valore: 'subito', etichetta: 'Subito' }]}
              attiva={preferenze.allenamenti} onScegli={(v) => cambiaPreferenza('allenamenti', v)} />
          </>
        )}

        {laPossibile && (
          <>
            <Separatore />
            <RigaInterruttore
              icona={Timer} tono="brand"
              titolo="Live Activity"
              dettaglio={!laAttiva ? 'Spenta: il timer resta solo nell\'app'
                : laConsentite === false ? `Spenta da iOS: Impostazioni → ${NOME_APP} → Live Activity`
                : 'Il timer sul blocco schermo e nella Dynamic Island'}
              attivo={laAttiva} onCambia={cambiaLiveActivity} />
          </>
        )}

      </CartaAccount>
    </>
  )
  const pAccount = (
    <>
      {/* ── Account ──────────────────────────────────────────────────────── */}
      <Sezione etichetta="Account">
        <RigaAzione icona={KeyRound}
          titolo={primaPassword ? 'Password per il sito' : 'Modifica password'}
          dettaglio={primaPassword ? 'Per entrare anche dal computer, con email e password' : 'Aggiorna la password di accesso'}
          onClick={() => setPasswordModalOpen(true)} />

        {visteAdmin && (
          <>
            <Separatore />
            <RigaVista icona={Eye} titolo="Vista"
              dettaglio="Cambia solo la navigazione. Non sblocca nulla."
              // Con l'interruttore `centro` spento la voce non c'è proprio (14/12/2026,
              // il Centro è sospeso); finché non si sa resta, ma non si tocca.
              voci={[
                { valore: 'coach', etichetta: 'Coach' },
                { valore: 'atleta', etichetta: 'Atleta' },
                ...(centroAcceso === false ? [] : [{ valore: 'centro', etichetta: 'Centro', spenta: !centroAcceso }]),
              ]}
              attiva={vistaOra} onScegli={cambiaVista} occupato={cambioVista} />
          </>
        )}
        {staffReale && !visteAdmin && (
          <>
            <Separatore />
            {/* Un interruttore e non un bottone: è uno stato del dispositivo,
                e il testo non deve più cambiare da «Anteprima come atleta» a
                «Torna alla vista Coach» per dire dove ti trovi. */}
            <RigaInterruttore
              icona={isSimulatingAthlete ? EyeOff : Eye} tono="azzurro"
              titolo="Anteprima come atleta"
              dettaglio="Cambia solo la navigazione. Non sblocca nulla."
              attivo={isSimulatingAthlete} onCambia={toggleSimulateAthlete} />
          </>
        )}
      </Sezione>
    </>
  )
  const pCoach = (
    <>
      {/* ── Solo coach ───────────────────────────────────────────────────── */}
      {eStaff(role) && (
        <>
          <Sezione etichetta="Solo coach">
            {/* Per un coach la lista porta solo i suoi codici: lo decide la RLS. */}
            <RigaAzione icona={Ticket} tono="brand" titolo="Codici invito" guida="codice-invito"
              dettaglio={riassuntoCodici(codici) || 'Genera e condividi gli inviti'}
              onClick={() => setFoglioCodiciAperto(true)} />
            <Separatore />
            <RigaAzione icona={FileText} titolo="PDF delle schede"
              dettaglio={templatePdf?.nome ? `Coach ${templatePdf.nome}` : 'Nome e note in fondo ai tuoi PDF'}
              onClick={apriFoglioPdf} occupato={operazione === 'pdf'} />
            {/* Il catalogo scarpe sta negli Extra, dalla Libreria (spec 2026-11-12). */}
            {teamAcceso && (<>
            <Separatore />
            <RigaAzione icona={UsersRound} titolo="Team"
              dettaglio="Gruppi di atleti, inviti e sfide"
              onClick={() => navigate('/team')} />
            </>)}
            {eAdmin(role) && (<>
            <Separatore />
            <RigaAzione icona={Users} titolo="Coach"
              dettaglio="Chi lavora nell'app e di chi sono gli atleti"
              onClick={apriGestioneCoach} />
            <Separatore />
            <RigaAzione icona={Building2} titolo="Centri"
              dettaglio="Box, palestre e studi: crea un centro e il suo titolare"
              onClick={() => setFoglioCentriAperto(true)} />
            <Separatore />
            <RigaAzione icona={Megaphone} titolo="Avviso dell'app"
              dettaglio={`Una notifica firmata ${NOME_APP} a tutti, atleti e coach`}
              onClick={() => setFoglioAvvisoAperto(true)} />
            </>)}
          </Sezione>

          {/* I test delle push non sono impostazioni: sono strumenti, e sono
              gli unici due comandi della pagina che spediscono qualcosa a
              tutti gli atleti. Stanno in fondo, chiusi, insieme a export e
              import del backup atleta. «Ripristina database totale» è stato
              tolto il 27/10/2026 (richiesta del committente): il backup
              notturno resta la via di ritorno. */}
          {eAdmin(role) && (
          <Sezione>
            <RigaPieghevole piccola icona={Wrench} titolo="Strumenti sviluppo"
              aperto={sviluppoAperto} onToggle={() => setSviluppoAperto(v => !v)}>
              {/* -mx-3.5: le righe hanno già il loro margine, il pieghevole il suo. */}
              <div className="-mx-3.5 mb-3">
                <RigaAzione icona={HardDriveDownload} titolo="Esporta database"
                  dettaglio={riassuntoBackup({ ultimoExport, atleti: conteggi.atleti, workout: conteggi.workout })}
                  onClick={handleExportFull} occupato={operazione === 'export'} />
                <Separatore />
                <RigaAzione icona={UserCheck} tono="verde" titolo="Importa backup atleta"
                  dettaglio="Un solo profilo da file .json. L'esportazione si fa dalla sua scheda."
                  onClick={() => athleteImportRef.current?.click()}
                  occupato={operazione === 'importAtleta'} />
                <Separatore />
                <RigaAzione icona={Send} tono="brand" titolo="Notifica di prova"
                  dettaglio="Solo su questo dispositivo, fra 5 secondi"
                  onClick={provaNotifica} occupato={operazione === 'notificaTest'} />
              </div>
              <div className="flex gap-2.5">
                <button type="button" onClick={testMorningReminder} disabled={loading}
                  className="flex-1 py-2.5 rounded-xl bg-white/[.06] border border-white/[.1]
                             text-[13px] font-bold text-gray-200 hover:bg-white/[.1] transition disabled:opacity-50">
                  {operazione === 'testMattina' ? 'Invio…' : 'Test mattina'}
                </button>
                <button type="button" onClick={testEveningReminder} disabled={loading}
                  className="flex-1 py-2.5 rounded-xl bg-white/[.06] border border-white/[.1]
                             text-[13px] font-bold text-gray-200 hover:bg-white/[.1] transition disabled:opacity-50">
                  {operazione === 'testSera' ? 'Invio…' : 'Test sera'}
                </button>
              </div>
            </RigaPieghevole>
          </Sezione>
          )}
        </>
      )}
    </>
  )
  // «Guida dell'app»: tutto lo staff, admin compresi (a loro il tutorial da solo non parte).
  const pGuida = eStaff(role) && (
    <SezioneGuida
      onCapitolo1={() => apriTutorial('capitolo1', { daCapo: true })}
      onCapitolo2={() => apriTutorial('capitolo2', { daCapo: true })}
      esempioVisibile={esempioVisibile} onCambiaEsempio={cambiaEsempio} />
  )
  const pAiuto = (
    <>
      {/* ── Aiuto ──────────────────────────────────────────────────────────
          Per TUTTI i ruoli: chi trova i problemi è soprattutto l'atleta. */}
      <Sezione etichetta="Aiuto">
        <RigaAzione icona={LifeBuoy} titolo="Segnala un problema"
          dettaglio="Un problema, un'idea o un contenuto da togliere"
          onClick={() => setFoglioSegnalazioneAperto(true)} />
      </Sezione>
    </>
  )
  const quandoConsenso = atletaVero ? dataConsenso(user) : null
  const rigaApple = dispositivi.mostraApple && (
    <RigaAzione icona={Watch} titolo="Apple Watch" dettaglio={dispositivi.dettaglioApple}
      onClick={dispositivi.apriApple} occupato={dispositivi.occupato === 'apple'} />
  )
  const pPrivacy = (
    <>
      {/* ── Team: l'atleta, con l'interruttore acceso ── */}
      {role === 'athlete' && teamAcceso && (
        <Sezione etichetta="Allenarsi insieme">
          <RigaAzione icona={UsersRound} titolo="I miei team"
            dettaglio="Inviti, compagni e sfide"
            onClick={() => navigate('/team')} />
        </Sezione>
      )}
      {atletaVero && registrazioneAperta && (
        <Sezione etichetta="Il tuo coach">
          <RigaAzione icona={Ticket} titolo="Hai un codice del coach?"
            dettaglio="Collegati a un coach con il suo codice"
            onClick={() => setFoglioCollegaAperto(true)} />
        </Sezione>
      )}
      {atletaVero && richiestaStaff && (
        <Sezione etichetta="Account">
          <RigaAzione icona={UserCheck} titolo="Diventa coach"
            dettaglio="La tua richiesta non è partita: riprova"
            onClick={riprovaRichiestaStaff} occupato={operazione === 'richiestaStaff'} />
        </Sezione>
      )}
      {/* ── Dispositivi: il coach con il profilo atleta (l'atleta li ha nel profilo), e solo se `stato_garmin` esiste ── */}
      {dispositivi.mostraGarmin && (
        <Sezione etichetta="Dispositivi">
          <RigaAzione icona={Watch} titolo="Garmin Connect" dettaglio={dispositivi.dettaglioGarmin}
            onClick={dispositivi.apriGarmin} occupato={dispositivi.occupato === 'garmin'} />
          {rigaApple && (<>
            <Separatore />
            {rigaApple}
          </>)}
        </Sezione>
      )}
      {rigaApple && !dispositivi.mostraGarmin && (
        <Sezione etichetta="Dispositivi">
          {rigaApple}
        </Sezione>
      )}
      {/* Il coach (06/12/2026) ha termini e informativa nel piè di pagina, qui
          sotto: la riga resta all'atleta, che ha anche il consenso da ritirare. */}
      <Sezione etichetta="Privacy">
        {role === 'athlete' && (<>
          <RigaAzione icona={ShieldCheck} titolo="Informativa privacy"
            dettaglio={quandoConsenso ? `Consenso dato il ${quandoConsenso}` : 'Come trattiamo i dati'}
            onClick={apriInformativa} />
          {atletaVero && (<>
            <Separatore />
            <RigaAzione icona={ShieldOff} titolo="Ritira il consenso"
              dettaglio={`Senza consenso non puoi usare ${NOME_APP}`}
              onClick={ritiraConsenso} occupato={operazione === 'consenso'} />
          </>)}
          <Separatore />
        </>)}
        {/* Per tutti i ruoli (10/12/2026): opporsi alle statistiche d'uso, art. 21 GDPR. */}
        <RigaInterruttore
          icona={ChartNoAxesColumn} tono="brand"
          titolo="Statistiche d'uso"
          dettaglio={statisticheNoDalBrowser ? 'Spente: il browser chiede di non essere tracciato'
            : statisticheSi ? 'Quali funzioni si usano · senza nome né dati di salute'
            : 'Spente su questo dispositivo'}
          attivo={statisticheSi && !statisticheNoDalBrowser} onCambia={cambiaStatistiche} />
      </Sezione>
    </>
  )
  const pElimina = (
    <>
      {/* Fuori da ogni gruppo e sopra l'uscita: è l'ultimo gesto della
          pagina, ed è l'unico irreversibile che riguarda chi lo compie. */}
      <RigaPericolo icona={Trash2} titolo="Elimina il mio account"
        dettaglio="Rimuove il profilo e tutto il tuo storico"
        onClick={eliminaAccount} occupato={operazione === 'eliminaAccount'} />
      {/* Distanza voluta da «Esci dall'account»: attaccati, un tocco per
          uscire poteva finire sulla riga che cancella l'account. */}
      <div aria-hidden="true" className="h-10" />
    </>
  )
  const pUscita = (
    <>
      <BottoneEsci onClick={handleLogout} />
      <PiediPagina versione={versione} email={user?.email} />
      {/* Termini e privacy come piè di pagina: per il coach qui, per l'atleta
          in fondo al profilo (che in Impostazioni ha già la riga dell'informativa). */}
      {role !== 'athlete' && <PiedeLegale coach className="-mt-1" />}
    </>
  )

  return (
    /* ⚠️ Niente `page-transition`: la pagina non sale più tutta insieme.
       `cascata` fa entrare i suoi figli uno dopo l'altro (src/index.css). */
    <div className={`${desktop ? 'px-8 max-w-[1100px]' : 'px-4 max-w-2xl'} mx-auto pb-[var(--fondo-pagina)] pt-[calc(var(--margine-alto)+1rem)]
                    flex flex-col gap-3.5 cascata`}>

      <TestataImpostazioni onIndietro={desktop ? null : indietro} />

      {desktop && eStaff(role) ? (
        // Desktop: a sinistra chi sei e il tuo account, a destra gli strumenti
        // del coach (inviti, backup, ripristino), che sono il grosso del lavoro
        // da scrivania. Solo `admin` li ha: per gli altri la colonna è una.
        <div data-disposizione="desktop" className="grid grid-cols-12 gap-6 items-start">
          <div data-colonna="sinistra" className="col-span-5 flex flex-col gap-3.5">
            {/* «Profilo» esiste solo qui: allinea la carta dell'account a
                quella di «Solo coach», che ha la sua etichetta sopra. */}
            <section aria-label="Profilo">
              <EtichettaSezione>Profilo</EtichettaSezione>
              {pCarta}
            </section>
            {pAccount}{pGuida}{pAiuto}{pPrivacy}{pElimina}{pUscita}
          </div>
          <div data-colonna="destra" className="col-span-7 flex flex-col gap-3.5">
            {pCoach}
          </div>
        </div>
      ) : (
        <>
          {pCarta}{pAccount}{pCoach}{pGuida}{pAiuto}{pPrivacy}{pElimina}{pUscita}
        </>
      )}

      <input type="file" accept=".json" className="hidden" ref={athleteImportRef} onChange={handleImportAthlete} />

      {foglioPdfAperto && (
        <FoglioPdf
          valori={templatePdf || { nome: '', note: '' }}
          nomeAccount={nome}
          onSalva={salvaFoglioPdf}
          onChiudi={() => setFoglioPdfAperto(false)} />
      )}

      {foglioCollegaAperto && (
        <Suspense fallback={null}>
          <FoglioCollegaCoach onChiudi={() => setFoglioCollegaAperto(false)} />
        </Suspense>
      )}

      {foglioCodiciAperto && (
        <FoglioCodici
          onChiudi={chiudiCodici}
          codici={codici} caricamento={codiciInCaricamento} generando={operazione === 'codice'}
          onGenera={generaCodice}
          soloCentro={soloCentro}
          onVaiAlCentro={() => navigate(`/centro/${soloCentro.id}?scheda=atleti`)}
          onCopia={(c) => copiaTesto(c.code, 'Codice')}
          // Il link della pagina ponte, sempre sul sito: dal PC prosegue sul
          // sito, dal telefono apre l'app o lo Store (src/lib/linkInvito.js).
          onCopiaLink={(c) => copiaTesto(linkInvito(c.code), 'Link')}
          onElimina={eliminaCodice} />
      )}

      {foglioCentriAperto && eAdmin(role) && (
        <FoglioCentri laterale={desktop} onChiudi={() => setFoglioCentriAperto(false)} />
      )}

      {foglioCoachAperto && eAdmin(role) && (
        <FoglioGestioneCoach
          staff={staff} conteggi={conteggiCoach} errore={erroreStaff} occupato={occupatoCoach}
          abilitaInVolo={abilitaInVoloLista} soloLettura={user?.email === 'demo@fleofit.it'}
          onAggiungi={aggiungiUnCoach} onTogli={toglieUnCoach} onAbilita={abilitaUnCoach}
          onChiudi={() => setFoglioCoachAperto(false)} />
      )}

      {foglioAvvisoAperto && eAdmin(role) && (
        <FoglioAvviso onChiudi={() => setFoglioAvvisoAperto(false)} onInvia={inviaAvviso} />
      )}

      {foglioSegnalazioneAperto && (
        <FoglioSegnalazione
          onChiudi={() => setFoglioSegnalazioneAperto(false)}
          onInvia={inviaSegnalazione}
          tecnici={tecniciSegnalazione()}
          notificheSpente={!notificationsEnabled}
          onAttivaNotifiche={toggleNotifiche} />
      )}

      {dispositivi.fogli}

      {passwordModalOpen && createPortal(
        <PasswordModal
          onClose={() => setPasswordModalOpen(false)}
          user={user}
          primaPassword={primaPassword}
          setAlertInfo={setAlertInfo}
        />,
        document.body
      )}

      {createPortal(
        <>
          <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />
          <CustomConfirm info={confirmInfo} onClose={() => setConfirmInfo(null)} />
        </>,
        document.body
      )}
    </div>
  )
}

/** «14 ago 2026, 09:12» — una `used_at` illeggibile non porta via il foglio. */
function dataRiscatto(iso) {
  if (!iso) return null
  try {
    return format(parseISO(iso), 'd MMM yyyy, HH:mm', { locale: it })
  } catch {
    return null
  }
}
/**
 * Il foglio della password, in due modi.
 *
 * - **Modifica**: chi ha già una password conferma quella attuale.
 * - **Prima password** (`primaPassword`): chi è entrato con Apple o Google non
 *   ne ha una, e Sign in with Apple sul sito non c'è. Qui la sceglie, e vede
 *   l'indirizzo con cui entrare dal computer — con «Nascondi la mia email» è un
 *   `…@privaterelay.appleid.com` che nessuno ricorda, per questo si copia.
 */
function PasswordModal({ onClose, user, primaPassword = false, setAlertInfo }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [copiato, setCopiato] = useState(false)

  const copiaEmail = async () => {
    try {
      await navigator.clipboard.writeText(user?.email || '')
      setCopiato(true)
    } catch {
      // Senza appunti l'indirizzo resta lì, in un campo selezionabile.
    }
  }

  const handleUpdate = async (e) => {
    if (e && e.preventDefault) e.preventDefault()
    if (!primaPassword && !currentPassword) return setAlertInfo({ title: 'Errore', message: 'Inserisci la password attuale.', type: 'error' })
    if (!newPassword || newPassword.length < 6) return setAlertInfo({ title: 'Errore', message: 'La nuova password deve avere almeno 6 caratteri.', type: 'error' })
    
    setSaving(true)

    if (!primaPassword) {
      // Il controllo della password attuale è un accesso: il CAPTCHA lo protegge.
      const { error: signInError } = await conCaptcha((captcha) => supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
        options: captcha,
      }))

      if (signInError) {
        setSaving(false)
        return setAlertInfo(eErroreCaptcha(signInError)
          ? { title: 'Verifica non riuscita', message: MESSAGGIO_CAPTCHA, type: 'error' }
          : { title: 'Errore', message: 'La password attuale non è corretta.', type: 'error' })
      }
    }
    
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    
    setSaving(false)
    if (updateError) {
      // ⚠️ Con «Secure password change» attivo su Supabase, una sessione più
      // vecchia di 24 ore deve riconfermarsi con un codice via email — che a
      // un indirizzo nascosto da Apple può non arrivare. Rientrare con Apple
      // fa una sessione nuova, ed è la strada che funziona sempre.
      const vecchia = updateError.code === 'reauthentication_needed' || /reauthenticat/i.test(updateError.message || '')
      setAlertInfo({
        title: 'Errore',
        message: vecchia ? 'Per sicurezza esci dall\'account, rientra e riprova subito.' : updateError.message,
        type: 'error',
      })
    } else if (primaPassword) {
      setAlertInfo({ title: 'Password salvata', message: `Dal computer entra con ${user?.email} e questa password.`, type: 'success' })
      onClose()
    } else {
      setAlertInfo({ title: 'Successo', message: 'Password aggiornata con successo!', type: 'success' })
      onClose()
    }
  }

  const campo = 'w-full bg-[#111] border border-[#333] text-white px-4 py-3 rounded-xl focus:outline-none focus:border-brand text-base'

  return (
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD} w-full max-w-sm flex flex-col modal-transition`}>
        <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]">
          <p className="text-white font-bold text-lg">{primaPassword ? 'Password per il sito' : 'Modifica Password'}</p>
          <button aria-label="Chiudi" type="button" onClick={onClose} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div className="p-5 flex flex-col gap-4" onKeyDown={e => { if (e.key === 'Enter') handleUpdate(e) }}>
          {/* Il widget anti-bot serve solo a chi conferma la password attuale. */}
          {!primaPassword && <Verifica />}
          {primaPassword ? (
            <>
              <p className="text-gray-400 text-sm leading-snug">
                Sul sito non si entra con Apple. Scegli una password: dal computer entrerai con questo indirizzo e la password.
              </p>
              <div>
                <label className="text-gray-400 text-xs pl-1 mb-1 block">La tua email di accesso</label>
                <div className="flex gap-2">
                  <input type="text" readOnly value={user?.email || ''} aria-label="La tua email di accesso"
                    onFocus={e => e.target.select()} className={`${campo} min-w-0 text-sm`} />
                  <button type="button" onClick={copiaEmail}
                    className="shrink-0 px-4 rounded-xl bg-[#2a2a2a] text-white text-sm font-bold hover:brightness-110 transition">
                    {copiato ? 'Copiata' : 'Copia'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="text-gray-400 text-xs pl-1 mb-1 block">Password attuale</label>
              <input type="password" placeholder="La tua password attuale" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className={campo} />
            </div>
          )}
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">{primaPassword ? 'Password' : 'Nuova password'}</label>
            <input type="password" autoComplete="new-password" placeholder="Almeno 6 caratteri" aria-label={primaPassword ? 'Password' : 'Nuova password'} value={newPassword} onChange={e => setNewPassword(e.target.value)} className={campo} />
          </div>
          <button type="button" onClick={handleUpdate} disabled={saving || (!primaPassword && !currentPassword) || !newPassword} className="w-full mt-2 py-3.5 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50">
            {saving ? 'Salvataggio...' : (primaPassword ? 'Salva password' : 'Aggiorna Password')}
          </button>
        </div>
      </div>
    </div>
  )
}
