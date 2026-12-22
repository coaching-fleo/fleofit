import { eStaff, eAdmin } from '../lib/ruoli'
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { leggiTutta } from '../lib/backup'
import { createPortal } from 'react-dom'
import { useParams, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { supabase } from '../supabaseClient'
import { traccia } from '../lib/avvioStatistiche'
import { categoriaPerStatistiche } from '../lib/categoriaStatistiche'
import { leggiGiornate, oggiItalia } from '../lib/recuperoGarmin'
import { riepilogoRecupero, GIORNI_LETTURA } from '../lib/riepilogoRecupero'
import { leggiComeStai } from '../lib/comeStai'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import { useMedaglie } from '../useMedaglie'
import { useScarpaCompletamento } from '../useScarpaCompletamento'
import { useFunzione } from '../useFunzione'
import { useCentroAtleta } from '../useCentroAtleta'
import { useDispositivi } from '../useDispositivi'
import { ICONA_APPLE_HEALTH } from '../lib/appleWatch'
import ProgrammaMese from '../components/ProgrammaMese'
import { CalendarClock, ChevronRight, Layers, User, Upload, Trash2, AlertTriangle, Plus, Edit, X, Download, Dumbbell, Search, CheckCircle2, Circle, Trophy, FolderArchive, Copy, Activity, Mic, Check, Eye, PauseCircle, PlayCircle, ChartNoAxesColumn, ChevronLeft, TrendingUp, CalendarDays, Footprints, Pencil, Settings, Watch, HeartPulse, MonitorSmartphone, Sparkles, Award, Lock, Medal } from 'lucide-react'
import RigaCalendarioTelefono from '../components/RigaCalendarioTelefono'
import { calendarioPossibile } from '../lib/calendarioStato'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { leggiBozza } from '../lib/bozzaSettimana'
import { leggiBozzaWorkout } from '../lib/bozzaWorkout'
import { format, parseISO, differenceInYears, isBefore, startOfDay, isValid, differenceInDays, endOfWeek, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { CustomAlert, CustomConfirm } from '../components/CustomModals'
import CustomDatePicker from '../components/CustomDatePicker'
import { useAuth } from '../App'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { generaTitolo, titoloOppureGenerato, titoliDelGiorno } from '../lib/workoutTitle'
import { conDurata, durataLibera, sezioniDaSalvare } from '../lib/durataLibera'
import { parseNotesAndRpe, formatNotesWithRpe, rpeDichiarato } from '../lib/rpe'
import { categoriaDi, corsia } from '../lib/categorie'
import { statoInSettimana } from '../lib/statoSettimana'
import { coloreCategoria, conVelo } from '../lib/colori'
import { separaCodice } from '../lib/codiceWorkout'
import SettimanaInVista from '../components/SettimanaInVista'
import CalendarioCompletoAtleta from '../components/CalendarioCompletoAtleta'
import { anteprimaSeduta } from '../lib/anteprimaSeduta'
import { NumeriSeduta, SequenzaSeduta } from '../components/SedutaUI'
import { gradimentoDi } from '../lib/gradimento'
import { isVoiceNoteValid } from '../lib/notaVocale'
import { parseNotePausa, componiNota } from '../lib/pausa'
import { andamentoAtleta, GIORNI_ADERENZA } from '../lib/andamento'
import { leggiEstratti } from '../lib/noteEstratte'
import { iaAbilitataOra, useIaAbilitata, TESTO_IA_BLOCCATA, estraiMancanti } from '../useIaAbilitata'
import { copertura } from '../lib/dalleNote'
import { previsioneWorkout } from '../lib/previsione'
import { RigaAvviso, AvvisoEsteso } from '../components/PrevisioneUI'
import { BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_PERICOLO, BOTTONE_QUIETO, CARD, CARTA_MODALE,
         LABEL, RIGA, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA, VETRO } from '../lib/stiliCard'
import CorniceFoglio from '../components/CorniceFoglio'
import { MenuScheda } from '../components/WorkoutDetailUI'
import { NOME_APP } from '../lib/marchio'
import { BarraAzioni, CtaPrimaria } from '../components/CreaWorkoutUI'
import {
  TestataCompatta, RiquadriAtleta, BottoneReport,
  TestataAtleta, IconaSocial, CardAnalisi, CardObiettivo, TitoloSezione, RigaProssimo, SUPERFICIE, GRUPPO_RIGHE,
  RigaApribile, RigaAzione, PillolaPausa, PillolaTest, RigaCoach, RigaScarpeCoach, RigaTeamCoach, RigaGruppiCoach,
  CartaEsempio, ScheletroScheda,
} from '../components/SchedaAtletaUI'
import FoglioCoach from '../components/FoglioCoach'
import { TestaProfilo, NotaCoach, GruppoProfilo, RigaProfilo } from '../components/ProfiloAtletaUI'
import PiedeLegale from '../components/PiedeLegale'
import { coachSalvato, leggiMioCoach } from '../lib/coach'
import { assegnaAtleta } from '../lib/coachAtleti'
import { gruppiDi } from '../lib/gruppiAtleti'
import { leggiStatoGarmin, TILE_GARMIN_CONNECT } from '../lib/garmin'
import CustomAudioPlayer from '../components/CustomAudioPlayer'
import RpeModal from '../components/RpeModal'
import RecapAllenamento from '../components/RecapAllenamento'
import VoiceRecorder from '../components/VoiceRecorder'
import { partiRipetuta, etichettaParte, durataLeggibile } from '../lib/ripetute'
import { nomeFase } from '../lib/riscaldamentoCorsa'
import { giriForTime } from '../lib/incremento'
import { testoBox } from '../lib/esercizi'
import { segnalaMomentoNotifiche } from '../lib/permessoNotifiche'
import FoglioSposta from '../components/FoglioSposta'
import { spostaDalCoach, daAvvisare, avvisaAtletiSpostamento } from '../lib/spostaAllenamento'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { righePerAtleta, notifichePerAtleta, etichettaGiorno } from '../lib/dateAssegnazione'
import SceltaDate from '../components/SceltaDate'
import { mostraAvviso } from '../lib/avviso'
import { mostraErrore } from '../lib/alert'

const getRpeColorText = (val) => {
  if (val <= 3) return 'text-green-500';
  if (val <= 6) return 'text-yellow-400';
  if (val <= 8) return 'text-orange-500';
  return 'text-red-500';
}

const InstagramIcon = ({ size = 24, className = "" }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5"></rect>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5"></line>
  </svg>
)

// Helper per calcolare l'età
const calculateAge = (dob) => {
  if (!dob) return 'N/A'
  return differenceInYears(new Date(), parseISO(dob))
}

// «Dalle note» si carica solo quando la apre un coach: chi entra in `/profile`
// non scarica né il componente né i suoi conti (spec dati-dalle-note §4).
const DalleNoteUI = lazy(() => import('../components/DalleNoteUI'))
const DurataSeduta = lazy(() => import('../components/DurataSeduta'))
// «Team e gruppi» (16/11/2026): pigro, porta teamDb e gruppiAtletiDb solo quando si apre.
const FoglioTeamGruppi = lazy(() => import('../components/FoglioTeamGruppi'))
// «Duplica settimana con IA» (06/12/2026): pigro, porta con sé le mosse e il builder dell'IA.
const FoglioDuplicaSettimana = lazy(() => import('../components/FoglioDuplicaSettimana'))
// «Prepara workout con IA» (08/12/2026): pigro come il fratello, porta con sé il builder dell'IA.
const FoglioPreparaWorkout = lazy(() => import('../components/FoglioPreparaWorkout'))
// «Chiedi all'IA» dalla scheda (07/12/2026): lo stesso foglio della ricerca in Home, pigro.
const RicercaCoach = lazy(() => import('../components/RicercaCoach'))
// Le medaglie (07/12/2026, docs/memoria/medaglie.md): pigre, il chunk non deve crescere.
const MedagliePagina = lazy(() => import('../components/medaglie/MedagliePagina'))
const RigaMedaglieCoach = lazy(() => import('../components/medaglie/RigaMedaglieCoach'))
const caricaCardRecupero = () => import('../components/CardRecupero')
const CardRecupero = lazy(caricaCardRecupero) // Garmin · Recupero
// Il codice della card, scaricato INSIEME alle giornate (review UX del
// 20/12/2026): con il solo `lazy` la card arrivava un attimo dopo la scheda,
// anche coi dati già letti, e spingeva giù tutto sotto. Una volta qui, la si
// disegna senza Suspense.
let CardRecuperoPronta = null
// «Scarpe da corsa»: la card del profilo, pigra come le altre card che non tutti vedono.
const CardProfiloScarpe = lazy(() => import('../components/ScarpeUI').then(m => ({ default: m.CardProfiloScarpe })))

// Le sotto-pagine del profilo dell'atleta e il loro titolo (02/12/2026).
const SEZIONI_PROFILO = { andamento: 'Come sto andando', prossimi: 'Prossimi allenamenti', record: 'Personal record', medaglie: 'Medaglie', dispositivi: 'App e dispositivi connessi' }

// Quanto la scheda aspetta Recupero e «Come stai» prima di mostrarsi lo stesso (ms).
const ATTESA_RECUPERO = 1200

export default function AthleteDetail() {
  // `sezione`: le sotto-pagine del profilo dell'atleta, /profile/:sezione (02/12/2026).
  // ⚠️ Non si chiama `id`: «andamento» verrebbe letto come l'id di un atleta.
  const { id: paramId, sezione } = useParams()
  const { role, user } = useAuth()
  // IA non abilitata: le voci dell'IA restano, col lucchetto; il tocco apre il foglio che spiega.
  const { abilitata: iaAbilitata } = useIaAbilitata()
  const iaIcona = iaAbilitata === false ? Lock : Sparkles
  // Sul desktop (solo coach, src/useDesktop.js) la scheda va su due colonne e
  // storico e record partono aperti: lo spazio c'è.
  const desktop = eDesktop(useSchermoLargo(), role)
  const id = paramId || user?.id
  const navigate = useNavigate()
  const indietro = useIndietro('/athletes')
  // Dalle sotto-pagine del profilo si torna INDIETRO nella history, non si apre
  // `/profile` di nuovo: una pagina aperta di nuovo parte in cima (`ScrollInCima`),
  // e il committente vuole ritrovare il punto in cui era (03/12/2026).
  const indietroProfilo = useIndietro('/profile')
  const isOwnProfile = id === user?.id
  // Marco, l'atleta di esempio: esiste solo sul dispositivo (src/lib/atletaEsempio).
  // Sola lettura: nessuna lettura e nessuna scrittura nel database col suo id.
  const esempio = eEsempio(id)
  const [athlete, setAthlete] = useState(null)
  const [workouts, setWorkouts] = useState([])
  const [prs, setPrs] = useState([])
  // Garmin · Recupero (26/11/2026, sezione a tessere): 42 giorni di giornate —
  // 28 di media PRIMA della fila di notti storte, che può arrivare a 14 — e la
  // risposta di oggi a «Come stai». Un errore dà [] / null.
  const [giornate, setGiornate] = useState([])
  const [comeStaiOggi, setComeStaiOggi] = useState(null)
  // Letture del Recupero e di «Come stai» finite (review UX del 20/12/2026):
  // fino ad allora resta il segnaposto della scheda, se no la tessera «Come sta
  // oggi» e la card del Recupero comparivano dopo, spostando tutto sotto.
  // Partono insieme alla scheda e sono più leggere: di solito non si aspetta
  // niente. Un tetto di tempo (ATTESA_RECUPERO) perché la pagina non resti mai
  // ferma per loro: oltre, arrivano dopo come prima.
  const [recuperoLetto, setRecuperoLetto] = useState(false)
  useEffect(() => {
    setGiornate([]) // mai i dati dell'atleta di prima
    setComeStaiOggi(null)
    setRecuperoLetto(false)
    if (!id) return undefined
    let vivo = true
    const tetto = setTimeout(() => { if (vivo) setRecuperoLetto(true) }, ATTESA_RECUPERO)
    const fine = () => { if (vivo) setRecuperoLetto(true) }
    const a = oggiItalia()
    if (esempio) {
      import('../lib/atletaEsempio').then(m => {
        if (vivo) setComeStaiOggi(m.comeStaiEsempio(new Date()).find(r => r.giorno === a) || null)
      }).finally(fine)
      return () => { vivo = false; clearTimeout(tetto) }
    }
    const da = new Date(Date.parse(`${a}T00:00:00Z`) - (GIORNI_LETTURA - 1) * 86400000).toISOString().slice(0, 10)
    Promise.allSettled([
      leggiGiornate(supabase, id, da, a)
        .then(async r => {
          if (r?.length && !CardRecuperoPronta) {
            CardRecuperoPronta = await caricaCardRecupero().then(m => m.default).catch(() => null)
          }
          if (vivo) setGiornate(r || [])
        })
        .catch(() => { if (vivo) setGiornate([]) }),
      leggiComeStai(id, a).then(r => { if (vivo) setComeStaiOggi(r || null) }).catch(() => { if (vivo) setComeStaiOggi(null) }),
    ]).then(fine)
    return () => { vivo = false; clearTimeout(tetto) }
  }, [id, esempio])
  const riepilogo = useMemo(
    () => riepilogoRecupero(giornate, { comeStai: comeStaiOggi, proprio: id === user?.id }),
    [giornate, comeStaiOggi, id, user?.id])
  // Le tre tab sono diventate due sezioni che si aprono in pagina, più un menu
  // per i comandi che erano tre bottoni in testata (CLAUDE.md §9-terdecies).
  const [menuAperto, setMenuAperto] = useState(false)
  const [storicoAperto, setStoricoAperto] = useState(desktop)
  const [prAperti, setPrAperti] = useState(desktop)
  const [loading, setLoading] = useState(true)
  const [workoutToRemove, setWorkoutToRemove] = useState(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [socialModalType, setSocialModalType] = useState(null)
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  // Il coach sposta (26/11/2026, §9-sposta-coach): `{ aw, workoutId, titolo,
  // assegnazioni, dataWorkout }`. Si apre subito con la sola assegnazione
  // dell'atleta; le altre della seduta arrivano dopo (e con loro «Tutti»).
  const [spostando, setSpostando] = useState(null)
  const [giornoDaMostrare, setGiornoDaMostrare] = useState(null)
  // «Duplica settimana con IA»: `{ lunedi }` col foglio aperto. Si riapre da
  // solo tornando da «Ritocca» (il foglio segna `duplicaSettimana` nella voce
  // di cronologia di questa pagina), se la bozza c'è ancora.
  const location = useLocation()
  const [duplica, setDuplica] = useState(() => {
    if (location.state?.duplicaSettimana !== id) return null
    const b = leggiBozza(id)
    return b?.daLunedi ? { lunedi: parseISO(b.daLunedi) } : null
  })
  // L'IA della scheda (07/12/2026): il tasto viola accanto ad «Assegna».
  const [iaAperta, setIaAperta] = useState(false)
  // «Duplica settimana» chiesto all'IA: arriva come `?duplica=<lunedì>` (lo
  // strumento `apri` di ricercaCoach.js). Si apre il foglio e il parametro si
  // toglie subito, così indietro o un ricaricamento non lo riaprono.
  // Lo stato segue il parametro durante il render (schema consigliato da React),
  // l'effetto toglie solo il parametro dall'indirizzo.
  const duplicaChiesta = new URLSearchParams(location.search).get('duplica')
  const [duplicaVista, setDuplicaVista] = useState(null)
  if (duplicaChiesta && duplicaChiesta !== duplicaVista) {
    setDuplicaVista(duplicaChiesta)
    const d = parseISO(duplicaChiesta)
    if (isValid(d)) setDuplica({ lunedi: startOfWeek(d, { weekStartsOn: 1 }) })
  }
  // Tolto il parametro si dimentica, così la stessa richiesta fatta di nuovo riapre.
  if (!duplicaChiesta && duplicaVista) setDuplicaVista(null)
  useEffect(() => {
    if (!duplicaChiesta) return
    navigate(location.pathname, { replace: true, state: location.state })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo quando arriva un `?duplica=` nuovo
  }, [duplicaChiesta])
  // Il segno si consuma subito: senza, ogni ritorno a questa voce (aprire un
  // workout e tornare, ricaricare) riaprirebbe il foglio finché c'è la bozza.
  useEffect(() => {
    if (location.state?.duplicaSettimana === undefined) return
    const resto = { ...location.state }
    delete resto.duplicaSettimana
    navigate(`${location.pathname}${location.search}`, { replace: true, state: Object.keys(resto).length ? resto : null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una volta, all'apertura della pagina
  }, [])
  // «Prepara workout con IA» (08/12/2026): `{ frase }` col foglio aperto. Si riapre
  // da solo tornando da «Ritocca» (segno `preparaWorkout` nella cronologia), se la
  // bozza c'è ancora; o con `?prepara=1` dallo strumento `apri` dell'IA.
  const [prepara, setPrepara] = useState(() => {
    if (location.state?.preparaWorkout !== id) return null
    return leggiBozzaWorkout(id) ? { frase: '' } : null
  })
  // La frase del coach passa da sessionStorage e non dall'indirizzo: può essere
  // lunga e parla del suo programma. Qui si legge soltanto (il render può girare
  // due volte); la si cancella nell'effetto, insieme al parametro. Senza
  // sessionStorage il foglio si apre lo stesso, a frase vuota.
  // ⚠️ L'interruttore `prepara_workout` (09/12/2026): spento, né la voce del
  // menu né `?prepara=1` aprono il foglio (`preparaAcceso` più sotto).
  const preparaChiesta = new URLSearchParams(location.search).get('prepara')
  const [preparaVista, setPreparaVista] = useState(null)
  if (preparaChiesta && preparaChiesta !== preparaVista) {
    setPreparaVista(preparaChiesta)
    let frase = ''
    try { frase = sessionStorage.getItem(`pushfit_prepara_frase_${id}`) || '' } catch { /* il foglio parte vuoto */ }
    setPrepara({ frase })
  }
  if (!preparaChiesta && preparaVista) setPreparaVista(null)
  useEffect(() => {
    if (!preparaChiesta) return
    try { sessionStorage.removeItem(`pushfit_prepara_frase_${id}`) } catch { /* niente da cancellare */ }
    navigate(location.pathname, { replace: true, state: location.state })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo quando arriva un `?prepara=` nuovo
  }, [preparaChiesta])
  // Il segno si consuma subito, come quello di «Duplica settimana» qui sopra.
  useEffect(() => {
    if (location.state?.preparaWorkout === undefined) return
    const resto = { ...location.state }
    delete resto.preparaWorkout
    navigate(`${location.pathname}${location.search}`, { replace: true, state: Object.keys(resto).length ? resto : null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una volta, all'apertura della pagina
  }, [])
  // Il giorno da cui parte la finestra Assegna: quello scelto nel calendario,
  // altrimenti oggi (null).
  const [dataAssegnazione, setDataAssegnazione] = useState(null)
  // Il «+» di un giorno nella programmazione completa (`/athletes/:id/programma`)
  // torna qui con `{ assegnaData }`: si apre «Assegna» su quel giorno, una volta.
  const assegnaChiesta = location.state?.assegnaData
  const [assegnaVista, setAssegnaVista] = useState(null)
  if (assegnaChiesta && assegnaChiesta !== assegnaVista) {
    setAssegnaVista(assegnaChiesta)
    setDataAssegnazione(assegnaChiesta)
    setAssignModalOpen(true)
  }
  useEffect(() => {
    if (!assegnaChiesta) return
    const resto = { ...location.state }
    delete resto.assegnaData
    navigate(`${location.pathname}${location.search}`, { replace: true, state: Object.keys(resto).length ? resto : null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo quando arriva una richiesta nuova
  }, [assegnaChiesta])
  const [prModalOpen, setPrModalOpen] = useState(false)
  const [editingPr, setEditingPr] = useState(null)
  const [alertInfo, setAlertInfo] = useState(null)
  const [confirmInfo, setConfirmInfo] = useState(null)

  const [autonomousModalOpen, setAutonomousModalOpen] = useState(false)
  const [autonomousForm, setAutonomousForm] = useState({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
  const [savingAutonomous, setSavingAutonomous] = useState(false)

  const [showRpeModal, setShowRpeModal] = useState(false)
  // L'assegnazione appena chiusa, per il recap in stile storie (src/lib/recapAllenamento.js).
  const [recapAw, setRecapAw] = useState(null)
  const [workoutToComplete, setWorkoutToComplete] = useState(null)
  const [rpeScore, setRpeScore] = useState('5')
  const [rpeNotes, setRpeNotes] = useState('')
  const [savingRpe, setSavingRpe] = useState(false)
  // «Scarpe da corsa»: solo l'atleta sul proprio profilo. Una lettura sola
  // serve alla card «Le mie scarpe» e alla riga del foglio RPE (e si rifà dopo
  // ogni completamento, così i km della card salgono). `scarpe` null = niente
  // card: tabelle assenti (migrazione non applicata) o lettura fallita, senza alert.
  const conScarpe = role === 'athlete' && isOwnProfile
  const scarpaCompletamento = useScarpaCompletamento(conScarpe ? id : null, { setAlertInfo })
  const scarpe = scarpaCompletamento.scarpe

  // Il profilo «basic» dell'atleta (02/12/2026): sotto il nome, chi lo segue.
  // Prima la cache del dispositivo, poi la risposta di `mio-coach`.
  const profiloAtleta = role === 'athlete' && isOwnProfile
  // L'atleta solo centro (piano 3, spec §3): nel profilo niente coach e niente
  // voci pensate per il personal.
  const tipoCentro = useCentroAtleta()?.tipo
  const soloCentro = profiloAtleta && tipoCentro === 'solo-centro'
  // Il verso del passaggio fra il profilo e una sua sotto-pagina (03/12/2026):
  // entrando si arriva da destra (`passo-entra`), tornando da sinistra
  // (`ritorno-entra`), come il resto dell'app. Alla prima apertura nessuno dei
  // due: la pagina ha già la sua entrata. (Stato aggiustato durante il render,
  // il modo che React indica per «cosa è cambiato dall'ultima volta».)
  const [sezionePrima, setSezionePrima] = useState(sezione)
  const [versoProfilo, setVersoProfilo] = useState(null)
  if (sezione !== sezionePrima) {
    setSezionePrima(sezione)
    setVersoProfilo(sezione ? 'avanti' : 'indietro')
  }

  // Tornando da una sotto-pagina il profilo riprende dov'era (03/12/2026).
  // `useRipresa` qui non basta: è legato al MONTAGGIO della pagina, e profilo e
  // sotto-pagine sono la stessa pagina montata una volta. Si segna quindi lo
  // scorrimento mentre si è sul profilo, e lo si rimette al ritorno prima del
  // primo fotogramma (layout effect: niente lampo in cima).
  // ⚠️ Si segna con un ascoltatore e non all'uscita: quando la sotto-pagina è
  // già nel DOM, la pagina è più corta e lo scorrimento è già stato schiacciato.
  const scorrimentoProfilo = useRef(0)
  useEffect(() => {
    if (!profiloAtleta || sezione) return undefined
    const segna = () => { scorrimentoProfilo.current = window.scrollY }
    window.addEventListener('scroll', segna, { passive: true })
    return () => window.removeEventListener('scroll', segna)
  }, [profiloAtleta, sezione])
  useLayoutEffect(() => {
    if (profiloAtleta && !sezione && versoProfilo === 'indietro') window.scrollTo(0, scorrimentoProfilo.current)
  }, [profiloAtleta, sezione, versoProfilo])
  // «App e dispositivi connessi», /profile/dispositivi (03/12/2026): Garmin e
  // Apple Watch, con la stessa logica di Impostazioni (src/useDispositivi.jsx).
  // Il ritorno da Garmin arriva qui (Impostazioni lo gira per l'atleta).
  const suDispositivi = profiloAtleta && sezione === 'dispositivi'
  const dispositivi = useDispositivi({
    user, role, attivo: suDispositivi, percorso: '/profile/dispositivi',
    riceviEsito: suDispositivi, setAlertInfo, setConfirmInfo,
  })
  const [nomeCoach, setNomeCoach] = useState(() => (profiloAtleta ? coachSalvato(user?.id) : null))
  useEffect(() => {
    if (!profiloAtleta || !user?.id) return undefined
    let vivo = true
    leggiMioCoach(supabase, user.id).then(r => { if (vivo) setNomeCoach(r.nome || null) })
    return () => { vivo = false }
  }, [profiloAtleta, user?.id])

  // Vista coach (spec §2): le scarpe dell'atleta che guarda, SOLO lettura. Non
  // passa dall'hook del completamento (che scrive): una lettura pigra, con
  // scarpeDb fuori dal chunk d'ingresso. Tabelle assenti o errore → niente riga.
  const [scarpeAtleta, setScarpeAtleta] = useState(null)
  const guardaScarpe = eStaff(role) && !isOwnProfile && !esempio
  // Medaglie: l'atleta sulle sue, il coach (solo lettura) su quelle dell'atleta. `null` = spente o non si sa.
  const medaglie = useMedaglie(profiloAtleta || guardaScarpe ? id : null)
  useEffect(() => {
    if (!guardaScarpe || !id) return undefined
    let vivo = true
    import('../lib/scarpeDb')
      .then(m => m.leggiScarpeAtleta(id))
      .then(r => { if (vivo) setScarpeAtleta(r?.disponibile ? r.scarpe : null) })
      .catch(e => { console.warn('Scarpe non caricate:', e); if (vivo) setScarpeAtleta(null) })
    return () => { vivo = false; setScarpeAtleta(null) }
  }, [guardaScarpe, id])

  // Team (06/11/2026): i team del coach in cui l'atleta è dentro o invitato,
  // con l'interruttore acceso. Lettura pigra, teamDb fuori dal chunk d'ingresso.
  const teamAcceso = useFunzione('team')
  // «Prepara workout con IA» (09/12/2026): solo con l'interruttore acceso. Si
  // accende dopo il deploy di `ai-workout` col modo `piu` (prepara-workout.md).
  const preparaAcceso = useFunzione('prepara_workout') === true
  // PUSHFIT CHALLENGE (14/12/2026): la riga del profilo, solo con l'interruttore acceso.
  const challengeAccesa = useFunzione('challenge') === true
  const [teamAtleta, setTeamAtleta] = useState(null)
  const [giroTeam, setGiroTeam] = useState(0)
  useEffect(() => {
    if (!guardaScarpe || !teamAcceso || !id) return undefined
    let vivo = true
    import('../lib/teamDb')
      .then(m => m.leggiTeamAtleta(id))
      .then(r => { if (vivo) setTeamAtleta(r?.disponibile ? r.team : null) })
      .catch(e => { console.warn('Team non caricati:', e); if (vivo) setTeamAtleta(null) })
    return () => { vivo = false }
  }, [guardaScarpe, teamAcceso, id, giroTeam])
  // Cambiando atleta (o ruolo, o interruttore) la riga di prima non resta a schermo.
  useEffect(() => () => setTeamAtleta(null), [guardaScarpe, teamAcceso, id])

  // Gruppi di atleti (16/11/2026): i gruppi del coach, per la riga «Gruppi:» e
  // il foglio «Team e gruppi». `null` = tabella assente (o lettura fallita):
  // niente riga e niente sezione, senza alert. Nessun interruttore: c'è appena
  // c'è la tabella (docs/memoria/atleti.md).
  const [gruppiCoach, setGruppiCoach] = useState(null)
  const [foglioTeamGruppi, setFoglioTeamGruppi] = useState(false)
  const caricaGruppi = useCallback(() => import('../lib/gruppiAtletiDb')
    .then(m => m.elencoGruppi())
    .then(r => setGruppiCoach(r?.disponibile ? r.gruppi : null))
    .catch(e => { console.warn('Gruppi non caricati:', e); setGruppiCoach(null) }), [])
  useEffect(() => {
    if (guardaScarpe) caricaGruppi()
  }, [guardaScarpe, caricaGruppi])
  // Il foglio c'è se c'è almeno una delle due cose: i gruppi (tabella) o i team
  // (interruttore acceso E tabelle presenti, cioè `teamAtleta` non null).
  const conTeamGruppi = guardaScarpe && (gruppiCoach !== null || teamAtleta !== null)


  // Gli estratti delle note (src/lib/noteEstratte.js) e lo stato dell'analisi:
  // 'caricamento' | 'assente' | 'pronto' | 'in_analisi' | 'sospesa' | 'errore'.
  // 'assente' = la tabella non esiste ancora: la sezione non si mostra affatto.
  // Di chi è l'atleta (solo admin). `staffCoach` null = non si legge (database
  // non ancora aggiornato, o non sei admin): la riga allora non compare.
  const [staffCoach, setStaffCoach] = useState(null)
  const [coachDi, setCoachDi] = useState([])
  const [foglioCoachAperto, setFoglioCoachAperto] = useState(false)
  const [estrattiNote, setEstrattiNote] = useState([])
  const [statoNote, setStatoNote] = useState('caricamento')

  // 🔴 Niente `navigate` fra le dipendenze (03/12/2026): con `BrowserRouter` la
  // funzione cambia a OGNI cambio d'indirizzo, e il profilo e le sue sotto-pagine
  // (/profile, /profile/dispositivi…) sono questa stessa pagina. Con `navigate`
  // qui, ogni tocco su una riga ricaricava l'atleta da capo: «Caricamento
  // scheda atleta...» per un attimo, cioè il flicker segnalato dal committente.
  useEffect(() => {
    if (role === 'athlete' && !isOwnProfile) {
      navigate('/')
      return
    }
    fetchAthleteData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, role, isOwnProfile])

  // «Dalle note»: prima si legge quello che c'è (si disegna subito), poi, solo
  // se qualche nota aspetta, si chiede a `estrai-note` di analizzarla e si
  // rilegge. Una volta per apertura della scheda: le note si scrivono alla
  // chiusura di un allenamento, non mentre il coach guarda.
  // ⚠️ Mai per l'atleta: la pagina è anche `/profile`.
  useEffect(() => {
    if (role === 'athlete' || loading) return
    // Marco: niente note da analizzare; 'caricamento' tiene nascosta la sezione.
    if (esempio) return
    let annullato = false
    ;(async () => {
      const letti = await leggiEstratti(id)
      if (annullato) return
      if (letti.assente) { setStatoNote('assente'); return }
      if (letti.errore) { setStatoNote('errore'); return }
      setEstrattiNote(letti.dati)
      if (!copertura(workouts, letti.dati).inAttesa) { setStatoNote('pronto'); return }
      // Registrazione aperta (spec §8): con l'IA non abilitata non si chiama.
      if (await iaAbilitataOra(user, role) === false) { setStatoNote('non_abilitata'); return }
      if (annullato) return
      setStatoNote('in_analisi')
      const esito = await estraiMancanti(id)
      if (annullato) return
      const riletti = await leggiEstratti(id)
      if (annullato) return
      if (!riletti.errore) setEstrattiNote(riletti.dati)
      setStatoNote(esito.nonAbilitata ? 'non_abilitata' : esito.sospesa ? 'sospesa' : 'pronto')
    })()
    return () => { annullato = true }
    // `workouts` resta fuori di proposito: completare o togliere un workout
    // dalla scheda non deve far ripartire l'IA. Lo fa la prossima apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, role, loading])

  async function fetchAthleteData(silent = false) {
    if (!silent) setLoading(true)

    // Marco: dati locali, prima di qualunque lettura. Mai una chiamata col suo id.
    if (esempio) {
      const m = await import('../lib/atletaEsempio')
      setAthlete(m.atletaEsempio())
      setWorkouts(m.assegnazioniEsempio(new Date(), user?.id)
        .map(a => ({ ...a, voice_note_url: null }))
        .sort((x, y) => y.completed_date.localeCompare(x.completed_date)))
      setPrs([])
      if (!silent) setLoading(false)
      return
    }

    const [
      { data: athleteData, error: athleteError },
      { data: workoutHistory, error: historyError },
      { data: prsData, error: prsError }
    ] = await Promise.all([
      supabase.from('athletes').select('*').eq('id', id).single(),
      // Il proprio profilo dell'atleta non legge le lezioni del centro (piano 3):
      // stanno nello Storico e nel centro, aperte sulla loro riga con `?lezione=`.
      // Lo staff che guarda le vede (come segnaposto), come prima.
      (profiloAtleta
        ? supabase.from('athlete_workouts').select(`id, completed_date, notes, voice_note_url, status, workouts (id, title, sections)`).eq('athlete_id', id).is('lezione_id', null)
        // `coach_notes`: «Duplica settimana» copia anche la descrizione di un workout libero.
        : supabase.from('athlete_workouts').select(`id, completed_date, notes, voice_note_url, status, lezione_id, workouts (id, title, sections, coach_notes)`).eq('athlete_id', id)
      ).order('completed_date', { ascending: false }),
      supabase.from('personal_records').select('*').eq('athlete_id', id).order('date', { ascending: false })
    ])

    if (athleteError) {
      console.error("Errore nel caricare l'atleta:", athleteError)
      if (!silent) setLoading(false)
      return
    }
    setAthlete(athleteData)

    if (historyError) console.error("Errore nel caricare lo storico workout:", historyError)
    else {
      setWorkouts((workoutHistory || []).map(w => ({
        ...w,
        voice_note_url: isVoiceNoteValid(w.voice_note_url) ? w.voice_note_url : null
      })))
    }

    if (prsError && prsError.code !== '42P01' && prsError.code !== 'PGRST205') console.error("Errore PR:", prsError)
    else setPrs(prsData || [])

    if (!silent) setLoading(false)
  }

  // I numeri dell'eroe: aderenza, carico, volume, sforzo — tutti sulla stessa
  // finestra, che è l'unica ragione per cui si possono leggere insieme.
  // Valore DERIVATO, non stato: qui c'era un useEffect con setWeeklyStats e,
  // dentro, una TERZA copia del calcolo della durata, con il difetto delle
  // distanze (BACKLOG #30) — 400m contati come 400 minuti.
  const andamento = useMemo(() => andamentoAtleta(workouts), [workouts])

  const caricaCoach = useCallback(async () => {
    try {
      const [st, co] = await Promise.all([
        supabase.rpc('elenco_staff'),
        supabase.from('coach_atleti').select('coach_id').eq('athlete_id', id),
      ])
      if (st.error || !Array.isArray(st.data) || co.error) throw st.error || co.error || new Error('elenco_staff vuoto')
      setStaffCoach(st.data)
      setCoachDi((co.data || []).map(r => r.coach_id))
    } catch (e) {
      console.error('Coach dell\'atleta non letti:', e)
      setStaffCoach(null)
    }
  }, [id])

  useEffect(() => {
    if (!eAdmin(role) || isOwnProfile || esempio) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- legge il database e poi imposta lo stato
    caricaCoach()
  }, [role, isOwnProfile, esempio, caricaCoach])

  // Garmin: lo vede solo lo staff (l'atleta ha la sua riga in Impostazioni).
  // `null` = non collegato, o la funzione SQL non c'è ancora: nessuna scritta.
  // Lo stato porta con sé l'id dell'atleta a cui appartiene: cambiando atleta
  // quello vecchio non corrisponde più e non si mostra, senza azzerarlo a mano.
  const [garminLetto, setGarminLetto] = useState(null)
  useEffect(() => {
    if (role === 'athlete' || !id || esempio) return
    let vivo = true
    leggiStatoGarmin(supabase, id)
      .then(r => { if (vivo) setGarminLetto(r.disponibile && r.stato ? { ...r, id } : null) })
      .catch(() => { if (vivo) setGarminLetto(null) })
    return () => { vivo = false }
  }, [role, id, esempio])
  const garmin = garminLetto?.id === id ? garminLetto : null

  const sceltaCoach = async (nuovo) => {
    if (esempio) return
    setFoglioCoachAperto(false)
    const { error } = await assegnaAtleta(supabase, id, nuovo.user_id, coachDi[0])
    if (error) setAlertInfo({ title: 'Coach non cambiato', message: typeof error === 'string' ? error : (error.message || String(error)), type: 'error' })
    caricaCoach()
  }

  const uploadVoiceNote = async (athleteWorkoutId, audioBlob, ext) => {
    if (esempio) return
    const fileName = `voice_${athleteWorkoutId}_${Date.now()}.${ext}`
    const { error: uploadError } = await supabase.storage.from('voice-notes').upload(fileName, audioBlob, { contentType: audioBlob.type })
    if (uploadError) return setAlertInfo({ title: 'Errore', message: 'Caricamento fallito: ' + uploadError.message, type: 'error' })
    const { data: urlData } = supabase.storage.from('voice-notes').getPublicUrl(fileName)
    const { error } = await supabase.from('athlete_workouts').update({ voice_note_url: urlData.publicUrl }).eq('id', athleteWorkoutId)
    if (!error) {
      setWorkouts(workouts.map(w => w.id === athleteWorkoutId ? { ...w, voice_note_url: urlData.publicUrl } : w))
      if (eStaff(role)) {
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'voice_note', record_id: athleteWorkoutId }
        }).catch(console.error)
      }
    } else setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
  }

  const deleteVoiceNote = async (athleteWorkoutId) => {
    if (esempio) return
    setConfirmInfo({
      title: "Eliminare la nota vocale?",
      message: "La nota sparisce subito dall'app. Per sicurezza resta salvata ancora 24 ore, poi viene eliminata per sempre.",
      confirmLabel: "Elimina nota",
      onConfirm: async () => {
        setConfirmInfo(null)
        const workout = workouts.find(w => w.id === athleteWorkoutId)
        if (workout?.voice_note_url) {
          const deletedUrl = workout.voice_note_url + '#deleted=' + Date.now()
          const { error } = await supabase.from('athlete_workouts').update({ voice_note_url: deletedUrl }).eq('id', athleteWorkoutId)
          if (error) {
            setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
          } else {
            setWorkouts(workouts.map(w => w.id === athleteWorkoutId ? { ...w, voice_note_url: null } : w))
          }
        }
      }
    })
  }

  // `notaScritta`: il testo che l'atleta ha appena scritto nella card e non è
  // ancora salvato (arriva da updateWorkoutNote). Senza, la modale RPE parte
  // dalla nota già salvata.
  const toggleWorkoutStatus = async (id, currentStatus, scheduledDateStr, notaScritta) => {
    if (esempio) return
    const w = workouts.find(wo => wo.id === id)
    const notaIniziale = (parsed) => notaScritta ?? parsed.text

    if (currentStatus === 'completed') {
      const { error } = await supabase.from('athlete_workouts').update({ status: 'pending' }).eq('id', id)
      if (!error) {
        setWorkouts(prev => prev.map(wk => wk.id === id ? { ...wk, status: 'pending' } : wk))
        // Non conta più nei km della scarpa (non blocca, non rilancia).
        scarpaCompletamento.annulla(id)
      }
      return
    }

    const scheduledDate = startOfDay(parseISO(scheduledDateStr))
    const today = startOfDay(new Date())
    if (isBefore(today, scheduledDate)) {
      setConfirmInfo({
        title: 'Segnarlo come fatto oggi?',
        message: `È programmato per ${format(scheduledDate, 'EEEE d MMMM', { locale: it })}. Se lo segni ora, risulterà fatto oggi.`,
        confirmLabel: 'Segna come fatto',
        onConfirm: () => { 
          setConfirmInfo(null);
          setWorkoutToComplete(w);
          const parsed = parseNotesAndRpe(w.notes);
          setRpeNotes(notaIniziale(parsed));
          setRpeScore(parsed.rpe);
          setShowRpeModal(true);
        }
      })
      return
    }

    setWorkoutToComplete(w);
    const parsed = parseNotesAndRpe(w.notes);
    setRpeNotes(notaIniziale(parsed));
    setRpeScore(parsed.rpe);
    setShowRpeModal(true);
  }

  const handleRpeSubmitAthleteDetail = async () => {
    if (esempio) return
    setSavingRpe(true)
    const newStatus = 'completed'
    const finalNote = formatNotesWithRpe(rpeScore, rpeNotes, gradimentoDi(workoutToComplete.notes))

    const { error } = await supabase
      .from('athlete_workouts')
      .update({ status: newStatus, notes: finalNote })
      .eq('id', workoutToComplete.id)
    
    setSavingRpe(false)

    if (!error) {
      // Dal profilo/scheda atleta non si registra la nota vocale: `con_nota_vocale` è no.
      traccia('workout_completato', {
        categoria: categoriaPerStatistiche(workoutToComplete.workouts?.sections),
        con_rpe: Number.isFinite(parseInt(rpeScore, 10)),
        con_nota_vocale: false,
      })
      setWorkouts(prev => prev.map(w => w.id === workoutToComplete.id ? { ...w, status: newStatus, notes: finalNote } : w))
      setShowRpeModal(false)
      vibraSuccesso()
      // La scarpa scelta nel foglio (spec §5): dopo il completamento riuscito,
      // e un suo errore non lo annulla. Fuori dal profilo proprio non fa niente.
      scarpaCompletamento.registra(workoutToComplete.id, workoutToComplete.workouts?.sections)

      // ⚠️ Solo l'atleta, e questa pagina è anche `/profile`: il coach che
      // spunta un allenamento dalla scheda di qualcun altro non ha niente da
      // festeggiare, e il recap gli mostrerebbe uno storico che non è suo.
      if (role === 'athlete') {
        setRecapAw({ ...workoutToComplete, status: newStatus, notes: finalNote })
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'coach_notification', action: 'completed', athleteName: `${athlete.name} ${athlete.surname}`, workoutTitle: workoutToComplete.workouts?.title || 'Workout', route: `/workout/${workoutToComplete.workouts?.id || workoutToComplete.id}?athlete_id=${athlete.id}` }
        }).catch(console.error)
      }
      setWorkoutToComplete(null)
    } else {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    }
  }

  // Lo stato di pausa, letto dalla nota per l'atleta (src/lib/pausa.js).
  // `athlete` è null durante il caricamento: parseNotePausa regge il null.
  const pausaAtleta = parseNotePausa(athlete?.notes)

  /**
   * Mette o toglie la pausa a questo atleta.
   *
   * La pausa lo toglie dagli allarmi della Home coach senza toglierlo dalla
   * rubrica: è la richiesta del committente («mi hanno detto che vogliono
   * essere messi in pausa, ma voglio continuare a tenerli nella lista»).
   *
   * ⚠️ Si CHIEDE conferma solo per mettere in pausa, non per toglierla. Non è
   * simmetria mancata: mettere in pausa spegne un allarme, e uno spegnimento
   * per errore non si nota — è il difetto che il 26/08 ha reso il
   * "completa/scompleta" un gesto confermato invece che un tap silenzioso.
   * Toglierla riaccende, e un allarme di troppo si vede da solo.
   */
  // `avviso: false` quando arriva da «Annulla»: niente secondo avviso.
  const impostaPausa = async (attiva, { avviso = true } = {}) => {
    if (esempio) return
    // `componiNota` conserva il [TEST] dell'atleta del centro demo (src/lib/pausa.js).
    const { testo, test } = parseNotePausa(athlete.notes)
    const nuoveNote = componiNota({ test, inPausa: attiva, dal: attiva ? format(new Date(), 'yyyy-MM-dd') : null, testo })
    const precedenti = athlete.notes
    setAthlete(prev => ({ ...prev, notes: nuoveNote }))   // ottimistico, come toggleStatus
    const { error } = await supabase.from('athletes').update({ notes: nuoveNote }).eq('id', id)
    if (error) {
      setAthlete(prev => ({ ...prev, notes: precedenti }))
      return setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    }
    // Un avviso breve con «Annulla» al posto del secondo dialogo da chiudere a
    // mano (review UX del 20/12/2026): la conferma prima della pausa resta.
    if (avviso) {
      mostraAvviso({
        testo: attiva ? `${athlete.name} è in pausa: non comparirà fra chi richiede attenzione in Home`
          : `${athlete.name} torna fra gli atleti che la Home tiene d'occhio`,
        onAnnulla: () => impostaPausa(!attiva, { avviso: false }),
      })
    }
  }

  const chiediPausa = () => {
    if (pausaAtleta.inPausa) return impostaPausa(false)
    setConfirmInfo({
      title: `Mettere in pausa ${athlete.name}?`,
      confirmLabel: 'Metti in pausa',
      message: `${athlete.name} ${athlete.surname} resta fra i tuoi atleti e mantiene tutto lo storico, ma smetterà di comparire fra quelli che richiedono attenzione in Home. Puoi riattivarlo quando vuoi da qui.`,
      onConfirm: () => impostaPausa(true),
    })
  }

  const updateWorkoutNote = async (workoutId, notes, workoutTitle) => {
    if (esempio) return
    // Stessa regola di salvaNoteAtleta in WorkoutDetail (§9-undequinquagies):
    // su un allenamento non completato la nota dell'atleta non si salva da
    // sola. Il sì passa dal completamento di sempre con la nota già dentro,
    // il «No» non scrive niente e la card tiene il testo.
    const w = workouts.find(wo => wo.id === workoutId)
    if (role === 'athlete' && w && w.status !== 'completed') {
      setConfirmInfo({
        title: "Hai completato l'allenamento?",
        message: "La nota si salva quando segni l'allenamento come fatto.",
        confirmLabel: "Sì, l'ho fatto",
        cancelLabel: 'No',
        // ⚠️ Al giro dopo: CustomConfirm chiama onClose subito dopo
        // onConfirm, e chiuderebbe l'avviso «data futura» appena aperto.
        onConfirm: () => setTimeout(() => toggleWorkoutStatus(w.id, w.status, w.completed_date, parseNotesAndRpe(notes).text), 0),
      })
      return
    }

    const { error } = await supabase
      .from('athlete_workouts')
      .update({ notes })
      .eq('id', workoutId)
    
    if (!error) {
      setWorkouts(workouts.map(w => w.id === workoutId ? { ...w, notes } : w))
        if (role === 'athlete') {
          supabase.functions.invoke('send-reminders', {
            body: { mode: 'coach_notification', action: 'note', athleteName: `${athlete.name} ${athlete.surname}`, workoutTitle: workoutTitle || 'Workout', noteText: notes, route: `/workout/${workoutId}?athlete_id=${id}` }
          }).catch(console.error)
        }
    } else {
      setAlertInfo({ title: 'Errore', message: "Errore durante il salvataggio della nota: " + error.message, type: 'error' })
    }
  }

  const openEditAutonomous = (aw) => {
    setAutonomousForm({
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

  const handleSaveAutonomous = async () => {
    if (esempio) return
    setSavingAutonomous(true)
    const titoloFinale = titoloOppureGenerato(
      autonomousForm.title,
      autonomousForm.date,
      await titoliDelGiorno(supabase, autonomousForm.date)
    )
    try {
      let workoutCreato = null
      if (autonomousForm.id) {
        const { error: wError } = await supabase.from('workouts').update({
          title: titoloFinale, date: autonomousForm.date,
          // La durata segnata dall'atleta (src/lib/durataLibera.js).
          ...(sezioniDaSalvare(autonomousForm.sezioni, autonomousForm.durataMin) && { sections: sezioniDaSalvare(autonomousForm.sezioni, autonomousForm.durataMin) }),
        }).eq('id', autonomousForm.id)
        if (wError) throw wError

        const { error: awError } = await supabase.from('athlete_workouts').update({ completed_date: autonomousForm.date, notes: autonomousForm.notes }).eq('id', autonomousForm.awId)
        if (awError) throw awError
      } else {
        // Dichiarato fuori dal blocco: la notifica al coach più sotto lo usa, e
        // con const dentro l'else finiva fuori scope → ReferenceError.
        const { data: nuovoWorkout, error: wError } = await supabase.from('workouts').insert({
          title: titoloFinale,
          date: autonomousForm.date,
          sections: conDurata(null, autonomousForm.durataMin)
        }).select().single()
        if (wError) throw wError
        workoutCreato = nuovoWorkout

        const { error: awError } = await supabase.from('athlete_workouts').insert({ athlete_id: id, workout_id: workoutCreato.id, completed_date: autonomousForm.date, status: 'completed', notes: autonomousForm.notes })
        if (awError) throw awError
      }
      
      if (role === 'athlete' && !autonomousForm.id) {
         supabase.functions.invoke('send-reminders', {
           body: { mode: 'coach_notification', action: 'custom_workout', athleteName: `${athlete.name} ${athlete.surname}`, workoutTitle: titoloFinale, route: `/workout/${workoutCreato.id}?athlete_id=${id}` }
         }).catch(console.error)
      }
      setAutonomousModalOpen(false)
      setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
      fetchAthleteData(true)
    } catch (err) {
      setAlertInfo({ title: 'Errore', message: err.message, type: 'error' })
    }
    setSavingAutonomous(false)
  }

  const requestRemoveWorkout = (athleteWorkoutId) => {
    setWorkoutToRemove(athleteWorkoutId)
  }

  const confirmRemoveWorkout = async () => {
    if (esempio) return
    if (!workoutToRemove) return
    
    const { error } = await supabase
      .from('athlete_workouts')
      .delete()
      .eq('id', workoutToRemove)
      
    if (!error) {
      setWorkouts(workouts.filter(w => w.id !== workoutToRemove))
    } else {
      setAlertInfo({ title: 'Errore', message: "Errore durante la rimozione: " + error.message, type: 'error' })
    }
    setWorkoutToRemove(null)
  }

  const handleExportData = async () => {
    if (esempio) return
    // Le risposte di «Come stai oggi» dell'atleta, se la tabella c'è.
    // Una lettura fallita non ferma l'esportazione: il resto del profilo vale.
    let comeStai = []
    try { comeStai = (await leggiTutta('come_stai', q => q.eq('athlete_id', athlete.id))).righe } catch (err) { console.error(err) }
    const exportData = {
      athlete: athlete,
      workouts: workouts,
      come_stai: comeStai,
    }
    const fileName = `Backup_${athlete.name}_${athlete.surname}.json`
    const dataStr = JSON.stringify(exportData, null, 2)
    if (Capacitor.isNativePlatform()) {
      try {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: dataStr,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        })
        await Share.share({ title: `Backup ${athlete.name}`, files: [result.uri] })
      } catch (err) {
        setAlertInfo({ title: 'Errore', message: "Errore esportazione: " + err.message, type: 'error' })
      }
    } else {
      const blob = new Blob([dataStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const linkElement = document.createElement('a')
      linkElement.setAttribute('href', url)
      linkElement.setAttribute('download', fileName)
      linkElement.click()
      URL.revokeObjectURL(url)
    }
  }

  const handleDeletePr = async (prId) => {
    if (esempio) return
    const { error } = await supabase.from('personal_records').delete().eq('id', prId)
    if (!error) {
      setPrs(prs.filter(p => p.id !== prId))
      setAlertInfo({ title: 'Eliminato', message: 'Record personale rimosso.', type: 'success' })
    } else {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    }
  }

  // Quattro scorrimenti della stessa lista a ogni render. Devono stare QUI, sopra
  // i return anticipati: useMemo dopo un return condizionale violerebbe le Rules
  // of Hooks, ed è il motivo per cui non erano memoizzate.
  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const { todayWorkoutsList, upcomingWorkoutsList, pastWorkoutsList, upcomingEvents } = useMemo(() => ({
    todayWorkoutsList: workouts.filter(w => w.completed_date === todayStr),
    upcomingWorkoutsList: workouts.filter(w => w.completed_date > todayStr && w.workouts?.sections?.category !== 'Event').reverse(),
    pastWorkoutsList: workouts.filter(w => w.completed_date < todayStr),
    upcomingEvents: workouts.filter(w => w.workouts?.sections?.category === 'Event' && w.completed_date >= todayStr)
      .sort((a, b) => a.completed_date.localeCompare(b.completed_date)),
  }), [workouts, todayStr])

  // Le sotto-pagine sono solo dell'atleta; una sconosciuta o uno staff tornano a /profile.
  if (sezione && (role !== 'athlete' || !SEZIONI_PROFILO[sezione])) return <Navigate to="/profile" replace />
  // La forma della scheda, non una scritta (review UX del 20/12/2026): la
  // testata compatta del coach sul telefono, la foto negli altri casi.
  if (loading || (id && !recuperoLetto)) return <ScheletroScheda desktop={desktop} compatta={!desktop && !isOwnProfile && role !== 'athlete'} onIndietro={role !== 'athlete' && !isOwnProfile} />
  if (!athlete) return <div className="p-6 text-red-400">Atleta non trovato.</div>

  const nextEvent = upcomingEvents[0]
  let countdownDays = null
  if (nextEvent) {
    countdownDays = differenceInDays(parseISO(nextEvent.completed_date), startOfDay(new Date()))
  }


  // L'anagrafica erano quattro celle da 22px — mezzo schermo per dati che si
  // inseriscono una volta e non si consultano. I campi vuoti spariscono invece
  // di stampare «N/A»: una cella che dice «non lo so» occupa lo stesso spazio
  // di una che dice qualcosa.
  const anagrafica = [
    athlete.birth_date && `${calculateAge(athlete.birth_date)} anni`,
    athlete.height && `${athlete.height} cm`,
    athlete.weight && `${athlete.weight} kg`,
    `${workouts.length} workout`,
    // Come la pausa: «d MMM», l'anno solo se non è questo.
    role !== 'athlete' && garmin && (garmin.stato === 'da_ricollegare' ? 'Garmin da ricollegare' : (() => {
      const d = garmin.dal ? parseISO(garmin.dal) : null
      return d && isValid(d)
        ? `Garmin dal ${format(d, d.getFullYear() === new Date().getFullYear() ? 'd MMM' : 'd MMM yyyy', { locale: it })}`
        : 'Garmin collegato'
    })()),
  ].filter(Boolean).join(' · ')

  // Lo scarto del volume si dice in MINUTI e non in percentuale: «+50 min» si
  // confronta con la propria settimana, «+24%» va prima ritradotto in minuti.
  const delta = andamento.volume.delta
  const testoDelta = delta === 0 ? 'come la settimana prima'
    : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} sulla sett. prima`
  const coloreDelta = delta === 0 ? 'text-muted' : delta > 0 ? 'text-green-500' : 'text-orange-400'

  // I tre bottoni che stavano in testata. Il nome dell'atleta è nell'etichetta
  // perché «Metti in pausa» da solo non dice chi si sta fermando, e questa è
  // l'unica azione della pagina che si nota solo quando è sbagliata.
  const vociMenu = [
    // In cima perché è la voce che si usa ogni settimana, mentre le altre tre
    // si usano una volta. ⚠️ Solo per il coach: /profile è questa stessa
    // pagina, e il report è materiale suo (CLAUDE.md §9-vicies-bis).
    role !== 'athlete' && {
      etichetta: 'Report settimanale', icona: ChartNoAxesColumn,
      onClick: () => navigate(`/report/${id}`),
    },
    // «Duplica settimana con IA» (07/12/2026): prima stava nel vecchio calendario
    // apribile, tolto; ora parte dalla settimana in corso. Stessa condizione del foglio.
    eStaff(role) && !isOwnProfile && !esempio && {
      etichetta: iaAbilitata === false ? 'Duplica settimana con IA · non ancora attiva' : 'Duplica settimana con IA', icona: iaIcona,
      onClick: () => setDuplica({ lunedi: startOfWeek(new Date(), { weekStartsOn: 1 }) }),
    },
    // «Prepara workout con IA» (08/12/2026): dalla frase del coach ai workout. Stessa
    // condizione, più l'interruttore.
    preparaAcceso && eStaff(role) && !isOwnProfile && !esempio && {
      etichetta: iaAbilitata === false ? 'Prepara workout con IA · non ancora attiva' : 'Prepara workout con IA', icona: iaIcona,
      onClick: () => setPrepara({ frase: '' }),
    },
    !esempio && { etichetta: 'Modifica scheda', icona: Edit, onClick: () => setShowEditModal(true) },
    conTeamGruppi && { etichetta: 'Team e gruppi', icona: Layers, onClick: () => setFoglioTeamGruppi(true) },
    role !== 'athlete' && !esempio && { etichetta: 'Esporta dati', icona: Download, onClick: handleExportData },
    role !== 'athlete' && !esempio && {
      etichetta: pausaAtleta.inPausa ? `Riattiva ${athlete.name}` : `Metti ${athlete.name} in pausa`,
      icona: pausaAtleta.inPausa ? PlayCircle : PauseCircle,
      onClick: chiediPausa,
    },
  ]

  // I pezzi della scheda, scritti una volta: il telefono li impila, il
  // desktop li mette su due colonne. L'ordine sul telefono è quello di sempre.
  // Sul desktop i bottoni della scheda stanno sulla foto, in basso a destra:
  // vetro i secondari, giallo pieno l'unico primario (Assegna).
  const VETRO_FOTO = 'inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/[.12] backdrop-blur-md border border-white/[.14] text-white text-sm font-bold hover:bg-white/[.2] transition'
  const azioniDesktop = desktop && !isOwnProfile ? (
    <div className="flex items-center gap-2.5">
      {conTeamGruppi && (
        <button type="button" onClick={() => setFoglioTeamGruppi(true)} className={VETRO_FOTO}>
          <Layers size={17} aria-hidden="true" />Team e gruppi
        </button>
      )}
      {!esempio && <button type="button" onClick={() => setIaAperta(true)} className={`${VETRO_FOTO} !border-ia/40`}>
        {iaAbilitata === false ? <Lock size={17} className="text-ia" aria-hidden="true" /> : <Sparkles size={17} className="text-ia" aria-hidden="true" />}{iaAbilitata === false ? 'IA non ancora attiva' : "Chiedi all'IA"}
      </button>}
      <button type="button" onClick={() => setAssignModalOpen(true)}
        className="inline-flex items-center gap-2 h-11 px-[18px] rounded-xl bg-brand text-black text-sm font-extrabold hover:brightness-110 shadow-lg shadow-brand/20">
        <Dumbbell size={17} aria-hidden="true" />Assegna
      </button>
    </div>
  ) : null
  const socialAtleta = esempio ? null : <>
          <IconaSocial
            etichetta={athlete.instagram_url ? 'Apri Instagram' : 'Aggiungi il profilo Instagram'}
            icona={InstagramIcon} colore={athlete.instagram_url ? '#e1306c' : null}
            href={athlete.instagram_url
              ? (athlete.instagram_url.startsWith('http') ? athlete.instagram_url : `https://instagram.com/${athlete.instagram_url.replace(/^@/, '')}`)
              : null}
            onClick={() => setSocialModalType('instagram')} />
          <IconaSocial
            etichetta={athlete.strava_url ? 'Apri Strava' : 'Aggiungi il profilo Strava'}
            icona={Activity} colore={athlete.strava_url ? '#fc4c02' : null}
            href={athlete.strava_url || null}
            onClick={() => setSocialModalType('strava')} />
        </>
  const pausa_ = pausaAtleta.inPausa && role !== 'athlete' ? (
          <PillolaPausa dal={pausaAtleta.dal
            ? format(parseISO(pausaAtleta.dal), parseISO(pausaAtleta.dal).getFullYear() === new Date().getFullYear() ? 'd MMM' : 'd MMM yyyy', { locale: it })
            : null} />
        ) : null
  // L'atleta test del centro demo: lo vede solo lo staff (l'atleta finto non lo sa).
  const test_ = pausaAtleta.test && role !== 'athlete' ? <PillolaTest /> : null
  const pillolaPausa = pausa_ && test_ ? <div className="flex flex-wrap gap-1.5">{test_}{pausa_}</div> : (test_ || pausa_)
  // Solo admin (14/12/2026): chi segue questo atleta, scritto anche in testa
  // alla scheda e non solo nella riga «Coach» in fondo. `null` = non admin o
  // elenco non letto: niente riga.
  const coachPerAdmin = eAdmin(role) && !isOwnProfile && staffCoach
    ? (coachDi.length === 0 ? 'nessuno' : coachDi.map(c => {
      const m = staffCoach.find(x => x.user_id === c)
      return m ? (m.nome || m.email) : 'sconosciuto'
    }).join(', '))
    : null
  const pCoachTesta = coachPerAdmin && (
    <button type="button" onClick={() => setFoglioCoachAperto(true)}
      className="self-start text-[14px] font-semibold text-gray-400 hover:text-white transition">
      {coachDi.length === 0 ? 'Nessun coach' : `Coach: ${coachPerAdmin}`}
    </button>
  )
  // Marco (tutorial del coach): cos'è, e le due cose che si fanno solo su di lui.
  const nascondiMarco = () => setConfirmInfo({
    title: "Nascondere l'atleta di esempio?",
    message: 'Marco sparisce dalla lista dei tuoi atleti. Non cancelli niente di tuo: esiste solo su questo dispositivo.',
    confirmLabel: 'Nascondi',
    onConfirm: async () => {
      const m = await import('../lib/atletaEsempio')
      m.nascondiEsempio(user?.id, true)
      navigate('/athletes')
    },
  })
  const pEsempio = esempio && (
    <CartaEsempio desktop={desktop} onGuarda={() => navigate('/athletes/esempio/come-atleta')} onNascondi={nascondiMarco} />
  )
  const pIdentita = (
    <>
      {/* 🔴 La pillola «In pausa» è nascosta all'atleta, e non è pudore: questa
          pagina è anche `/profile`. La pausa è uno stato interno della
          programmazione del coach, e dirla con una pillola arancione invece
          che parlandoci è il modo sbagliato (CLAUDE.md §9-decies). */}
      {/* La testata con la foto (25/11/2026, TestataAtleta): sul telefono da bordo a
          bordo, sotto la barra di stato — il margine negativo annulla il padding
          della pagina. Indietro e menu sono sulla foto; sul desktop anche i bottoni. */}
      <div className={desktop ? '' : '-mx-4 -mt-[calc(var(--margine-alto)+1rem)]'}>
      <TestataAtleta
        desktop={desktop}
        onIndietro={role !== 'athlete' && !isOwnProfile ? indietro : null}
        // Sul PC il menu esce sotto il tasto: gli serve il suo rettangolo.
        onMenu={(e) => setMenuAperto(desktop && e?.currentTarget ? e.currentTarget.getBoundingClientRect() : true)}
        onAggiungiFoto={esempio ? null : () => setShowEditModal(true)}
        azioni={azioniDesktop}
        foto={athlete.photo_url}
        nome={`${athlete.name} ${athlete.surname || ''}`.trim()}
        onErroreFoto={() => setAthlete({ ...athlete, photo_url: null })}
        anagrafica={anagrafica}
        social={socialAtleta}
        pillola={pillolaPausa}
      />
      </div>
      {/* ⚠️ È `pausaAtleta.testo`, mai `athlete.notes` grezzo: il marcatore
          `[PAUSA: …]` è uno stato, e mostrarlo qui lo farebbe leggere come
          testo scritto dal coach (CLAUDE.md §9-decies). */}
      {pCoachTesta}
      {pEsempio}
      {pausaAtleta.testo && <p className="text-sm text-muted whitespace-pre-wrap text-pretty">{pausaAtleta.testo}</p>}
    </>
  )
  // Il ridisegno (25/11/2026, docs/memoria/scheda-atleta.md «9-scheda-ridisegnata»):
  // i dati in una sezione sola — tre numeri grandi, il carico, la frase — e il
  // recupero dall'orologio subito sotto, dentro la stessa sezione.
  const pAndamento = (
    <CardAnalisi
      aderenza={andamento.aderenza}
      volume={{ minuti: andamento.volume.minuti, nota: testoDelta, notaColore: coloreDelta }}
      sforzo={{
        valore: andamento.sforzo.medio != null ? String(andamento.sforzo.medio).replace('.', ',') : '—',
        unita: andamento.sforzo.medio != null ? 'RPE' : null,
        distribuzione: andamento.sforzo.distribuzione,
        nota: andamento.sforzo.quanti > 0 ? `${andamento.sforzo.duri} su ${andamento.sforzo.quanti} da 7 in su` : 'nessun RPE dichiarato',
      }}
      settimane={andamento.settimane}
      delta={andamento.carico.delta}
      frase={andamento.frase.testo}
      dettaglio={andamento.frase.dettaglio} />
  )
  // Il telefono del coach (02/12/2026, spec 2026-12-02-scheda-atleta-e-profilo):
  // testata compatta al posto della foto grande, e i numeri a riquadri.
  const compatta = !desktop && !isOwnProfile && role !== 'athlete'
  const pTestataCompatta = (
    <>
      <TestataCompatta
        onIndietro={indietro}
        onMenu={() => setMenuAperto(true)}
        onAggiungiFoto={esempio ? null : () => setShowEditModal(true)}
        foto={athlete.photo_url}
        nome={`${athlete.name} ${athlete.surname || ''}`.trim()}
        onErroreFoto={() => setAthlete({ ...athlete, photo_url: null })}
        anagrafica={anagrafica}
        social={socialAtleta}
        pillola={pillolaPausa} />
      {pCoachTesta}
      {pEsempio}
      {pausaAtleta.testo && <p className="text-sm text-muted whitespace-pre-wrap text-pretty">{pausaAtleta.testo}</p>}
    </>
  )
  // Il report dell'atleta (/report/:id): solo il coach, mai sul proprio profilo.
  const vaiAlReport = role !== 'athlete' && !isOwnProfile ? () => navigate(`/report/${id}`) : null
  const pRiquadri = (
    <RiquadriAtleta
      aderenza={andamento.aderenza}
      volume={{ minuti: andamento.volume.minuti, nota: testoDelta, notaColore: coloreDelta }}
      sforzo={{
        valore: andamento.sforzo.medio != null ? String(andamento.sforzo.medio).replace('.', ',') : '—',
        unita: andamento.sforzo.medio != null ? 'RPE' : null,
        distribuzione: andamento.sforzo.distribuzione,
        nota: andamento.sforzo.quanti > 0 ? `${andamento.sforzo.duri} su ${andamento.sforzo.quanti} da 7 in su` : 'nessun RPE dichiarato',
      }}
      carico={{ delta: andamento.carico.delta, settimane: andamento.settimane }}
      obiettivo={nextEvent ? {
        titolo: separaCodice(nextEvent.workouts.title).nome || nextEvent.workouts.title,
        giorni: countdownDays,
        onClick: () => navigate(percorsoSeduta(nextEvent.workouts.id, { atletaId: id, awId: nextEvent.id })),
      } : null}
      // Con Garmin le risposte stanno già nella tessera del Recupero: qui sarebbero un doppione.
      comeStai={riepilogo?.comeStai ? null : comeStaiOggi}
      frase={andamento.frase.testo}
      dettaglio={andamento.frase.dettaglio}
      onReport={vaiAlReport} />
  )
  // La sezione «Recupero» sta subito sotto i dati, sempre (telefono e desktop).
  const pRecupero = riepilogo && (
    CardRecuperoPronta
      ? <CardRecuperoPronta riepilogo={riepilogo} proprio={isOwnProfile} />
      : <Suspense fallback={null}><CardRecupero riepilogo={riepilogo} proprio={isOwnProfile} /></Suspense>
  )
  const pDati = (
    <>
      <section className="flex flex-col gap-3" aria-label="Dati">
        <TitoloSezione titolo={isOwnProfile ? 'Come stai andando' : 'Come sta andando'} dettaglio={`${GIORNI_ADERENZA} giorni`} />
        {pAndamento}
        {vaiAlReport && <BottoneReport onClick={vaiAlReport} />}
      </section>
      {pRecupero}
    </>
  )
  const pNote = (
    <>
      {/* Cosa dicono le note, trasformate in dati: solo per il coach. */}
      {role !== 'athlete' && statoNote !== 'caricamento' && statoNote !== 'assente' && (
        <Suspense fallback={null}>
          <DalleNoteUI
            nome={athlete.name}
            workouts={workouts}
            estratti={estrattiNote}
            stato={statoNote}
            testoBloccata={TESTO_IA_BLOCCATA}
            onApriWorkout={(awId) => {
              const w = workouts.find(x => x.id === awId)
              if (w?.workouts?.id) navigate(percorsoSeduta(w.workouts.id, { atletaId: id, awId: w.id }))
            }} />
        </Suspense>
      )}
    </>
  )
  // La settimana in cima alla scheda del coach (02/12/2026, spec
  // 2026-12-02-scheda-atleta-e-profilo): ogni workout con il suo stato e le
  // azioni che prima stavano in «Oggi» — segna fatto, nota, sposta, elimina.
  // Le righe le disegna questa pagina (`rigaVoce`): SettimanaInVista sta nel
  // chunk della Home e non deve importare niente da qui.
  const oggiStr = format(new Date(), 'yyyy-MM-dd')
  const pSettimana = role !== 'athlete' && !isOwnProfile && (
    <SettimanaInVista vuoto="Riposo" massimo={Infinity}
      voci={(workouts || []).filter(w => w?.completed_date && w.workouts).map(w => ({
        id: w.id, data: w.completed_date, aw: w,
        titolo: separaCodice(w.workouts.title || '').nome || 'Allenamento',
        categoria: categoriaDi(w.workouts.sections),
      }))}
      rigaVoce={({ aw, titolo, categoria }) => (
          <ProssimoConNota key={aw.id} entry={aw} role={role}
            onUpdateNote={updateWorkoutNote} onUploadVoiceNote={uploadVoiceNote} onDeleteVoiceNote={deleteVoiceNote}
            titolo={titolo} categoria={corsia(categoria).etichetta} colore={coloreCategoria(categoria)}
            // Una gara non è un allenamento: niente «Saltato» e niente «Segna fatto» (RPE).
            stato={aw.workouts?.sections?.isEvent ? null : statoInSettimana(aw, oggiStr)}
            fatto={aw.status === 'completed'}
            soloLettura={esempio}
            onFatto={aw.workouts?.sections?.isEvent || esempio ? null : () => toggleWorkoutStatus(aw.id, aw.status, aw.completed_date)}
            onApri={() => navigate(percorsoSeduta(aw.workouts.id, { atletaId: id, awId: aw.id }))}
            onRimuovi={esempio ? null : () => requestRemoveWorkout(aw.id)}
            onSposta={spostabile(aw.workouts?.sections) ? () => apriSposta(aw, aw.workouts.id, aw.workouts.title) : null} />
      )} />
  )
  // Il calendario completo (07/12/2026), sotto «Questa settimana»: il mese
  // nel linguaggio di «Prossimi giorni» della Home coach, i sette giorni
  // sempre visibili sul telefono. Solo per chi programma.
  const pCalendarioCompleto = role !== 'athlete' && !isOwnProfile && (
    <CalendarioCompletoAtleta assegnazioni={workouts || []} giornoDaMostrare={giornoDaMostrare}
      onApri={(ch) => navigate(percorsoSeduta(ch.workoutId, { atletaId: id, awId: ch.id }))}
      onProgramma={(cella) => { setDataAssegnazione(cella.data); setAssignModalOpen(true) }} />
  )
  // Sotto il calendario (telefono): il programma completo, con la modalità programmazione.
  const pVediDettaglio = role !== 'athlete' && !isOwnProfile && !esempio && (
    <button type="button" onClick={() => navigate(`/athletes/${id}/programma`)}
      className="w-full rounded-2xl border border-[#2a2a2a] bg-[#1e1e1e] hover:border-brand/50 px-4 py-3.5 flex items-center justify-between text-left transition-colors">
      <span>
        <span className="block text-[14.5px] font-black text-white">Programmazione completa</span>
        <span className="block text-[12px] text-gray-400">Le prossime settimane: con la modalità programmazione le sposti e le cambi</span>
      </span>
      <ChevronRight size={18} className="text-gray-400 shrink-0" aria-hidden="true" />
    </button>
  )
  // L'obiettivo: la prima cosa sotto la foto, col numero più grande della pagina.
  const pObiettivo = nextEvent && (
    <CardObiettivo
      titolo={separaCodice(nextEvent.workouts.title).nome || nextEvent.workouts.title}
      data={format(parseISO(nextEvent.completed_date), 'EEEE d MMMM', { locale: it })}
      giorni={countdownDays}
      onClick={() => navigate(percorsoSeduta(nextEvent.workouts.id, { atletaId: id, awId: nextEvent.id }))} />
  )
  const pScarpe = scarpe && (
    <Suspense fallback={null}><CardProfiloScarpe scarpe={scarpe} /></Suspense>
  )
  // ⚠️ Solo chi programma, e mai sugli allenamenti liberi (quelli hanno il loro «Modifica»).
  const puoSpostareQui = role !== 'athlete' && !isOwnProfile && !esempio
  const spostabile = (sections) => puoSpostareQui && sections?.isAutonomous !== true
  const apriSposta = (aw, workoutId, titolo) => {
    if (esempio) return
    setSpostando({ aw, workoutId, titolo, assegnazioni: [aw], dataWorkout: aw.completed_date })
    Promise.all([
      supabase.from('athlete_workouts').select('id, status, completed_date').eq('workout_id', workoutId),
      supabase.from('workouts').select('date').eq('id', workoutId).maybeSingle(),
    ]).then(([tutte, w]) => {
      if (tutte.error || w.error || !tutte.data?.length) return
      setSpostando(s => s && s.aw.id === aw.id
        ? { ...s, assegnazioni: tutte.data, dataWorkout: w.data?.date || s.dataWorkout } : s)
    }).catch(() => {})
  }
  const confermaSposta = async (data, portata) => {
    if (esempio) return false
    const { error, spostati } = await spostaDalCoach(supabase, {
      portata, aw: spostando.aw, assegnazioni: spostando.assegnazioni,
      dataWorkout: spostando.dataWorkout, workoutId: spostando.workoutId, nuovaData: data,
    })
    if (error) {
      setAlertInfo({ title: 'Errore', message: "Non sono riuscito a spostare l'allenamento. Controlla la connessione e riprova.", type: 'error' })
      return false
    }
    setSpostando(null)
    vibraSuccesso()
    if (daAvvisare({ nuovaData: data })) avvisaAtletiSpostamento(supabase, { awIds: spostati, data })
    setGiornoDaMostrare(data)
    fetchAthleteData(true)
    return true
  }
  const pOggi = (
    <>
      {todayWorkoutsList.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Oggi">
          <TitoloSezione titolo="Oggi" dettaglio={format(new Date(), 'EEEE d MMMM', { locale: it })} />
          {todayWorkoutsList.map(entry => (
            <TodayAthleteWorkoutCard
              key={entry.id}
              entry={entry}
              onToggleStatus={toggleWorkoutStatus}
              onUpdateNote={updateWorkoutNote}
              onRemove={requestRemoveWorkout}
              navigate={navigate}
              athleteId={id}
              role={role}
              onUploadVoiceNote={uploadVoiceNote}
              onDeleteVoiceNote={deleteVoiceNote}
              onEditAutonomous={openEditAutonomous}
              soloLettura={esempio}
              onSposta={spostabile(entry.workouts?.sections) ? () => apriSposta(entry, entry.workouts.id, entry.workouts.title) : null}
            />
          ))}
        </section>
      )}
    </>
  )
  // Sul telefono del coach la settimana in cima mostra già lunedì–domenica:
  // qui solo quello che viene DOPO, senza doppioni (committente, 02/12/2026).
  const fineSettimana = format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const prossimiInLista = compatta ? upcomingWorkoutsList.filter(w => w.completed_date > fineSettimana) : upcomingWorkoutsList
  const pProssimi = (
    <>
      {/* ⚠️ «Prossimi» NON è nell'artboard, e resta lo stesso. L'artboard
          disegna una giornata; togliere gli allenamenti già programmati
          vorrebbe dire che il coach non può più vedere cos'ha assegnato senza
          aprire il calendario, e l'atleta non sa cosa lo aspetta domani. */}
      {prossimiInLista.length > 0 && (
        <ul className={`${SUPERFICIE} p-1.5 flex flex-col`} aria-label="Prossimi allenamenti in programma">
          {prossimiInLista.map(entry => {
            const cat = categoriaDi(entry.workouts?.sections)
            const giorno = parseISO(entry.completed_date)
            const auto = entry.workouts?.sections?.isAutonomous === true
            return (
              <ProssimoConNota key={entry.id} entry={entry} role={role} soloLettura={esempio}
                onUpdateNote={updateWorkoutNote} onUploadVoiceNote={uploadVoiceNote} onDeleteVoiceNote={deleteVoiceNote}
                giorno={format(giorno, 'd')} mese={format(giorno, 'MMM', { locale: it })}
                settimana={format(giorno, 'EEE', { locale: it })}
                titolo={separaCodice(entry.workouts.title).nome || entry.workouts.title}
                categoria={corsia(cat).etichetta} colore={coloreCategoria(cat)}
                dettaglio={entry.status === 'completed' ? 'fatto' : null}
                onApri={() => navigate(percorsoSeduta(entry.workouts.id, { atletaId: id, awId: entry.id }))}
                onRimuovi={!esempio && (role !== 'athlete' || auto) ? () => requestRemoveWorkout(entry.id) : null}
                onSposta={spostabile(entry.workouts?.sections) ? () => apriSposta(entry, entry.workouts.id, entry.workouts.title) : null} />
            )
          })}
        </ul>
      )}
    </>
  )
  // Il calendario dell'atleta: dal 07/12/2026 è `CalendarioCompletoAtleta`.
  // Sul telefono sta in cima, sotto «Questa settimana»; sul desktop resta qui,
  // in «Prossimi allenamenti». Il vecchio `CalendarioAtleta` (apribile, con le
  // attività Garmin da abbinare e «Duplica settimana») è stato tolto su
  // richiesta del committente.
  const pCalendario = !compatta && pCalendarioCompleto
  const pPiano = (prossimiInLista.length > 0 || pCalendario) && (
    <section className="flex flex-col gap-3" aria-label="In programma">
      <TitoloSezione titolo="Prossimi allenamenti" dettaglio={prossimiInLista.length || null} />
      {pProssimi}
      {pCalendario}
      {pCalendario && pVediDettaglio}
    </section>
  )
  // Il resto (25/11/2026): scarpe, team, gruppi e coach in un gruppo solo,
  // come le impostazioni di iOS, invece di quattro card una sotto l'altra.
  const pProfilo = (
    <>
    {guardaScarpe && medaglie && <Suspense fallback={null}><RigaMedaglieCoach medaglie={medaglie} /></Suspense>}
    <div className={GRUPPO_RIGHE} aria-label="Profilo">
      {guardaScarpe && scarpeAtleta && <RigaScarpeCoach scarpe={scarpeAtleta} />}
      {guardaScarpe && teamAtleta && (
        <RigaTeamCoach team={teamAtleta}
          onApri={() => navigate(teamAtleta.length === 1 ? `/team/${teamAtleta[0].id}` : '/team')} />
      )}
      {guardaScarpe && gruppiCoach && (
        <RigaGruppiCoach gruppi={gruppiDi(gruppiCoach, id)} onApri={() => setFoglioTeamGruppi(true)} />
      )}
      {coachPerAdmin && (
          <RigaCoach nome={coachPerAdmin} onClick={() => setFoglioCoachAperto(true)} />
      )}
    </div>
    </>
  )
  const pRecord = (
    <div className="flex flex-col gap-3 pb-1">
      {prs.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {prs.map(pr => (
            <button key={pr.id} type="button" onClick={() => { setEditingPr(pr); setPrModalOpen(true); }}
              className={`${CARD} p-4 text-left hover:border-brand/40 transition`}>
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wider mb-1">{pr.exercise}</p>
              <p className="text-white font-bold text-2xl">{pr.value}</p>
              <p className="text-muted text-xs mt-1">{format(parseISO(pr.date), 'd MMMM yyyy', { locale: it })}</p>
            </button>
          ))}
        </div>
      ) : (
        <p className="px-1 text-sm text-muted text-pretty">
          Nessun record personale. Massimali di forza e migliori tempi di corsa si tengono qui.
        </p>
      )}
      {!esempio && <button onClick={() => { setEditingPr(null); setPrModalOpen(true); }}
        className={`${RIGA} w-full px-[15px] py-[13px] flex items-center gap-3 text-sm font-bold text-white hover:bg-white/[.055] transition`}>
        <Plus size={18} className="shrink-0 text-muted" aria-hidden="true" /> Aggiungi personal record
      </button>}
    </div>
  )
  const pStoricoRecord = (
    <>
      {/* Le due tab che restavano diventano due righe che si aprono in pagina.
          La differenza che conta non è estetica: una tab nasconde il contenuto
          E la sua esistenza, una riga dice quanto c'è dentro prima di aprirla. */}
      <div className="flex flex-col gap-2.5">
        <RigaApribile
          icona={FolderArchive} titolo="Storico allenamenti" conteggio={pastWorkoutsList.length}
          aperta={storicoAperto} onToggle={() => setStoricoAperto(v => !v)} />

        {storicoAperto && (
          <div className="flex flex-col gap-3 pb-1">
            {pastWorkoutsList.length > 0 ? (
              pastWorkoutsList.map(entry => (
                <WorkoutEntryCard
                  key={entry.id}
                  entry={entry}
                  onToggleStatus={toggleWorkoutStatus}
                  onUpdateNote={updateWorkoutNote}
                  onRemove={requestRemoveWorkout}
                  navigate={navigate}
                  athleteId={id}
                  role={role}
                  onEditAutonomous={openEditAutonomous}
                  onUploadVoiceNote={uploadVoiceNote}
                  onDeleteVoiceNote={deleteVoiceNote}
                  soloLettura={esempio}
                />
              ))
            ) : (
              <p className="px-1 text-sm text-muted">Nessun allenamento passato.</p>
            )}
          </div>
        )}

        <RigaApribile
          icona={Trophy} titolo="Personal record" conteggio={prs.length}
          aperta={prAperti} onToggle={() => setPrAperti(v => !v)} />

        {prAperti && pRecord}

        {/* L'allenamento libero lo inserisce l'atleta: per il coach esiste il
            builder, che è nella barra qui sotto. */}
        {isOwnProfile && (
          <RigaAzione icona={Plus} titolo="Aggiungi allenamento libero"
            onClick={() => { setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null }); setAutonomousModalOpen(true); }} />
        )}
      </div>
    </>
  )
  // Il profilo dell'atleta, telefono (02/12/2026, spec 2026-12-02-scheda-atleta-e-profilo).
  const nuovoLibero = () => { setAutonomousForm({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null }); setAutonomousModalOpen(true) }
  const pProfiloBasic = (
    <>
      <TestaProfilo
        foto={athlete.photo_url}
        nome={`${athlete.name} ${athlete.surname || ''}`.trim()}
        coach={soloCentro ? null : nomeCoach}
        onModifica={() => setShowEditModal(true)}
        onErroreFoto={() => setAthlete({ ...athlete, photo_url: null })} />
      {/* ⚠️ `pausaAtleta.testo`, mai `athlete.notes` grezzo (§9-decies). */}
      <NotaCoach testo={pausaAtleta.testo} />
      {/* In cima (03/12/2026, sul modello di Runna mostrato dal committente):
          una riga che apre la pagina di app, calendario e orologi. */}
      <GruppoProfilo titolo="Le mie cose">
        <RigaProfilo icona={MonitorSmartphone} titolo="App e dispositivi connessi" onClick={() => navigate('/profile/dispositivi')} />
        {scarpe && <RigaProfilo icona={Footprints} titolo="Le mie scarpe" onClick={() => navigate('/scarpe')} />}
      </GruppoProfilo>
      <GruppoProfilo titolo="Il mio allenamento">
        {!soloCentro && <RigaProfilo icona={TrendingUp} titolo="Come sto andando" onClick={() => navigate('/profile/andamento')} />}
        {!soloCentro && <RigaProfilo icona={CalendarDays} titolo="Prossimi allenamenti" onClick={() => navigate('/profile/prossimi')} />}
        <RigaProfilo icona={FolderArchive} titolo="Storico" onClick={() => navigate('/storico')} />
        {!soloCentro && <RigaProfilo icona={Trophy} titolo="Personal record" onClick={() => navigate('/profile/record')} />}
        {medaglie && (
          <RigaProfilo icona={Award} titolo="Medaglie"
            dettaglio={(n => (n ? `${n} di ${medaglie.length} conquistate` : `${medaglie.length} da conquistare`))(medaglie.filter(m => m.livello != null).length)}
            onClick={() => navigate('/profile/medaglie')} />
        )}
        {challengeAccesa && <RigaProfilo icona={Medal} titolo={`${NOME_APP} CHALLENGE`} onClick={() => navigate('/challenge')} />}
        {!soloCentro && <RigaProfilo icona={Plus} titolo="Aggiungi allenamento libero" onClick={nuovoLibero} />}
      </GruppoProfilo>
      <GruppoProfilo titolo="Account">
        <RigaProfilo icona={Pencil} titolo="Modifica profilo" onClick={() => setShowEditModal(true)} />
        <RigaProfilo icona={Settings} titolo="Impostazioni" onClick={() => navigate('/settings')} />
      </GruppoProfilo>
      {/* Il piè di pagina legale (06/12/2026): per l'atleta sta qui, per il coach in Impostazioni. */}
      <PiedeLegale className="-mt-3" />
    </>
  )
  // «App e dispositivi connessi» (03/12/2026): tre gruppi, come le categorie di
  // Runna, nell'ordine del committente: Applicazioni (Apple Health, solo su
  // iPhone con l'interruttore), Orologi (Garmin Connect, se `stato_garmin`
  // risponde), Calendari (il calendario del telefono, solo nell'app:
  // RigaCalendarioTelefono, docs/memoria/impostazioni.md). Apple Health e Garmin con le loro
  // icone ufficiali, a colori: sono app, e così si capisce di cosa si parla.
  const pDispositivi = (
    <>
      <p className="px-1 -mt-2 text-[14px] leading-[1.5] text-gray-400 text-pretty">
        Collega i tuoi dispositivi: gli allenamenti che fai arrivano da soli, e il coach li vede.
      </p>
      {dispositivi.mostraApple && (
        <GruppoProfilo titolo="Applicazioni">
          <RigaProfilo icona={HeartPulse} immagine={ICONA_APPLE_HEALTH} titolo="Apple Health" dettaglio={dispositivi.dettaglioApple}
            occupato={dispositivi.occupato === 'apple'} onClick={dispositivi.apriApple} />
        </GruppoProfilo>
      )}
      {dispositivi.mostraGarmin && (
        <GruppoProfilo titolo="Orologi">
          <RigaProfilo icona={Watch} immagine={TILE_GARMIN_CONNECT} titolo="Garmin Connect" dettaglio={dispositivi.dettaglioGarmin}
            occupato={dispositivi.occupato === 'garmin'} onClick={dispositivi.apriGarmin} />
        </GruppoProfilo>
      )}
      {/* Il calendario del telefono (03/12/2026): solo nell'app, solo l'atleta vero. */}
      {calendarioPossibile() && user?.id && (
        <GruppoProfilo titolo="Calendari">
          <RigaCalendarioTelefono uid={user.id} />
        </GruppoProfilo>
      )}
    </>
  )
  // Una sotto-pagina del profilo: indietro, il titolo, e solo quel pezzo.
  const pSezione = sezione && SEZIONI_PROFILO[sezione] && (
    <>
      <header className="flex items-center gap-3 pt-1">
        <button type="button" aria-label="Torna indietro" onClick={indietroProfilo}
          className="tocco-ampio w-10 h-10 shrink-0 rounded-full bg-white/[.06] border border-white/10 text-gray-200 grid place-items-center transition active:scale-95 hover:text-white">
          <ChevronLeft size={21} aria-hidden="true" />
        </button>
        <h1 className="flex-1 text-[22px] font-black tracking-[-.03em] text-white">{SEZIONI_PROFILO[sezione]}</h1>
        {sezione === 'andamento' && <span className="text-[13px] font-bold text-muted tabular-nums">{`${GIORNI_ADERENZA} giorni`}</span>}
      </header>
      {/* Il titolo è già la pagina: qui niente «Come stai andando» ripetuto sotto. */}
      {sezione === 'andamento' && <>{pAndamento}{pRecupero}</>}
      {sezione === 'prossimi' && (nextEvent || todayWorkoutsList.length > 0 || upcomingWorkoutsList.length > 0
        ? <>{pObiettivo}{pOggi}{pPiano}</>
        : <p className="px-1 text-sm text-muted">Niente in programma per ora.</p>)}
      {sezione === 'record' && pRecord}
      {/* Niente finché non si sa (caricamento, interruttore spento, rete giù). */}
      {sezione === 'medaglie' && medaglie && <Suspense fallback={null}><MedagliePagina medaglie={medaglie} /></Suspense>}
      {sezione === 'dispositivi' && pDispositivi}
    </>
  )
  const pBarra = (
    <>
      {/* Assegna e Crea erano due bottoncini accanto al titolo «Diario
          Workout», cioè a metà pagina: sono le due azioni per cui il coach
          apre la scheda di un atleta, e non devono dipendere da quanto è
          lungo lo scroll. Nella vista atleta la barra non c'è. */}
      <div className="mt-auto" />
      {role !== 'athlete' && !isOwnProfile && (
        <BarraAzioni>
          <CtaPrimaria icona={Dumbbell} onClick={() => setAssignModalOpen(true)}>Assegna</CtaPrimaria>
          {/* 07/12/2026: il «+» (crea workout) è passato dentro Assegna; qui c'è l'IA. */}
          {!esempio && <BottoneIA bloccata={iaAbilitata === false} onClick={() => setIaAperta(true)} />}
        </BarraAzioni>
      )}
    </>
  )

  return (
    <div className={`${desktop ? 'px-10 max-w-[1320px] desktop-largo pt-6 gap-6' : 'px-4 max-w-2xl gap-7 pt-[calc(var(--margine-alto)+1rem)]'} mx-auto min-h-[100dvh] flex flex-col ${profiloAtleta && !desktop ? '' : 'page-transition'}
                    pb-[var(--altezza-navbar)]
                    bg-[radial-gradient(120%_46%_at_50%_0%,#17160f_0%,#0B0B0B_54%)]`}>

      {/* L'ordine è quello del committente (25/11/2026): obiettivo, dati, oggi,
          calendario; poi il resto. Sul desktop i dati e il calendario a sinistra,
          obiettivo e oggi a destra, sempre in vista. */}
      {desktop ? (
        <>
          {pIdentita}
          {/* Il coach sul computer (18/12/2026): la settimana modificabile in cima, a tutta
              larghezza, con la modalità programmazione; recupero e prossimi più in basso. */}
          {role !== 'athlete' && !isOwnProfile && !esempio && (
            <ProgrammaMese id={id} nome={athlete?.name} desktop incorporato settimane={1} assegnazioni={workouts}
              onAggiungi={(data) => { setDataAssegnazione(data); setAssignModalOpen(true) }}
              onCambiato={() => fetchAthleteData(true)} />
          )}
          {/* Marco non ha la settimana modificabile (scrive nel database): senza questo, sul
              computer non aveva nessun calendario, e il tutorial non sapeva dove mostrare le
              settimane appena assegnate (prova del capitolo 2 sul PC, 21/12/2026). */}
          {esempio && pCalendarioCompleto}
          <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6 items-start">
            <div className="flex flex-col gap-7 min-w-0">
              <section className="flex flex-col gap-3" aria-label="Dati">
                <TitoloSezione titolo={isOwnProfile ? 'Come stai andando' : 'Come sta andando'} dettaglio={`${GIORNI_ADERENZA} giorni`} />
                {pAndamento}
                {vaiAlReport && <BottoneReport onClick={vaiAlReport} />}
              </section>
              {pNote}
              {pStoricoRecord}
              {prossimiInLista.length > 0 && (
                <section className="flex flex-col gap-3" aria-label="In programma">
                  <TitoloSezione titolo="Prossimi allenamenti" dettaglio={prossimiInLista.length} />
                  {pProssimi}
                </section>
              )}
              {pRecupero}
            </div>
            <div className="flex flex-col gap-7 min-w-0">
              {pObiettivo}
              {pOggi}
              {pProfilo}
              {pScarpe}
            </div>
          </div>
        </>
      ) : (
        profiloAtleta ? (
        <>
          {/* `key`: a ogni passaggio il contenuto rientra, e l'animazione riparte.
              All'arrivo dalla tab (nessun verso) entra a `cascata`, come le altre
              pagine: con il solo `page-transition` sulla radice il profilo
              compariva quasi di colpo (07/12/2026). Per questo qui la radice non
              ha `page-transition`: pagina e figli che salgono insieme = movimento doppio. */}
          <div key={sezione || 'profilo'} className={`flex flex-col gap-7 ${
            versoProfilo === 'avanti' ? 'passo-entra' : versoProfilo === 'indietro' ? 'ritorno-entra' : 'cascata'}`}>
            {sezione ? pSezione : pProfiloBasic}
          </div>
          {dispositivi.fogli}
        </>
        ) : compatta ? (
        <>
          {pTestataCompatta}
          {pSettimana}
          {pCalendarioCompleto}
          {pVediDettaglio}
          {pRiquadri}
          {pRecupero}
          {pPiano}
          {pProfilo}
          {pScarpe}
          {pNote}
          {pStoricoRecord}
          {pBarra}
        </>
        ) : (
        <>
          {pIdentita}
          {pObiettivo}
          {pDati}
          {pOggi}
          {pPiano}
          {pProfilo}
          {pScarpe}
          {pNote}
          {pStoricoRecord}
          {pBarra}
        </>
        )
      )}

      {menuAperto && <MenuScheda etichetta="Azioni sull'atleta" ancora={typeof menuAperto === 'object' ? menuAperto : null}
        onChiudi={() => setMenuAperto(false)} voci={vociMenu} />}


      {/* MODAL CONFERMA RIMOZIONE WORKOUT */}
      {workoutToRemove && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div role="dialog" aria-modal="true" aria-label="Eliminare l'allenamento?" className={CARTA_MODALE}>
            <div className={`${BOLLA_MODALE} ${TONO_BOLLA.errore}`}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h2 className={TITOLO_MODALE}>Eliminare l'allenamento?</h2>
            <p className={TESTO_MODALE}>
              {(() => {
                const t = workouts.find(w => w.id === workoutToRemove)?.workouts?.title
                const nome = t ? (separaCodice(t).nome || t) : ''
                return nome
                  ? `«${nome}» verrà tolto dal calendario di ${athlete.name}. Non si può annullare.`
                  : `L'allenamento verrà tolto dal calendario di ${athlete.name}. Non si può annullare.`
              })()}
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

      {/* MODAL ASSEGNA WORKOUT DA LISTA */}
      {foglioTeamGruppi && conTeamGruppi && (
        <Suspense fallback={null}>
          <FoglioTeamGruppi
            atleta={{ id, nome: athlete.name || 'Atleta' }}
            coach={user?.id}
            gruppi={gruppiCoach}
            conTeam={teamAtleta !== null}
            inPausa={pausaAtleta.inPausa}
            onGruppiCambiati={caricaGruppi}
            onTeamCambiati={() => setGiroTeam(n => n + 1)}
            onChiudi={() => setFoglioTeamGruppi(false)} />
        </Suspense>
      )}

      {duplica && eStaff(role) && !isOwnProfile && !esempio && (
        <Suspense fallback={null}>
          <FoglioDuplicaSettimana
            athleteId={id}
            nome={athlete?.name}
            assegnazioni={workouts}
            lunedi={duplica.lunedi}
            laterale={desktop}
            onChiudi={() => setDuplica(null)}
            onAssegnata={({ data } = {}) => {
              fetchAthleteData(true)
              if (data) setGiornoDaMostrare(data)
            }} />
        </Suspense>
      )}

      {prepara && preparaAcceso && eStaff(role) && !isOwnProfile && !esempio && (
        <Suspense fallback={null}>
          <FoglioPreparaWorkout
            athleteId={id}
            nome={athlete?.name}
            assegnazioni={workouts}
            fraseIniziale={prepara.frase}
            laterale={desktop}
            onChiudi={() => setPrepara(null)}
            onAssegnata={({ data } = {}) => {
              fetchAthleteData(true)
              if (data) setGiornoDaMostrare(data)
            }} />
        </Suspense>
      )}

      {foglioCoachAperto && staffCoach && (
        <FoglioCoach membri={staffCoach} correnti={coachDi}
          onScegli={sceltaCoach} onChiudi={() => setFoglioCoachAperto(false)} />
      )}

      {spostando && (
        <FoglioSposta modo="coach" titolo={spostando.titolo} dataAttuale={spostando.aw.completed_date}
          nomeAtleta={athlete?.name || 'Atleta'} assegnazioni={spostando.assegnazioni}
          portataIniziale="solo"
          onChiudi={() => setSpostando(null)} onConferma={confermaSposta} />
      )}

      {iaAperta && eStaff(role) && !isOwnProfile && !esempio && (
        <Suspense fallback={null}>
          <RicercaCoach atleta={{ id, nome: [athlete?.name, athlete?.surname].filter(Boolean).join(' ') || 'l\'atleta' }}
            onChiudi={() => setIaAperta(false)} />
        </Suspense>
      )}

      {assignModalOpen && createPortal(
        <AssignWorkoutModal 
          athleteId={id}
          atleta={athlete}
          storico={workouts}
          dataIniziale={dataAssegnazione}
          onClose={() => { setAssignModalOpen(false); setDataAssegnazione(null) }}
          onAssigned={({ testo, manda, annulla }) => {
            // L'esito è l'avviso in basso con «Annulla» (21/12/2026), come nella
            // scheda del workout: le push partono solo a avviso scaduto.
            vibraSuccesso()
            setAssignModalOpen(false)
            setDataAssegnazione(null)
            fetchAthleteData(true)
            mostraAvviso({
              testo, onScade: manda,
              onAnnulla: async () => {
                const ok = await annulla()
                if (!ok) mostraErrore("Non sono riuscito ad annullare l'assegnazione")
                fetchAthleteData(true)
              },
            })
          }}
        />,
        document.body
      )}

      {/* MODAL NUOVO PR */}
      {prModalOpen && !esempio && createPortal(
        <PrModal 
          athleteId={id} 
          initialPr={editingPr}
          onClose={() => { setPrModalOpen(false); setEditingPr(null); }} 
          onSaved={() => { 
            setPrModalOpen(false); 
            setEditingPr(null);
            fetchAthleteData(true) 
          }} 
          onDelete={(prId) => {
            setPrModalOpen(false);
            setEditingPr(null);
            setConfirmInfo({ title: 'Eliminare il record?', message: 'Il record personale verrà eliminato e non si potrà recuperare.', confirmLabel: 'Elimina record', onConfirm: () => { handleDeletePr(prId); setConfirmInfo(null); } })
          }}
        />,
        document.body
      )}

      {/* MODAL MODIFICA ATLETA */}
      {showEditModal && !esempio && createPortal(
        <EditAthleteModal 
          athlete={athlete}
          proprioProfilo={isOwnProfile}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setShowEditModal(false)
            fetchAthleteData(true)
          }}
          onDelete={() => {
            if (role === 'athlete') {
              navigate('/login')
            } else {
              navigate('/athletes')
            }
          }}
          role={role}
        />,
        document.body
      )}

      {/* MODAL SOCIAL LINK */}
      {socialModalType && !esempio && createPortal(
        <SocialLinkModal 
          athlete={athlete}
          type={socialModalType}
          onClose={() => setSocialModalType(null)}
          onSaved={() => {
            setSocialModalType(null)
            fetchAthleteData(true)
          }}
        />,
        document.body
      )}

      {/* MODAL ALLENAMENTO AUTONOMO */}
      {autonomousModalOpen && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div className={`${CARD} w-full max-w-sm p-6 flex flex-col gap-4 modal-transition`}>
            <div className="flex justify-between items-center mb-2">
               <h2 className="text-xl font-bold text-white">{autonomousForm.id ? 'Modifica Allenamento' : 'Allenamento Libero'}</h2>
               <button aria-label="Chiudi" onClick={() => setAutonomousModalOpen(false)} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-gray-400 text-xs pl-1 mb-1 block">Titolo <span className="text-muted font-normal">(facoltativo)</span></label>
                <input 
                  className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand w-full text-base"
                  value={autonomousForm.title}
                  onChange={(e) => setAutonomousForm({ ...autonomousForm, title: e.target.value })}
                  placeholder={generaTitolo(autonomousForm.date)}
                />
              </div>
              <div>
                <label className="text-gray-400 text-xs pl-1 mb-1 block">Data</label>
                <CustomDatePicker
                  date={autonomousForm.date}
                  onChange={(d) => setAutonomousForm({ ...autonomousForm, date: d })}
                  className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand w-full text-base"
                />
              </div>
              <Suspense fallback={<div className="h-[74px]" />}>
                <DurataSeduta valore={autonomousForm.durataMin ?? null}
                  onCambia={(m) => setAutonomousForm(f => ({ ...f, durataMin: m }))} />
              </Suspense>
              <div>
                <label className="text-gray-400 text-xs pl-1 mb-1 block">Descrizione / Note</label>
                <textarea 
                  className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand w-full text-base resize-none"
                  rows={3}
                  value={autonomousForm.notes}
                  onChange={(e) => setAutonomousForm({ ...autonomousForm, notes: e.target.value })}
                  placeholder="Com'è andata?"
                />
              </div>
              <button 
                onClick={handleSaveAutonomous}
                disabled={savingAutonomous}
                className="w-full mt-2 py-3 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50"
              >
                {savingAutonomous ? 'Salvataggio...' : 'Conferma'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {recapAw && createPortal(
        <RecapAllenamento
          aw={recapAw}
          atletaId={athlete?.id}
          onChiudi={() => setRecapAw(null)}
          onNote={(awId, notes) => setWorkouts(prev => prev.map(w => w.id === awId ? { ...w, notes } : w))}
          onApri={(passo) => {
            setRecapAw(null)
            if (passo.workoutId) navigate(percorsoSeduta(passo.workoutId, { atletaId: athlete?.id, awId: passo.id }))
          }}
        />,
        document.body
      )}
      {showRpeModal && createPortal(
        <RpeModal 
          score={rpeScore} 
          onScoreChange={setRpeScore} 
          notes={rpeNotes} 
          onNotesChange={setRpeNotes} 
          onSave={handleRpeSubmitAthleteDetail} 
          onCancel={() => { setShowRpeModal(false); setWorkoutToComplete(null); }} 
          saving={savingRpe} 
          scarpa={scarpaCompletamento.propRiga(workoutToComplete?.workouts?.sections, workoutToComplete?.id)}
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

function SocialLinkModal({ athlete, type, onClose, onSaved }) {
  const [url, setUrl] = useState(athlete[`${type}_url`] || '')
  const [saving, setSaving] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)

  const handleSave = async () => {
    if (!url.trim()) return
    
    let finalUrl = url.trim()
    if (type === 'instagram') {
       let val = finalUrl.replace(/^@/, '')
       if (val.includes('instagram.com/')) {
         val = val.split('instagram.com/')[1].split('/')[0].split('?')[0]
       }
       const instaRegex = /^[a-zA-Z0-9._]{1,30}$/
       if (!instaRegex.test(val)) {
         return setAlertInfo({ title: 'Errore', message: 'Username Instagram non valido. Usa solo lettere, numeri, punti e underscore.', type: 'error' })
       }
       finalUrl = val
    } else if (type === 'strava') {
       if (!/^https?:\/\//i.test(finalUrl)) {
         finalUrl = 'https://' + finalUrl;
       }
       try {
         const parsedUrl = new URL(finalUrl)
         if (!parsedUrl.hostname.includes('strava.com') && !parsedUrl.hostname.includes('strava.app.link')) {
           return setAlertInfo({ title: 'Errore', message: 'Inserisci un link valido a un profilo Strava (es. https://strava.app.link/...).', type: 'error' })
         }
       } catch {
         return setAlertInfo({ title: 'Errore', message: 'Inserisci un URL Strava valido.', type: 'error' })
       }
    }
    
    setSaving(true)
    const { error } = await supabase.from('athletes').update({
      [`${type}_url`]: finalUrl
    }).eq('id', athlete.id)

    setSaving(false)
    if (error) {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    } else {
      onSaved()
    }
  }

  const isInsta = type === 'instagram'

  return (
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD} w-full max-w-sm flex flex-col modal-transition`}>
        <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]">
          <p className="text-white font-bold text-lg">Aggiungi {isInsta ? 'Instagram' : 'Strava'}</p>
          <button aria-label="Chiudi" onClick={onClose} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-gray-400 text-xs pl-1 block mb-1">
              {isInsta ? 'Username o link profilo' : 'Link profilo Strava'}
            </label>
            {isInsta ? (
               <div className="flex items-center bg-[#111] border border-[#333] rounded-xl overflow-hidden focus-within:border-pink-500 transition">
                  <div className="pl-4 pr-3 py-3 text-muted flex items-center justify-center border-r border-[#333]">
                     <InstagramIcon size={18} className="text-pink-500" />
                  </div>
                  <div className="pl-3 text-gray-400 text-sm font-semibold">@</div>
                <input autoFocus className="w-full bg-transparent pr-3 py-3 text-white placeholder-gray-500 focus:outline-none text-base" placeholder="Nome utente" value={url} onChange={e => setUrl(e.target.value)} />
               </div>
            ) : (
               <div className="flex items-center bg-[#111] border border-[#333] rounded-xl overflow-hidden focus-within:border-[#fc4c02] transition">
                  <div className="pl-4 pr-3 py-3 text-muted flex items-center justify-center border-r border-[#333]">
                     <Activity size={18} className="text-[#fc4c02]" />
                  </div>
                  <input autoFocus className="w-full bg-transparent px-3 py-3 text-white placeholder-gray-500 focus:outline-none text-base" placeholder="Link profilo..." value={url} onChange={e => setUrl(e.target.value)} />
               </div>
            )}
          </div>
          <button onClick={handleSave} disabled={saving || !url.trim()} className="w-full mt-2 py-3.5 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50">
            {saving ? 'Salvataggio...' : 'Conferma'}
          </button>
        </div>
      </div>
      {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
    </div>
  )
}

function TodayAthleteWorkoutCard({ entry, onToggleStatus, onUpdateNote, onRemove, navigate, athleteId, role, onEditAutonomous, onUploadVoiceNote, onDeleteVoiceNote, onSposta, soloLettura = false }) {
  const parsed = parseNotesAndRpe(entry.notes)
  const [note, setNote] = useState(parsed.text)
  const [saving, setSaving] = useState(false)
  const noteRef = useRef(null)

  useEffect(() => {
    setNote(parseNotesAndRpe(entry.notes).text)
  }, [entry.notes])

  useEffect(() => {
    if (noteRef.current) {
      noteRef.current.style.height = 'auto'
      noteRef.current.style.height = `${noteRef.current.scrollHeight}px`
    }
  }, [note])

  const hasChanges = note !== parsed.text

  // Il ridisegno (25/11/2026): la card di oggi parla come il foglio veloce della
  // Home — corsia e stato, il titolo grande, i numeri, i blocchi in sequenza.
  const sections = entry.workouts?.sections
  const category = categoriaDi(sections)
  const isAuto = sections?.isAutonomous === true || sections?.category === 'Autonomo'
  const isEvent = category === 'Event'
  const c = corsia(category)
  const colore = coloreCategoria(category)
  const fatto = entry.status === 'completed'
  const { nome: titolo } = separaCodice(entry.workouts?.title || '')
  const anteprima = useMemo(() => anteprimaSeduta(sections), [sections])
  const rpe = fatto ? rpeDichiarato(entry.notes) : null
  const apri = () => navigate(percorsoSeduta(entry.workouts.id, { atletaId: athleteId, awId: entry.id }))

  const handleSaveNote = async () => {
    setSaving(true)
    const finalNote = formatNotesWithRpe(parsed.rpe, note, parsed.gradimento)
    await onUpdateNote(entry.id, finalNote, entry.workouts?.title)
    setSaving(false)
  }

  return (
    <article className={`${SUPERFICIE} relative overflow-hidden isolate`}>
      {/* Il velo della corsia in testa: dice la categoria prima di leggerla. */}
      <span className="absolute inset-x-0 top-0 h-40 -z-10" aria-hidden="true"
        style={{ background: `radial-gradient(100% 100% at 0% 0%, ${conVelo(fatto ? '#22c55e' : colore, 0.16)}, transparent 70%)` }} />
      <div className="p-5 flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-white/85">
            <i className={`w-2 h-2 rounded-full ${c.dot}`} style={{ boxShadow: `0 0 8px ${conVelo(colore, 0.6)}` }} aria-hidden="true" />{c.etichetta}
          </span>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${fatto ? 'bg-green-500 text-black' : 'bg-white/[.08] text-white'}`}>
            {fatto ? 'Completato! 🎉' : (isEvent ? 'In programma oggi 🏁' : 'Da fare oggi 🔥')}
          </span>
          <span className="flex-1" />
          {!soloLettura && (role !== 'athlete' || isAuto) && (<>
            {role === 'athlete' && isAuto && onEditAutonomous && (
              <button aria-label="Modifica l'allenamento libero" title="Modifica allenamento libero"
                onClick={(e) => { e.stopPropagation(); onEditAutonomous(entry) }}
                className="tocco-ampio -my-2 w-9 h-9 grid place-items-center rounded-full text-muted hover:text-brand transition">
                <Edit size={17} />
              </button>
            )}
            {onSposta && (
              <button aria-label="Sposta l'allenamento" title="Sposta a un altro giorno"
                onClick={(e) => { e.stopPropagation(); onSposta() }}
                className="tocco-ampio -my-2 w-9 h-9 grid place-items-center rounded-full text-muted hover:text-brand transition">
                <CalendarClock size={17} />
              </button>
            )}
            <button aria-label="Elimina l'allenamento" title={isAuto ? 'Elimina allenamento libero' : 'Rimuovi assegnazione'}
              onClick={(e) => { e.stopPropagation(); onRemove(entry.id) }}
              className="tocco-ampio -my-2 -mr-2 w-9 h-9 grid place-items-center rounded-full text-muted hover:text-red-500 transition">
              <Trash2 size={17} />
            </button>
          </>)}
        </div>

        <button type="button" onClick={apri} className="-mt-2 text-left group">
          <h3 className="text-[24px] leading-[1.08] font-black tracking-[-.03em] text-white [text-wrap:balance] break-words group-hover:underline underline-offset-4 decoration-2"
            style={{ textDecorationColor: colore }}>
            {titolo || entry.workouts.title}
          </h3>
        </button>

        <NumeriSeduta minuti={anteprima.minuti} intensita={parseFloat(sections?.intensity) || null} rpe={rpe} colore={colore} compatto />
        {anteprima.righe.length > 0 && <SequenzaSeduta righe={anteprima.righe} colore={colore} massimo={5} />}

        <div className="flex gap-2.5">
          {!soloLettura && <button type="button" onClick={() => onToggleStatus(entry.id, entry.status, entry.completed_date)}
            className={`flex-1 h-12 rounded-2xl flex items-center justify-center gap-2 text-[15px] font-extrabold transition active:scale-[.98] ${
              fatto ? 'bg-green-500/15 text-green-400 border border-green-500/40' : 'bg-white/[.07] text-white border border-white/[.1] hover:bg-white/[.11]'}`}>
            {fatto ? <CheckCircle2 size={18} /> : <Circle size={18} />} {fatto ? 'Fatto' : 'Segna fatto'}
          </button>}
          <button type="button" onClick={apri}
            className={`h-12 px-5 rounded-2xl ${c.bg} ${c.testoSuBg} text-[15px] font-black flex items-center gap-1.5 transition hover:brightness-110 active:scale-[.98]`}
            style={{ boxShadow: `0 12px 24px -12px ${conVelo(colore, 0.6)}` }}>
            Apri <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        {/* La nota vocale e la nota scritta: in un pozzetto, sotto le azioni. */}
        {soloLettura ? (parsed.text ? <p className="px-1 text-sm text-gray-300 whitespace-pre-wrap text-pretty">{parsed.text}</p> : null) : <div className="rounded-2xl bg-[#111] border border-white/[.06] p-3.5 flex flex-col gap-3">
          {entry.voice_note_url ? (
            <div>
              <p className="mb-1.5 text-xs font-bold text-white/80 flex items-center gap-1.5"><Mic size={13} className={c.txt} /> Nota Vocale del Coach</p>
              <CustomAudioPlayer src={entry.voice_note_url} onDelete={() => onDeleteVoiceNote(entry.id)} role={role} />
            </div>
          ) : eStaff(role) ? (
            <div>
              <p className="mb-1.5 text-xs font-bold text-white/80 flex items-center gap-1.5"><Mic size={13} className={c.txt} /> Invia Nota Vocale</p>
              <VoiceRecorder onSave={(blob, ext) => onUploadVoiceNote(entry.id, blob, ext)} />
            </div>
          ) : null}
          <textarea
            ref={noteRef}
            className="w-full bg-transparent border-0 px-1 py-1 text-white placeholder-gray-500 focus:outline-none resize-none text-base overflow-hidden"
            rows={2}
            placeholder="Note dell'atleta su questo workout..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className={`transition-all duration-300 ease-out overflow-hidden ${hasChanges ? 'max-h-16 opacity-100' : 'max-h-0 opacity-0 -mt-3'}`}>
            <div className="flex justify-end">
              <button onClick={handleSaveNote} disabled={saving}
                className={`font-bold px-4 py-1.5 rounded-xl text-sm hover:brightness-110 transition disabled:opacity-50 ${c.bg} ${c.testoSuBg}`}>
                {saving ? 'Salvataggio...' : 'Conferma note'}
              </button>
            </div>
          </div>
        </div>}
      </div>
    </article>
  )
}

function PrModal({ athleteId, initialPr, onClose, onSaved, onDelete }) {
  const [exercise, setExercise] = useState(initialPr?.exercise || '')
  const [value, setValue] = useState(initialPr?.value || '')
  const [date, setDate] = useState(initialPr?.date || format(new Date(), 'yyyy-MM-dd'))
  const [saving, setSaving] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)

  const handleSave = async () => {
    if (!exercise || !value || !date) return setAlertInfo({ title: 'Dati mancanti', message: 'Tutti i campi sono obbligatori', type: 'error' })
    setSaving(true)
    
    if (initialPr) {
      const { error } = await supabase.from('personal_records').update({ exercise, value, date }).eq('id', initialPr.id)
      setSaving(false)
      if (error) return setAlertInfo({ title: 'Errore', message: "Impossibile aggiornare: " + error.message, type: 'error' })
      onSaved(false)
    } else {
      const { error } = await supabase.from('personal_records').insert({ athlete_id: athleteId, exercise, value, date })
      setSaving(false)
      if (error) return setAlertInfo({ title: 'Errore', message: "Impossibile salvare: " + error.message, type: 'error' })
      onSaved(true)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD} w-full max-w-sm flex flex-col modal-transition`}>
        <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]">
          <p className="text-white font-bold text-lg">{initialPr ? 'Modifica PR' : 'Aggiungi PR'}</p>
          <button aria-label="Chiudi" onClick={onClose} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div className="p-5 flex flex-col gap-4">
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Esercizio o Distanza *</label>
            <input type="text" placeholder="Es. Back Squat, 5km Run" value={exercise} onChange={e => setExercise(e.target.value)} className="w-full bg-[#111] border border-[#333] text-white px-4 py-3 rounded-xl focus:outline-none focus:border-brand text-base" />
          </div>
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Risultato / Record *</label>
            <input type="text" placeholder="Es. 120 kg, 22:30 min" value={value} onChange={e => setValue(e.target.value)} className="w-full bg-[#111] border border-[#333] text-white px-4 py-3 rounded-xl focus:outline-none focus:border-brand text-base" />
          </div>
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Data del record *</label>
            <CustomDatePicker date={date} onChange={setDate} className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand" />
          </div>
          <div className="flex flex-col gap-2 mt-2">
            <button onClick={handleSave} disabled={saving} className="w-full py-3.5 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50">
              {saving ? 'Salvataggio...' : (initialPr ? 'Salva Modifiche' : 'Salva Record')}
            </button>
            {initialPr && (
              <button onClick={() => onDelete(initialPr.id)} className="w-full py-3.5 bg-[#2a2a2a] text-red-500 font-bold rounded-xl hover:bg-[#333] transition disabled:opacity-50">
                Elimina PR
              </button>
            )}
          </div>
        </div>
      </div>
      {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
    </div>
  )
}

function EditAthleteModal({ athlete, onClose, onSaved, onDelete, role, proprioProfilo = false }) {
  const [form, setForm] = useState({ 
    name: athlete.name || '', 
    surname: athlete.surname || '', 
    birth_date: athlete.birth_date || '', 
    weight: athlete.weight || '', 
    height: athlete.height || '', 
    // ⚠️ Il TESTO della nota, senza il marcatore di pausa: qui c'era
    // `athlete.notes` grezzo, e il salvataggio più sotto lo riscriveva
    // verbatim — cioè ogni «Salva» avrebbe cancellato la pausa, o mostrato
    // `[PAUSA: …]` come testo dentro il campo. Vedi src/lib/pausa.js.
    notes: parseNotePausa(athlete.notes).testo,
    instagram_url: athlete.instagram_url || '',
    strava_url: athlete.strava_url || ''
  })
  // Lo stato di pausa non si modifica da qui (si tocca con il bottone nella
  // scheda), ma va CONSERVATO: il salvataggio ricompone la nota intorno a lui.
  // ⚠️ Vale per ENTRAMBI i ruoli: questa modale si apre anche dall'atleta sul
  // proprio /profile, e senza il round-trip il suo «Salva» annullerebbe la
  // pausa decisa dal coach.
  const pausa = parseNotePausa(athlete.notes)
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(athlete.photo_url || null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)

  const handlePhoto = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setPhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const handleSave = async () => {
    if (!form.name || !form.surname) return setAlertInfo({ title: 'Attenzione', message: 'Nome e cognome obbligatori!', type: 'error' })
    
    let finalInstagram = form.instagram_url?.trim() || ''
    if (finalInstagram) {
      const instaRegex = /^[a-zA-Z0-9._]{1,30}$/
      if (!instaRegex.test(finalInstagram)) {
        return setAlertInfo({ title: 'Errore', message: 'Username Instagram non valido. Usa solo lettere, numeri, punti e underscore.', type: 'error' })
      }
    }

    let finalStrava = form.strava_url?.trim() || ''
    if (finalStrava) {
      if (!/^https?:\/\//i.test(finalStrava)) {
        finalStrava = 'https://' + finalStrava;
      }
      try {
         const parsedUrl = new URL(finalStrava)
         if (!parsedUrl.hostname.includes('strava.com') && !parsedUrl.hostname.includes('strava.app.link')) {
           return setAlertInfo({ title: 'Errore', message: 'Inserisci un link valido a un profilo Strava (es. https://strava.app.link/...).', type: 'error' })
         }
      } catch {
         return setAlertInfo({ title: 'Errore', message: 'Inserisci un URL Strava valido.', type: 'error' })
      }
    }

    setSaving(true)

    let photo_url = athlete.photo_url
    if (photo) {
      const ext = photo.name.split('.').pop()
      const fileName = `${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('athlete-photos')
        .upload(fileName, photo, { contentType: photo.type })

      if (uploadError) {
        setSaving(false)
        setAlertInfo({ title: 'Errore', message: 'Errore durante il caricamento della foto: ' + uploadError.message, type: 'error' })
        return
      }
      const { data: urlData } = supabase.storage.from('athlete-photos').getPublicUrl(fileName)
      photo_url = urlData.publicUrl
    }

    const { error } = await supabase.from('athletes').update({
      name: form.name,
      surname: form.surname,
      birth_date: form.birth_date || null,
      weight: form.weight ? parseFloat(form.weight) : null,
      height: form.height ? parseFloat(form.height) : null,
      notes: componiNota({ test: pausa.test, inPausa: pausa.inPausa, dal: pausa.dal, testo: form.notes }),
      instagram_url: finalInstagram,
      strava_url: finalStrava,
      photo_url
    }).eq('id', athlete.id)

    setSaving(false)
    if (error) { setAlertInfo({ title: 'Errore', message: 'Errore: ' + error.message, type: 'error' }); return }
    
    localStorage.setItem(`pushfit_name_${athlete.id}`, form.name)
    supabase.auth.updateUser({ data: { first_name: form.name, last_name: form.surname, avatar_url: photo_url } }).catch(()=>{})

    onSaved()
  }

  const handleDeleteAthlete = async () => {
    const deletedAt = Date.now()
    const { error } = await supabase.from('athletes').update({ deleted_at: deletedAt }).eq('id', athlete.id)
    if (error) {
      setAlertInfo({ title: 'Errore', message: "Errore durante l'eliminazione: " + error.message, type: 'error' })
      return
    }
    if (role === 'athlete') {
      await supabase.auth.signOut()
    }
    onDelete()
  }

  return (
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD} w-full max-w-md flex flex-col modal-transition`} style={{ maxHeight: 'calc(100vh - 100px)' }}>
        <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]">
          <p className="text-white font-bold text-lg">Modifica Atleta</p>
          <button aria-label="Chiudi" onClick={onClose} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          <div className="flex justify-center">
            <label className="cursor-pointer relative">
              <div className="w-20 h-20 rounded-full bg-[#2a2a2a] border-2 border-dashed border-[#444] flex items-center justify-center overflow-hidden hover:border-brand transition">
                {photoPreview
                  ? <img src={photoPreview} className="w-full h-full object-cover" onError={() => setPhotoPreview(null)} />
                  : <User size={28} className="text-muted" />
                }
              </div>
              <div className="absolute bottom-0 right-0 bg-brand p-1.5 rounded-full cursor-pointer shadow-lg">
                <Upload size={12} className="text-black" />
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-gray-400 text-xs pl-1">Nome *</label>
              <input className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand text-base" placeholder="Mario" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-gray-400 text-xs pl-1">Cognome *</label>
              <input className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand text-base" placeholder="Rossi" value={form.surname} onChange={e => setForm({ ...form, surname: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-gray-400 text-xs pl-1">Data di nascita</label>
            <input type="date" className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand text-base" value={form.birth_date} onChange={e => setForm({ ...form, birth_date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-gray-400 text-xs pl-1">Peso (kg)</label>
              <input className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand text-base" placeholder="Es. 75" type="number" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-gray-400 text-xs pl-1">Altezza (cm)</label>
              <input className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand text-base" placeholder="Es. 180" type="number" value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} />
            </div>
          </div>
          <textarea className="bg-[#2a2a2a] border border-[#383838] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand resize-none text-base" rows={3} placeholder="Note biografiche (facoltativo)" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          
          <div className="flex flex-col gap-3">
             <div className="flex items-center bg-[#2a2a2a] border border-[#383838] rounded-xl overflow-hidden focus-within:border-pink-500 transition">
                <div className="pl-4 pr-3 py-3 text-muted flex items-center justify-center bg-[#1e1e1e] border-r border-[#383838]">
                   <InstagramIcon size={18} className="text-pink-500" />
                </div>
                <div className="pl-3 text-gray-400 text-sm font-semibold">@</div>
                <input className="w-full bg-transparent pr-3 py-3 text-white placeholder-gray-500 focus:outline-none text-base" placeholder="Nome utente" value={form.instagram_url?.replace(/^@/, '')} onChange={e => {
                   let val = e.target.value.replace(/^@/, '').trim();
                   if (val.includes('instagram.com/')) {
                     val = val.split('instagram.com/')[1].split('/')[0].split('?')[0];
                   }
                   setForm({ ...form, instagram_url: val })
                }} />
             </div>
             <div className="flex items-center bg-[#2a2a2a] border border-[#383838] rounded-xl overflow-hidden focus-within:border-[#fc4c02] transition">
                <div className="pl-4 pr-3 py-3 text-muted flex items-center justify-center bg-[#1e1e1e] border-r border-[#383838]">
                   <Activity size={18} className="text-[#fc4c02]" />
                </div>
                <input className="w-full bg-transparent px-3 py-3 text-white placeholder-gray-500 focus:outline-none text-base" placeholder="Link profilo Strava..." value={form.strava_url} onChange={e => setForm({ ...form, strava_url: e.target.value })} />
             </div>
          </div>
        </div>
        <div className="p-5 border-t border-[#2a2a2a] flex flex-col gap-4">
          <button onClick={handleSave} disabled={saving} className="w-full bg-brand text-black font-bold py-4 rounded-xl hover:brightness-110 transition disabled:opacity-50">{saving ? 'Salvataggio...' : 'Salva Modifiche'}</button>
          
          {/* 🔴 Qui resta SOLO il coach che elimina un atleta. La cancellazione
              del PROPRIO account è salita in Impostazioni il 09/09/2026: la
              5.1.1(v) di App Store la vuole «easy to find», e dentro la modale
              di modifica del proprio profilo non la trovava nessuno. Due
              porte per lo stesso gesto sarebbero state peggio di una sola
              nascosta — la seconda smette di essere aggiornata. */}
          {!proprioProfilo && (
          <div className="flex justify-center">
            {!showDeleteConfirm ? (
              <button onClick={() => setShowDeleteConfirm(true)} className="flex items-center gap-2 text-red-500 text-sm font-medium hover:underline">
                <Trash2 size={16} /> Elimina profilo atleta
              </button>
            ) : (
              <div className="bg-red-900/20 border border-red-900/50 rounded-xl p-4 text-center w-full">
                <p className="text-red-400 text-sm font-semibold mb-3">Eliminare il profilo di {athlete?.name || 'questo atleta'}? Verrà nascosto subito ed eliminato per sempre fra 7 giorni.</p>
                <div className="flex justify-center gap-3">
                  <button onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 bg-[#2a2a2a] text-white rounded-lg text-sm transition hover:bg-[#333]">Annulla</button>
                  <button onClick={handleDeleteAthlete} className="px-4 py-2 bg-red-600/80 hover:bg-red-600 text-white rounded-lg text-sm font-bold transition">Elimina profilo</button>
                </div>
              </div>
            )}
          </div>
          )}
          <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />
        </div>
      </div>
    </div>
  )
}

/**
 * Un allenamento dei prossimi giorni con la sua nota (25/11/2026): la riga
 * d'agenda, e sotto, aperta col bottone della nota, la nota vocale e la nota
 * scritta — le stesse di prima del ridisegno, con lo stesso salvataggio
 * (`onUpdateNote`, che su un allenamento non fatto chiede prima se è fatto).
 */
function ProssimoConNota({ entry, role, onUpdateNote, onUploadVoiceNote, onDeleteVoiceNote, soloLettura = false, ...riga }) {
  const parsed = parseNotesAndRpe(entry.notes)
  const [aperta, setAperta] = useState(false)
  const [note, setNote] = useState(parsed.text)
  const [saving, setSaving] = useState(false)
  const noteRef = useRef(null)
  const [notePrima, setNotePrima] = useState(entry.notes)
  if (notePrima !== entry.notes) { setNotePrima(entry.notes); setNote(parseNotesAndRpe(entry.notes).text) }

  useEffect(() => {
    if (aperta && noteRef.current) {
      noteRef.current.style.height = 'auto'
      noteRef.current.style.height = `${noteRef.current.scrollHeight}px`
    }
  }, [note, aperta])

  const cat = categoriaDi(entry.workouts?.sections)
  const c = corsia(cat)
  const hasChanges = note !== parsed.text
  const handleSaveNote = async () => {
    setSaving(true)
    await onUpdateNote(entry.id, formatNotesWithRpe(parsed.rpe, note, parsed.gradimento), entry.workouts?.title)
    setSaving(false)
  }

  return (
    <RigaProssimo {...riga} anteprimaNota={parsed.text?.trim() || null} vocale={!!entry.voice_note_url}
      notaAperta={aperta} onNota={() => setAperta(v => !v)}>
      {soloLettura ? (parsed.text ? <p className="px-1 text-sm text-gray-300 whitespace-pre-wrap text-pretty">{parsed.text}</p> : null) : <div className="rounded-2xl bg-[#111] border border-white/[.06] p-3.5 flex flex-col gap-3">
        {entry.voice_note_url ? (
          <div>
            <p className="mb-1.5 text-xs font-bold text-white/80 flex items-center gap-1.5"><Mic size={13} className={c.txt} /> Nota Vocale del Coach</p>
            <CustomAudioPlayer src={entry.voice_note_url} onDelete={() => onDeleteVoiceNote(entry.id)} role={role} />
          </div>
        ) : eStaff(role) ? (
          <div>
            <p className="mb-1.5 text-xs font-bold text-white/80 flex items-center gap-1.5"><Mic size={13} className={c.txt} /> Invia Nota Vocale</p>
            <VoiceRecorder onSave={(blob, ext) => onUploadVoiceNote(entry.id, blob, ext)} />
          </div>
        ) : null}
        <textarea
          ref={noteRef}
          className="w-full bg-transparent border-0 px-1 py-1 text-white placeholder-gray-500 focus:outline-none resize-none text-base overflow-hidden"
          rows={2}
          placeholder="Inserisci o modifica le note dell'atleta su questo workout..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className={`transition-all duration-300 ease-out overflow-hidden ${hasChanges ? 'max-h-16 opacity-100' : 'max-h-0 opacity-0 -mt-3'}`}>
          <div className="flex justify-end">
            <button onClick={handleSaveNote} disabled={saving}
              className={`font-bold px-4 py-1.5 rounded-xl text-sm hover:brightness-110 transition disabled:opacity-50 ${c.bg} ${c.testoSuBg}`}>
              {saving ? 'Salvataggio...' : 'Conferma'}
            </button>
          </div>
        </div>
      </div>}
    </RigaProssimo>
  )
}

function WorkoutEntryCard({ entry, onToggleStatus, onUpdateNote, onRemove, navigate, athleteId, role, onEditAutonomous, onUploadVoiceNote, onDeleteVoiceNote, soloLettura = false }) {
  const parsed = parseNotesAndRpe(entry.notes)
  const [note, setNote] = useState(parsed.text)
  const [saving, setSaving] = useState(false)
  const noteRef = useRef(null)

  useEffect(() => {
    setNote(parseNotesAndRpe(entry.notes).text)
  }, [entry.notes])

  useEffect(() => {
    if (noteRef.current) {
      noteRef.current.style.height = 'auto'
      noteRef.current.style.height = `${noteRef.current.scrollHeight}px`
    }
  }, [note])
  
  const hasChanges = note !== parsed.text

  const scheduledDate = startOfDay(parseISO(entry.completed_date))
  const today = startOfDay(new Date())

  let statusText = 'Da fare'
  let Icon = Circle

  if (entry.status === 'completed') {
    statusText = 'Fatto'
    Icon = CheckCircle2
  } else if (isBefore(scheduledDate, today)) {
    statusText = 'Saltato'
  }

  const rawCat = entry.workouts?.sections?.category || (entry.workouts?.sections?.steps ? 'Running' : 'Hyrox')
  const isAuto = entry.workouts?.sections?.isAutonomous === true || rawCat === 'Autonomo'
  const isEvent = rawCat === 'Event' || entry.workouts?.sections?.isEvent === true
  const isCustom = rawCat === 'Custom' || isAuto
  const category = isEvent ? 'Event' : (isCustom ? 'Custom' : rawCat)
  const isRun = category === 'Running'

  const handleSaveNote = async () => {
    setSaving(true)
    const finalNote = formatNotesWithRpe(parsed.rpe, note, parsed.gradimento)
    await onUpdateNote(entry.id, finalNote, entry.workouts?.title)
    setSaving(false)
  }

  return (
    <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl p-4">
      <div className="flex justify-between items-start mb-3">
        <div 
          className="cursor-pointer group flex-1 pr-4"
          onClick={() => navigate(percorsoSeduta(entry.workouts.id, { atletaId: athleteId, awId: entry.id }))}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <p className={`font-semibold text-white transition underline underline-offset-4 leading-tight ${isEvent ? 'group-hover:text-white decoration-white/50' : isRun ? 'group-hover:text-running decoration-running/50' : isCustom ? 'group-hover:text-custom decoration-custom/50' : 'group-hover:text-brand decoration-brand/50'}`}>
              {entry.workouts.title}
            </p>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border shrink-0 ${isEvent ? 'bg-white text-black border-white' : isRun ? 'bg-running/10 text-running border-running/30' : isCustom ? 'bg-custom/10 text-custom border-custom/30' : 'bg-brand/10 text-brand border-brand/30'}`}>
              {isEvent ? 'Evento / Gara' : category}
            </span>
          </div>
          <p className="text-xs text-muted mt-1.5">
            {format(parseISO(entry.completed_date), 'EEEE d MMMM yyyy', { locale: it })}
          </p>
        </div>
        {!soloLettura && (role !== 'athlete' || isAuto) && (
          <div className="flex items-center gap-1 shrink-0 ml-2">
            {role === 'athlete' && isAuto && onEditAutonomous && (
              <button aria-label="Modifica l'allenamento libero" 
                onClick={(e) => { e.stopPropagation(); onEditAutonomous(entry); }}
                className="tocco-ampio text-muted hover:text-brand transition p-1"
                title="Modifica allenamento libero"
              >
                <Edit size={18} />
              </button>
            )}
            <button aria-label="Elimina l'allenamento" 
              onClick={(e) => { e.stopPropagation(); onRemove(entry.id); }}
              className="tocco-ampio text-muted hover:text-red-500 transition p-1"
              title={isAuto ? "Elimina allenamento libero" : "Rimuovi assegnazione"}
            >
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </div>

      {!soloLettura && <button aria-label="Cambia lo stato dell'allenamento" 
        onClick={() => onToggleStatus(entry.id, entry.status, entry.completed_date)}
        className={`w-full py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition border ${
          entry.status === 'completed' 
            ? 'bg-green-500/10 border-green-500/30 text-green-500 hover:bg-green-500/20' 
            : isBefore(scheduledDate, today)
              ? `bg-[#111] border-[#333] text-muted ${isEvent ? 'hover:border-white hover:text-white' : isRun ? 'hover:border-running hover:text-running' : isCustom ? 'hover:border-custom hover:text-custom' : 'hover:border-brand hover:text-brand'}`
              : `bg-[#2a2a2a] border-[#383838] text-gray-300 ${isEvent ? 'hover:border-white hover:text-white' : isRun ? 'hover:border-running hover:text-running' : isCustom ? 'hover:border-custom hover:text-custom' : 'hover:border-brand hover:text-brand'}`
        }`}
      >
        <Icon size={18} /> {statusText}
      </button>}

      <div className="mt-3 pt-3 border-t border-[#2a2a2a]">
        {soloLettura ? null : entry.voice_note_url ? (
          <div className="mb-3">
            <p className="text-brand text-xs font-bold mb-1.5 flex items-center gap-1"><Mic size={12}/> Nota Vocale del Coach</p>
            <CustomAudioPlayer src={entry.voice_note_url} onDelete={() => onDeleteVoiceNote(entry.id)} role={role} />
          </div>
        ) : eStaff(role) ? (
          <div className="mb-3">
            <p className="text-brand text-xs font-bold mb-1.5 flex items-center gap-1"><Mic size={12}/> Invia Nota Vocale</p>
            <VoiceRecorder onSave={(blob, ext) => onUploadVoiceNote(entry.id, blob, ext)} />
          </div>
        ) : null}
        {parsed.rpe !== '5' && entry.status === 'completed' && (
          <div className="mb-2 inline-flex items-center gap-1.5 bg-[#111] px-2 py-1 rounded border border-[#333]">
            <span className="text-muted text-[11px] font-bold uppercase tracking-wider">Sforzo:</span>
            <span className={`text-xs font-bold ${getRpeColorText(parseInt(parsed.rpe))}`}>{parsed.rpe}/10</span>
          </div>
        )}
        {soloLettura ? (parsed.text ? <p className="text-sm text-gray-300 whitespace-pre-wrap text-pretty">{parsed.text}</p> : null) : <textarea
          ref={noteRef}
          className={`w-full bg-[#2a2a2a] border border-[#383838] rounded-xl px-3 py-2 text-white placeholder-gray-600 focus:outline-none resize-none text-base transition-all duration-200 overflow-hidden ${isEvent ? 'focus:border-white' : isRun ? 'focus:border-running' : isAuto ? 'focus:border-custom' : 'focus:border-brand'}`}
          rows={3}
          placeholder="Inserisci o modifica le note dell'atleta su questo workout..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />}
        <div className={`transition-all duration-300 ease-out overflow-hidden ${hasChanges ? 'max-h-16 opacity-100 mt-2' : 'max-h-0 opacity-0 mt-0'}`}>
          <div className="flex justify-end">
            <button
              onClick={handleSaveNote}
              disabled={saving}
              className={`font-bold px-4 py-1.5 rounded-xl text-sm hover:brightness-110 transition disabled:opacity-50 ${isEvent ? 'bg-white text-black' : isRun ? 'bg-running text-white' : isCustom ? 'bg-custom text-white' : 'bg-brand text-black'}`}
            >
              {saving ? 'Salvataggio...' : 'Conferma'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}




/**
 * ⚠️ `atleta` e `storico` arrivano come PROPS e non da una lettura propria: la
 * scheda li ha già caricati per l'eroe «come sta andando», e una `select` qui
 * dentro sarebbe la seconda copia degli stessi dati a due secondi di distanza.
 */
// L'ultima lista di workout assegnabili letta in questa sessione (21/12/2026):
// la seconda apertura di «Assegna» la mostra subito e intanto la rilegge.
// Legata all'account: un altro coach sullo stesso telefono vede altri workout.
let assegnabiliVisti = null   // { uid, lista }
// Righe disegnate mentre la finestra entra: il resto arriva a animazione finita,
// così l'entrata non si inceppa a disegnare centinaia di righe fuori schermo.
const RIGHE_DURANTE_ENTRATA = 12

// L'avviso dopo un'assegnazione dalla scheda atleta: cosa e quando.
// «Assegnato Hyrox medio · lun 21 dic» · «Assegnati 3 workout · 2 giorni»
function testoAssegnati(scelti, date) {
  const cosa = scelti.length === 1
    ? `Assegnato ${separaCodice(scelti[0].title).nome || scelti[0].title}`
    : `Assegnati ${scelti.length} workout`
  const quando = date.length > 1 ? `${date.length} giorni` : date[0] ? etichettaGiorno(date[0]) : ''
  return quando ? `${cosa} · ${quando}` : cosa
}

function AssignWorkoutModal({ athleteId, atleta, storico, dataIniziale, onClose, onAssigned }) {
  const { user } = useAuth()
  const giaVisti = assegnabiliVisti && assegnabiliVisti.uid === user?.id ? assegnabiliVisti.lista : null
  const [workouts, setWorkouts] = useState(() => giaVisti || [])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(!giaVisti)
  const [entrata, setEntrata] = useState(false)
  // Riserva: con «riduci movimento» l'animazione può non partire, e la fine non arriva mai.
  useEffect(() => { const t = setTimeout(() => setEntrata(true), 400); return () => clearTimeout(t) }, [])
  const [assigning, setAssigning] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)
  // Più giorni (14/12/2026): ogni giorno è un'assegnazione sua (`dateAssegnazione.js`).
  const [assignDates, setAssignDates] = useState(() => [dataIniziale || format(new Date(), 'yyyy-MM-dd')])
  const [selectedWorkouts, setSelectedWorkouts] = useState([])
  const [assignStep, setAssignStep] = useState(1)
  const [previewWorkout, setPreviewWorkout] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    async function fetchW() {
      const { data } = await supabase.from('workouts').select('id, title, date, sections, created_at').order('created_at', { ascending: false })
      const assignableWorkouts = (data || []).filter(w => {
        const cat = w.sections?.category;
        if (cat === 'Event' || w.sections?.isEvent) return false;
        if (w.sections?.isAutonomous) return false;
        return true;
      })
      assegnabiliVisti = { uid: user?.id, lista: assignableWorkouts }
      setWorkouts(assignableWorkouts)
      setLoading(false)
    }
    fetchW()
  }, [user?.id])

  const handleAssign = async () => {
    if (assignDates.length === 0) {
      setAlertInfo({ title: 'Errore', message: 'Seleziona una data per l\'assegnazione', type: 'error' })
      return
    }
    if (selectedWorkouts.length === 0) return
    setAssigning(true)

    // 🔴 Marco non va MAI nel database: le sue sedute restano sul dispositivo,
    // senza notifiche, e il foglio si chiude come sempre.
    const { separaEsempio, aggiungiAssegnatiEsempio, memoriaEsempio, togliAssegnatiEsempioDa } = await import('../lib/atletaEsempio')
    const testo = testoAssegnati(selectedWorkouts, assignDates)
    if (separaEsempio([athleteId]).esempio) {
      const prima = memoriaEsempio(user?.id).assegnati.length
      aggiungiAssegnatiEsempio(user?.id, selectedWorkouts.flatMap(w =>
        assignDates.map(d => ({ titolo: w.title, sections: w.sections, data: d }))))
      onAssigned({ testo, annulla: async () => { togliAssegnatiEsempioDa(user?.id, prima); return true } })
      return
    }

    const assignmentsToInsert = righePerAtleta(athleteId, selectedWorkouts.map(w => w.id), assignDates)
    const { data: newAssignments, error } = await supabase.from('athlete_workouts').insert(assignmentsToInsert)
      .select('id, athlete_id, workout_id, completed_date')

    if (error) {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
      setAssigning(false)
    } else {
      // Le notifiche: una sola, con tutti i workout e le date (21/12/2026). Partono
      // quando l'avviso se ne va senza «Annulla» (`manda`, come nella scheda workout).
      const manda = () => notifichePerAtleta(newAssignments).forEach(corpo => {
        supabase.functions.invoke('send-reminders', { body: corpo }).catch(console.error)
      })
      traccia('workout_assegnato', { quanti_atleti: '1', con_gruppo: false })
      segnalaMomentoNotifiche('coach')
      onAssigned({
        testo, manda,
        annulla: async () => {
          const { error: e } = await supabase.from('athlete_workouts').delete().in('id', (newAssignments || []).map(a => a.id))
          if (e) { manda(); return false }
          return true
        },
      })
    }
  }

  // Memorizzata: senza, ogni tocco su una riga rifaceva la previsione di TUTTI i workout.
  const filtered = useMemo(() => workouts.filter(w =>
    (w.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (w.sections?.category || '').toLowerCase().includes(search.toLowerCase())
  ), [workouts, search])
  const mostrati = entrata ? filtered : filtered.slice(0, RIGHE_DURANTE_ENTRATA)

  // ⚠️ Qui le righe sono WORKOUT e l'atleta è uno solo: lo stato si calcola una
  // volta sola e il carico previsto una volta per workout. È il verso opposto
  // della scheda del workout, dove l'atleta cambia a ogni riga — ed è la ragione
  // per cui `statoAtleta` è separato da `avvisoAssegnazione`.
  // Una previsione per data; la lista dei workout mostra la prima.
  const previsioniPerData = useMemo(
    () => (atleta ? assignDates.map(data => ({ data,
      previsione: previsioneWorkout(atleta, storico || [], filtered, { data }) })) : null),
    [atleta, storico, filtered, assignDates])
  const previsione = previsioniPerData ? previsioniPerData[0].previsione : null

  const chiudiFoglio = () => { onClose(); setSelectedWorkouts([]); setAssignStep(1) }
  const nomeDi = (w) => separaCodice(w.title).nome || w.title

  return (
    <>
      {/* Il foglio «Assegna workout» della scheda atleta (21/12/2026): la stessa cornice
          dei fogli dell'app e lo stesso disegno del foglio della scheda workout. */}
      <CorniceFoglio titolo="Assegna workout" onChiudi={chiudiFoglio}
        sottotitolo={assignStep === 1
          ? (selectedWorkouts.length ? (selectedWorkouts.length === 1 ? '1 workout scelto' : `${selectedWorkouts.length} workout scelti`) : 'Scegli cosa dargli')
          : 'Scegli il giorno'}>
        {assignStep === 1 ? (
          // Altezza fissa al primo passo: la lista che arriva non fa saltare il foglio.
          <div className="flex flex-col gap-3 min-h-[min(68dvh,640px)]">
              {/* «Crea nuovo workout» (07/12/2026): da Assegna si sceglie un workout
                  della lista OPPURE se ne crea uno nuovo, già per questo atleta e per il
                  giorno scelto. Prima era il «+» accanto ad Assegna, ora tasto dell'IA. */}
              <button type="button"
                onClick={() => { onClose(); navigate(`/create?athlete_id=${athleteId}${dataIniziale ? `&date=${dataIniziale}` : ''}`) }}
                className="w-full flex items-center justify-center gap-2 h-12 rounded-2xl border-[1.5px] border-dashed border-brand/50
                           text-brand text-[14.5px] font-extrabold hover:bg-brand/[.06] transition active:scale-[.99]">
                <Plus size={18} aria-hidden="true" />Crea nuovo workout
              </button>
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input type="search" aria-label="Cerca un workout" placeholder="Cerca workout…" value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full bg-[#111] border border-[#333] text-white h-12 pl-10 pr-4 rounded-2xl focus:outline-none focus:border-brand text-base placeholder:text-gray-600" />
              </div>
              {loading ? (
                // Righe finte della stessa altezza: quando arriva la lista niente si sposta.
                <div className="flex flex-col gap-2">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} aria-hidden="true" className="h-[64px] shrink-0 rounded-2xl bg-white/[.035] border border-white/[.07] animate-pulse" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <p className="text-muted text-sm text-center py-4">Nessun workout trovato.</p>
              ) : (
                <>
                  <div className="flex justify-between items-center px-1 pt-1">
                    <span className={LABEL}>Workout</span>
                    <button type="button"
                      onClick={() => { vibraScelta(); setSelectedWorkouts(selectedWorkouts.length === filtered.length ? [] : [...filtered]) }}
                      className="text-brand text-[13px] font-bold hover:brightness-110"
                    >
                      {selectedWorkouts.length === filtered.length ? 'Deseleziona tutti' : 'Seleziona tutti'}
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                  {mostrati.map(w => {
                    const isSelected = selectedWorkouts.some(sw => sw.id === w.id);
                    const alterna = () => {
                      vibraScelta()
                      setSelectedWorkouts(isSelected ? selectedWorkouts.filter(sw => sw.id !== w.id) : [...selectedWorkouts, w])
                    }
                    return (
                      <div key={w.id} role="button" tabIndex={0} aria-pressed={isSelected}
                        onClick={alterna}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alterna() } }}
                        className={`min-h-[64px] flex items-center gap-2 pl-4 pr-3 py-2.5 rounded-2xl border text-left transition cursor-pointer ${
                          isSelected ? 'bg-brand/10 border-brand/60' : 'bg-white/[.035] border-white/[.07] hover:border-white/20'}`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-[15px] font-extrabold text-white truncate">{w.title}</p>
                          <p className="text-[12.5px] font-medium text-muted truncate mt-0.5">{w.date && isValid(parseISO(w.date)) ? format(parseISO(w.date), 'EEE d MMM', { locale: it }) : 'Data sconosciuta'} · {w.sections?.category || 'Generico'}</p>
                          <RigaAvviso avviso={previsione?.avvisi.get(w.id)} />
                        </div>
                        <button type="button" aria-label="Duplica il workout" title="Duplica e modifica"
                          onClick={(e) => { e.stopPropagation(); navigate(`/create?duplicate=${w.id}&athlete_id=${athleteId}`); }}
                          className={`tocco-ampio shrink-0 w-8 h-8 rounded-full ${VETRO} text-gray-300 hover:text-white flex items-center justify-center transition`}>
                          <Copy size={15} aria-hidden="true" />
                        </button>
                        <button type="button" aria-label="Anteprima del workout" title="Anteprima"
                          onClick={(e) => { e.stopPropagation(); setPreviewWorkout(w); }}
                          className={`tocco-ampio shrink-0 w-8 h-8 rounded-full ${VETRO} text-gray-300 hover:text-white flex items-center justify-center transition`}>
                          <Eye size={15} aria-hidden="true" />
                        </button>
                        <span className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition ${isSelected ? 'bg-brand border-brand' : 'border-white/20 bg-black/30'}`}>
                          {isSelected && <Check size={14} strokeWidth={3} className="text-black" aria-hidden="true" />}
                        </span>
                      </div>
                    )
                  })}
                  </div>
                </>
              )}
              {selectedWorkouts.length > 0 && (
                <div className="sticky -bottom-5 -mx-4 px-4 pt-4 -mb-5 pb-5 mt-auto bg-gradient-to-t from-[#141416] from-70% to-transparent">
                  <button type="button" onClick={() => { vibraScelta(); setAssignStep(2) }} className={`${BOTTONE_BRAND} w-full`}>
                    Procedi ({selectedWorkouts.length})
                  </button>
                </div>
              )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className={`${LABEL} px-1`}>Cosa</span>
              <div className={`${RIGA} px-4 py-3 flex items-center gap-3`}>
                <Dumbbell size={18} className="shrink-0 text-brand" aria-hidden="true" />
                <span className="flex-1 min-w-0 text-[15px] font-extrabold text-white truncate">
                  {selectedWorkouts.length === 1 ? nomeDi(selectedWorkouts[0]) : `${selectedWorkouts.length} workout`}
                </span>
                <button type="button" onClick={() => setAssignStep(1)}
                  className="shrink-0 text-brand text-[13px] font-bold hover:brightness-110">
                  Cambia
                </button>
              </div>
            </div>
            <SceltaDate date={assignDates} onChange={setAssignDates} />

            {/* ⚠️ L'avviso NON blocca: «Conferma» resta com'era. Un avviso che
                impedisce un gesto è un avviso che si impara a disattivare, e
                questo è costruito su una stima. */}
            {(previsioniPerData || []).flatMap(({ data, previsione: p }) => selectedWorkouts
              .map(w => ({ w, avviso: p?.avvisi.get(w.id) }))
              .filter(({ avviso }) => avviso)
              .map(({ w, avviso }) => {
                // Con più date l'avviso dice anche il giorno.
                const parti = [
                  assignDates.length > 1 ? etichettaGiorno(data) : null,
                  selectedWorkouts.length > 1 ? w.title : null,
                ].filter(Boolean)
                return (
                  <AvvisoEsteso key={`${data}-${w.id}`} avviso={avviso}
                    nome={parti.length ? parti.join(' · ') : null} />
                )
              }))}

            <div className="flex gap-3 mt-1">
              <button type="button" onClick={() => setAssignStep(1)} className={BOTTONE_QUIETO}>
                Indietro
              </button>
              <button type="button" onClick={handleAssign} disabled={assigning} className={`${BOTTONE_BRAND} disabled:opacity-50`}>
                {assigning ? 'Assegno…' : assignDates.length > 1 ? `Conferma (${assignDates.length} date)` : 'Conferma'}
              </button>
            </div>
          </div>
        )}
      </CorniceFoglio>

      {/* MODAL ANTEPRIMA WORKOUT */}
      {previewWorkout && (
        <div className="fixed inset-0 bg-black/90 z-[110] flex items-center justify-center p-4 velo-in">
          <div className={`${CARD} w-full max-w-md flex flex-col modal-transition`} style={{ maxHeight: 'calc(100vh - 40px)' }}>
            <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]">
              <p className="text-white font-bold text-lg truncate pr-4">{previewWorkout.title}</p>
              <button aria-label="Chiudi l'anteprima" onClick={() => setPreviewWorkout(null)} className="tocco-ampio text-muted hover:text-white shrink-0"><X size={20} /></button>
            </div>
            <div className="overflow-y-auto p-5 flex flex-col gap-3">
              {(() => {
                const s = previewWorkout.sections || {};
                const isRun = s.category === 'Running' || s.steps;
                const blocks = s.blocks || [];
                const steps = s.steps || s.main?.steps || [];
                
                if (isRun) {
                  if (steps.length === 0) return <p className="text-muted text-sm">Nessun dettaglio disponibile.</p>;
                  return steps.map((step, i) => (
                    <div key={i} className="bg-[#2a2a2a] p-3 rounded-xl border border-[#383838]">
                      <p className="text-running font-bold text-xs uppercase mb-1">{step.type === 'repeat' ? `${nomeFase(step)} (${step.rounds}x)` : nomeFase(step) || step.type}</p>
                      {step.type === 'repeat' ? (
                        <div className="text-sm text-white flex flex-col gap-1">
                          {partiRipetuta(step).map(p => (
                            <p key={p.id}><span className="text-gray-400">{etichettaParte(p)}:</span> {durataLeggibile(p.duration)} {p.pace ? <span className="text-muted text-xs">@{p.pace}</span> : ''}</p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-white">{durataLeggibile(step.duration)} {step.pace ? <span className="text-muted text-xs ml-1">@{step.pace}</span> : ''}</p>
                      )}
                      {step.notes && <p className="text-gray-400 text-xs mt-1.5 italic">"{step.notes}"</p>}
                    </div>
                  ));
                } else {
                  if (blocks.length === 0) return <p className="text-muted text-sm">Nessun dettaglio disponibile.</p>;
                  return blocks.map((b, i) => {
                    let shortTitle = b.type;
                    if (b.type === 'EMOM') shortTitle = `EMOM ${b.params?.rounds ? b.params.rounds + 'x' : ''}`;
                    else if (b.type === 'AMRAP') shortTitle = `AMRAP ${b.params?.duration || ''}`;
                    else if (b.type === 'ON/OFF') shortTitle = `ON/OFF ${b.params?.rounds ? b.params.rounds + 'x ' : ''}• ${b.params?.on || ''}/${b.params?.off || ''}`;
                    else if (b.type === 'For Time') shortTitle = `FOR TIME ${b.params?.timecap ? (giriForTime(b) ? `• ${giriForTime(b)}x ` : '') + '• ' + b.params.timecap : (b.params?.rounds ? b.params.rounds + 'x' : '')}`;
                                       else if (b.type === 'Interval') shortTitle = `INTERVAL ${b.params?.rounds ? b.params.rounds + 'x' : ''}`;

                    else if (b.type === 'WarmUp') shortTitle = `WARM UP ${b.params?.duration ? '• ' + b.params.duration : ''}`;
                    else if (b.type === 'Rest') shortTitle = `REST ${b.params?.duration ? '• ' + b.params.duration : ''}`;
                    else if (b.type === 'Cash In' || b.type === 'Cash Out') shortTitle = b.type.toUpperCase();

                    return (
                      <div key={i} className="bg-[#2a2a2a] p-3 rounded-xl border border-[#383838]">
                        <p className="text-brand font-bold text-xs uppercase mb-1.5">{shortTitle}</p>
                        {['WarmUp', 'Rest'].includes(b.type) ? (
                          b.notes && <p className="text-sm text-gray-300">{b.notes}</p>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            {(b.exercises || []).map((ex, j) => {
                              const detail = ex.exTime && ex.exTime !== '-' ? ex.exTime : ((ex.meters && ex.meters !== '-') ? ex.meters : (ex.reps && ex.reps !== '-' ? `${ex.reps} reps` : ''));
                              const pace = ex.ergoPace && ex.ergoPace !== '-' && ex.ergoPace !== 'Libero' ? `@ ${ex.ergoPace}` : '';
                              return (
                                <p key={j} className="text-sm text-white leading-tight">
                                  <span className="font-medium">{ex.name}</span>
                                  {(detail || pace || ex.kg || testoBox(ex)) && (
                                    <span className="text-gray-400 text-xs ml-1">
                                      {detail} {pace} {ex.kg ? `· ${ex.kg}kg` : ''} {testoBox(ex) ? `· ${testoBox(ex)}` : ''}
                                    </span>
                                  )}
                                </p>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  });
                }
              })()}
            </div>
            <div className="p-4 border-t border-[#2a2a2a] flex flex-col gap-2">
              <button 
                onClick={() => {
                  const isAlreadySelected = selectedWorkouts.some(sw => sw.id === previewWorkout.id);
                  if (!isAlreadySelected) setSelectedWorkouts([...selectedWorkouts, previewWorkout]);
                  setPreviewWorkout(null);
                }}
                className="w-full py-3 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition shadow-lg shadow-brand/20"
              >
                Seleziona questo Workout
              </button>
              <button 
                onClick={() => {
                  navigate(`/create?duplicate=${previewWorkout.id}&athlete_id=${athleteId}`);
                  setPreviewWorkout(null);
                }}
                className="w-full py-3 bg-[#2a2a2a] border border-[#383838] text-white font-bold rounded-xl hover:border-brand hover:text-brand transition flex items-center justify-center gap-2"
              >
                <Copy size={18} /> Duplica e Modifica
              </button>
            </div>
          </div>
        </div>
      )}

      {alertInfo && <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />}
    </>
  )
}

/**
 * Il tasto dell'IA accanto ad «Assegna» (07/12/2026): stessa forma del vecchio «+»
 * (BottoneQuadrato), nel viola dell'IA, perché si riconosca per quello che fa.
 */
function BottoneIA({ onClick, bloccata = false }) {
  return (
    <button type="button" onClick={onClick} aria-label={bloccata ? 'IA non ancora attiva' : "Chiedi all'IA"} title={bloccata ? 'IA non ancora attiva' : "Chiedi all'IA"}
      className="shrink-0 w-[52px] h-[52px] rounded-2xl bg-ia/[.14] border border-ia/45 text-ia flex flex-col items-center justify-center gap-0.5
                 shadow-[0_10px_22px_-10px_rgba(168,85,247,.7)] hover:bg-ia/[.22] transition active:scale-[.97]">
      {/* Bloccata (18/12/2026): sotto il lucchetto la parola, il simbolo da solo non bastava. */}
      {bloccata
        ? <><Lock size={17} aria-hidden="true" /><span aria-hidden="true" className="text-[9px] font-extrabold leading-none uppercase tracking-wide">Non attiva</span></>
        : <Sparkles size={21} aria-hidden="true" />}
    </button>
  )
}
