import { eStaff } from '../lib/ruoli'
import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react'
import { createPortal } from 'react-dom'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { supabase } from '../supabaseClient'
import { beepURI, audioBeep } from '../lib/beepWav'
import { traccia } from '../lib/avvioStatistiche'
import { categoriaPerStatistiche } from '../lib/categoriaStatistiche'
import { useImbuto, useFoglioSubito, percentualeTimer } from '../useImbuto'
import { CalendarClock, ChevronUp, Download, Timer, Users, X, User, Send, Edit, Trash2, AlertTriangle, Check, BicepsFlexed, Copy, CheckCircle2, CalendarDays, Mic, Play, Pause, MonitorUp, StepForward, StepBack, Volume2, VolumeX, ChevronDown, WifiOff, ClipboardList, Undo2, Image as ImmagineIcona, Share2, HeartPulse, UserPlus, Plus, ChevronRight } from 'lucide-react'
import { format, parseISO, isValid, isBefore, startOfDay } from 'date-fns'
import { it } from 'date-fns/locale'
import { CustomAlert, CustomConfirm } from '../components/CustomModals'
import PillolaTu from '../components/PillolaTu'
import PillolaEsempio from '../components/PillolaEsempio'
import FoglioCollegaTV from '../components/FoglioCollegaTV'
import FoglioChiediTV from '../components/FoglioChiediTV'
import FoglioTVCollegate from '../components/FoglioTVCollegate'
import { mostraAvviso } from '../lib/avviso'
import CustomDatePicker from '../components/CustomDatePicker'
import { useAuth } from '../App'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { DOMANDE, TONI_RISPOSTA, parolaRisposta, punteggio, fasciaComeStai, daChiedereOggi, leggiComeStai, salvaComeStai, leggiSaltato, segnaSaltato, leggiRisposto, segnaRisposto, tieniPostoComeStai } from '../lib/comeStai'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { salvaInGalleria } from '../lib/galleria'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { Network } from '@capacitor/network'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { battito, vibraRichiamo, vibraSuccesso, vibraScelta } from '../lib/aptica'
import { GIORNI_CESTINO, finisceNelCestino } from '../lib/cestino'
import { cestinoDisponibile } from '../lib/cestinoDb'

// 🔴 jspdf e html-to-image si caricano SOLO quando si esporta, e non è una
// rifinitura: importati in testa finivano nel chunk della scheda, che pesava
// 480 KB più le loro dipendenze (html2canvas 200 KB, index.es 151 KB). Erano
// ~830 KB da scaricare e soprattutto da PARSARE, su un WKWebView, per aprire
// una pagina che nella stragrande maggioranza dei casi si limita a leggere i
// blocchi — mentre PDF e story Instagram sono due voci del menu che quasi
// nessuna apertura tocca. È il grosso dell'attesa muta fra una pagina e
// l'altra: `BrowserRouter` avvolge la navigazione in `startTransition`, quindi
// finché il chunk non è pronto resta a schermo la pagina PRECEDENTE, immobile
// e senza alcun segnale (CLAUDE.md §9-noviesdecies).
//
// ⚠️ L'import dinamico va tenuto dentro le funzioni di export: riportarlo in
// testa non dà nessun errore, rimette solo mezzo megabyte davanti a ogni
// apertura di scheda. Il modulo resta poi in cache, quindi il secondo export
// non paga niente.
const caricaPdf = () => import('jspdf').then(m => m.default)
const caricaGrafica = () => import('html-to-image')
import { blockHint } from '../lib/blockHints'
import { generaTitolo, titoloOppureGenerato, titoliDelGiorno } from '../lib/workoutTitle'
import { durataDaMostrare, durataLibera, sezioniDaSalvare, testoDurata } from '../lib/durataLibera'
import { parseNotesAndRpe, formatNotesWithRpe } from '../lib/rpe'
import { ERGOMETERS, escludiDallaRubrica } from '../lib/constants'
import { testoBox } from '../lib/esercizi'
import { sincronizzaBadge } from '../lib/badge'
import { isVoiceNoteValid } from '../lib/notaVocale'
import { buildTimerSequence, getNormalizedBlocks, haTimerGuidato } from '../lib/timerSequence'
import { avanzaSequenza, tornaIndietro, puoTornareIndietro, beepCorto } from '../lib/avanzaTimer'
import { suonaSopraLaMusica, ripristinaSessioneAudio } from '../lib/sessioneAudio'
import { liveActivityDaChiedere, liveActivityAttiva, salvaPreferenzaLiveActivity, statoLiveActivity, programmaLiveActivity, avviaLiveActivity, aggiornaLiveActivity, chiudiLiveActivity } from '../lib/liveActivity'
import FoglioLiveActivity from '../components/FoglioLiveActivity'
import FoglioPersoneTV from '../components/FoglioPersoneTV'
import { bloccoPerPersone, bloccoAScaglioni, blocchiATurni, beepDegliAltri, personeRicordate, ricordaPersone, nuovaPersona, MAX_PERSONE } from '../lib/personeTV'
import { tvCollegate, tvRicordate, ricordaTV, aggiungiTV, togliTV, MAX_TV } from '../lib/codiceTV'
import { collegaSessioneTV, scollegaSessioneTV } from '../lib/sessioneTV'
import { BRAND, RUNNING, GYM, coloreCategoria, conVelo } from '../lib/colori'
import CustomAudioPlayer from '../components/CustomAudioPlayer'
import RpeModal from '../components/RpeModal'
import RigaScarpa from '../components/RigaScarpa'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
// Il tutorial del coach (capitolo1.js): i `data-guida` del foglio «Assegna» e i segnali dei passi «fai».
import { segnalaTutorial, tutorialInCorso } from '../lib/tutorialEventi'
import { useScarpaCompletamento } from '../useScarpaCompletamento'
import { useSfidaCompletamento } from '../useSfidaCompletamento'
import FoglioSposta from '../components/FoglioSposta'
import { puoSpostare, spostaAssegnazione, avvisaCoachSpostamento, daAvvisare, avvisaAtletiSpostamento, spostaDalCoach } from '../lib/spostaAllenamento'
import RecapAllenamento from '../components/RecapAllenamento'
import VoiceRecorder from '../components/VoiceRecorder'
import { BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_PERICOLO, BOTTONE_QUIETO, CARD, CARTA_MODALE,
         LABEL, RIGA, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA, VETRO } from '../lib/stiliCard'
import CorniceFoglio from '../components/CorniceFoglio'
import { corsia } from '../lib/categorie'
import { accodaSuStorage } from '../lib/offlineQueue'
import { rpeDichiarato } from '../lib/rpe'
import { gradimentoDi, riepilogoGradimento } from '../lib/gradimento'
import { durataBlocco, mmss, minutiStimati, BLOCCHI_DI_LAVORO } from '../lib/stimaWorkout'
import { caricoPrevisto, previsioneSquadra, finestraPrevisione, testoAvviso } from '../lib/previsione'
import RigaOrologio from '../components/RigaOrologio'
import RigaAutore from '../components/RigaAutore'
// Pigra: la card serve solo dove c'è un'attività dell'orologio, e il chunk
// della scheda deve restare leggero (CLAUDE.md §2).
const CardDaGarmin = lazy(() => import('../components/CardDaGarmin'))
// «Vedi la corsa»: grafici e tabelle solo per chi lo apre.
const FoglioCorsaGarmin = lazy(() => import('../components/FoglioCorsaGarmin'))
import { FUNZIONE_CORSA, dettagliCorsa } from '../lib/corsaGarmin'
import { useFunzione } from '../useFunzione'
import { annullaAbbinamento, minutiVeri, fonteVisibile, fonteAttivita, leggiAttivitaAssegnazione } from '../lib/attivitaGarmin'
import { RigaAvviso, AvvisoEsteso, PrevisioneNonDisponibile } from '../components/PrevisioneUI'
import { sottotitoloBlocco } from '../lib/rigaBlocco'
import { recapStoria } from '../lib/recapStoria'
import { apriStoriaDaScreenshot, ascoltaScreenshot } from '../lib/catturaSchermo'
import { riepilogoGym, righeTestoGym, gruppiPerElenco } from '../lib/gym'
import { etichetteStazioni } from '../lib/stazioniEmom'
import { poiDi, nomeRiga, specificheRiga } from '../lib/tempoCheResta'
import { haIncremento, testoAumento, testoForTime, giriForTime } from '../lib/incremento'
import { daChiedere, leggiIgnorate, tempoDallaNota, senzaRisultato, conRisultatoDi } from '../lib/risultatoGara'
// «Com'è andata?» sulle gare HYROX già corse: pigro, perché compare solo lì
// e il chunk della scheda ha un peso da rispettare (CLAUDE.md §2).
const RisultatoGara = lazy(() => import('../components/RisultatoGara'))
// Il foglio di «Come stai oggi» si apre al massimo una volta al giorno: pigro,
// come gli altri pezzi che la scheda non mostra all'apertura (CLAUDE.md §2).
const FoglioComeStai = lazy(() => import('../components/FoglioComeStai'))
const DurataSeduta = lazy(() => import('../components/DurataSeduta'))
// Il foglio «Solo per Marco / Per tutto il gruppo» in prova, per il tutorial del coach.
const FoglioPerChi = lazy(() => import('../components/scheletri/FoglioPerChi'))
// La scheda da palestra (13/10/2026): pigra, la scaricano solo i workout Gym.
const SchedaGymUI = lazy(() => import('../components/SchedaGymUI'))
const StatisticheGara = lazy(() => import('../components/RisultatoGara').then(m => ({ default: m.StatisticheGara })))
// PUSHFIT CHALLENGE: il cronometro suo al posto del timer guidato (pigro, come tutta la challenge).
const SessioneChallenge = lazy(() => import('../components/challenge/TimerChallenge'))
// Dopo la fine, con la TV ancora collegata: tempo o classifica sulla TV (15/12/2026).
const TelecomandoTV = lazy(() => import('../components/challenge/TelecomandoTV'))
import { eChallenge, tempoChallengeSulWorkout } from '../lib/challenge'
import { primoDelTentativo } from '../lib/primoDelTentativo'
import { tentativoInCoda } from '../lib/codaChallenge'
import { riprovaChallenge } from '../useRiprovaChallenge'
import {
  GraficaStoria, FoglioStoria, LARGHEZZA_STORIA, ALTEZZA_STORIA, FATTORE_STORIA,
} from '../components/StoriaUI'
// Il riepilogo, la barra fissa e la spina dei blocchi sono LO STESSO codice
// dello step 2 del builder: il coach deve ritrovare in lettura ciò che ha
// visto in scrittura, e due copie divergerebbero al primo ritocco.
import { RiepilogoWorkout, BarraAzioni, CtaPrimaria, BottoneQuadrato } from '../components/CreaWorkoutUI'
import { partiRipetuta, etichettaParte, durataLeggibile } from '../lib/ripetute'
import { nomeFase, modoRiscaldamento } from '../lib/riscaldamentoCorsa'
import { filtraPerNome, primaIo } from '../lib/rigaAtleta'
import FoglioAssegnati from '../components/FoglioAssegnati'
import FoglioAtletaAssegnato from '../components/FoglioAtletaAssegnato'
import { riscontroAssegnazione } from '../lib/riscontroAtleta'
import { leggiTemplatePdf, intestazioneCoach, scriviNoteAggiuntive } from '../lib/templatePdf'
import { CampoRicerca } from '../components/ArchivioUI'
import { ChipGruppi, FoglioNomeGruppo } from '../components/GruppiUI'
import { alternaGruppo, gruppoUguale } from '../lib/gruppiAtleti'
import { creaGruppo } from '../lib/gruppiAtletiDb'
import {
  TestataScheda, ScheletroWorkout, BottoneIndietro, BottoneMenu, BottoneTV, MenuScheda, TitoloScheda, AvvisoRiscaldamento,
  BloccoScheda, RigaEsercizio, IntestazioneSezione, CardNota, EsitoCompletato,
  RigaAssegnazione, ElencoAssegnazioni, MAX_RIGHE_ASSEGNAZIONI, RIGHE_ASSEGNAZIONI_ANTEPRIMA, BottoneTuttiAssegnati, GradimentoWorkout, CtaVetro, BottoneStoria,
} from '../components/WorkoutDetailUI'
import { NOME_APP, MARCHIO_PRIMA, MARCHIO_SECONDA } from '../lib/marchio'
import { segnalaMomentoNotifiche } from '../lib/permessoNotifiche'
import logoPng from '../assets/marchio/pushfit-logo.png'
import Logo from '../components/Logo'
import InterruttoreTapis from '../components/InterruttoreTapis'
import { stepsTapis, haRitmiConvertibili } from '../lib/tapisRoulant'
import { scegliAssegnazione, percorsoSeduta } from '../lib/assegnazioneScelta'
import { righeAssegnazione, notifichePerAtleta, etichettaGiorno } from '../lib/dateAssegnazione'
import SceltaDate from '../components/SceltaDate'

/** Il logo come data URL per jsPDF; null se non si carica (il PDF scrive il nome). */
async function logoPerPdf() {
  try {
    const blob = await (await fetch(logoPng)).blob()
    return await new Promise((ok, ko) => {
      const r = new FileReader()
      r.onload = () => ok(r.result)
      r.onerror = ko
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

const getIntensityColor = (val) => {
  const num = parseInt(val, 10);
  if (isNaN(num)) return 'text-muted';
  if (num <= 3) return 'text-green-400';
  if (num <= 6) return 'text-yellow-400';
  if (num <= 8) return 'text-orange-500';
  return 'text-red-500';
}

const getPdfIntensityColor = (val) => {
  const num = parseInt(val, 10);
  if (isNaN(num)) return [156, 163, 175];
  if (num <= 3) return [74, 222, 128];
  if (num <= 6) return [250, 204, 21];
  if (num <= 8) return [249, 115, 22];
  return [239, 68, 68];
}

const timeToSeconds = (timeStr) => {
  if (!timeStr) return 0;
  const str = String(timeStr);
  const parts = str.split(':')
  if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10)
  return 0
}
const formatTime = (totalSeconds) => {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  if (s === 0) return `${m} min`
  return `${m}:${s.toString().padStart(2, '0')} min`
}


const getBlockTitle = (block) => {
  const formatVal = v => (v && !v.includes('min') && !v.includes('sec')) ? `${v} min` : (v || '1:00 min')

  if (['WarmUp', 'Rest'].includes(block.type)) return block.type
  if (block.type === 'ON/OFF') {
    const onSec = timeToSeconds(block.params?.on || '1:00') || 60
    const offSec = timeToSeconds(block.params?.off || '1:00') || 60
    let rounds = parseInt(block.params?.rounds, 10)
    if (isNaN(rounds) && block.params?.total) {
      rounds = Math.ceil(timeToSeconds(block.params.total) / (onSec + offSec))
    }
    rounds = rounds || 10
    // I round sono giri del circuito: ogni giro fa tutti gli esercizi (`durataBlocco`).
    const intervalli = rounds * Math.max(block.exercises?.length || 0, 1)
    return `ON/OFF · ${formatVal(block.params?.on)} ON / ${formatVal(block.params?.off)} OFF · ${rounds} rounds · ${formatTime((onSec + offSec) * intervalli)}`
  }
  if (block.type === 'EMOM') {
    const intervalSec = timeToSeconds(block.params?.interval || '1:00') || 60
    const rounds = parseInt(block.params?.rounds || '10', 10) || 10
    return `EMOM · ${formatVal(block.params?.interval)} x ${rounds} rounds · ${formatTime(intervalSec * rounds)}`
  }
  if (block.type === 'AMRAP') {
     const dur = block.params?.duration || '10:00'
     // L'incremento a ogni giro (src/lib/incremento.js) si dice nel titolo.
     const conIncremento = haIncremento(block) ? ' · con incremento' : ''
     return dur.includes('min') ? `AMRAP · ${dur}${conIncremento}` : `AMRAP · ${dur} min${conIncremento}`
  }
  if (block.type === 'For Time') {
    // Il For Time è a time cap (dal 15/10/2026), con i suoi giri se ne ha
    // (dal 28/10/2026); i vecchi restano a round.
    const tempo = block.params?.timecap ? testoForTime(block) : `${block.params?.rounds || '1'} rounds`
    return `For Time · ${tempo}${haIncremento(block) ? ' · con incremento' : ''}`
  }
    if (block.type === 'Interval') return `Interval · ${block.params?.rounds || '1'} rounds`

  if (['Cash In', 'Cash Out'].includes(block.type)) {
    const rounds = block.params?.rounds || '1';
    const rest = (parseInt(rounds, 10) > 1 && block.params?.rest && block.params.rest !== '-') ? ` · ${block.params.rest} rest` : '';
    return rounds !== '1' ? `${block.type} · ${rounds} rounds${rest}` : block.type;
  }
  return block.type
}


const getRpeColorText = (val) => {
  if (val <= 3) return 'text-green-500';
  if (val <= 6) return 'text-yellow-400';
  if (val <= 8) return 'text-orange-500';
  return 'text-red-500';
}

const isErgo = (name) => ERGOMETERS.includes(name)


const getEmojiDataURL = (emoji) => {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 64, 64)
  ctx.font = '48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(emoji, 32, 36)
  return canvas.toDataURL('image/png')
}


// I tre beep: src/lib/beepWav.js (gli stessi byte di sempre).
let shortBeepURI = null;
let longBeepURI = null;
let longerBeepURI = null;
if (typeof window !== 'undefined') {
  shortBeepURI = beepURI(600, 200);
  longBeepURI = beepURI(1200, 1000);
  longerBeepURI = beepURI(1200, 1500);
}

// `conEsempio`: Marco, l'atleta di esempio, nel foglio «Assegna». Senza la prop
// c'è finché il coach non l'ha nascosto; la guida passa `true` per mostrarlo comunque.
// L'avviso dopo un'assegnazione: chi e quando.
// «Assegnato a Marco · lun 21 dic» · «Assegnato a 3 atleti · 2 giorni»
const fraseAssegnato = ({ quanti, nome, date }) => {
  const chi = quanti > 1 ? `${quanti} atleti` : (nome || "all'atleta")
  const quando = date.length > 1 ? `${date.length} giorni` : date[0] ? etichettaGiorno(date[0]) : ''
  return `Assegnato a ${chi}${quando ? ` · ${quando}` : ''}`
}

export default function WorkoutDetail({ conEsempio } = {}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const indietro = useIndietro('/')
  const [searchParams, setSearchParams] = useSearchParams()
  const queryAthleteId = searchParams.get('athlete_id')
  // Il workout di una lezione del centro (piano 3): la riga si cerca per lezione.
  const queryLezione = searchParams.get('lezione')
  // Quale assegnazione, se lo stesso workout è dato alla stessa persona su più
  // giorni (14/12/2026, `assegnazioneScelta.js`). Senza, si sceglie la più sensata.
  const queryAw = searchParams.get('aw')
  const { role, user } = useAuth()
  // Sul desktop (solo coach, src/useDesktop.js) la scheda va su due colonne:
  // stessi pezzi del telefono, disposti diversamente.
  const desktop = eDesktop(useSchermoLargo(), role)
  const isOwnProfile = queryAthleteId === user?.id
  // Un workout di Marco, l'atleta di esempio (src/lib/atletaEsempio): si legge dai
  // dati locali e resta in sola lettura. Mai una chiamata al database col suo id.
  const esempioW = eEsempio(id)
  // `?prova_per_chi=1` su una seduta di Marco: il tutorial del coach (capitolo2.js,
  // tappa E) mostra il foglio «Solo per Marco / Per tutto il gruppo» in modalità
  // esempio, che non scrive niente. Il builder resta fuori: salva sempre nel database.
  const provaPerChi = esempioW && searchParams.get('prova_per_chi') === '1'
  const chiudiProvaPerChi = () => {
    const p = new URLSearchParams(searchParams)
    p.delete('prova_per_chi')
    setSearchParams(p, { replace: true })
  }

  const [workout, setWorkout] = useState(null)
  const [loading, setLoading] = useState(true)
  // «Outdoor | Tapis roulant» della Corsa: solo a schermo, parte da Outdoor (src/lib/tapisRoulant.js).
  // Si ricorda PER QUALE workout è stato scelto: un'altra corsa aperta senza
  // smontare la pagina (stessa rotta, id diverso) riparte da Outdoor da sola.
  const [tapisPer, setTapisPer] = useState(null)
  const tapis = tapisPer !== null && tapisPer === id
  const setTapis = (scelto) => setTapisPer(scelto ? id : null)
  const igRef = useRef(null)

  const [assignModalOpen, setAssignModalOpen] = useState(false)
  // Statistiche d'uso, imbuto `assegna` (spec §5.2): foglio_aperto → atleti_scelti
  // («Procedi») → assegnato · oppure chiuso. E il foglio chiuso entro 2 s (§5.3).
  const imbutoAssegna = useImbuto('assegna')
  const assegnaFatto = useFoglioSubito('assegna', assignModalOpen)
  const [athletes, setAthletes] = useState([])
  const [assigning, setAssigning] = useState(false)
  const [athleteNote, setAthleteNote] = useState(null)
  const [editingNote, setEditingNote] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // C'è il cestino nel database? (docs/memoria/cestino.md) Finché non si sa, la
  // conferma dice il testo di sempre.
  const [conCestino, setConCestino] = useState(false)
  useEffect(() => {
    if (role === 'athlete') return undefined
    let vivo = true
    cestinoDisponibile().then(si => { if (vivo) setConCestino(si) }).catch(() => {})
    return () => { vivo = false }
  }, [role])
  // Quante persone ha raggiunto l'ultima assegnazione (Marco compreso): lo dice la riuscita.
  const [deleting, setDeleting] = useState(false)
  const [alertInfo, setAlertInfo] = useState(null)
  const [confirmInfo, setConfirmInfo] = useState(null)
  // «Scarpe da corsa» (spec §2 e §5): la scarpa legata a una corsa completata.
  // Solo chi è sui PROPRI allenamenti (dal 18/11/2026 anche il coach che si
  // allena); il coach che guarda o completa per conto di un atleta non legge
  // e non scrive niente.
  const scarpaCompletamento = useScarpaCompletamento(isOwnProfile ? user?.id : null, { setAlertInfo })
  // Più giorni per la stessa assegnazione (14/12/2026): una riga per data.
  // Sempre almeno una, in ordine (`dateAssegnazione.js`).
  const [assignDates, setAssignDates] = useState(() => [format(new Date(), 'yyyy-MM-dd')])
  const [athleteWorkoutId, setAthleteWorkoutId] = useState(null)
  // «Aggiungi le statistiche della gara»: rifà la ricerca su un tempo già salvato senza link.
  const [rifaiRicerca, setRifaiRicerca] = useState(false)
  // «Da Garmin»: l'attività dell'orologio legata a questa assegnazione
  // (src/lib/attivitaGarmin.js). La tiene la pagina, non la card: serve anche
  // al recap, per la durata vera al posto della stima.
  // ⚠️ Si tiene con l'assegnazione a cui appartiene: cambiata l'assegnazione,
  // l'attività di prima non vale più, senza azzerarla a mano in un effetto.
  const [garmin, setGarmin] = useState({ awId: null, attivita: null })
  const attivitaGarmin = garmin.awId === athleteWorkoutId ? garmin.attivita : null
  const [annullaGarminInCorso, setAnnullaGarminInCorso] = useState(false)
  // «Vedi la corsa» (src/lib/corsaGarmin.js): solo con l'interruttore acceso
  // (`null` finché non si sa = spento) e una corsa con i dettagli.
  const corsaAccesa = useFunzione(FUNZIONE_CORSA)
  const [corsaAperta, setCorsaAperta] = useState(false)
  const conDettagliCorsa = corsaAccesa === true && !!dettagliCorsa(attivitaGarmin)
  const rpeDaLinkFatto = useRef(false)
  // Il foglio RPE aperto dalla push di Garmin: chiuso con «Annulla», si va lo stesso al recap.
  const rpeDaLink = useRef(false)
  // Le note dell'assegnazione come stanno nel database: il recap le riscrive
  // col gradimento (RecapDati), quindi deve partire da quelle vere, non da una ricostruzione.
  const noteAw = useRef('')
  const [workoutStatus, setWorkoutStatus] = useState('pending')
const [selectedAthletes, setSelectedAthletes] = useState([])
// Statistiche d'uso: il coach ha scelto almeno un gruppo in questo foglio (`workout_assegnato.con_gruppo`).
const gruppoUsato = useRef(false)
  const [assignStep, setAssignStep] = useState(1)
  // Gruppi di atleti (16/11/2026): una scorciatoia del coach nel foglio di
  // assegnazione. Tabella assente o lettura fallita = nessun chip, nessun alert.
  const [gruppi, setGruppi] = useState([])
  // I team (22/12/2026) hanno la loro riga, separata dai gruppi: solo chi ha accettato.
  const [teamAssegna, setTeamAssegna] = useState([])
  const teamAcceso = useFunzione('team')
  const [nomeGruppoAperto, setNomeGruppoAperto] = useState(false)
  const caricaGruppi = () => import('../lib/gruppiTeam').then(m => m.gruppiPerAssegnare({ conTeam: teamAcceso === true, coachId: user?.id }))
    .then(r => { setGruppi(r.gruppi); setTeamAssegna(r.team) })
    .catch(e => { console.warn('Gruppi non caricati:', e); setGruppi([]); setTeamAssegna([]) })
  const salvaGruppo = async (nome) => {
    try {
      // Marco non entra in un gruppo: vive solo sul dispositivo.
      await creaGruppo({ coach: user?.id, nome, atleti: selectedAthletes.map(a => a.id).filter(i => !eEsempio(i)) }, gruppi)
      setNomeGruppoAperto(false)
      vibraSuccesso()
      caricaGruppi()
      return null
    } catch (e) {
      return e?.message || 'Gruppo non salvato. Riprova.'
    }
  }
  // La ricerca nel foglio «Assegna Workout»: filtra solo ciò che si vede,
  // le scelte già fatte restano anche se l'atleta esce dal filtro.
  const [cercaAtleta, setCercaAtleta] = useState('')
  // «Vedi tutti gli atleti» di «Assegnato a»: oltre MAX_RIGHE_ASSEGNAZIONI la
  // scheda ne mostra pochi, l'elenco intero (con la ricerca) sta nel foglio.
  const [tuttiAssegnati, setTuttiAssegnati] = useState(false)
  // L'atleta di «Assegnato a» toccato: il suo foglio (nota, vocale, scheda atleta).
  const [assegnatoAperto, setAssegnatoAperto] = useState(null)
  const [assignments, setAssignments] = useState([])
  const [currentAthleteName, setCurrentAthleteName] = useState('')

  // TV Sync
  const [tvModalOpen, setTvModalOpen] = useState(false)
  // Cambia a ogni apertura e chiusura del foglio TV: un collegamento partito da
  // un foglio che nel frattempo è stato chiuso non tocca più l'interfaccia.
  const giroFoglioTV = useRef(0)
  // Il messaggio con cui il foglio si apre: solo quando lo apre il link con
  // `?tv=` e il codice non va (spec 2026-11-02-tv-qr-scelta-workout §4).
  const [erroreTVIniziale, setErroreTVIniziale] = useState(null)
  // Il codice del QR inquadrato a scheda aperta (`?tv=<c>&chiedi=1`): finché c'è,
  // la scheda chiede «Vuoi mandare in TV questo?» (FoglioChiediTV, ruling 7).
  const [codiceDaChiedere, setCodiceDaChiedere] = useState(null)
  // La TV a cui il telefono è già collegato con un ALTRO workout: toccando «TV»
  // la scheda chiede se passare questo a quella TV, senza QR né codice (01/12/2026).
  // Dal 21/12/2026 sono un ELENCO: le TV ricordate vanno tutte su questo workout.
  const [tvDaPassare, setTvDaPassare] = useState(null)
  // Il foglio delle TV collegate (elenco, «Scollega», «Aggiungi un'altra TV»).
  const [tvCollegateAperto, setTvCollegateAperto] = useState(false)
  // Il prossimo codice scritto nel foglio SOSTITUISCE le TV collegate invece di
  // aggiungersi: solo da «Ricollega» del timer (la TV riaccesa con un codice nuovo).
  const sostituisciTV = useRef(false)
  const apriFoglioTV = ({ sostituisci = false } = {}) => { sostituisciTV.current = sostituisci; giroFoglioTV.current++; setErroreTVIniziale(null); setTvModalOpen(true) }
  const chiudiFoglioTV = () => { giroFoglioTV.current++; setTvModalOpen(false) }
  // Più TV sullo stesso workout (21/12/2026, docs/superpowers/specs/2026-12-21-piu-tv-in-sincronia.md):
  // il timer manda lo stesso stato a tutte. La prima è quella che la scheda nomina.
  const [tvQui, setTvQui] = useState(() => ({ workoutId: id, codici: tvCollegate(id) }))
  // Un altro workout nella stessa pagina: la TV è collegata a quello di prima.
  const connectedTvCodes = tvQui.workoutId === id ? tvQui.codici : tvCollegate(id)
  const connectedTvCode = connectedTvCodes[0] ?? null
  const aggiornaTvQui = () => setTvQui({ workoutId: id, codici: tvCollegate(id) })
  // La vecchia memoria permanente (fino al 04/11/2026): va via, se c'è ancora.
  useEffect(() => { try { localStorage.removeItem('pushfit_tv_code') } catch { /* niente */ } }, [])

  // Voice Notes
  const [voiceNoteUrl, setVoiceNoteUrl] = useState(null)
  const noteRef = useRef(null)

  const [isOffline, setIsOffline] = useState(false)

  const [autonomousModalOpen, setAutonomousModalOpen] = useState(false)
  const [autonomousForm, setAutonomousForm] = useState({ title: '', date: format(new Date(), 'yyyy-MM-dd'), notes: '', id: null, awId: null })
  const [savingAutonomous, setSavingAutonomous] = useState(false)

  const [showRpeModal, setShowRpeModal] = useState(false)
  // Team (spec §4): il risultato della sfida nel foglio RPE. Legge solo a
  // foglio aperto e solo sui propri allenamenti (anche del coach, 18/11/2026). Per l'atleta
  // `workout.date` è già il giorno dell'assegnazione (lo riscrive il fetch).
  const sfidaCompletamento = useSfidaCompletamento(
    isOwnProfile ? user?.id : null,
    showRpeModal ? (workout?.id || null) : null,
    workout?.date || null,
    { setAlertInfo })
  // L'assegnazione appena chiusa, per il recap in stile storie (src/lib/recapAllenamento.js).
  const [recapAw, setRecapAw] = useState(null)
  const [rpeScore, setRpeScore] = useState('5')
  const [rpeNotes, setRpeNotes] = useState('')

  // Il menu delle tre puntine, e i blocchi che il lettore ha richiuso.
  // ⚠️ Si tiene l'elenco dei CHIUSI, non degli aperti: un blocco appena
  // caricato deve mostrare i propri esercizi senza un tocco — la scheda si
  // legge mentre ci si allena.
  const [menuOpen, setMenuOpen] = useState(false)
  // «Sposta l'allenamento»: l'atleta sceglie un altro giorno (src/lib/spostaAllenamento.js).
  const [spostaAperto, setSpostaAperto] = useState(false)
  // Il coach sposta (26/11/2026, §9-sposta-coach): `{ aw }` = l'assegnazione
  // di partenza (null = la seduta, per tutti). `dataWorkout` è `workouts.date`
  // vera: con un atleta aperto `workout.date` è già il SUO giorno.
  const [spostaCoach, setSpostaCoach] = useState(null)
  const [dataWorkout, setDataWorkout] = useState(null)

  // La grafica da mettere sopra una storia. `storiaSfondo` parte a false —
  // cioè sullo sticker TRASPARENTE — perché è quello il gesto richiesto: la
  // grafica si appoggia sopra la foto dell'atleta, non la sostituisce.
  const [storiaAperta, setStoriaAperta] = useState(false)
  const [storiaSfondo, setStoriaSfondo] = useState(false)
  const [storiaOccupata, setStoriaOccupata] = useState(false)
  // La posizione in classifica per lo sticker della challenge (`datiChallenge`):
  // si legge solo a foglio aperto, e challengeDb arriva pigro come tutta la challenge.
  const [classificaStoria, setClassificaStoria] = useState(null)
  const [tentativoStoria, setTentativoStoria] = useState(null)
  const [primoStoria, setPrimoStoria] = useState(null)
  const [recordStoria, setRecordStoria] = useState(null)
  const storiaRef = useRef(null)
  const [blocchiChiusi, setBlocchiChiusi] = useState([])
  const toggleBlocco = useCallback((chiave) => {
    setBlocchiChiusi(prec => prec.includes(chiave) ? prec.filter(k => k !== chiave) : [...prec, chiave])
  }, [])

  // Timer
  const [timerOpen, setTimerOpen] = useState(false)
  const [timerMinimized, setTimerMinimized] = useState(false)
  const [challengeAperta, setChallengeAperta] = useState(false)
  const [provaCondottaFatta, setProvaCondottaFatta] = useState(false)
  // Solo per ridisegnare quando la coda della challenge è stata rimandata: se
  // il tentativo aperto ha il tempo in coda la scheda lo dà per fatto
  // (`tentativoInCoda`, letto a ogni disegno).
  const [, setGiroCodaChallenge] = useState(0)
  const [timerSequence, setTimerSequence] = useState([])
  // Le persone sfasate sul telecomando TV (src/lib/personeTV.js): restano in
  // memoria finché l'app è aperta, anche uscendo e rientrando nella scheda;
  // chiusa l'app, spariscono.
  // La memoria è l'unica fonte: lo stato serve solo a ridisegnare.
  const [, ridisegnaPersone] = useState(0)
  const personeTV = personeRicordate(id)
  const cambiaPersoneTV = useCallback((p) => { ricordaPersone(id, p); ridisegnaPersone(n => n + 1) }, [id])
  // Gli esercizi del foglio «Chi parte da dove»: quelli dell'EMOM o ON/OFF più lungo.
  // E i blocchi a turni (16/12/2026): con due o più si sceglie anche il blocco,
  // e il foglio c'è anche senza EMOM/ON-OFF (due AMRAP).
  const eserciziPerPersone = useMemo(() => {
    if (!workout) return null
    const blocchi = getNormalizedBlocks(workout)
    const b = bloccoPerPersone(blocchi)
    const turni = blocchiATurni(blocchi)
    if (!b && turni.length < 2) return null
    return {
      nomi: b ? b.exercises.map(e => e.name) : [],
      // Con più EMOM/ON-OFF la partenza vale per tutti: niente «nell'EMOM».
      tipo: b && blocchi.filter(bloccoAScaglioni).length === 1 ? b.type : '',
      piuBlocchi: blocchi.filter(bloccoAScaglioni).length > 1,
      blocchi: turni.length >= 2 ? turni.map(k => ({ numero: k + 1, tipo: blocchi[k].type, durata: mmss(durataBlocco(blocchi[k])) })) : [],
    }
  }, [workout])
  // I blocchi per i beep dei turni di blocco (`beepDegliAltri`).
  const blocchiTimer = useMemo(() => (workout ? getNormalizedBlocks(workout) : []), [workout])
  // La domanda sulla Live Activity: una volta sola, all'apertura del timer o del telecomando.
  const [domandaLiveActivity, setDomandaLiveActivity] = useState(false)

  useEffect(() => { fetchWorkout() }, [id, queryAthleteId, queryLezione, queryAw])

  // PUSHFIT CHALLENGE: i tempi rimasti sul telefono partono anche aprendo la
  // scheda; se ne è partito qualcuno, lo stato si rilegge dal server.
  useEffect(() => {
    if (!user?.id) return undefined
    let vivo = true
    riprovaChallenge(user.id).then((salvati) => {
      if (!vivo) return
      setGiroCodaChallenge(g => g + 1)
      if (salvati > 0) fetchWorkout()
    })
    return () => { vivo = false }
    // fetchWorkout legge id e atleta correnti: basta rifarlo quando cambia l'utente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => {
    const initNetwork = async () => {
      const status = await Network.getStatus()
      setIsOffline(!status.connected)
    }
    initNetwork()
    const listener = Network.addListener('networkStatusChange', status => setIsOffline(!status.connected))
    return () => { listener.then(l => l.remove()) }
  }, [])

  // Quando entri nel workout, se c'è una notifica pendente ad esso collegata, segnala come letta
  useEffect(() => {
    if (user?.id && id && !esempioW) {
      const routePath = `/workout/${id}?athlete_id=${queryAthleteId || user.id}`;
      // Dal 14/12/2026 le notifiche portano anche l'assegnazione (`&aw=`): si
      // segnano lette quelle di questa data e quelle vecchie senza.
      const rotte = athleteWorkoutId ? [routePath, `${routePath}&aw=${athleteWorkoutId}`] : [routePath];
      const clearNotif = async () => {
        try {
          const { data: notifs } = await supabase.from('notifications')
            .select('id')
            .eq('user_id', user.id)
            .in('route', rotte)
            .eq('is_read', false);
            
          if (notifs && notifs.length > 0) {
            await supabase.from('notifications').update({ is_read: true }).in('id', notifs.map(n => n.id));
            if (Capacitor.isNativePlatform()) {
              const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_read', false);
              if (count !== null) await sincronizzaBadge(count, user.id, supabase);
            }
          }
        } catch (e) {
          // Include la scrittura di badge_count su push_subscriptions, che
          // send-reminders rilegge: se salta, il badge resta disallineato.
          console.warn('Notifiche del workout non marcate come lette:', e)
        }
      };
      clearNotif();
    }
  }, [id, queryAthleteId, user, athleteWorkoutId, esempioW]);

  useEffect(() => {
    if (noteRef.current) {
      noteRef.current.style.height = 'auto'
      noteRef.current.style.height = `${noteRef.current.scrollHeight}px`
    }
  }, [editingNote])

  // Carica la lista atleti solo quando si apre il modal per la prima volta
  useEffect(() => {
    if (assignModalOpen && athletes.length === 0) {
      fetchAthletes()
    }
  }, [assignModalOpen])

  // Lo storico su cui si costruiscono i semafori del foglio di assegnazione.
  //
  // ⚠️ UNA lettura sola, e parte all'APERTURA DEL FOGLIO, non al caricamento
  // della pagina: la scheda è la pagina più aperta dell'app e questi dati
  // servono a un gesto che quasi sempre non si fa.
  // ⚠️ Niente join su `workouts.sections` per le righe che non lo richiedono?
  // Qui serve: il carico storico si misura sulle sezioni. È però limitata alla
  // finestra del cronico, non a tutto lo storico.
  // ⚠️ Se fallisce, i semafori NON compaiono e l'assegnazione continua a
  // funzionare esattamente come prima: un di più non deve poter togliere il
  // gesto che c'era.
  const [storicoSquadra, setStoricoSquadra] = useState(null)
  const [storicoFallito, setStoricoFallito] = useState(false)
  useEffect(() => {
    if (!assignModalOpen || role === 'athlete' || storicoSquadra || storicoFallito) return
    let vivo = true
    const finestra = finestraPrevisione(new Date())
    supabase.from('athlete_workouts')
      .select('id, athlete_id, completed_date, status, notes, workouts (id, title, sections)')
      .gte('completed_date', finestra.da)
      .lte('completed_date', finestra.a)
      .then(({ data, error }) => {
        if (!vivo) return
        if (error || !Array.isArray(data)) {
          console.error('Storico per la previsione del carico non disponibile:', error)
          setStoricoFallito(true)
          return
        }
        setStoricoSquadra(data)
      })
    return () => { vivo = false }
  }, [assignModalOpen, role, storicoSquadra, storicoFallito])

  // ⚠️ `sezioniWorkout` estratta fuori dal useMemo, e non è stile: con un
  // `workout?.sections` dentro l'elenco delle dipendenze il compilatore React
  // non riesce a conservare la memoizzazione e la ricalcola a ogni render —
  // qui vorrebbe dire rifare i conti di dodici atleti a ogni battuta.
  const sezioniWorkout = workout ? workout.sections : null
  // Una previsione per data: ogni giorno si valuta da solo, senza contare le
  // altre date della stessa assegnazione. La lista degli atleti mostra la prima.
  const previsioniPerData = useMemo(() => {
    if (!storicoSquadra || !sezioniWorkout) return null
    return assignDates.map(data => ({ data,
      previsione: previsioneSquadra(athletes, storicoSquadra, { sections: sezioniWorkout, data }) }))
  }, [storicoSquadra, athletes, sezioniWorkout, assignDates])
  const previsione = previsioniPerData ? previsioniPerData[0].previsione : null

  const fetchWorkout = async () => {
    const chiaveCacheAw = `pushfit_cache_aw_${id}_${queryAthleteId}${queryLezione ? `_${queryLezione}` : ''}${queryAw ? `_${queryAw}` : ''}`
    const status = await Network.getStatus()
    let data, awData, allAwData;

    if (esempioW) {
      // Marco: tutto dai dati locali, niente cache e niente database.
      const m = await import('../lib/atletaEsempio')
      const trovato = m.workoutEsempio(id, new Date(), user?.id)
      if (trovato) {
        const { workout: w, assegnazione: a } = trovato
        data = { id: w.id, title: w.title, sections: w.sections, date: a.completed_date, coach_notes: '' }
        if (queryAthleteId) {
          awData = [{
            id: a.id, athlete_id: a.athlete_id, notes: a.notes, voice_note_url: null,
            status: a.status, completed_date: a.completed_date, athletes: { name: 'Marco', surname: '' },
          }]
        }
      }
      allAwData = []
    } else if (status.connected) {
      // Le tre letture partono INSIEME (22/12/2026): l'id del workout è già
      // nell'indirizzo, aspettare la prima per chiedere le altre era tempo perso.
      // Senza workout le altre due si ignorano, come quando non partivano.
      const [wRes, awRes, allRes] = await Promise.all([
        supabase.from('workouts').select('*').eq('id', id).single(),
        // Una lezione del centro: la riga dell'atleta punta al segnaposto del
        // centro, il workout vero sta in `workout_lezione` (docs/memoria/centro.md).
        queryAthleteId ? (queryLezione
          ? supabase.from('athlete_workouts')
            .select('id, notes, voice_note_url, status, completed_date, athletes(name, surname)')
            .eq('lezione_id', queryLezione)
          : supabase.from('athlete_workouts')
            .select('id, athlete_id, notes, voice_note_url, status, completed_date, athletes(name, surname)')
            .eq('workout_id', id))
          .eq('athlete_id', queryAthleteId)
          .order('completed_date', { ascending: false })
          .limit(queryLezione ? 1 : 60) : null,
        role !== 'athlete' ? supabase.from('athlete_workouts')
          .select('id, completed_date, status, notes, voice_note_url, athletes(id, name, surname, photo_url)')
          .eq('workout_id', id)
          .order('completed_date', { ascending: false }) : null,
      ])
      data = wRes.data
      if (data) localStorage.setItem(`pushfit_cache_w_${id}`, JSON.stringify(data))

      if (queryAthleteId && data) {
        awData = awRes.data
        // 🔴 Lo stesso workout può stare su più giorni della stessa persona: con
        // `limit(1)` si apriva sempre la data più avanti, e chi apriva lunedì
        // segnava fatto giovedì (14/12/2026).
        if (!queryLezione && Array.isArray(awData)) {
          // Solo le righe di questa persona: la query le filtra già, ma la
          // scelta non deve poter cadere su un altro atleta.
          const suoi = awData.filter(r => (r.athlete_id ?? r.athletes?.id ?? queryAthleteId) === queryAthleteId)
          const scelta = scegliAssegnazione(suoi, { awId: queryAw })
          awData = scelta ? [scelta] : []
        }
        if (awData) localStorage.setItem(chiaveCacheAw, JSON.stringify(awData))
      }
      
      if (role !== 'athlete' && data) {
        allAwData = allRes.data
        if (allAwData) localStorage.setItem(`pushfit_cache_all_aw_${id}`, JSON.stringify(allAwData))
      }
    } else {
      data = JSON.parse(localStorage.getItem(`pushfit_cache_w_${id}`) || 'null')
      if (queryAthleteId) {
        awData = JSON.parse(localStorage.getItem(chiaveCacheAw) || 'null')
      }
      if (role !== 'athlete') {
        allAwData = JSON.parse(localStorage.getItem(`pushfit_cache_all_aw_${id}`) || 'null')
      }
    }

    let finalWorkout = { ...data }

    if (queryAthleteId && awData && awData.length > 0) {
        setAthleteWorkoutId(awData[0].id)
        setWorkoutStatus(awData[0].status)
        setVoiceNoteUrl(isVoiceNoteValid(awData[0].voice_note_url) ? awData[0].voice_note_url : null)
        setCurrentAthleteName(`${awData[0].athletes?.name || ''} ${awData[0].athletes?.surname || ''}`.trim())
        noteAw.current = awData[0].notes || ''
        if (awData[0].notes) {
          const parsed = parseNotesAndRpe(awData[0].notes);
          setAthleteNote({ text: parsed.text, rpe: parsed.rpe, dichiarato: rpeDichiarato(awData[0].notes), gradimento: parsed.gradimento, athleteName: `${awData[0].athletes?.name || ''} ${awData[0].athletes?.surname || ''}`.trim() })
          // Tempo e link della gara li mostra la card della gara, non il riquadro.
          setEditingNote(senzaRisultato(parsed.text))
          setRpeScore(parsed.rpe)
        } else {
          setAthleteNote(null)
          setEditingNote('')
          setRpeScore('5')
        }
        finalWorkout.date = awData[0].completed_date
    } else if (queryAthleteId && data) {
        setAthleteWorkoutId(null)
        setVoiceNoteUrl(null)
        setWorkoutStatus('pending')
        setAthleteNote(null)
        setEditingNote('')
        setCurrentAthleteName('')
    } else {
      setAthleteWorkoutId(null)
      setVoiceNoteUrl(null)
      setWorkoutStatus('pending')
      setAthleteNote(null)
      setEditingNote('')
      setCurrentAthleteName('')
    }

    if (role !== 'athlete' && allAwData) {
        setAssignments(allAwData.map(aw => ({
          ...aw,
          voice_note_url: isVoiceNoteValid(aw.voice_note_url) ? aw.voice_note_url : null
        })))
    }

    setDataWorkout(data?.date ?? null)
    setWorkout(finalWorkout)
    setLoading(false)
  }

  // Garmin o Apple Watch (`leggiAttivitaAssegnazione`): una lettura che fallisce
  // (tabella assente, niente permesso) vale nessuna attività, e la card non c'è.
  const leggiAttivitaGarmin = useCallback((awId) => leggiAttivitaAssegnazione(supabase, awId), [])

  useEffect(() => {
    let vivo = true
    if (athleteWorkoutId && !esempioW) {
      leggiAttivitaGarmin(athleteWorkoutId)
        .then(attivita => { if (vivo) setGarmin({ awId: athleteWorkoutId, attivita }) })
    }
    return () => { vivo = false }
  }, [athleteWorkoutId, leggiAttivitaGarmin, esempioW])

  // «Non era questo allenamento»: l'attività si stacca (e resta libera), il
  // workout torna da fare solo se l'aveva completato Garmin.
  const chiediAnnullaGarmin = () => {
    const attivita = attivitaGarmin
    if (!attivita || esempioW) return
    const daGarmin = attivita.abbinamento === 'auto'
    const di = fonteAttivita(attivita) === 'apple' ? 'dell’Apple Watch' : 'di Garmin'
    setConfirmInfo({
      title: 'Non era questo allenamento?',
      message: daGarmin
        ? `L’attività ${di} si stacca da questo allenamento, che torna da fare.`
        : `L’attività ${di} si stacca da questo allenamento.`,
      confirmLabel: 'Stacca',
      onConfirm: async () => {
        setAnnullaGarminInCorso(true)
        const { error, tornaDaFare, fallito } = await annullaAbbinamento(supabase, attivita)
        // Come «Segna come da fare» (toggleStatus): lo stato della pagina.
        if (tornaDaFare) {
          setWorkoutStatus('pending')
          scarpaCompletamento.annulla(athleteWorkoutId)
        }
        // Si rilegge: se la seconda scrittura è fallita l'attività è comunque
        // libera, e la card deve sparire lo stesso.
        const awId = athleteWorkoutId
        setGarmin({ awId, attivita: await leggiAttivitaGarmin(awId) })
        setAnnullaGarminInCorso(false)
        if (error) setAlertInfo({
          title: 'Errore',
          message: fallito === 'workout'
            ? 'L’attività è staccata, ma l’allenamento non è tornato da fare: riprova dal tasto dello stato'
            : `Impossibile staccare l’attività ${di}`,
          type: 'error',
        })
      },
    })
  }

  const toggleStatus = async () => {
    if (esempioW) return
    if (!athleteWorkoutId) return
    
    if (workoutStatus === 'completed') {
      const newStatus = 'pending'
      setWorkoutStatus(newStatus)
      const { error } = await supabase.from('athlete_workouts').update({ status: newStatus }).eq('id', athleteWorkoutId)
      if (error) {
        setAlertInfo({ title: 'Errore', message: "Impossibile aggiornare lo stato", type: 'error' })
        setWorkoutStatus('completed')
      } else {
        // Non conta più nei km della scarpa (non blocca, non rilancia).
        scarpaCompletamento.annulla(athleteWorkoutId)
      }
      return
    }

    if (workoutStatus !== 'completed' && workout?.date) {
      const scheduledDate = startOfDay(parseISO(workout.date))
      const today = startOfDay(new Date())
      if (isBefore(today, scheduledDate)) {
        setConfirmInfo({
          title: 'Segnarlo come fatto oggi?',
          message: `È programmato per ${format(scheduledDate, 'EEEE d MMMM', { locale: it })}. Se lo segni ora, risulterà fatto oggi.`,
          confirmLabel: 'Segna come fatto',
          onConfirm: () => { 
            setConfirmInfo(null);
            chiediPrimaDiRpe();
          }
        })
        return
      }
    }
    
    chiediPrimaDiRpe();
  }

  // «Come stai oggi» si chiede quando l'atleta segna l'allenamento come
  // completato, prima del «Com'è andata?» — mai all'avvio del timer o del
  // telecomando TV (richiesta del committente, 27/10/2026). Rispondere o
  // saltare porta comunque all'RPE: la domanda non blocca mai.
  const apriRpe = () => {
    setRpeNotes(editingNote);
    setShowRpeModal(true);
  }
  const chiediPrimaDiRpe = () => {
    if (chiediComeStai) { setFoglioComeStai({ poi: apriRpe }); return }
    apriRpe();
  }

  // `?rpe=1`: il link della push «Com'è andata?» dopo un completamento di
  // Garmin. Apre l'RPE una volta, quando l'assegnazione è caricata, solo
  // all'atleta stesso e solo se l'RPE non è ancora dichiarato; poi il
  // parametro se ne va, così tornare indietro non lo riapre.
  // ⚠️ Il recap è solo di chi si è allenato. Da questa stessa pagina il
  // coach può segnare completato l'allenamento di un atleta, e la
  // schermata gli racconterebbe lo storico di qualcun altro come se fosse
  // suo.
  const apriRecap = (notes) => {
    if (role !== 'athlete') return
    setRecapAw({
      id: athleteWorkoutId,
      status: 'completed',
      notes,
      // Per l'atleta `workout.date` porta già il suo `completed_date` (lo
      // riscrive il fetch): è il giorno in cui l'ha fatto, non quello in
      // cui il workout era in programma.
      completed_date: workout?.date,
      workouts: { id: workout?.id, title: workout?.title, sections: workout?.sections },
      // La durata vera dell'orologio, se c'è (src/lib/attivitaGarmin.js).
      minutiGarmin: minutiVeri(attivitaGarmin),
      fonteGarmin: attivitaGarmin ? fonteVisibile(attivitaGarmin) : null,
      // Le schede «La tua corsa» e «Km per km» (src/lib/recapAllenamento.js):
      // solo con l'interruttore `corsa_garmin` acceso e i dettagli leggibili.
      corsaGarmin: conDettagliCorsa ? { attivita: attivitaGarmin } : null,
    })
  }

  // Dal 30/10/2026 il link finisce SEMPRE sul recap, come i complimenti di Strava
  // e Runna: con l'RPE già dichiarato ci va dritto, altrimenti dopo «Fatto!» o
  // «Annulla». Aspetta la lettura dell'attività Garmin, che dà al recap la durata vera,
  // e l'interruttore `corsa_garmin` (`null` finché non si sa): deciso prima, il
  // recap perderebbe «La tua corsa» e «Km per km» per una rete lenta.
  const chiedeRpe = searchParams.get('rpe') === '1'
  const garminLetto = garmin.awId === athleteWorkoutId
  const corsaDecisa = corsaAccesa !== null
  useEffect(() => {
    if (!chiedeRpe || loading || rpeDaLinkFatto.current) return
    const mio = athleteWorkoutId && isOwnProfile
    if (mio && (!garminLetto || !corsaDecisa)) return
    rpeDaLinkFatto.current = true
    if (mio) {
      // Al giro dopo, come le altre aperture dal ciclo della pagina.
      if (athleteNote?.dichiarato == null) {
        rpeDaLink.current = true
        setTimeout(apriRpe, 0)
      } else {
        setTimeout(() => apriRecap(noteAw.current), 0)
      }
    }
    setSearchParams(p => { const n = new URLSearchParams(p); n.delete('rpe'); return n }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiedeRpe, loading, athleteWorkoutId, garminLetto, corsaDecisa])

  // `&segna=1` (21/12/2026): il link del promemoria della sera «Hai fatto
  // l'allenamento di oggi?» (send-reminders/promemoria.ts). Apre, una volta,
  // lo stesso giro del tasto «segna come fatto» («Come stai», poi «Com'è
  // andata?»), solo all'atleta stesso e solo se non è già segnato. Annullare
  // lascia la scheda com'è: niente recap di un allenamento non fatto.
  // La challenge no: la chiude solo il suo cronometro.
  const chiedeSegna = searchParams.get('segna') === '1'
  const segnaDaLinkFatto = useRef(false)
  useEffect(() => {
    if (!chiedeSegna || loading || segnaDaLinkFatto.current) return
    segnaDaLinkFatto.current = true
    if (role === 'athlete' && isOwnProfile && athleteWorkoutId && workoutStatus !== 'completed' && !eChallenge(workout)) {
      setTimeout(chiediPrimaDiRpe, 0)
    }
    setSearchParams(p => { const n = new URLSearchParams(p); n.delete('segna'); return n }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiedeSegna, loading, athleteWorkoutId])

  // `?assegna=1` (18/12/2026): arrivati da «Assegna» di un allenamento salvato
  // (Modelli), il foglio degli atleti si apre da solo, una volta.
  const chiedeAssegna = searchParams.get('assegna') === '1'
  const assegnaDaLinkFatto = useRef(false)
  const apriAssegnaRef = useRef(null)
  useEffect(() => {
    if (!chiedeAssegna || loading || assegnaDaLinkFatto.current) return
    assegnaDaLinkFatto.current = true
    if (role !== 'athlete') setTimeout(() => apriAssegnaRef.current?.(), 0)
    setSearchParams(p => { const n = new URLSearchParams(p); n.delete('assegna'); return n }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiedeAssegna, loading])

  const annullaRpe = () => {
    setShowRpeModal(false)
    if (rpeDaLink.current) {
      rpeDaLink.current = false
      apriRecap(noteAw.current)
    }
  }


  const handleRpeSubmit = async () => {
    if (esempioW) return
    setSavingNote(true)
    const newStatus = 'completed'
    // ⚠️ Il riquadro non mostra tempo e link della gara: si rimettono dalla nota di prima.
    const testoCompleto = conRisultatoDi(athleteNote?.text, rpeNotes)
    const finalNote = formatNotesWithRpe(rpeScore, testoCompleto, athleteNote?.gradimento)

    const status = await Network.getStatus()
    let hasError = false;
    let errorMessage = '';

    if (!status.connected) {
      accodaSuStorage({ id: athleteWorkoutId, status: newStatus, notes: finalNote })
    } else {
      const { error } = await supabase.from('athlete_workouts').update({ status: newStatus, notes: finalNote }).eq('id', athleteWorkoutId)
      if (error) {
        hasError = true;
        errorMessage = error.message;
      } else {
        // La scarpa scelta nel foglio (spec §5), solo online: offline il
        // completamento va in coda e la scarpa si assegna dopo, qui sotto.
        // Un suo errore dà un avviso e non annulla il completamento.
        scarpaCompletamento.registra(athleteWorkoutId, workout?.sections)
        // Il risultato della sfida del team, se c'è: stesso patto della scarpa.
        sfidaCompletamento.registra()
      }
    }

    setSavingNote(false)

    if (hasError) {
      setAlertInfo({ title: 'Errore', message: "Impossibile salvare: " + errorMessage, type: 'error' })
    } else {
      traccia('workout_completato', {
        categoria: categoriaPerStatistiche(workout?.sections),
        con_rpe: Number.isFinite(parseInt(rpeScore, 10)),
        con_nota_vocale: Boolean(voiceNoteUrl),
      })
      setWorkoutStatus(newStatus)
      setEditingNote(rpeNotes)
      setAthleteNote({ text: testoCompleto, rpe: rpeScore, dichiarato: parseInt(rpeScore, 10), gradimento: athleteNote?.gradimento ?? null, athleteName: athleteNote?.athleteName || '' })
      setShowRpeModal(false)
      vibraSuccesso()

      noteAw.current = finalNote
      rpeDaLink.current = false
      // ⚠️ Il recap si apre anche OFFLINE, fuori dal ramo `status.connected`: la
      // lettura che lo riempie fallirà, e il recap si fermerà alla scheda che
      // non ha bisogno di leggere niente. Legarlo alla rete vorrebbe dire
      // togliere il festeggiamento proprio a chi si è allenato in un posto
      // senza campo.
      apriRecap(finalNote)

      // Una lezione del centro non avvisa il coach personal: vede che è stata
      // fatta al centro, non il contenuto (spec del Centro, «Uscita dal centro»).
      if (role === 'athlete' && status.connected && !queryLezione) {
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'coach_notification', action: 'completed', athleteName: currentAthleteName || user?.user_metadata?.first_name || 'Atleta', workoutTitle: workout.title, route: percorsoSeduta(id, { atletaId: queryAthleteId || user.id, awId: athleteWorkoutId }) }
        }).catch(console.error)
      }
    }
  }

  const fetchAthletes = async () => {
    // ⚠️ `notes` serve alla PAUSA: lo stato «in pausa» vive dentro quella
    // colonna (CLAUDE.md §9-decies), non in una colonna sua. Senza, il foglio
    // di assegnazione non ha modo di sapere chi ha chiesto di fermarsi — e
    // non darebbe nessun errore, si limiterebbe a non dirlo mai.
    const { data } = await supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null).order('name')
    const veri = escludiDallaRubrica(data)
    // Marco, l'atleta di esempio, in cima: esiste solo sul dispositivo. Con il
    // tutorial aperto c'è anche se nascosto: il capitolo 1 gli assegna il workout.
    const m = await import('../lib/atletaEsempio')
    const conMarco = conEsempio ?? (tutorialInCorso() || !m.memoriaEsempio(user?.id).nascosto)
    setAthletes(conMarco ? [m.atletaEsempio(), ...veri] : veri)
  }

  const handleAssignMultiple = async () => {
    if (esempioW) return
    if (assignDates.length === 0) {
      setAlertInfo({ title: 'Errore', message: 'Inserisci la data di assegnazione.', type: 'error' })
      return
    }
    if (selectedAthletes.length === 0) return

    setAssigning(true)
    // 🔴 Marco non va MAI nel database: i veri si scrivono, lui resta sul dispositivo.
    const { separaEsempio, aggiungiAssegnatiEsempio, memoriaEsempio, togliAssegnatiEsempioDa } = await import('../lib/atletaEsempio')
    const { veri, esempio } = separaEsempio(selectedAthletes.map(a => a.id))
    let newAssignments = []
    let error = null
    if (veri.length > 0) {
      const assignmentsToInsert = righeAssegnazione(veri, workout.id, assignDates)
      ;({ data: newAssignments, error } = await supabase.from('athlete_workouts').insert(assignmentsToInsert).select('id, athlete_id, completed_date'))
    }
    // Quante voci aveva Marco prima: «Annulla» toglie solo quelle di adesso.
    const marcoPrima = esempio ? memoriaEsempio(user?.id).assegnati.length : 0
    // Solo se i veri sono andati: niente mezze assegnazioni.
    if (!error && esempio) {
      aggiungiAssegnatiEsempio(user?.id, assignDates.map(d => ({ titolo: workout.title, sections: workout.sections, data: d })))
    }
    if (!error) segnalaTutorial('assegnato', { esempio: !!esempio })

    setAssigning(false)
    if (error) {
      setAlertInfo({ title: 'Errore', message: "Errore durante l'assegnazione: " + error.message, type: 'error' })
    } else {
      // Una notifica per atleta: tre giorni non sono tre push, e il testo li conta (21/12/2026).
      // ⚠️ Partono quando l'avviso se ne va SENZA «Annulla» (onScade, sotto): così
      // un atleta scelto per sbaglio si toglie senza che gli sia già arrivata la push.
      const assegnateOra = newAssignments || []
      const mandaNotifiche = () => notifichePerAtleta(assegnateOra).forEach(corpo => {
        supabase.functions.invoke('send-reminders', { body: corpo }).catch(console.error)
      })
      // Solo Marco: niente statistiche d'uso né invito alle notifiche, come
      // nella scheda atleta, nel calendario del team e in «Assegna» le settimane.
      if (veri.length > 0) {
        traccia('workout_assegnato', {
          quanti_atleti: selectedAthletes.length === 1 ? '1' : selectedAthletes.length <= 5 ? '2-5' : '6+',
          con_gruppo: gruppoUsato.current,
        })
        imbutoAssegna.chiudi('assegnato')
        segnalaMomentoNotifiche('coach')
      } else {
        imbutoAssegna.annulla()
      }
      gruppoUsato.current = false
      // Il foglio ha fatto la sua cosa: chiuderlo ora non è un «chiuso subito».
      assegnaFatto()
      setAssignModalOpen(false)
      setSelectedAthletes([])
      setAssignStep(1)
      setAssignDates([format(new Date(), 'yyyy-MM-dd')])
      // L'esito è l'avviso in basso, come ogni conferma dell'app (21/12/2026):
      // non una finestra da chiudere a mano. Niente «Annulla»: le push sono già partite.
      vibraSuccesso()
      mostraAvviso({
        testo: fraseAssegnato({ quanti: selectedAthletes.length, nome: selectedAthletes[0]?.name || '', date: assignDates }),
        onScade: mandaNotifiche,
        // «Annulla» (principio 19, review del 21/12/2026): toglie le righe appena
        // scritte e, per Marco, le voci aggiunte sul dispositivo. Nessuna push è partita.
        onAnnulla: async () => {
          if (assegnateOra.length) {
            const { error: e } = await supabase.from('athlete_workouts').delete().in('id', assegnateOra.map(a => a.id))
            if (e) { setAlertInfo({ title: 'Errore', message: "Non sono riuscito ad annullare l'assegnazione: " + e.message, type: 'error' }); mandaNotifiche(); return }
          }
          if (esempio) togliAssegnatiEsempioDa(user?.id, marcoPrima)
          fetchWorkout()
        },
      })
      fetchWorkout()
    }
  }

  const handleDeleteWorkout = async () => {
    if (esempioW) return
    setDeleting(true)
    if (role === 'athlete' && athleteWorkoutId) {
      const { error } = await supabase.from('athlete_workouts').delete().eq('id', athleteWorkoutId)
      setDeleting(false)
      if (error) setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
      else { setShowDeleteConfirm(false); indietro() }
    } else {
      const { error } = await supabase.from('workouts').delete().eq('id', id)
      setDeleting(false)
      if (error) {
        setAlertInfo({ title: 'Errore', message: "Errore durante l'eliminazione: " + error.message, type: 'error' })
      } else {
        // 🔴 La conferma si chiude PRIMA di uscire. Dopo «Duplica» la pagina
        // precedente è il workout ORIGINALE, cioè la stessa rotta: senza questa
        // riga la finestra «Sei sicuro?» restava aperta sopra un workout che
        // non c'entrava. `indietro` e non `navigate(-1)`: se la scheda era la
        // prima pagina della sessione (una push), -1 non fa niente e si resta
        // sul workout appena cancellato.
        setShowDeleteConfirm(false)
        indietro()
      }
    }
  }

  const handleRemoveAssignment = (assignmentId) => {
    if (esempioW) return
    const nomeAtleta = assignments.find(a => a.id === assignmentId)?.athletes?.name || "all'atleta"
    setConfirmInfo({
      title: `Togliere il workout a ${nomeAtleta}?`,
      message: `Sparisce dal calendario di ${nomeAtleta}, con l'eventuale RPE e le note. Agli altri atleti resta.`,
      confirmLabel: 'Togli workout',
      onConfirm: async () => {
        setConfirmInfo(null)
        const { error } = await supabase.from('athlete_workouts').delete().eq('id', assignmentId)
        if (error) {
          setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
        } else {
          if (queryAthleteId && assignmentId === athleteWorkoutId) {
             // `replace`: si smette di guardare quell'atleta, non si entra
             // in una pagina nuova. Vedi la nota su `onApri` più sotto.
             navigate(`/workout/${id}`, { replace: true })
          } else {
             fetchWorkout()
          }
        }
      }
    })
  }

  const openEditAutonomous = () => {
    setAutonomousForm({
      title: workout.title || '',
      date: workout.date || format(new Date(), 'yyyy-MM-dd'),
      notes: athleteNote?.text || '',
      id: workout.id,
      awId: athleteWorkoutId,
      durataMin: durataLibera(workout.sections),
      sezioni: workout.sections,
    })
    setAutonomousModalOpen(true)
  }

  const handleSaveAutonomous = async () => {
    if (esempioW) return
    setSavingAutonomous(true)
    const titoloFinale = titoloOppureGenerato(
      autonomousForm.title,
      autonomousForm.date,
      await titoliDelGiorno(supabase, autonomousForm.date)
    )
    try {
      if (autonomousForm.id) {
        const { error: wError } = await supabase.from('workouts').update({
          title: titoloFinale, date: autonomousForm.date,
          // La durata segnata dall'atleta (src/lib/durataLibera.js).
          ...(sezioniDaSalvare(autonomousForm.sezioni, autonomousForm.durataMin) && { sections: sezioniDaSalvare(autonomousForm.sezioni, autonomousForm.durataMin) }),
        }).eq('id', autonomousForm.id)
        if (wError) throw wError

        if (autonomousForm.awId) {
          const { error: awError } = await supabase.from('athlete_workouts').update({ completed_date: autonomousForm.date, notes: autonomousForm.notes }).eq('id', autonomousForm.awId)
          if (awError) throw awError
        }
      }
      setAutonomousModalOpen(false)
      fetchWorkout()
    } catch (err) {
      setAlertInfo({ title: 'Errore', message: err.message, type: 'error' })
    }
    setSavingAutonomous(false)
  }

  const uploadVoiceNote = async (audioBlob, ext) => {
    if (esempioW) return
    setSavingNote(true)
    const fileName = `voice_${athleteWorkoutId}_${Date.now()}.${ext}`
    const { error: uploadError } = await supabase.storage.from('voice-notes').upload(fileName, audioBlob, { contentType: audioBlob.type })
    
    if (uploadError) {
      setAlertInfo({ title: 'Errore', message: 'Caricamento della nota vocale fallito: ' + uploadError.message, type: 'error' })
      setSavingNote(false)
      return
    }
    
    const { data: urlData } = supabase.storage.from('voice-notes').getPublicUrl(fileName)
    const { error } = await supabase.from('athlete_workouts').update({ voice_note_url: urlData.publicUrl }).eq('id', athleteWorkoutId)
    setSavingNote(false)
    
    if (!error) {
      setVoiceNoteUrl(urlData.publicUrl)
      if (eStaff(role)) {
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'voice_note', record_id: athleteWorkoutId }
        }).catch(console.error)
      }
    } else {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    }
  }

  const deleteVoiceNote = async () => {
    if (esempioW) return
    setConfirmInfo({
      title: "Eliminare la nota vocale?",
      message: "La nota sparisce subito dall'app. Per sicurezza resta salvata ancora 24 ore, poi viene eliminata per sempre.",
      confirmLabel: "Elimina nota",
      onConfirm: async () => {
        setConfirmInfo(null)
        if (voiceNoteUrl) {
          const deletedUrl = voiceNoteUrl + '#deleted=' + Date.now()
          const { error } = await supabase.from('athlete_workouts').update({ voice_note_url: deletedUrl }).eq('id', athleteWorkoutId)
          if (error) {
            setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
          } else {
            setVoiceNoteUrl(null)
          }
        }
      }
    })
  }

  // Collega la TV con il suo codice (dal campo o dal QR di FoglioCollegaTV).
  // Niente alert: l'errore lo mostra il foglio sotto il campo, e il successo è
  // il telecomando che si apre (lo fa chi monta il foglio).
  // `sostituisci`: questa TV prende il posto di tutte (Ricollega); se no si aggiunge.
  const collegaTV = async (codice, come = 'codice', { sostituisci = false } = {}) => {
    if (esempioW) return
    const gia = tvCollegate(id)
    if (!sostituisci && !gia.includes(codice) && gia.length >= MAX_TV) {
      return { errore: `Puoi collegare al massimo ${MAX_TV} TV.` }
    }
    try {
      // Dal 20/12/2026 passa da `tv_collega` (src/lib/sessioneTV.js), con il
      // ripiego sul percorso di prima finché la migrazione non è applicata.
      const esito = await collegaSessioneTV(supabase, codice, id)
      if (esito === 'assente') {
        // La TV ricordata non c'è più (spenta, scaduta): non la si ripropone.
        if (tvRicordate().includes(codice)) { togliTV(codice); aggiornaTvQui() }
        return { errore: 'Codice TV non trovato o scaduto.' }
      }
      if (esito === 'negato') return { errore: 'Con questo account non puoi mandare questo workout in TV.' }
      if (esito !== 'ok') return { errore: 'Collegamento non riuscito. Riprova.' }

      // «Ricollega TV» dal timer con un codice nuovo (la TV si è riaccesa e
      // non ricordava il suo): la TV vecchia si libera. Il timer non si ferma.
      if (sostituisci) {
        for (const vecchio of tvCollegate(id)) {
          if (vecchio !== codice) scollegaSessioneTV(supabase, vecchio).then(() => {}, () => {})
        }
        ricordaTV(id, codice)
      } else {
        aggiungiTV(id, codice)
      }
      aggiornaTvQui()
      if (come) traccia('tv_collegata', { come })
      return { ok: true }
    } catch {
      return { errore: 'Collegamento non riuscito. Controlla la connessione e riprova.' }
    }
  }

  // Scollega UNA TV (dal foglio delle TV collegate). Con l'ultima si chiude
  // anche il telecomando, come prima del 21/12/2026.
  const scollegaTV = async (codice) => {
    if (esempioW || !codice) return
    const { error } = await scollegaSessioneTV(supabase, codice)

    if (error) {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
      return
    }
    togliTV(codice)
    aggiornaTvQui()
    if (!tvCollegate(id).length) {
      setTvCollegateAperto(false)
      setTimerOpen(false)
      setTimerMinimized(false)
    }
  }

  const buildPDFDoc = async () => {
    const jsPDF = await caricaPdf()
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    // Nome e note del coach che ha creato il workout (src/lib/templatePdf.js):
    // letti qui, all'esportazione, e mai all'apertura della scheda.
    const template = await leggiTemplatePdf(supabase, { creatoDa: workout.creato_da, utente: user?.id })
    const s = workout.sections
    const rawCat = s?.category || (s?.main?.type === 'Running' || s?.steps ? 'Running' : 'Hyrox')
    const category = (rawCat === 'Autonomo' || rawCat === 'Custom') ? 'Custom' : (rawCat === 'Event' ? 'Event' : rawCat)
    const isRunning = category === 'Running'
    const type = category === 'Custom' ? 'Custom' : (category === 'Event' ? 'Event' : (isRunning ? 'Running' : category === 'Gym' ? 'Gym' : 'Hyrox'))
    let y = 20

    // Header
    doc.setFillColor(23, 23, 23)
    doc.rect(0, 0, 210, 297, 'F')
    
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    // Il logo PUSHFIT è un'immagine (dal 17/11/2026): 4,6 mm di lettere,
    // la larghezza segue il rapporto 2000×249. Senza immagine, il nome in testo.
    const logoPdf = await logoPerPdf()
    const ALTEZZA_LOGO = 4.6
    let larghezzaLogo
    if (logoPdf) {
      larghezzaLogo = ALTEZZA_LOGO * (2000 / 249)
      doc.addImage(logoPdf, 'PNG', 20, y - ALTEZZA_LOGO, larghezzaLogo, ALTEZZA_LOGO)
    } else {
      doc.setTextColor(255, 255, 255)
      doc.text(MARCHIO_PRIMA, 20, y)
      const primaWidth = doc.getTextWidth(MARCHIO_PRIMA)
      doc.setTextColor(241, 197, 23)
      doc.text(MARCHIO_SECONDA, 20 + primaWidth, y)
      larghezzaLogo = primaWidth + doc.getTextWidth(MARCHIO_SECONDA)
    }

    const firma = intestazioneCoach(template.nome)
    if (firma) {
      doc.setTextColor(150, 150, 150)
      doc.setFontSize(12)
      doc.setFont('helvetica', 'normal')
      doc.text(firma, 20 + larghezzaLogo + (logoPdf ? 1.5 : 0), y)
    }

    y += 8
    doc.setTextColor(200, 200, 200)
    doc.setFontSize(14)
    doc.text(workout.title, 20, y)
    y += 6
    doc.setFontSize(10)
    doc.setTextColor(120, 120, 120)
    doc.text(workout.date && isValid(parseISO(workout.date)) ? format(parseISO(workout.date), 'EEEE d MMMM yyyy', { locale: it }) : 'Data sconosciuta', 20, y)
    y += 10

    // Tipo badge
    doc.setFontSize(11)
    if (type === 'Running') {
      doc.setTextColor(0, 148, 198)
    } else if (type === 'Gym') {
      doc.setTextColor(20, 184, 166)
    } else if (type === 'Custom') {
      doc.setTextColor(209, 17, 73)
    } else if (type === 'Event') {
      doc.setTextColor(255, 255, 255)
    } else {
      doc.setTextColor(241, 197, 23)
    }
    doc.setFont('helvetica', 'bold')
    doc.text(`[ ${type.toUpperCase()} ]`, 20, y)
    
    y += 6

    if (s?.intensity) {
      if (type === 'Running') {
        doc.setTextColor(0, 148, 198)
      } else if (type === 'Gym') {
        doc.setTextColor(20, 184, 166)
      } else if (type === 'Custom') {
        doc.setTextColor(209, 17, 73)
      } else if (type === 'Event') {
        doc.setTextColor(255, 255, 255)
      } else {
        doc.setTextColor(241, 197, 23)
      }
      doc.setFont('helvetica', 'bold')
      doc.text('INTENSITA\': ', 20, y)
      doc.setTextColor(...getPdfIntensityColor(s.intensity))
      doc.setFont('helvetica', 'normal')
      const intTxt = `${s.intensity} / 10 `
      doc.text(intTxt, 45, y)
      doc.addImage(getEmojiDataURL('💪'), 'PNG', 45 + doc.getTextWidth(intTxt), y - 3.2, 4, 4)
      y += 6
    }
    
    y += 2

    // Divider
    doc.setDrawColor(60, 60, 60)
    doc.line(20, y, 190, y)
    y += 8

    
    if (type === 'Custom') {
      doc.setTextColor(200, 200, 200)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      const textToPrint = workout.coach_notes || athleteNote?.text || 'Allenamento Custom'
      const lines = doc.splitTextToSize(textToPrint, 170)
      doc.text(lines, 20, y)
      y += lines.length * 5 + 6
    } else if (type === 'Gym') {
      // La scheda da palestra: fase, poi un esercizio per riga (src/lib/gym.js).
      for (const riga of righeTestoGym(s?.gym || [])) {
        if (riga.genere === 'fase') {
          y += 2
          doc.setTextColor(20, 184, 166)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(11)
          doc.text(riga.testo.toUpperCase(), 20, y)
          y += 6
          continue
        }
        const x = riga.rientro ? 30 : 25
        doc.setFont('helvetica', riga.genere === 'gruppo' ? 'bold' : 'normal')
        doc.setFontSize(riga.genere === 'nota' ? 9 : 10)
        doc.setTextColor(...(riga.genere === 'nota' ? [140, 140, 140] : riga.genere === 'gruppo' ? [20, 184, 166] : [210, 210, 210]))
        const lines = doc.splitTextToSize(riga.testo, 190 - x)
        doc.text(lines, x, y)
        y += lines.length * 5 + 1
        if (y > 270) { doc.addPage(); doc.setFillColor(23, 23, 23); doc.rect(0, 0, 210, 297, 'F'); y = 20 }
      }
      y += 4
    } else if (type === 'Running') {
           doc.setTextColor(150, 150, 150)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.text('ALLENAMENTO CORSA', 20, y)
      y += 6
      
      const steps = s?.steps || s?.main?.steps || []
      steps.forEach((step) => {
        doc.setTextColor(180, 180, 180)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        
        doc.text(`· ${nomeFase(step)}${step.type === 'repeat' ? ` x${step.rounds}` : ''}`, 25, y)
        y += 5
        
        doc.setFont('helvetica', 'normal')
        if (step.type === 'repeat') {
           doc.setTextColor(200, 200, 200)
           partiRipetuta(step).forEach((parte) => {
             let cx = 30
             const riga = `  ${etichettaParte(parte)}: ${durataLeggibile(parte.duration)} ${parte.pace ? '@' + parte.pace : ''}`
             doc.text(riga, cx, y)
             cx += doc.getTextWidth(riga)
             if (parte.intensity) {
               const itxt = `   [Int: ${parte.intensity}/10 `
               doc.setTextColor(...getPdfIntensityColor(parte.intensity))
               doc.text(itxt, cx, y)
               cx += doc.getTextWidth(itxt)
               doc.addImage(getEmojiDataURL('💪'), 'PNG', cx, y - 3.2, 4, 4)
               cx += 4.5
               doc.text(']', cx, y)
               doc.setTextColor(200, 200, 200)
             }
             y += 5
           })

           if (step.notes) {
             doc.setTextColor(180, 180, 180)
             doc.setFont('helvetica', 'normal')
             doc.setFontSize(9)
             doc.text(`  Note: ${step.notes}`, 30, y)
             y += 5
           }
        } else {
           doc.setTextColor(200, 200, 200)
           let cx = 30
           let r1 = `  ${durataLeggibile(step.duration) || ''} ${step.pace ? '@'+step.pace : ''}`
           doc.text(r1, cx, y)
           cx += doc.getTextWidth(r1)
           
           if (step.intensity) {
             let itxt = `   [Int: ${step.intensity}/10 `
             doc.setTextColor(...getPdfIntensityColor(step.intensity))
             doc.text(itxt, cx, y)
             cx += doc.getTextWidth(itxt)
             doc.addImage(getEmojiDataURL('💪'), 'PNG', cx, y - 3.2, 4, 4)
             cx += 4.5
             doc.text(']', cx, y)
             cx += doc.getTextWidth(']')
             doc.setTextColor(200, 200, 200)
           }
           if (step.notes) {
             doc.text(`  (${step.notes})`, cx, y)
           }
           y += 5
        }
        y += 2
        if (y > 260) { doc.addPage(); y = 20 }
      })
    } else {
      const blocks = getNormalizedBlocks(workout)
      blocks.forEach(block => {
        doc.setTextColor(150, 150, 150)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(11)
        const blkHint = blockHint(block.type)
        doc.text(blkHint ? `${getBlockTitle(block)}  (${blkHint})` : getBlockTitle(block), 20, y)
        y += 6

        if (['WarmUp', 'Rest'].includes(block.type)) {
           doc.setTextColor(120, 120, 120)
           doc.setFont('helvetica', 'normal')
           doc.setFontSize(10)
           doc.text(`  ${block.params?.duration || ''}${block.notes ? ' · ' + block.notes : ''}`, 20, y)
           y += 8
        } else {
           const etichette = etichetteStazioni(block.exercises || [], block.type);
           (block.exercises || []).forEach((ex, i) => {
             doc.setTextColor(200, 200, 200)
             doc.setFont('helvetica', 'normal')
             doc.setFontSize(10)
             const prefix = (block.type === 'EMOM' || block.type === 'ON/OFF') ? `Min.${etichette[i]}  ` : `· `
             const detail = ex.exTime && ex.exTime !== '-' ? ex.exTime : ((ex.meters && ex.meters !== '-') ? ex.meters : (ex.reps && ex.reps !== '-' ? `${ex.reps} reps` : ''))
             const paceStr = isErgo(ex.name) && ex.ergoPace && ex.ergoPace !== '-' && ex.ergoPace !== 'Libero' ? ` @ ${ex.ergoPace}` : ''
             const kgStr = (ex.kg ? ` @ ${ex.kg}kg` : '') + (testoBox(ex) ? ` · ${testoBox(ex)}` : '')
             const aumentoStr = haIncremento(block) && testoAumento(ex) ? `  (${testoAumento(ex)})` : ''
             
             let cx = 25
             // «20 Burpees + Max Wall Balls» (src/lib/tempoCheResta.js): misure già nel nome.
             let baseStr = poiDi(ex, block.type)
               ? `${prefix}${nomeRiga(ex, block.type)}  ${specificheRiga(ex, block.type, isErgo)}`
               : `${prefix}${ex.name}  ${detail}${paceStr}${kgStr}${aumentoStr}`
             doc.text(baseStr, cx, y)
             cx += doc.getTextWidth(baseStr)

             if (ex.intensity) {
               let itxt = `   [Int: ${ex.intensity}/10 `
               doc.setTextColor(...getPdfIntensityColor(ex.intensity))
               doc.text(itxt, cx, y)
               cx += doc.getTextWidth(itxt)
               doc.addImage(getEmojiDataURL('💪'), 'PNG', cx, y - 3.2, 4, 4)
               cx += 4.5
               doc.text(']', cx, y)
               cx += doc.getTextWidth(']')
               doc.setTextColor(200, 200, 200)
             }
             if (ex.notes) {
               doc.text(`  (${ex.notes})`, cx, y)
             }
             y += 6
             if (y > 260) { doc.addPage(); y = 20 }
           })
           y += 2
        }
      })
    }

    // Note coach
    if (workout.coach_notes) {
      doc.setDrawColor(60, 60, 60)
      doc.line(20, y, 190, y)
      y += 6
      doc.setTextColor(241, 197, 23)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.text('NOTE COACH', 20, y)
      y += 6
      doc.setTextColor(200, 200, 200)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      const lines = doc.splitTextToSize(workout.coach_notes, 165)
      doc.text(lines, 20, y)
      y += lines.length * 5 + 6
    }

    // Le note del coach uguali in tutti i suoi PDF (Impostazioni → «PDF delle schede»).
    y = scriviNoteAggiuntive(doc, y, template.note)

    // Glossario fisso in fondo
    const glossaryY = 240
    doc.setDrawColor(60, 60, 60)
    doc.line(20, glossaryY, 190, glossaryY)
    doc.setTextColor(100, 100, 100)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('GLOSSARIO', 20, glossaryY + 6)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text('EMOM (Every Minute On the Minute): All\'inizio di ogni minuto devi eseguire le ripetizioni indicate. Il tempo che ti avanza prima dello scoccare del minuto successivo è il tuo recupero.', 20, glossaryY + 12, { maxWidth: 170 })
    doc.text('AMRAP (As Many Rounds/Reps As Possible): Esegui il maggior numero di giri (o ripetizioni) possibili del circuito nel tempo prestabilito. L\'obiettivo è mantenere un ritmo costante.', 20, glossaryY + 18, { maxWidth: 170 })
    doc.text('ON / OFF (Lavoro / Recupero): Allenamento a intervalli. Indica i secondi di lavoro attivo seguiti da quelli di riposo. Esempio: "40 ON / 20 OFF" significa che devi eseguire l\'esercizio per 40 sec e riposare per 20.', 20, glossaryY + 24, { maxWidth: 170 })
    doc.text('FOR TIME: Completa tutto il circuito o l\'allenamento prescritto nel minor tempo possibile. Il cronometro è il tuo avversario, ma ricordati di mantenere sempre un\'esecuzione tecnica corretta!', 20, glossaryY + 32, { maxWidth: 170 })
  
    return doc
  }

  const exportPDF = async () => {
    const doc = await buildPDFDoc()
    const fileName = `${workout.title.replace(/ /g, '_')}.pdf`
    
    if (Capacitor.isNativePlatform()) {
      try {
        const dataUri = doc.output('datauristring')
        const base64Data = dataUri.split(',')[1]
        const result = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache
        })
        await Share.share({ title: workout.title, url: result.uri })
        traccia('pdf_esportato')
      } catch (e) {
        console.error("Errore esportazione PDF", e)
      }
    } else {
      doc.save(fileName)
      traccia('pdf_esportato')
    }
  }

  const exportShare2 = async () => {
    if (!igRef.current) return
    const { toPng, toBlob } = await caricaGrafica()
    try {
      const fileName = `${workout.title.replace(/ /g, '_')}_IG.png`
      if (Capacitor.isNativePlatform()) {
        const dataUrl = await toPng(igRef.current, { pixelRatio: 2, cacheBust: true })
        const base64Data = dataUrl.split(',')[1]
        const result = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache
        })
        
        try {
          await salvaInGalleria(result.uri, fileName)
          traccia('story_condivisa')
          setAlertInfo({ title: 'Salvato!', message: 'La grafica IG è stata salvata direttamente nella tua galleria fotografica.', type: 'success' })
        } catch {
          setAlertInfo({ title: 'Errore', message: 'Permesso negato o errore durante il salvataggio in galleria.', type: 'error' })
        }
      } else {
        const blob = await toBlob(igRef.current, { pixelRatio: 2, cacheBust: true })
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = fileName;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        traccia('story_condivisa')
      }
    } catch (err) {
      console.error(err)
      setAlertInfo({ title: 'Errore', message: 'Impossibile generare la grafica.', type: 'error' })
    }
  }

  /**
   * La grafica del recap, salvata in galleria o passata al foglio di
   * condivisione.
   *
   * 🔴 **Non si passa nessun `backgroundColor`**, ed è l'intera ragione per cui
   * questa esportazione esiste separata da quella della scheda: html-to-image
   * lascia trasparente ciò che il nodo non dipinge, e su Instagram è la
   * trasparenza a permettere di appoggiare la grafica SOPRA la propria foto,
   * dallo sticker «foto». Un colore di sfondo «di sicurezza» qui — anche nero —
   * la renderebbe un rettangolo, cioè inutile per quello che serve.
   *
   * ⚠️ `width` e `height` sono dichiarati invece di lasciarli dedurre dal
   * rettangolo del nodo: quello dipende dal layout in cui il nodo si trova, e
   * un giorno che lo si mettesse dentro un contenitore riscalato l'immagine
   * uscirebbe della misura sbagliata senza dare alcun errore.
   */
  const esportaStoria = async (modo) => {
    if (!storiaRef.current || storiaOccupata) return
    setStoriaOccupata(true)
    try {
      const { toPng, toBlob } = await caricaGrafica()
      // 🔴 L'altezza si LEGGE dal nodo, non si dà per scontata: lo sticker
      // trasparente si ritaglia sul contenuto e quindi cambia altezza da un
      // allenamento all'altro (solo la storia con lo sfondo è 9:16). Scrivere
      // qui 640 rimetterebbe sotto e sopra la grafica il margine trasparente
      // che Instagram conta quando la scala — cioè si appoggia lo sticker
      // grande e il testo resta piccolo, che è il difetto per cui il ritaglio
      // esiste. `offsetHeight` è una misura di layout: un antenato riscalato
      // non la tocca.
      const misurata = Math.round(storiaRef.current.offsetHeight)
      const opzioni = {
        pixelRatio: FATTORE_STORIA, cacheBust: true,
        width: LARGHEZZA_STORIA,
        // Un nodo che si misura zero non esporta niente: meglio il riquadro
        // intero di un file vuoto.
        height: misurata > 0 ? misurata : ALTEZZA_STORIA,
      }
      const nomeFile = `${(workout.title || 'allenamento').replace(/[^\w-]+/g, '_')}_storia.png`

      if (Capacitor.isNativePlatform()) {
        const dataUrl = await toPng(storiaRef.current, opzioni)
        const file = await Filesystem.writeFile({
          path: nomeFile, data: dataUrl.split(',')[1], directory: Directory.Cache,
        })
        if (modo === 'galleria') {
          await salvaInGalleria(file.uri, nomeFile)
          setAlertInfo({
            title: 'Salvata',
            message: storiaSfondo
              ? 'La grafica è nella tua galleria, pronta da pubblicare.'
              : 'La grafica è nella tua galleria. Su Instagram aggiungila alla storia con lo sticker «foto»: essendo trasparente si appoggia sopra il tuo video.',
            type: 'success',
          })
        } else {
          await Share.share({ title: workout.title, files: [file.uri] })
        }
        traccia('story_condivisa')
      } else {
        const blob = await toBlob(storiaRef.current, opzioni)
        if (!blob) throw new Error('grafica vuota')
        const fileWeb = new File([blob], nomeFile, { type: 'image/png' })
        if (modo === 'condividi' && navigator.canShare && navigator.canShare({ files: [fileWeb] })) {
          await navigator.share({ files: [fileWeb], title: workout.title })
        } else {
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.download = nomeFile
          link.href = url
          link.click()
          URL.revokeObjectURL(url)
        }
        traccia('story_condivisa')
      }
    } catch (e) {
      // Chi chiude il foglio di condivisione non ha sbagliato niente: un alert
      // di errore su un annullamento è il modo in cui si smette di crederci.
      if (e?.name === 'AbortError' || /cancel/i.test(e?.message || '')) return
      console.error('Errore generando la grafica della storia', e)
      setAlertInfo({ title: 'Errore', message: 'Non è stato possibile generare la grafica.', type: 'error' })
    } finally {
      setStoriaOccupata(false)
    }
  }

  const shareWorkoutFiles = async () => {
    if (!igRef.current) return
    const { toPng, toBlob } = await caricaGrafica()
    try {
      const safeTitle = workout.title.replace(/ /g, '_')
      const isEventWorkout = workout?.sections?.category === 'Event' || workout?.sections?.isEvent

      if (Capacitor.isNativePlatform()) {
        const filesArray = []
        
        if (!isEventWorkout) {
          const doc = await buildPDFDoc()
          const pdfDataUri = doc.output('datauristring')
          const pdfResult = await Filesystem.writeFile({
            path: `${safeTitle}.pdf`,
            data: pdfDataUri.split(',')[1],
            directory: Directory.Cache
          })
          filesArray.push(pdfResult.uri)
        }

        const pngDataUrl = await toPng(igRef.current, { pixelRatio: 3, cacheBust: true })
        const pngResult = await Filesystem.writeFile({
          path: `${safeTitle}.png`,
          data: pngDataUrl.split(',')[1],
          directory: Directory.Cache
        })
        filesArray.push(pngResult.uri)

        await Share.share({
          title: workout.title,
          text: `Ecco il tuo workout: ${workout.title}`,
          files: filesArray
        })
      } else {
        const filesArray = []
        if (!isEventWorkout) {
          const doc = await buildPDFDoc()
          const pdfBlob = doc.output('blob')
          filesArray.push(new File([pdfBlob], `${safeTitle}.pdf`, { type: 'application/pdf' }))
        }

        const blob = await toBlob(igRef.current, { pixelRatio: 3, cacheBust: true })
        filesArray.push(new File([blob], `${safeTitle}.png`, { type: 'image/png' }))

        if (navigator.canShare && navigator.canShare({ files: filesArray })) {
          await navigator.share({
            files: filesArray,
            title: workout.title,
            text: `Ecco il tuo workout: ${workout.title}`
          })
        } else {
          setAlertInfo({ title: 'Non supportato', message: 'Il tuo dispositivo o browser non supporta la condivisione diretta di più file. Usa i tasti di esportazione classici.', type: 'error' })
        }
      }
    } catch (error) {
      console.error('Errore durante la condivisione:', error)
    }
  }

  // «Come stai oggi» (src/lib/comeStai.js). Una lettura sola, due significati:
  // per l'atleta è la risposta di OGGI (serve a sapere se chiedergliela), per
  // il coach è quella del giorno della seduta (serve a leggerla).
  // `undefined` = non si sa ancora (o la tabella non c'è): non si chiede.
  // ⚠️ La risposta si tiene INSIEME alla chiave (chi + giorno) per cui è stata
  // letta, e vale solo finché la chiave è quella: la risposta di un altro giorno,
  // o di un'altra scheda se il router riusa la pagina, non deve decidere se
  // chiedere OGGI. Finché la lettura nuova non arriva, il valore è `undefined`.
  const [letturaComeStai, setLetturaComeStai] = useState({ chiave: null, valore: undefined })
  const [foglioComeStai, setFoglioComeStai] = useState(null) // { poi } mentre è aperto
  const oggiStr = format(new Date(), 'yyyy-MM-dd')
  const guardaAtleta = (role === 'athlete' || isOwnProfile) && !!athleteWorkoutId
  const chiComeStai = esempioW ? null : guardaAtleta ? user?.id : (role !== 'athlete' ? queryAthleteId : null)
  const giornoComeStai = guardaAtleta ? oggiStr : workout?.date
  const chiaveComeStai = chiComeStai && giornoComeStai ? `${chiComeStai}|${giornoComeStai}` : null
  const comeStai = letturaComeStai.chiave === chiaveComeStai ? letturaComeStai.valore : undefined
  const setComeStai = (valore) => setLetturaComeStai({ chiave: chiaveComeStai, valore })
  useEffect(() => {
    if (!chiComeStai || !giornoComeStai) return
    let vivo = true
    const chiave = `${chiComeStai}|${giornoComeStai}`
    leggiComeStai(chiComeStai, giornoComeStai).then(valore => {
      if (!vivo) return
      setLetturaComeStai({ chiave, valore })
      if (valore && guardaAtleta) segnaRisposto(giornoComeStai)
    })
    return () => { vivo = false }
  }, [chiComeStai, giornoComeStai, guardaAtleta])

  // Il timer e il suo «dopo la TV» stanno prima del ritorno anticipato del
  // caricamento: li chiama anche l'effetto del link con `?tv=` qui sotto.
  // Un workout con `sections.challenge` apre il cronometro della challenge, mai
  // il timer guidato (spec 2026-12-14): è il workout a deciderlo, non l'indirizzo.
  // E solo per chi la prova: challenge_salva rifiuta chiunque altro (un coach
  // sulla scheda del suo atleta arriverebbe allo STOP per un «non salvato»).
  const inChallenge = eChallenge(workout)
  const mioTentativo = isOwnProfile && !!athleteWorkoutId
  // Sticker della challenge: la mia riga in classifica (`mio`) e i parziali del
  // tentativo, solo a foglio aperto e solo sul mio. datiChallenge li usa se il tempo è questo.
  const sessoChallenge = workout?.sections?.sesso
  useEffect(() => {
    if (!storiaAperta || !inChallenge || !mioTentativo || !sessoChallenge) return
    let vivo = true
    import('../lib/challengeDb')
      .then(({ leggiClassifica }) => leggiClassifica(sessoChallenge))
      .then(({ righe }) => {
        const mia = (righe || []).find(r => r.mio)
        if (vivo && mia) setClassificaStoria({ posizione: mia.posizione, tempoMs: mia.tempo_ms })
      })
      .catch(() => {})
    import('../lib/challengeDb')
      .then(({ leggiMioTentativo }) => leggiMioTentativo(athleteWorkoutId))
      .then((t) => { if (vivo && t) setTentativoStoria(t) })
      .catch(() => {})
    // Il primo di PRIMA della prova, se questo telefono lo ricorda (dopo lo
    // STOP il primo di adesso può essere proprio questo tentativo).
    // Lo stesso per il mio record (verde e giallo): se no, il migliore fatto prima di questo.
    const ricordato = primoDelTentativo(athleteWorkoutId)
    if (!ricordato?.primo) import('../lib/challengeDb')
      .then(({ leggiParzialiPrimo }) => leggiParzialiPrimo(sessoChallenge))
      .then((p) => { if (vivo && p) setPrimoStoria(p) })
      .catch(() => {})
    if (!ricordato?.record) import('../lib/challengeDb')
      .then(({ leggiMioRecord }) => leggiMioRecord({ sesso: sessoChallenge, utenteId: user?.id, primaDi: athleteWorkoutId }))
      .then((r) => { if (vivo && r) setRecordStoria(r) })
      .catch(() => {})
    return () => { vivo = false }
  }, [storiaAperta, inChallenge, mioTentativo, sessoChallenge, athleteWorkoutId, user?.id])
  // La prova condotta (chi conduce la fa partire per un ospite): il workout ha
  // `sections.per` e lo ha creato chi lo apre. Non ha assegnazione per lui.
  const per = workout?.sections?.per
  const condotta = inChallenge && !!per && !!user?.id && workout?.creato_da === user.id
  const condottaFatta = condotta && (per.fatta === true || provaCondottaFatta || tentativoInCoda('w:' + workout.id))
  const timerDisponibile = haTimerGuidato(workout) && (!inChallenge || mioTentativo || condotta)
  const apriTimer = () => {
    if (inChallenge) { if (mioTentativo || condotta) setChallengeAperta(true); return }
    if (timerOpen && !timerMinimized) { setTimerMinimized(true); return }
    if (timerOpen && timerMinimized) { setTimerMinimized(false); return }
    // La prima volta su iPhone si chiede della Live Activity, poi si apre
    // comunque: la domanda non blocca mai il timer.
    if (liveActivityDaChiedere()) { setDomandaLiveActivity(true); return }
    apriTimerDavvero()
  }
  const apriTimerDavvero = () => {
    traccia('timer_avviato', { categoria: categoriaPerStatistiche(workout?.sections) })
    setTimerSequence(buildTimerSequence(workout))
    setTimerOpen(true)
    setTimerMinimized(false)
  }
  // Collegata la TV (dal foglio o dal link con `?tv=`): niente avviso, e il
  // telecomando solo se il workout ha il timer guidato. Se il timer è già
  // aperto lo si porta a tutto schermo: apriTimer, su un timer aperto, lo
  // rimpicciolirebbe.
  const dopoCollegamentoTV = () => {
    if (!timerDisponibile) return
    if (timerOpen) setTimerMinimized(false)
    else apriTimer()
  }
  const rispondiLiveActivity = (attiva) => {
    salvaPreferenzaLiveActivity(attiva)
    setDomandaLiveActivity(false)
    apriTimerDavvero()
  }
  // Collega col codice arrivato da un link (il `?tv=` della scelta, o il «Sì» di
  // FoglioChiediTV): riuscito → telecomando; no → il foglio «Collega TV» con il
  // messaggio. Se nel frattempo il foglio è stato aperto (o chiuso) a mano, non
  // si salta. `sopraIlTimer`: a timer aperto il foglio va sopra il timer.
  // `come`: 'qr' dai link `?tv=` e `chiedi=1`; `null` per il rilancio della TV già
  // ricordata, che non è un collegamento nuovo (niente tv_collegata).
  // Dal 21/12/2026 accetta anche un elenco: le TV ricordate, tutte insieme su
  // questo workout. Basta che una risponda; quelle che non rispondono lo dice un avviso.
  const collegaDaLink = async (codici, come = 'qr') => {
    const giro = giroFoglioTV.current
    let riuscite = 0
    const fallite = []
    let errore = null
    for (const codice of [].concat(codici)) {
      const esito = await collegaTV(codice, come)
      if (esito.ok) riuscite++
      else { fallite.push(codice); errore ??= esito.errore }
    }
    if (giro !== giroFoglioTV.current) return
    if (riuscite) {
      dopoCollegamentoTV()
      if (fallite.length) {
        mostraAvviso({ testo: fallite.length > 1
          ? `Le TV ${elencoTV(fallite)} non rispondono: il workout è andato sulle altre.`
          : `La TV ${fallite[0]} non risponde: il workout è andato sulle altre.` })
      }
    } else {
      sostituisciTV.current = false
      giroFoglioTV.current++
      setErroreTVIniziale(errore)
      setTvModalOpen(true)
    }
  }
  // Il link con `?tv=<4 cifre>` (il QR della TV letto dalla fotocamera di
  // sistema, poi la scelta del workout): caricata la scheda si collega da solo,
  // una volta. Con `&chiedi=1` (il QR inquadrato mentre la scheda era già
  // aperta, rottaDaLinkTV) invece CHIEDE prima: FoglioChiediTV.
  // La guardia `tvDaLinkTentato` è difesa: l'effetto toglie subito `tv` e
  // `chiedi` dall'indirizzo, quindi nessun rendering lo ripete.
  const codiceTVDaLink = searchParams.get('tv')
  const chiediTVDaLink = searchParams.get('chiedi') === '1'
  const tvDaLinkTentato = useRef(null)
  useEffect(() => {
    if (loading || !workout || !codiceTVDaLink) return
    if (tvDaLinkTentato.current === codiceTVDaLink) return
    tvDaLinkTentato.current = codiceTVDaLink
    setSearchParams(p => { const n = new URLSearchParams(p); n.delete('tv'); n.delete('chiedi'); return n }, { replace: true })
    if (!/^\d{4}$/.test(codiceTVDaLink)) return
    // Il codice arriva dall'esterno (l'indirizzo del deep link) e si consuma una
    // volta: qui lo stato è voluto, l'indirizzo è appena stato ripulito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (chiediTVDaLink) setCodiceDaChiedere(codiceTVDaLink)
    else collegaDaLink(codiceTVDaLink)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, workout, codiceTVDaLink])
  // Un nuovo QR inquadrato più tardi sulla stessa scheda ha un codice diverso,
  // o lo stesso: in quel caso la guardia va liberata quando `tv` sparisce.
  useEffect(() => { if (!codiceTVDaLink) tvDaLinkTentato.current = null }, [codiceTVDaLink])

  // Lo screenshot apre la storia (05/12/2026), come su Strava: chi fotografa
  // la scheda vuole condividerla, e gli diamo lo sticker fatto apposta. Mai
  // sopra un altro foglio, col timer o a scheda non ancora caricata
  // (src/lib/catturaSchermo.js). La decisione si legge da un ref: il listener
  // nativo si monta una volta sola e deve vedere lo stato di ADESSO.
  const screenshotApreStoria = useRef(false)
  const apreStoriaOra = apriStoriaDaScreenshot({
    pronto: !loading && !!workout,
    timer: timerOpen,
    altroAperto: storiaAperta || menuOpen || showRpeModal || assignModalOpen || tvModalOpen
      || !!alertInfo || !!confirmInfo || showDeleteConfirm || autonomousModalOpen || spostaAperto
      || !!foglioComeStai || corsaAperta || domandaLiveActivity
      || !!recapAw || !!spostaCoach || !!assegnatoAperto || tuttiAssegnati || nomeGruppoAperto
      || !!codiceDaChiedere || !!tvDaPassare,
  })
  useEffect(() => { screenshotApreStoria.current = apreStoriaOra }, [apreStoriaOra])
  useEffect(() => ascoltaScreenshot(() => {
    if (screenshotApreStoria.current) setStoriaAperta(true)
  }), [])

  if (loading) return <ScheletroWorkout desktop={desktop} onIndietro={indietro} />
  if (!workout) return <div className="p-6 text-red-400">Workout non trovato</div>

  const s = workout.sections || {}
  const rawCat = s?.category || (s?.main?.type === 'Running' || s?.steps ? 'Running' : 'Hyrox')
  const isAuto = s?.isAutonomous === true || rawCat === 'Autonomo'
  const isEvent = rawCat === 'Event' || s?.isEvent === true
  const isCustom = rawCat === 'Custom' || isAuto
  const category = isEvent ? 'Event' : (isCustom ? 'Custom' : rawCat)
  const isRunning = category === 'Running'
  const stepsCorsa = s?.steps || s?.main?.steps || []
  const blocks = getNormalizedBlocks(workout)
  const mainBlock = blocks.find(b => ['EMOM', 'ON/OFF', 'AMRAP', 'For Time'].includes(b.type)) || blocks[0] || { type: 'Hyrox' }
  const isGym = category === 'Gym'
  const type = isEvent ? 'Event' : (isCustom ? 'Custom' : (isRunning ? 'Running' : isGym ? 'Gym' : mainBlock.type))
  const corsiaWorkout = corsia(category)

  // Il riepilogo vale solo dove ci sono blocchi da stimare. Corsa, Custom ed
  // Evento non ne hanno: mostrare «0 min · 0 blocchi» sarebbe una bugia con
  // l'aria di un dato, che è la stessa ragione per cui `DurataBlocco` scrive
  // «—» invece di «0:00».
  const haBlocchi = !isRunning && !isGym && type !== 'Custom' && type !== 'Event' && blocks.length > 0
  // Gym: durata stimata, esercizi e serie (src/lib/gym.js), senza RPE atteso.
  const numeriGym = isGym ? riepilogoGym(s.gym || []) : null
  const riepilogo = haBlocchi ? caricoPrevisto(blocks)
    : numeriGym?.esercizi ? { secondi: numeriGym.secondi, blocchi: numeriGym.esercizi, rpe: null, segmenti: [] } : null

  const eAtleta = (role === 'athlete' || isOwnProfile) && !!athleteWorkoutId
  // Gara HYROX già corsa: il tempo salvato si mostra grande, e se non c'è
  // ancora lo si cerca su results.hyrox.com (docs/memoria/calendario.md).
  const tempoGara = isEvent ? tempoDallaNota(athleteNote?.text) : null
  const chiediTempo = isEvent && !!athleteWorkoutId && !!queryAthleteId && daChiedere(
    { sections: s, giorno: workout.date, note: athleteNote?.text, awId: athleteWorkoutId },
    format(new Date(), 'yyyy-MM-dd'), leggiIgnorate())
  // Una challenge col tempo ancora in coda sul telefono (STOP senza rete) è
  // fatta: il cronometro non si ripropone (il server terrà il primo tempo).
  const completato = workoutStatus === 'completed'
    || (inChallenge && mioTentativo && tentativoInCoda(athleteWorkoutId))
  const challengeMiaEliminabile = inChallenge && mioTentativo && !tentativoInCoda(athleteWorkoutId)
  const rpeAtletaDichiarato = athleteNote?.dichiarato ?? null
  // ⚠️ Su un allenamento chiuso la terza colonna del riepilogo NON è più l'RPE
  // atteso — che è la stima del coach — ma quello che l'atleta ha dichiarato.
  // Sono due misure diverse, e vanno sotto due etichette diverse.
  const mostraRpeAtleta = eAtleta && completato
  // Il recap da condividere: la forma della sessione e i suoi numeri, con
  // l'RPE **dichiarato** dall'atleta — non quello atteso, e mai il 5 di
  // ripiego. Chi guarda la scheda senza un'assegnazione (il coach) non ha un
  // RPE da mostrare, e il modello ripiega sull'intensità che il coach stesso
  // ha scritto, sotto un'altra etichetta.
  // ⚠️ Si calcola solo a foglio aperto. Non è micro-ottimizzazione: scandaglia
  // i blocchi giro per giro, e la scheda è la pagina più aperta dell'app —
  // farlo a ogni render per una grafica che quasi nessuna apertura guarda è la
  // stessa spesa muta dei 480 KB di jspdf in testa al file (§9-noviesdecies).
  // Con un'attività dell'orologio lo sticker porta i suoi numeri e, se la corsa
  // si può mostrare («Vedi la corsa» acceso), la forma del percorso.
  // Primo e record ricordati dal telefono per questo tentativo (primoDelTentativo.js):
  // letti qui, al disegno; l'effetto sopra legge dal server solo ciò che manca.
  const ricordatoStoria = storiaAperta && inChallenge && mioTentativo ? primoDelTentativo(athleteWorkoutId) : null
  const recap = storiaAperta ? recapStoria(workout, {
    rpe: rpeAtletaDichiarato, fatto: completato, classifica: classificaStoria, tentativo: tentativoStoria, primo: ricordatoStoria?.primo ?? primoStoria, record: ricordatoStoria?.record ?? recordStoria,
    attivita: attivitaGarmin, forma: conDettagliCorsa ? dettagliCorsa(attivitaGarmin).forma : null,
  }) : null
  const apriStoria = () => setStoriaAperta(true)

  const puoAssegnare = role !== 'athlete' && !esempioW
  // La challenge non si assegna, non si duplica e non si modifica: arriverebbe
  // a chi non ha visto l'avviso né scelto il sesso, o perderebbe
  // `sections.challenge`. Un tentativo nasce solo da /challenge (challenge_inizia).
  const puoAssegnareQuesto = puoAssegnare && !inChallenge

  // Prima di avviare, una volta al giorno, «Come stai oggi?». Si risponde o si
  // salta, e in entrambi i casi il timer parte: la domanda non blocca mai.
  // Non su una lezione del centro: «Come stai» è del coach personal.
  const chiediComeStai = eAtleta && !completato && !queryLezione &&
    daChiedereOggi({ risposta: comeStai, saltato: leggiSaltato(), oggi: oggiStr })
  // Mentre si legge, l'invito ha già il suo posto (vuoto): quando arriva non
  // spinge giù la scheda (review UX del 20/12/2026).
  const postoComeStai = eAtleta && !completato && !queryLezione && guardaAtleta &&
    tieniPostoComeStai({
      inLettura: !!chiaveComeStai && letturaComeStai.chiave !== chiaveComeStai,
      saltato: leggiSaltato(), risposto: leggiRisposto(), oggi: oggiStr,
    })
  const rispondiComeStai = (risposte) => {
    // Prima si chiude e si parte, POI si salva: il timer non aspetta la rete
    // (con il segnale scarso un upsert senza risposta lo terrebbe fermo).
    // Ottimistico: la risposta vale subito, così l'invito sparisce.
    const poi = foglioComeStai?.poi
    traccia('come_stai_risposto', { saltato: false })
    setFoglioComeStai(null)
    setComeStai({ athlete_id: user.id, giorno: oggiStr, ...risposte })
    segnaRisposto(oggiStr)
    poi?.()
    salvaComeStai(user.id, oggiStr, risposte).then(ok => {
      // Se il salvataggio fallisce non si richiede oggi: chi ha risposto non
      // deve rispondere due volte. La risposta persa è il male minore.
      if (!ok) segnaSaltato(oggiStr)
    })
  }
  // La X e il tasto indietro: annullare, non saltare. Niente timer, e la
  // domanda resta (docs/memoria/scheda-workout.md §9-come-stai).
  const chiudiComeStai = () => setFoglioComeStai(null)
  const saltaComeStai = () => {
    segnaSaltato(oggiStr)
    traccia('come_stai_risposto', { saltato: true })
    const poi = foglioComeStai?.poi
    setFoglioComeStai(null)
    poi?.()
  }

  const apriAssegna = () => { gruppoUsato.current = false; imbutoAssegna.passo('foglio_aperto'); setAssignModalOpen(true); setSelectedAthletes([]); setAssignStep(1); setAssignDates([format(new Date(), 'yyyy-MM-dd')]); setCercaAtleta(''); caricaGruppi(); segnalaTutorial('foglio-aperto', { foglio: 'assegna' }) }
  // L'effetto di `?assegna=1` sta prima dei return di caricamento e non vede `apriAssegna`: gliela passa questo ref.
  // eslint-disable-next-line react-hooks/refs
  apriAssegnaRef.current = puoAssegnareQuesto ? apriAssegna : null

  const comandoTv = connectedTvCode ? 'telecomando' : 'timer'
  const IconaTimer = timerOpen && !timerMinimized ? ChevronDown
    : timerOpen ? ChevronUp
    : connectedTvCode ? MonitorUp
    : Timer
  const etichettaTimer = inChallenge ? 'Inizia la challenge'
    : timerOpen && !timerMinimized ? `Minimizza ${comandoTv}`
    : timerOpen ? `Apri ${comandoTv}`
    : connectedTvCode ? 'Avvia telecomando TV'
    : 'Avvia allenamento'

  // La barra fissa in basso. Una sola CTA piena per schermo (La Regola del
  // Tratto Unico): quando l'allenamento è già chiuso, il giallo non ha più
  // niente da segnare e la CTA passa al vetro.
  let azionePrimaria = null
  let azioneSecondaria = null
  if (eAtleta && completato) {
    // Una challenge fatta non si «rifà» sullo stesso tentativo (la RPC
    // restituirebbe il tempo di allora) né torna «da fare» (il tempo resterebbe
    // in classifica): un tentativo nuovo parte da /challenge.
    azionePrimaria = inChallenge
      ? <CtaVetro onClick={() => navigate('/challenge')} icona={Timer}>Nuovo tentativo</CtaVetro>
      : timerDisponibile
      ? <CtaVetro onClick={apriTimer} icona={IconaTimer}>{timerOpen ? etichettaTimer : 'Rifallo'}</CtaVetro>
      : <CtaVetro onClick={toggleStatus} icona={Undo2}>Segna come da fare</CtaVetro>
    // ⚠️ Il quadrato di «Condividi» apre la STORIA, non più l'export PDF +
    // scheda. È il momento in cui la condivisione ha senso — l'allenamento è
    // appena finito — e la scheda con il programma è la cosa che serve prima,
    // non dopo. Quella resta nel menu, per il coach che la manda a un atleta.
    azioneSecondaria = <BottoneQuadrato etichetta="Condividi come storia" icona={Share2} onClick={apriStoria} />
  } else if (eAtleta) {
    azionePrimaria = timerDisponibile
      ? <CtaPrimaria onClick={apriTimer} icona={IconaTimer}>{etichettaTimer}</CtaPrimaria>
      : <CtaPrimaria onClick={toggleStatus} icona={CheckCircle2}>Segna come completato</CtaPrimaria>
    // La challenge no: segnata a mano sarebbe «fatta» senza un tempo, e il
    // tentativo dopo ne aprirebbe uno nuovo. È fatta solo dallo STOP.
    azioneSecondaria = timerDisponibile && !inChallenge
      ? <BottoneQuadrato etichetta="Segna come completato" icona={CheckCircle2} onClick={toggleStatus} />
      : null
  } else if (timerDisponibile) {
    azionePrimaria = <CtaPrimaria onClick={apriTimer} icona={IconaTimer}>{etichettaTimer}</CtaPrimaria>
    azioneSecondaria = puoAssegnareQuesto
      ? <BottoneQuadrato etichetta="Assegna ad atleta" icona={Users} onClick={apriAssegna} guida="assegna" />
      : null
  } else if (puoAssegnareQuesto) {
    azionePrimaria = <CtaPrimaria onClick={apriAssegna} icona={Users} guida="assegna">Assegna ad atleta</CtaPrimaria>
  }
  // La challenge di un altro: niente timer, una riga che dice perché.
  if (condotta) {
    azionePrimaria = (
      <div className="flex flex-1 flex-col gap-1.5">
        <p className="text-center text-[13px] font-semibold text-gray-400">Prova di {per.nome}</p>
        {condottaFatta
          ? (
            <>
              <p className="text-center text-[15px] font-black text-white">Fatta</p>
              <CtaVetro onClick={() => navigate('/challenge')} icona={Timer}>Nuova prova per un ospite</CtaVetro>
            </>
          )
          : <CtaPrimaria onClick={apriTimer} icona={Timer}>Inizia la challenge</CtaPrimaria>}
      </div>
    )
    azioneSecondaria = null
  } else if (inChallenge && !mioTentativo) {
    azionePrimaria = (
      <p className="flex-1 self-center px-2 text-center text-[13.5px] font-semibold text-gray-400">
        La challenge si fa dal telefono di chi la prova
      </p>
    )
    azioneSecondaria = null
  }

  // ⚠️ Un workout che un atleta ha già SVOLTO non si modifica: la scheda è la
  // stessa riga per tutti, e cambiarla riscriverebbe a posteriori quello che lui
  // ha fatto — il recap, la storia, le statistiche leggerebbero blocchi che non
  // ha mai eseguito. Si propone la copia, che lascia intatto l'originale.
  // `assignments` porta TUTTE le assegnazioni anche quando si guarda un atleta.
  const apriModifica = () => {
    if (!assignments.some(a => a.status === 'completed')) {
      navigate(`/create?edit=${id}${athleteWorkoutId ? `&aw_id=${athleteWorkoutId}` : ''}${queryAthleteId ? `&athlete_id=${queryAthleteId}` : ''}`)
      return
    }
    // Volutamente senza nomi (richiesta del committente, 07/10/2026).
    setConfirmInfo({
      title: 'Non si può modificare',
      message: "Un atleta l'ha già svolto: cambiarlo riscriverebbe un allenamento già fatto.\n\nPuoi duplicarlo e modificare la copia.",
      confirmLabel: 'Duplica',
      onConfirm: () => navigate(`/create?duplicate=${id}`),
    })
  }

  // Il menu delle tre puntine: i cinque bottoncini che stavano sotto il titolo
  // più i quattro export che stavano in fondo alla pagina, tutti dello stesso
  // peso l'uno dell'altro. Sono comandi che si usano una volta.
  // Sposta SOLO la propria assegnazione: `workout.date` qui è già il suo
  // `completed_date` (lo riscrive il fetch), e si aggiorna sul posto.
  const spostaQui = async (data) => {
    if (esempioW) return false
    const { error } = await spostaAssegnazione(supabase, athleteWorkoutId, data)
    if (error) {
      setAlertInfo({ title: 'Errore', message: "Non sono riuscito a spostare l'allenamento. Controlla la connessione e riprova.", type: 'error' })
      return false
    }
    setWorkout(w => ({ ...w, date: data }))
    setSpostaAperto(false)
    vibraSuccesso()
    if (role === 'athlete') {
      avvisaCoachSpostamento(supabase, {
        athleteName: currentAthleteName || user?.user_metadata?.first_name || 'Atleta',
        workoutTitle: workout.title, data,
        route: percorsoSeduta(id, { atletaId: queryAthleteId || user.id, awId: athleteWorkoutId }),
      })
    }
    return true
  }

  // Il coach: un atleta solo (`solo`, mai `workouts.date`) o tutta la seduta
  // (`tutti`: chi l'ha svolto o l'ha spostato resta dov'è, `chiSiSposta`).
  const coachPuoSpostare = puoAssegnare && !isAuto
  // La riga aperta è quella dell'assegnazione caricata: la stessa persona può
  // avere lo stesso workout su più giorni (14/12/2026).
  const eAperta = (a) => (athleteWorkoutId ? a.id === athleteWorkoutId : !!a.athletes?.id && a.athletes.id === queryAthleteId)
  const assegnazioneAperta = assignments.find(eAperta) || null
  const confermaSpostaCoach = async (data, portata) => {
    if (esempioW) return false
    const { error: errore, spostati } = await spostaDalCoach(supabase, {
      portata, aw: spostaCoach?.aw, assegnazioni: assignments, dataWorkout, workoutId: id, nuovaData: data,
    })
    if (errore) {
      setAlertInfo({ title: 'Errore', message: "Non sono riuscito a spostare l'allenamento. Controlla la connessione e riprova.", type: 'error' })
      return false
    }
    setSpostaCoach(null)
    vibraSuccesso()
    if (daAvvisare({ nuovaData: data })) avvisaAtletiSpostamento(supabase, { awIds: spostati, data })
    fetchWorkout()
    return true
  }

  const vociMenu = [
    puoAssegnareQuesto && { etichetta: 'Duplica', icona: Copy, onClick: () => navigate(`/create?duplicate=${id}`) },
    puoAssegnareQuesto && !isAuto && { etichetta: 'Modifica', icona: Edit, onClick: apriModifica },
    // Marco (l'atleta di esempio): la sua gara è autonoma, ma è in sola lettura.
    isAuto && !esempioW && { etichetta: 'Modifica', icona: Edit, onClick: openEditAutonomous },
    eAtleta && completato && !inChallenge && { etichetta: 'Segna come da fare', icona: Undo2, onClick: toggleStatus },
    // Una lezione prenotata ha il suo giorno e la sua ora: non si sposta.
    eAtleta && !queryLezione && puoSpostare({ status: workoutStatus, evento: isEvent }) && { etichetta: 'Sposta a un altro giorno', icona: CalendarDays, onClick: () => setSpostaAperto(true) },
    coachPuoSpostare && !eAtleta && { etichetta: 'Sposta a un altro giorno', icona: CalendarDays, onClick: () => setSpostaCoach({ aw: assegnazioneAperta }) },
    type !== 'Event' && { etichetta: 'Esporta PDF', icona: Download, onClick: exportPDF },
    { etichetta: 'Condividi come storia', icona: Share2, onClick: apriStoria },
    // ⚠️ Le due voci qui sotto esportano la SCHEDA (il programma, blocco per
    // blocco), non il recap: sono due cose diverse e l'etichetta lo deve dire,
    // o si finisce per premerle a caso. «Salva grafica IG» diceva solo dove
    // sarebbe finita, non che cosa contiene.
    { etichetta: 'Salva la scheda (PNG)', icona: ImmagineIcona, onClick: exportShare2 },
    { etichetta: type !== 'Event' ? 'Invia la scheda (PDF + PNG)' : 'Invia la scheda', icona: Send, onClick: shareWorkoutFiles },
    // Una challenge altrui (il coach sulla scheda dell'atleta, la prova
    // condotta) non si elimina da qui: i tempi si tolgono solo da «Da
    // controllare» (challenge_elimina, docs/memoria/challenge.md).
    (puoAssegnare || isAuto) && !inChallenge && !esempioW && { etichetta: 'Elimina', icona: Trash2, onClick: () => setShowDeleteConfirm(true), pericolo: true },
    // Il PROPRIO tentativo sì, fatto o no (15/12/2026): l'atleta toglie la sua
    // assegnazione, staff e admin il workout che hanno creato (handleDeleteWorkout).
    // Il tempo resta in classifica, e la conferma lo dice. Non col tempo ancora
    // in coda sul telefono: il salvataggio non troverebbe più il tentativo.
    challengeMiaEliminabile && { etichetta: 'Elimina', icona: Trash2, onClick: () => setShowDeleteConfirm(true), pericolo: true },
  ]

  /**
   * Cosa l'atleta ha lasciato su questa assegnazione, in una riga sola.
   *
   * ⚠️ La data compare SOLO se diversa da quella del workout. Non è per
   * brevità: un'assegnazione sulla stessa data non aggiunge niente, e su 393px
   * — accanto al nome, alla pillola di stato e al cestino — rubava lo spazio a
   * «RPE 8 · nota», che è l'unica cosa per cui il coach guarda questa lista.
   * Quando invece l'atleta è programmato in un altro giorno, quello è il dato
   * che conta.
   */
  // Il gradimento di questo workout, sommato su chi l'ha fatto. `null` finché
  // nessuno ha risposto: niente riga di zeri (src/lib/gradimento.js).
  const gradimentoAssegnazioni = role !== 'athlete' ? riepilogoGradimento(assignments) : null

  const dettaglioAssegnazione = (a) => {
    const rpe = rpeDichiarato(a.notes)
    const testo = a.notes ? parseNotesAndRpe(a.notes).text.trim() : ''
    const pezzi = []
    if (a.completed_date && a.completed_date !== workout.date && isValid(parseISO(a.completed_date))) {
      pezzi.push(format(parseISO(a.completed_date), 'EEE d MMM', { locale: it }))
    }
    if (rpe !== null) pezzi.push(`RPE ${rpe}`)
    // Il gradimento dal recap (src/lib/gradimento.js). Solo il coach vede
    // questo elenco, ed è l'unico posto dove il parere è attribuito a qualcuno.
    const parere = { si: '👍', no: '👎', nessuna: 'senza parere' }[gradimentoDi(a.notes)]
    if (parere) pezzi.push(parere)
    if (testo) pezzi.push('nota')
    if (a.voice_note_url) pezzi.push('vocale')
    return pezzi.length > 0 ? pezzi.join(' · ') : 'nessun riscontro'
  }

  const salvaNoteAtleta = async () => {
    if (esempioW) return
    // Su un allenamento non completato la nota NON si salva da sola: alcuni
    // atleti scrivevano com'era andata senza segnarlo come fatto, e il coach
    // si ritrovava un workout «da fare» con dentro il racconto. Si chiede
    // prima: il sì passa dal completamento di sempre (data futura → RPE con
    // la nota già dentro → recap), che salva nota e stato insieme; il «no»
    // non scrive niente e lascia il testo nel riquadro.
    if (workoutStatus !== 'completed') {
      setConfirmInfo({
        title: "Hai completato l'allenamento?",
        message: "La nota si salva quando segni l'allenamento come fatto.",
        confirmLabel: "Sì, l'ho fatto",
        cancelLabel: 'No',
        // ⚠️ Al giro dopo, non subito: CustomConfirm chiama onClose subito
        // dopo onConfirm, e chiuderebbe l'avviso «data futura» che
        // toggleStatus apre nello stesso istante.
        onConfirm: () => setTimeout(toggleStatus, 0),
      })
      return
    }

    setSavingNote(true)
    // ⚠️ Il riquadro non mostra tempo e link della gara: si rimettono dalla nota di prima.
    const testoCompleto = conRisultatoDi(athleteNote?.text, editingNote)
    const finalNote = formatNotesWithRpe(rpeScore, testoCompleto, athleteNote?.gradimento)

    const status = await Network.getStatus()
    let success = true

    if (!status.connected) {
      accodaSuStorage({ id: athleteWorkoutId, status: workoutStatus, notes: finalNote })
    } else {
      const { error } = await supabase.from('athlete_workouts').update({ notes: finalNote }).eq('id', athleteWorkoutId)
      if (error) { success = false; setAlertInfo({ title: 'Errore', message: error.message, type: 'error' }) }
    }

    setSavingNote(false)
    if (!success) return

    noteAw.current = finalNote
    setAthleteNote({ text: testoCompleto, rpe: rpeScore, dichiarato: parseInt(rpeScore, 10), gradimento: athleteNote?.gradimento ?? null, athleteName: athleteNote?.athleteName || '' })
    if (role === 'athlete' && status.connected && !queryLezione) {
      supabase.functions.invoke('send-reminders', {
        body: {
          mode: 'coach_notification', action: 'note',
          athleteName: athleteNote?.athleteName || user?.user_metadata?.first_name || user?.user_metadata?.full_name || user?.email || 'Un atleta',
          workoutTitle: workout.title, noteText: editingNote,
          route: percorsoSeduta(id, { atletaId: queryAthleteId || user.id, awId: athleteWorkoutId }),
        },
      }).catch(console.error)
    }
  }


  // I pezzi della scheda, scritti una volta (stesso schema di Report e scheda
  // atleta): il telefono li impila nell'ordine di sempre, il desktop li
  // dispone su due colonne. ⚠️ Chi aggiunge una sezione la mette in ENTRAMBE
  // le disposizioni qui sotto, o sparisce da una delle due senza errori.
  // «Come stai oggi»: all'atleta l'invito (se oggi non ha ancora risposto né
  // saltato), al coach la risposta del giorno della seduta, se c'è.
  const valoreComeStai = punteggio(comeStai)
  const pComeStai = postoComeStai ? (
    <div aria-hidden="true" data-posto-come-stai
      className="rounded-[18px] h-[70px] bg-white/[.02] border border-white/[.05] animate-pulse motion-reduce:animate-none" />
  ) : chiediComeStai ? (
    <button type="button" onClick={() => setFoglioComeStai({ poi: null })}
      className="rounded-[18px] px-4 py-3.5 bg-white/[.04] border border-white/[.08] text-left flex items-center gap-3
                 transition hover:border-brand/40">
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-white">Come stai oggi?</span>
        <span className="block text-[12.5px] text-gray-400">Quattro risposte, cinque secondi.</span>
      </span>
      <span className="text-sm font-bold text-brand shrink-0">Rispondi</span>
    </button>
  ) : (!guardaAtleta && valoreComeStai != null) ? (
    <CardNota etichetta={`Come stava ${workout.date && isValid(parseISO(workout.date)) ? format(parseISO(workout.date), 'EEE d MMM', { locale: it }) : 'quel giorno'}`}
      icona={HeartPulse} colore={BRAND}>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-black text-white tabular-nums">{String(valoreComeStai).replace('.', ',')}</span>
        <span className="text-sm text-gray-400">/5 · {fasciaComeStai(valoreComeStai).etichetta}</span>
      </div>
      {/* Una riga per domanda (14/10/2026): sulla griglia a due colonne di
          prima «Sonno Pessimo Energia Poca» non si capiva cosa andava con
          cosa. Le tacche hanno i colori dei bottoni dell'atleta. */}
      <ul className="flex flex-col divide-y divide-white/[.07]">
        {DOMANDE.map(d => {
          const v = comeStai?.[d.chiave]
          const parola = parolaRisposta(d, v)
          return (
            <li key={d.chiave} className="flex items-center gap-3 py-2 first:pt-0.5 last:pb-0">
              <span className="flex-1 min-w-0 text-[13px] text-gray-400">{d.titolo}</span>
              <span className="flex gap-[3px] shrink-0" aria-hidden="true">
                {[1, 2, 3, 4, 5].map(t => (
                  <span key={t} className={`w-[11px] h-1.5 rounded-full ${
                    parola && t <= v ? TONI_RISPOSTA[v - 1].sfondo : 'bg-white/[.1]'}`} />
                ))}
              </span>
              <span className={`w-[76px] shrink-0 text-right text-[13px] font-bold ${parola ? 'text-white' : 'text-gray-500'}`}>
                {parola ?? '—'}
              </span>
            </li>
          )
        })}
      </ul>
    </CardNota>
  ) : null
  const pOffline = (
    <>
      {isOffline && (
        <div className="rounded-[18px] px-3.5 py-3 bg-orange-500/10 border border-orange-500/30 flex items-center gap-3">
          <WifiOff size={18} className="shrink-0 text-orange-500" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[.1em] text-orange-500">Modalità Offline</p>
            <p className="mt-0.5 text-[11.5px] leading-tight text-orange-500/80">
              Puoi allenarti e salvare. Sincronizziamo appena torna la linea.
            </p>
          </div>
        </div>
      )}
    </>
  )
  const pTitolo = (
    <>
      <TitoloScheda
        dot={corsiaWorkout.dot}
        etichettaCategoria={corsiaWorkout.etichetta}
        testoCategoria={corsiaWorkout.txt}
        data={workout.date && isValid(parseISO(workout.date))
          ? format(parseISO(workout.date), 'EEE d MMM', { locale: it })
          : null}
        titolo={workout.title}
        onData={coachPuoSpostare ? () => setSpostaCoach({ aw: assegnazioneAperta }) : null}
        intensita={s?.intensity}
        classeIntensita={getIntensityColor(s?.intensity)}
        grande={desktop}
      />
      {/* CREATO DA: solo gli admin, che vedono i workout di tutti (11/12/2026) */}
      {role === 'admin' && workout.creato_da && <RigaAutore creatoDa={workout.creato_da} utente={user?.id} />}
    </>
  )
  // «Scarpe da corsa»: la scarpa di questa corsa, da correggere dopo (spec §2).
  // Compare se c'è corsa nella scheda, se l'orologio ha misurato dei metri o
  // se una scarpa è già legata; e solo con scarpe attive, o con quella legata.
  const usoScarpa = athleteWorkoutId ? scarpaCompletamento.scarpaDiUso(athleteWorkoutId) : null
  const conCorsa = scarpaCompletamento.conCorsa(workout.sections) || Number(attivitaGarmin?.distanza_m) > 0 || !!usoScarpa
  const rigaScarpa = scarpaCompletamento.disponibile && conCorsa && workoutStatus === 'completed' &&
    (scarpaCompletamento.attive.length > 0 || usoScarpa) ? (
      <RigaScarpa attive={scarpaCompletamento.attive} sceltaId={usoScarpa?.id ?? null} scelta={usoScarpa}
        vuoto="Aggiungi scarpa" onCambia={(id) => scarpaCompletamento.cambiaUso(athleteWorkoutId, id)} />
    ) : null
  // Il telecomando della challenge finita, se la TV è ancora collegata a questa prova.
  const pTelecomandoTV = inChallenge && connectedTvCode && !challengeAperta ? (
    <Suspense fallback={null}><TelecomandoTV schedaId={workout.id} /></Suspense>
  ) : null
  const pEsito = (
    <>
      {/* L'esito prima del contenuto: la domanda per cui si riapre la scheda di
          ieri è «l'ho fatto?», e la risposta era un bottone verde — cioè uno
          stato travestito da comando. */}
      {/* ⚠️ Non su una gara (13/10/2026): «Allenamento completato · RPE non
          indicato» sopra il tempo HYROX diceva la cosa sbagliata. L'esito di
          una gara è la sua card, e resta bianca come nel calendario. */}
      {(role === 'athlete' || isOwnProfile) && athleteWorkoutId && workoutStatus === 'completed' && type !== 'Event' && (
        <EsitoCompletato dettaglio={
          [riepilogo && `${minutiStimati(riepilogo.secondi)} min`,
           // La durata segnata dall'atleta su un libero; senza, quella
           // indicativa, detta come stima (src/lib/durataLibera.js).
           isCustom && durataDaMostrare(workout.sections) && (durataDaMostrare(workout.sections).indicativa
             ? `durata stimata ≈${testoDurata(durataDaMostrare(workout.sections).minuti)}`
             : testoDurata(durataLibera(workout.sections))),
           rpeAtletaDichiarato === null ? 'RPE non indicato' : `RPE ${rpeAtletaDichiarato}`]
            .filter(Boolean).join(' · ')
        }>
          {rigaScarpa}
        </EsitoCompletato>
      )}
    </>
  )
  const pRiepilogo = (
    <>
      {/* Gli stessi tre numeri e la stessa barra dello step 2 del builder: il
          coach ritrova in lettura ciò che ha visto in scrittura. È una STIMA,
          e vale solo dove esistono dei blocchi da stimare. */}
      {riepilogo && (
        <RiepilogoWorkout
          /* ⚠️ Solo qui: nel builder i numeri cambiano mentre si scrive. */
          anima
          {...riepilogo}
          etichettaBlocchi={isGym ? 'Esercizi' : 'Blocchi'}
          terzaCella={mostraRpeAtleta ? {
            etichetta: 'Il tuo RPE',
            valore: rpeAtletaDichiarato === null ? '—' : rpeAtletaDichiarato,
            unita: rpeAtletaDichiarato === null ? null : '/10',
            classeValore: rpeAtletaDichiarato === null ? 'text-[#4a4f5c]' : getRpeColorText(rpeAtletaDichiarato),
          } : isGym ? { etichetta: 'Serie', valore: numeriGym.serie } : undefined}
        />
      )}
    </>
  )
  const pAvviso = (
    <>
      {type !== 'Event' && type !== 'Custom' && <AvvisoRiscaldamento />}
    </>
  )
  const pContenuto = (
    <>
      {/* BLOCCHI */}
      {isGym ? (
        <Suspense fallback={<div className={`${CARD} h-40 animate-pulse`} />}>
          {/* Spunte e timer di recupero solo per l'atleta che la sta facendo. */}
          <SchedaGymUI gruppi={s.gym || []} interattiva={eAtleta && !completato} />
        </Suspense>
      ) : !isRunning && type !== 'Custom' && type !== 'Event' ? (
        <div className="flex flex-col gap-[9px]" data-blocchi>
          {blocks.map((block, idx) => {
            const esercizi = block.exercises || []
            const apribile = esercizi.length > 0 && !['WarmUp', 'Rest'].includes(block.type)
            const numerato = block.type === 'EMOM' || block.type === 'ON/OFF'
            // In un EMOM il numero sono i minuti, anche «2–3» (src/lib/stazioniEmom.js).
            const etichette = etichetteStazioni(esercizi, block.type)
            const incremento = haIncremento(block)
            return (
              <BloccoScheda
                key={block.id || idx}
                tipo={block.type}
                hint={blockHint(block.type)}
                giri={giriForTime(block)}
                sottotitolo={sottotitoloBlocco(block, { senzaGiri: true }) || (
                  ['WarmUp', 'Rest'].includes(block.type) ? (block.notes || '') : ''
                )}
                durata={mmss(durataBlocco(block))}
                lavoro={BLOCCHI_DI_LAVORO.has(block.type)}
                apribile={apribile}
                aperto={!blocchiChiusi.includes(block.id ?? idx)}
                onToggle={() => toggleBlocco(block.id ?? idx)}
              >
                {esercizi.map((ex, i) => (
                  <RigaEsercizio
                    key={ex.id || i}
                    numero={numerato ? etichette[i] : null}
                    nome={nomeRiga(ex, block.type)}
                    specifiche={[specificheRiga(ex, block.type, isErgo), incremento ? testoAumento(ex) : ''].filter(Boolean).join(' · ')}
                    note={ex.notes}
                    intensita={ex.intensity}
                    classeIntensita={getIntensityColor(ex.intensity)}
                    inLinea={desktop}
                  />
                ))}
                {/* L'incremento a ogni giro (src/lib/incremento.js): la lista è il primo giro. */}
                {incremento && (
                  <p className="px-[3px] text-[11.5px] font-semibold text-muted text-pretty" data-nota-incremento>
                    Finito il giro, riparti dal primo esercizio aumentando come indicato. Continua fino allo scadere del tempo.
                  </p>
                )}
              </BloccoScheda>
            )
          })}
        </div>
      ) : type === 'Event' && tempoGara && !rifaiRicerca ? (
        <Suspense fallback={<div className={`${CARD} h-40 animate-pulse`} />}>
          <StatisticheGara note={athleteNote?.text}
            onAggiorna={s?.hyrox && athleteWorkoutId && queryAthleteId ? () => setRifaiRicerca(true) : null} />
        </Suspense>
      ) : type === 'Event' && (chiediTempo || rifaiRicerca) ? (
        <Suspense fallback={<div className={`${CARD} h-40 animate-pulse`} />}>
          <RisultatoGara
            awId={athleteWorkoutId} athleteId={queryAthleteId} sections={s} titolo={workout.title}
            giorno={workout.date} onSalvato={() => { setRifaiRicerca(false); fetchWorkout() }} />
        </Suspense>
      ) : type === 'Event' ? (
        <div className={`${CARD} p-8 text-center`}>
          <div className="w-20 h-20 bg-gradient-to-br from-brand to-yellow-600 text-black rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl">
            <CalendarDays size={36} />
          </div>
          <h2 className="text-2xl font-black text-white mb-2 tracking-tight">Evento / Gara</h2>
          <p className="text-brand font-medium text-sm">Questo è il giorno dedicato al tuo obiettivo.</p>
          <p className="text-gray-400 text-sm mt-1">Vai e spacca tutto! 🚀</p>
        </div>
      ) : type === 'Custom' ? (
        <div className={`${CARD} px-4 py-[15px]`}>
          <p className="text-[13.5px] leading-[1.55] text-gray-300 whitespace-pre-wrap text-pretty">
            {workout.coach_notes || athleteNote?.text || 'Dettagli non specificati.'}
          </p>
        </div>
      ) : isRunning ? (
        <>
          {/* Solo se almeno un ritmo diventa km/h: con sole zone non cambierebbe niente. */}
          {haRitmiConvertibili(stepsCorsa) && <InterruttoreTapis tapis={tapis} onCambia={setTapis} />}
          <div className={`${CARD} px-4 py-[15px]`}>
            <RunningList steps={tapis ? stepsTapis(stepsCorsa) : stepsCorsa} />
          </div>
        </>
      ) : null}
    </>
  )
  const pNoteCoach = (
    <>
      {/* NOTE COACH */}
      {type !== 'Custom' && workout.coach_notes && (
        <CardNota etichetta="Note del coach" icona={ClipboardList} colore={BRAND}>
          <p className="text-[13.5px] leading-[1.55] text-gray-300 whitespace-pre-wrap text-pretty">{workout.coach_notes}</p>
        </CardNota>
      )}
    </>
  )
  const pVocale = (
    <>
      {/* SULL'OROLOGIO (Garmin): Corsa e Hyrox, con l'assegnazione di un atleta in primo piano */}
      {(isRunning || category === 'Hyrox') && athleteWorkoutId && !esempioW && <RigaOrologio key={athleteWorkoutId} awId={athleteWorkoutId} />}
      {/* DA GARMIN: ogni categoria, anche Hyrox e Gym si completano dall'orologio */}
      {athleteWorkoutId && attivitaGarmin && (
        <Suspense fallback={null}>
          {/* Un allenamento libero nato dall'orologio (`daGarmin`, garmin-webhook; `daApple`,
              apple-attivita) È l'attività: «Non era questo» lo lascerebbe vuoto e da fare.
              Si cancella come ogni libero. */}
          <CardDaGarmin attivita={attivitaGarmin} onNonEraQuesto={s.daGarmin === true || s.daApple === true ? undefined : chiediAnnullaGarmin} inCorso={annullaGarminInCorso}
            onVediCorsa={conDettagliCorsa ? () => setCorsaAperta(true) : undefined} />
          {/* Un Suspense suo: mentre il foglio arriva, la card non deve sparire. */}
          {corsaAperta && conDettagliCorsa && (
            <Suspense fallback={null}>
              <FoglioCorsaGarmin attivita={attivitaGarmin} onChiudi={() => setCorsaAperta(false)} />
            </Suspense>
          )}
        </Suspense>
      )}
      {/* NOTA VOCALE. Non per Marco, l'atleta di esempio: la registrazione andrebbe
          nello storage e su una riga che nel database non esiste (prova sul PC, 21/12/2026). */}
      {athleteWorkoutId && !esempioW && (eStaff(role) || voiceNoteUrl) && (
        <CardNota
          etichetta={eStaff(role) ? `Vocale per ${currentAthleteName || 'l’atleta'}` : 'Vocale del coach'}
          icona={Mic} colore={BRAND}>
          {voiceNoteUrl ? (
            <CustomAudioPlayer src={voiceNoteUrl} onDelete={deleteVoiceNote} role={role} />
          ) : eStaff(role) ? (
            <VoiceRecorder onSave={uploadVoiceNote} />
          ) : null}
        </CardNota>
      )}
    </>
  )
  const pNoteAtleta = (
    <>
      {/* NOTE ATLETA */}
      {(role === 'athlete' || isOwnProfile) && athleteWorkoutId ? (
        <CardNota etichetta={`Le tue note su questo ${type === 'Event' ? 'evento' : 'allenamento'}`} icona={User} colore="#3b82f6">
          <textarea
            ref={noteRef}
            aria-label="Le tue note"
            className="w-full bg-black/25 border border-white/10 rounded-xl px-3 py-2 text-white placeholder-gray-500 focus:outline-none resize-none text-base transition-all duration-200 overflow-hidden focus:border-[#3b82f6]"
            rows={3}
            placeholder="Com'è andata? Segna qui i tuoi pesi, i tempi o come ti sei sentito..."
            value={editingNote}
            onChange={(e) => setEditingNote(e.target.value)}
          />
          <div className={`transition-all duration-300 ease-out overflow-hidden ${editingNote !== senzaRisultato(athleteNote?.text) ? 'max-h-16 opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="flex justify-end">
              <button
                onClick={salvaNoteAtleta}
                disabled={savingNote}
                className="font-bold px-4 py-1.5 rounded-xl text-sm hover:brightness-110 transition disabled:opacity-50 bg-[#3b82f6] text-white"
              >
                {savingNote ? 'Salvataggio...' : 'Conferma note'}
              </button>
            </div>
          </div>
        </CardNota>
      ) : athleteNote && (senzaRisultato(athleteNote.text) || (athleteNote.rpe && athleteNote.rpe !== '5')) ? (
        <CardNota etichetta={`Note di ${athleteNote.athleteName || 'atleta'}`} icona={User} colore="#3b82f6">
          {athleteNote.rpe && athleteNote.rpe !== '5' && (
            <span className={`self-start text-[11px] font-extrabold tracking-[.05em] ${getRpeColorText(parseInt(athleteNote.rpe, 10))}`}>
              RPE {athleteNote.rpe}/10
            </span>
          )}
          <p className="text-[13.5px] leading-[1.55] text-gray-300 whitespace-pre-wrap text-pretty">{senzaRisultato(athleteNote.text)}</p>
        </CardNota>
      ) : null}
    </>
  )
  // Oltre la soglia la scheda mostra solo le prime righe e un tasto per il foglio
  // con tutti: niente scorrimento senza fine. L'atleta aperto in questo momento
  // resta visibile anche se è oltre le prime righe.
  const assegnatiTroppi = assignments.length > MAX_RIGHE_ASSEGNAZIONI
  const assegnatiVisibili = !assegnatiTroppi ? assignments : (() => {
    const primi = assignments.slice(0, RIGHE_ASSEGNAZIONI_ANTEPRIMA)
    const aperto = assignments.find(eAperta)
    return aperto && !primi.includes(aperto) ? [...primi.slice(0, -1), aperto] : primi
  })()
  // Letto da `assignments` a ogni giro: tolta l'assegnazione col cestino, il foglio sparisce da sé.
  const assegnatoScelto = assegnatoAperto ? assignments.find(a => a.id === assegnatoAperto) || null : null
  const rigaAssegnazione = (a) => (
    <RigaAssegnazione
      key={a.id}
      nome={`${a.athletes?.name || ''} ${a.athletes?.surname || ''}`.trim() || 'Atleta'}
      foto={a.athletes?.photo_url}
      dettaglio={dettaglioAssegnazione(a)}
      fatto={a.status === 'completed'}
      selezionata={eAperta(a)}
      onApri={() => setAssegnatoAperto(a.id)}
      azione={eStaff(role) ? (<>
        {coachPuoSpostare && (
          <button aria-label={`Sposta la data di ${a.athletes?.name || 'atleta'}`}
            onClick={() => setSpostaCoach({ aw: a, soloLui: true })}
            className="shrink-0 p-1.5 text-[#5b6070] hover:text-brand transition rounded-lg hover:bg-white/[.06]">
            <CalendarClock size={16} />
          </button>
        )}
        <button aria-label={`Rimuovi l'assegnazione di ${a.athletes?.name || 'atleta'}`}
          onClick={() => handleRemoveAssignment(a.id)}
          className="shrink-0 p-1.5 text-[#5b6070] hover:text-red-500 transition rounded-lg hover:bg-white/[.06]">
          <Trash2 size={16} />
        </button>
      </>) : null}
    />
  )
  const pAssegnazioni = (
    <>
      {/* ASSEGNAZIONI (SOLO COACH) — un elenco, non N card con N ombre */}
      {role !== 'athlete' && assignments.length > 0 && (
        <div className="flex flex-col gap-[9px]">
          {/* ⚠️ Aprire un altro atleta è un `replace`, e la ragione si vede
              solo provandolo: la rotta non cambia — è la stessa scheda con un
              `athlete_id` diverso — quindi con la push il tasto indietro
              riporta a una schermata che sembra identica a quella da cui si
              viene, e si legge come un tocco che non ha funzionato. Cinque
              atleti guardati erano cinque «indietro» per uscire. */}
          <IntestazioneSezione etichetta="Assegnato a"
            dettaglio={assignments.length === 1 ? '1 atleta' : `${assignments.length} atleti`} />
          {gradimentoAssegnazioni && <GradimentoWorkout {...gradimentoAssegnazioni} />}
          <ElencoAssegnazioni>
            {assegnatiVisibili.map(rigaAssegnazione)}
          </ElencoAssegnazioni>
          {assegnatiTroppi && (
            <BottoneTuttiAssegnati quanti={assignments.length} onClick={() => setTuttiAssegnati(true)} />
          )}
        </div>
      )}
      {tuttiAssegnati && assegnatiTroppi && (
        <FoglioAssegnati assegnati={assignments} rigaDi={rigaAssegnazione}
          onChiudi={() => setTuttiAssegnati(false)} />
      )}
      {assegnatoScelto && (
        <FoglioAtletaAssegnato r={riscontroAssegnazione(assegnatoScelto)} laterale={desktop}
          selezionato={eAperta(assegnatoScelto)}
          onChiudi={() => setAssegnatoAperto(null)}
          onScheda={() => navigate(`/athletes/${assegnatoScelto.athletes?.id}`)}
          onAllenamento={() => {
            setAssegnatoAperto(null)
            setTuttiAssegnati(false)
            navigate(percorsoSeduta(id, { atletaId: assegnatoScelto.athletes?.id, awId: assegnatoScelto.id }), { replace: true })
          }} />
      )}
    </>
  )

  // Il tasto in fondo alla scheda per lo sticker della storia: lo stesso foglio
  // della voce di menu, ma dove lo si trova senza cercarlo.
  const pStoria = <BottoneStoria onClick={apriStoria} />
  // La TV: nella testata sul telefono, in cima alla colonna delle azioni sul desktop.
  const pTV = esempioW ? null : (
    <BottoneTV collegata={!!connectedTvCode}
      onClick={connectedTvCode
        ? () => setTvCollegateAperto(true)
        : () => { const c = tvRicordate(); if (c.length) setTvDaPassare(c); else apriFoglioTV() }} />
  )

  return (
    /* ⚠️ Niente `page-transition`. Entrano le SEZIONI della scheda — testata,
       titolo, esito, riepilogo, avviso, blocchi, note, assegnazioni — e i
       blocchi entrano come gruppo, non uno per uno: il loro contenitore è una
       di queste sezioni, e farli cascare anche dentro vorrebbe dire due
       animazioni sovrapposte sullo stesso contenuto (è il movimento doppio che
       `page-transition` produceva sull'intera pagina). Se un giorno li si vuole
       uno per uno, serve un indice che continui quello delle sezioni, non una
       cascata annidata. */
    <div className={`${desktop ? 'px-8 max-w-[1280px] desktop-largo pb-[var(--fondo-pagina)]' : 'px-4 max-w-2xl pb-[var(--altezza-navbar)]'} mx-auto min-h-[100dvh] flex flex-col gap-[15px]
                    pt-[calc(var(--margine-alto)+1rem)] cascata`}>

      {/* La testata porta due sole icone, e sono due STATI: si accendono e si
          spengono durante l'allenamento. Duplica, Modifica, gli export e
          Elimina — che sono comandi, e si usano una volta — stanno nel menu. */}
      {!desktop && (
        <TestataScheda onIndietro={indietro} onMenu={() => setMenuOpen(true)}>{pTV}</TestataScheda>
      )}
      {desktop ? (
        // Desktop: a sinistra ciò che si legge (titolo, riepilogo, blocchi), a
        // destra ciò che si fa (azioni, vocale, assegnazioni), fermo mentre
        // la colonna sinistra scorre. La barra in fondo diventa un riquadro.
        // ⚠️ Niente riga di testata (05/12/2026): sul telefono è la cornice
        // della pagina, qui era una striscia vuota larga 1200px con la freccia
        // da una parte e TV e menu dall'altra. La freccia va accanto al titolo,
        // TV e menu in cima alla colonna delle azioni, a cui appartengono.
        // La colonna delle azioni ha una misura sua (340–380px), non un terzo
        // della pagina: a 1024px un terzo erano 300px e i nomi in «Assegnato a»
        // uscivano tagliati («Marco R…»). Il contenuto prende il resto.
        <div data-disposizione="desktop" className="grid grid-cols-[minmax(0,1fr)_clamp(340px,30vw,380px)] gap-x-8 gap-y-6 items-start">
          <div data-colonna="sinistra" className="min-w-0 flex flex-col gap-[15px]">
            {pOffline}
            <div className="flex items-start gap-2 -mt-0.5">
              <BottoneIndietro onClick={indietro} />
              <div className="flex-1 min-w-0 pt-[3px]">{pTitolo}</div>
            </div>
            {pEsito}{pRiepilogo}{pAvviso}{pContenuto}{pNoteCoach}{pStoria}
          </div>
          <div data-colonna="destra" className="min-w-0 flex flex-col gap-[15px] sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto hide-scrollbar">
            <div className="flex items-center justify-end gap-2.5" data-comandi-desktop>
              {pTV}
              {/* Sul PC il menu è una tendina sotto il tasto: le serve il suo rettangolo. */}
              <BottoneMenu onClick={(e) => setMenuOpen(e?.currentTarget ? e.currentTarget.getBoundingClientRect() : true)} />
            </div>
            {(azionePrimaria || azioneSecondaria) && (
              <div className="rounded-[20px] bg-[#1e1e1e] border border-[#2a2a2a] p-3">
                <BarraAzioni ancorata={false}>
                  {azionePrimaria}
                  {azioneSecondaria}
                </BarraAzioni>
              </div>
            )}
            {pTelecomandoTV}{pComeStai}{pVocale}{pNoteAtleta}{pAssegnazioni}
          </div>
        </div>
      ) : (
        <>
          {pOffline}{pTitolo}{pEsito}{pTelecomandoTV}{pComeStai}{pRiepilogo}{pAvviso}{pContenuto}{pNoteCoach}
          {pVocale}{pNoteAtleta}{pAssegnazioni}{pStoria}
      {/* La barra fissa: «Avvia» non dipende più da quanto è lunga la lista dei
          blocchi. Prima stava sopra i blocchi per la stessa ragione, ma lì il
          completamento e l'assegnazione restavano in fondo allo scroll. */}
      <div className="mt-auto" />
      <BarraAzioni>
        {azionePrimaria}
        {azioneSecondaria}
      </BarraAzioni>
        </>
      )}

      {foglioComeStai && (
        <Suspense fallback={null}>
          <FoglioComeStai onSalva={rispondiComeStai} onSalta={saltaComeStai} onChiudi={chiudiComeStai} />
        </Suspense>
      )}
      {provaPerChi && (
        <Suspense fallback={null}>
          <FoglioPerChi esempio nome="Marco" quanti={3} guida="per-chi-foglio"
            onSolo={chiudiProvaPerChi} onGruppo={async () => {}} />
        </Suspense>
      )}

      {menuOpen && <MenuScheda ancora={typeof menuOpen === 'object' ? menuOpen : null} onChiudi={() => setMenuOpen(false)} voci={vociMenu} />}
      {spostaCoach && (
        <FoglioSposta modo="coach" titolo={workout.title}
          dataAttuale={spostaCoach.aw?.completed_date || dataWorkout}
          nomeAtleta={spostaCoach.aw?.athletes?.name || null}
          assegnazioni={spostaCoach.soloLui ? [spostaCoach.aw] : assignments}
          onChiudi={() => setSpostaCoach(null)} onConferma={confermaSpostaCoach} />
      )}
      {spostaAperto && (
        <FoglioSposta titolo={workout.title} dataAttuale={workout.date}
          onChiudi={() => setSpostaAperto(false)} onConferma={spostaQui} />
      )}

      {/* La grafica del recap. Il foglio ne mostra una copia RISCALATA; il nodo
          che html-to-image rasterizza è quello qui sotto, a misura vera e fuori
          schermo — `transform: scale` su un antenato cambierebbe il rettangolo
          che il rasterizzatore misura, e l'immagine uscirebbe più piccola.
          ⚠️ Vale anche qui la regola della grafica IG: fuori schermo sì,
          `display:none` o `opacity:0` no, o l'export è un'immagine vuota. */}
      {storiaAperta && (
        <>
          <FoglioStoria
            recap={recap} sfondo={storiaSfondo} onSfondo={setStoriaSfondo}
            occupato={storiaOccupata}
            onChiudi={() => setStoriaAperta(false)}
            onSalva={() => esportaStoria('galleria')}
            onCondividi={() => esportaStoria('condividi')} />
          <div aria-hidden="true" data-grafica-storia
            style={{ position: 'fixed', top: 0, left: '-10000px', pointerEvents: 'none' }}>
            <GraficaStoria recap={recap} sfondo={storiaSfondo} nodoRef={storiaRef} />
          </div>
        </>
      )}

      {/* La grafica Instagram: sorgente dello screenshot, non contenuto della
          pagina. Stava in fondo alla scheda sotto il titolo «Anteprima Sticker
          per Instagram», cioè uno schermo intero di qualcosa che si guarda una
          volta l'anno; ora si raggiunge da «Salva grafica IG» nel menu.
          ⚠️ Deve restare RENDERIZZATA — html-to-image clona un nodo vero, e con
          `display:none` o `opacity:0` produce un'immagine vuota. Si porta fuori
          schermo, che è l'unico modo di nasconderla senza spegnerla. */}
      <div aria-hidden="true" data-grafica-ig
        style={{ position: 'fixed', top: 0, left: '-10000px', pointerEvents: 'none' }}>
        <div>
          <div ref={igRef} style={{
            width: '420px',
            background: 'linear-gradient(145deg, #0B0B0B 0%, #171717 100%)',
            borderRadius: '32px',
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.05)',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
            padding: '32px'
          }}>

            {/* HEADER: FLEOFIT LOGO & DATE */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
              <div>
                <div style={{ lineHeight: 1 }}>
                  <Logo altezza={24} />
                </div>
                <div style={{ color: '#888', fontSize: '16px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginTop: '6px' }}>
                  {workout.date && isValid(parseISO(workout.date)) ? format(parseISO(workout.date), 'dd MMM yyyy', { locale: it }) : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: conVelo(coloreCategoria(type), 0.2), color: type === 'Event' ? '#000' : coloreCategoria(type), padding: '6px 12px', borderRadius: '8px', fontSize: '14px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  {type}
                </div>
                {workout.sections?.intensity && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#222', color: '#fff', padding: '6px 12px', borderRadius: '8px', fontSize: '14px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
                    INT: {workout.sections.intensity}/10
                  </div>
                )}
              </div>
            </div>

            {/* TITLE */}
            <div style={{ marginBottom: '32px' }}>
              <div style={{ color: '#fff', fontSize: '36px', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-1px', wordWrap: 'break-word' }}>
                {workout.title}
              </div>
            </div>

            {/* WORKOUT RECAP */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '36px' }}>
              {type === 'Event' ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', background: 'rgba(255,255,255,0.05)', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '60px', marginBottom: '16px' }}>🚀</div>
                  <div style={{ color: '#fff', fontSize: '24px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '8px', textAlign: 'center' }}>Giorno di Gara</div>
                  <div style={{ color: '#aaa', fontSize: '18px', fontWeight: 500, textAlign: 'center' }}>Oggi è il momento di dare tutto. Spacca!</div>
                </div>
              ) : type === 'Custom' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'rgba(209,17,73,0.05)', borderRadius: '16px', border: '1px solid rgba(209,17,73,0.1)' }}>
                  <div style={{ fontSize: '17px', fontWeight: 500, color: '#fff', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>{workout.coach_notes || athleteNote?.text || 'Allenamento Custom'}</div>
                </div>
              ) : isGym ? gruppiPerElenco(s?.gym || []).map((g, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'rgba(20,184,166,0.05)', borderRadius: '16px', border: '1px solid rgba(20,184,166,0.12)' }}>
                  {g.intestazione && (
                    <div style={{ fontSize: '15px', fontWeight: 900, color: GYM, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      {[g.intestazione.titolo, g.intestazione.dettaglio].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {g.esercizi.map((ex, j) => (
                    <div key={j} style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '18px', fontWeight: 700, color: '#fff', lineHeight: 1.2 }}>{ex.nome}</span>
                      {ex.specifiche && <span style={{ fontSize: '15px', fontWeight: 600, color: '#888', marginTop: '2px' }}>{ex.specifiche}</span>}
                    </div>
                  ))}
                </div>
              )) : !isRunning ? blocks.map((b, i) => {
                let shortTitle = b.type;
                if (b.type === 'EMOM') shortTitle = `EMOM ${b.params?.rounds ? b.params.rounds + 'x' : ''}`;
                else if (b.type === 'AMRAP') shortTitle = `AMRAP ${b.params?.duration || ''}`;
                else if (b.type === 'ON/OFF') shortTitle = `ON/OFF ${b.params?.rounds ? b.params.rounds + 'x ' : ''}• ${b.params?.on || ''}/${b.params?.off || ''}`;
                else if (b.type === 'For Time') shortTitle = `FOR TIME ${b.params?.timecap ? (giriForTime(b) ? `• ${giriForTime(b)}x ` : '') + '• ' + b.params.timecap : (b.params?.rounds ? b.params.rounds + 'x' : '')}`;
                                else if (b.type === 'Interval') shortTitle = `INTERVAL ${b.params?.rounds ? b.params.rounds + 'x' : ''}`;

                else if (b.type === 'WarmUp') shortTitle = `WARM UP ${b.params?.duration ? '• ' + b.params.duration : ''}`;
                else if (b.type === 'Rest') shortTitle = `REST ${b.params?.duration ? '• ' + b.params.duration : ''}`;
                else if (b.type === 'Cash In' || b.type === 'Cash Out') {
                    const rounds = b.params?.rounds || '1';
                    const rest = (parseInt(rounds, 10) > 1 && b.params?.rest && b.params.rest !== '-') ? ` · ${b.params.rest} REST` : '';
                    shortTitle = rounds !== '1' ? `${b.type.toUpperCase()} · ${rounds} ROUNDS${rest}` : b.type.toUpperCase();
                }

                return (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'rgba(255,255,255,0.04)', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                     <div style={{ fontSize: '15px', fontWeight: 900, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{shortTitle}</div>
                     {!['WarmUp', 'Rest'].includes(b.type) && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                           {(b.exercises || []).map((ex, j) => {
                              const detail = ex.exTime && ex.exTime !== '-' ? ex.exTime : ((ex.meters && ex.meters !== '-') ? ex.meters : (ex.reps && ex.reps !== '-' ? `${ex.reps} reps` : ''));
                              const isErgo = ['SkiErg', 'Rowing', 'Assault Bike', 'Echo Bike', 'TrueForm Runner', 'Curve Treadmill'].includes(ex.name);
                              const paceStr = isErgo && ex.ergoPace && ex.ergoPace !== '-' && ex.ergoPace !== 'Libero' ? `@ ${ex.ergoPace}` : '';
                              const kgStr = ex.kg ? `${ex.kg}kg` : '';
                              const specs = [detail, paceStr, kgStr, testoBox(ex)].filter(Boolean).join(' · ');
                              return (
                                <div key={j} style={{ display: 'flex', flexDirection: 'column' }}>
                                   <span style={{ fontSize: '18px', fontWeight: 700, color: '#fff', lineHeight: 1.2 }}>{ex.name}</span>
                                   {specs && <span style={{ fontSize: '15px', fontWeight: 600, color: '#888', marginTop: '2px' }}>{specs}</span>}
                                </div>
                              )
                           })}
                        </div>
                     )}
                  </div>
                )
              }) : (s?.steps || s?.main?.steps || []).map((step, i) => {
                let title = '';
                let desc = '';
                if (step.type === 'warmup') { title = `${{ bike: 'WARM UP BIKE', prerun: 'WARM UP PRE-RUN' }[modoRiscaldamento(step)] || 'WARM UP'} ${step.duration ? '• ' + durataLeggibile(step.duration) : ''}`; desc = step.pace ? `@ ${step.pace}` : ''; }
                else if (step.type === 'run') { title = `RUN ${step.duration ? '• ' + durataLeggibile(step.duration) : ''}`; desc = step.pace ? `@ ${step.pace}` : ''; }
                else if (step.type === 'recover') { title = `RECOVERY ${step.duration ? '• ' + durataLeggibile(step.duration) : ''}`; desc = step.pace ? `@ ${step.pace}` : ''; }
                else if (step.type === 'cooldown') { title = `COOL DOWN ${step.duration ? '• ' + durataLeggibile(step.duration) : ''}`; desc = step.pace ? `@ ${step.pace}` : ''; }
                else if (step.type === 'repeat') { 
                  title = `REPEAT • ${step.rounds}x`; 
                  desc = partiRipetuta(step).map(p => durataLeggibile(p.duration)).join(' + '); 
                }

                return (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'rgba(0,148,198,0.05)', borderRadius: '16px', border: '1px solid rgba(0,148,198,0.1)' }}>
                     <div style={{ fontSize: '15px', fontWeight: 900, color: RUNNING, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{title}</div>
                     {step.type === 'repeat' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                           {partiRipetuta(step).map(p => (
                             <div key={p.id} style={{ display: 'flex', flexDirection: 'column' }}>
                               <span style={{ fontSize: '17px', fontWeight: 700, color: p.tipo === 'recover' ? '#ccc' : '#fff' }}>{p.tipo === 'recover' ? 'Recover' : 'Run'}: {durataLeggibile(p.duration)}</span>
                               {p.pace && <span style={{ fontSize: '15px', fontWeight: 600, color: '#888' }}>@ {p.pace}</span>}
                             </div>
                           ))}
                        </div>
                     ) : (
                       desc && <div style={{ fontSize: '17px', fontWeight: 700, color: '#fff', lineHeight: 1.3 }}>{desc}</div>
                     )}
                  </div>
                )
              })}
            </div>

            {/* FOOTER */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '20px' }}>
              <div style={{ color: '#aaa', fontSize: '16px', fontWeight: 600 }}>
                Coach Federico Leo
              </div>
              <div style={{ color: '#fff', fontSize: '16px', fontWeight: 800, letterSpacing: '0.5px' }}>
                @{NOME_APP}
              </div>
            </div>

          </div>
        </div>
      </div>
      {/* FOGLIO: ASSEGNA AD ATLETA — la cornice dei fogli dell'app (CorniceFoglio,
          21/12/2026): dal basso sul telefono, di lato sul PC. Prima era una finestra
          al centro con la riga sotto il titolo, l'ultima rimasta di quello stile.
          ⚠️ `.overflow-y-auto` del corpo è il contenitore che i test interrogano,
          e «Procedi» ci sta dentro, appiccicato in fondo. */}
      {assignModalOpen && (
        <CorniceFoglio titolo="Assegna workout" z="z-[60]"
          sottotitolo={assignStep === 1
            ? (selectedAthletes.length ? `${selectedAthletes.length === 1 ? '1 atleta scelto' : `${selectedAthletes.length} atleti scelti`}` : 'Scegli a chi darlo')
            : 'Scegli il giorno'}
          onInizioChiusura={() => imbutoAssegna.chiudi('chiuso')}
          onChiudi={() => { setAssignModalOpen(false); setSelectedAthletes([]); setAssignStep(1) }}>
          {assignStep === 1 ? (
              <div className="flex flex-col gap-3">
                {athletes.length === 0 ? (
                  <p className="text-muted text-center py-4 text-sm">Nessun atleta trovato.</p>
                ) : (
                  (() => {
                  // «Seleziona tutti» agisce sugli atleti VISIBILI: con un filtro
                  // attivo, selezionare tutti vuol dire «tutti questi».
                  // Marco (l'atleta di esempio) sempre in cima, poi il coach stesso.
                  const visibili = primaIo(filtraPerNome(athletes, cercaAtleta), user?.id)
                    .sort((x, y) => Number(eEsempio(y.id)) - Number(eEsempio(x.id)))
                  const tuttiVisibiliScelti = visibili.length > 0 && visibili.every(v => selectedAthletes.some(sa => sa.id === v.id))
                  return <>
                    <div className="-mt-3.5">
                      <CampoRicerca valore={cercaAtleta} onCambia={setCercaAtleta}
                        etichetta="Cerca un atleta" placeholder="Cerca nome o cognome" />
                    </div>
                    <ChipGruppi gruppi={gruppi} scelti={selectedAthletes} atleti={athletes}
                      onAlterna={(g) => { gruppoUsato.current = true; setSelectedAthletes(alternaGruppo(g, selectedAthletes, athletes)) }} />
                    <ChipGruppi titolo="Team" gruppi={teamAssegna} scelti={selectedAthletes} atleti={athletes}
                      onAlterna={(g) => setSelectedAthletes(alternaGruppo(g, selectedAthletes, athletes))} />
                    <div className="flex justify-between items-center px-1 pt-1 gap-3">
                      <span className={LABEL}>Atleti</span>
                      <span className="flex items-center gap-4">
                      {(() => { const ids = selectedAthletes.map(a => a.id).filter(i => !eEsempio(i)); return ids.length >= 2 && !gruppoUguale(gruppi, ids, athletes) })() && (
                        <button type="button" onClick={() => setNomeGruppoAperto(true)}
                          className="text-brand text-[13px] font-bold hover:brightness-110">
                          Salva come gruppo
                        </button>
                      )}
                      {visibili.length > 0 && (
                      <button type="button"
                        onClick={() => { vibraScelta(); setSelectedAthletes(tuttiVisibiliScelti
                          ? selectedAthletes.filter(sa => !visibili.some(v => v.id === sa.id))
                          : [...selectedAthletes, ...visibili.filter(v => !selectedAthletes.some(sa => sa.id === v.id))]) }}
                        className="text-brand text-[13px] font-bold hover:brightness-110"
                      >
                        {tuttiVisibiliScelti ? 'Deseleziona tutti' : 'Seleziona tutti'}
                      </button>
                      )}
                      </span>
                    </div>
                    {storicoFallito && <PrevisioneNonDisponibile />}
                    {visibili.length === 0 && (
                      <p className="text-muted text-center py-4 text-sm">Nessun atleta per «{cercaAtleta.trim()}».</p>
                    )}
                    <div className="flex flex-col gap-2">
                    {visibili.map(a => {
                      const isSelected = selectedAthletes.some(sa => sa.id === a.id);
                      return (
                        <button key={a.id} type="button" aria-pressed={isSelected} onClick={() => {
                          vibraScelta()
                          if (isSelected) {
                            setSelectedAthletes(selectedAthletes.filter(sa => sa.id !== a.id));
                          } else {
                            setSelectedAthletes([...selectedAthletes, a]);
                          }
                        }}
                          aria-label={`${a.name} ${a.surname}${testoAvviso(previsione?.avvisi.get(a.id))}`}
                          data-guida={eEsempio(a.id) ? 'assegna-esempio' : undefined}
                          className={`w-full min-h-[60px] flex items-center gap-3 px-3 py-2.5 rounded-2xl border text-left transition ${
                            isSelected ? 'bg-brand/10 border-brand/60' : 'bg-white/[.035] border-white/[.07] hover:border-white/20'}`}>
                          <span className={`shrink-0 w-10 h-10 rounded-full overflow-hidden flex items-center justify-center ${VETRO} text-muted`}>
                            {a.photo_url
                              ? <img loading="lazy" src={a.photo_url} alt="" className="w-full h-full object-cover" onError={() => setAthletes(athletes.map(ath => ath.id === a.id ? { ...ath, photo_url: null } : ath))} />
                              : <User size={18} aria-hidden="true" />
                            }
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="flex items-center gap-1.5 min-w-0 text-[15px] font-extrabold text-white"><span className="truncate">{a.name} {a.surname}</span>{a.id === user?.id && <PillolaTu />}{eEsempio(a.id) && <PillolaEsempio />}</span>
                            <RigaAvviso avviso={previsione?.avvisi.get(a.id)} />
                          </span>
                          <span className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition ${isSelected ? 'bg-brand border-brand' : 'border-white/20 bg-black/30'}`}>
                            {isSelected && <Check size={14} strokeWidth={3} className="text-black" aria-hidden="true" />}
                          </span>
                        </button>
                      )
                    })}
                    </div>
                  </>
                  })()
                )}
                {selectedAthletes.length > 0 && (
                  <div className="sticky -bottom-5 -mx-4 px-4 pt-4 -mb-5 pb-5 bg-gradient-to-t from-[#141416] from-70% to-transparent">
                    {/* -bottom-5: lo sticky si ferma DENTRO il padding del corpo (pb-5), e
                        senza questo sotto il bottone si vedevano scorrere gli atleti. */}
                    <button type="button" data-guida="assegna-procedi" onClick={() => { vibraScelta(); imbutoAssegna.passo('atleti_scelti'); setAssignStep(2); segnalaTutorial('foglio-aperto', { foglio: 'assegna-quando' }) }}
                      className={`${BOTTONE_BRAND} w-full`}>
                      Procedi ({selectedAthletes.length})
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className={`${LABEL} px-1`}>Per chi</span>
                  <div className={`${RIGA} px-4 py-3 flex items-center gap-3`}>
                    <Users size={18} className="shrink-0 text-brand" aria-hidden="true" />
                    <span className="flex-1 min-w-0 text-[15px] font-extrabold text-white truncate">
                      {selectedAthletes.length === 1 ? `${selectedAthletes[0].name} ${selectedAthletes[0].surname}` : `${selectedAthletes.length} atleti`}
                    </span>
                    <button type="button" onClick={() => setAssignStep(1)}
                      className="shrink-0 text-brand text-[13px] font-bold hover:brightness-110">
                      Cambia
                    </button>
                  </div>
                </div>
                {/* Più giorni (14/12/2026): ogni giorno è un'assegnazione sua. */}
                <SceltaDate date={assignDates} onChange={setAssignDates} />

                {/* ⚠️ Qui gli avvisi si aprono nella frase intera: gli atleti
                    scelti sono pochi e c'è lo spazio per dire il perché. E
                    l'avviso NON blocca: il bottone «Conferma» resta com'era.
                    Un avviso che impedisce un gesto è un avviso che si impara a
                    disattivare — e questo è costruito su una stima. */}
                {(previsioniPerData || []).flatMap(({ data, previsione: p }) => selectedAthletes
                  .map(a => ({ a, avviso: p?.avvisi.get(a.id) }))
                  .filter(({ avviso }) => avviso)
                  .map(({ a, avviso }) => {
                    // Con più date l'avviso dice anche il giorno.
                    const parti = [
                      assignDates.length > 1 ? etichettaGiorno(data) : null,
                      selectedAthletes.length > 1 ? a.name : null,
                    ].filter(Boolean)
                    return (
                      <AvvisoEsteso key={`${data}-${a.id}`} avviso={avviso}
                        nome={parti.length ? parti.join(' · ') : null} />
                    )
                  }))}
                <div className="flex gap-3 mt-1">
                  <button type="button" onClick={() => setAssignStep(1)} className={BOTTONE_QUIETO}>
                    Indietro
                  </button>
                  <button type="button" data-guida="assegna-oggi" onClick={handleAssignMultiple} disabled={assigning} className={`${BOTTONE_BRAND} disabled:opacity-50`}>
                    {assigning ? 'Assegno…' : assignDates.length > 1 ? `Conferma (${assignDates.length} date)` : 'Conferma'}
                  </button>
                </div>
              </div>
            )}
        </CorniceFoglio>
      )}

      {nomeGruppoAperto && (
        <FoglioNomeGruppo conteggio={selectedAthletes.length} onSalva={salvaGruppo}
          onChiudi={() => setNomeGruppoAperto(false)} />
      )}

      {/* MODAL ALLENAMENTO AUTONOMO */}
      {autonomousModalOpen && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div className={`${CARD} w-full max-w-sm p-6 flex flex-col gap-4 modal-transition`}>
            <div className="flex justify-between items-center mb-2">
               <h2 className="text-xl font-bold text-white">Modifica Allenamento Libero</h2>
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

      {/* MODAL: CONFERMA ELIMINAZIONE WORKOUT */}
      {showDeleteConfirm && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div role="dialog" aria-modal="true" aria-label={inChallenge ? 'Togliere la challenge?' : 'Eliminare il workout?'} className={CARTA_MODALE}>
            <div className={`${BOLLA_MODALE} ${TONO_BOLLA.errore}`}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h2 className={TITOLO_MODALE}>{inChallenge ? 'Togliere la challenge?' : 'Eliminare il workout?'}</h2>
            <p className={TESTO_MODALE}>
              {/* Il cestino (19/11/2026, docs/memoria/cestino.md): ci va il workout
                  del coach, non l'allenamento libero di un atleta né ciò che
                  l'atleta toglie dal suo calendario. */}
              {/* Il proprio tentativo della challenge: il tempo NON va via con lui
                  (decisione del committente, 15/12/2026), e si dice dove uscirne. */}
              {inChallenge
                ? (completato
                    ? 'Il tentativo sparisce dal tuo calendario, ma il tuo tempo resta nella classifica della challenge. Se non vuoi comparire, vai nella classifica e premi «Esci dalla classifica».'
                    : 'La challenge sparisce dal tuo calendario. Non si torna indietro.')
                : role !== 'athlete' && conCestino && finisceNelCestino(workout, assignments.map(a => a.athlete_id))
                ? (role !== 'admin' && workout?.creato_da && workout.creato_da !== user?.id
                    ? `Il workout andrà per ${GIORNI_CESTINO} giorni nel cestino di chi l'ha creato: da lì potrà ripristinarlo.`
                    : `Il workout andrà nel cestino per ${GIORNI_CESTINO} giorni: da lì potrai ripristinarlo.`)
                : 'Questa azione eliminerà definitivamente il workout dal calendario e non può essere annullata.'}
            </p>
            <div className="flex gap-3 mt-2">
              <button 
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className={BOTTONE_QUIETO}
              >
                Annulla
              </button>
              <button 
                onClick={handleDeleteWorkout}
                disabled={deleting}
                className={BOTTONE_PERICOLO}
              >
                {deleting ? 'Eliminazione...' : inChallenge ? 'Togli challenge' : 'Elimina workout'}
              </button>
            </div>
            {inChallenge && completato && (
              <button type="button" disabled={deleting}
                onClick={() => { setShowDeleteConfirm(false); navigate('/challenge') }}
                className="min-h-[44px] -mb-2 text-[14px] font-bold text-brand hover:brightness-110">
                Vai alla classifica
              </button>
            )}
          </div>
        </div>,
        document.body
      )}


      {/* FOGLIO: TV — codice o QR. A collegamento riuscito si apre il telecomando,
          ma solo se il workout ha il timer guidato (una corsa o una scheda Gym
          si collega e il foglio si chiude e basta): se il timer è già aperto lo
          si porta a tutto schermo (apriTimer, su un timer aperto, lo
          rimpicciolirebbe).
          ⚠️ Se il foglio è stato chiuso (velo, X, tasto indietro) mentre il
          collegamento era per strada, la TV resta collegata ma l'interfaccia
          non salta: niente timer, e un foglio riaperto nel frattempo resta
          aperto (giroFoglioTV). */}
      {codiceDaChiedere && (
        <FoglioChiediTV
          titolo={workout.title}
          onChiudi={() => setCodiceDaChiedere(null)}
          onSi={() => { const c = codiceDaChiedere; setCodiceDaChiedere(null); collegaDaLink(c) }}
          onAltro={() => { const c = codiceDaChiedere; setCodiceDaChiedere(null); navigate(`/collega-tv/${c}?altro=1`) }}
        />
      )}
      {tvDaPassare && (
        <FoglioChiediTV
          titolo={workout.title}
          sottotitolo={tvDaPassare.length > 1
            ? `Il telefono è collegato alle TV ${elencoTV(tvDaPassare)}: il workout andrà su tutte.`
            : `Il telefono è collegato alla TV ${tvDaPassare[0]}.`}
          etichettaAltro="Un'altra TV"
          onChiudi={() => setTvDaPassare(null)}
          onSi={() => { const c = tvDaPassare; setTvDaPassare(null); collegaDaLink(c, null) }}
          onAltro={() => { setTvDaPassare(null); apriFoglioTV() }}
        />
      )}
      {tvCollegateAperto && connectedTvCodes.length > 0 && (
        <FoglioTVCollegate
          codici={connectedTvCodes}
          onScollega={scollegaTV}
          onAggiungi={() => { setTvCollegateAperto(false); apriFoglioTV() }}
          onRicollega={() => { setTvCollegateAperto(false); apriFoglioTV({ sostituisci: true }) }}
          onChiudi={() => setTvCollegateAperto(false)}
        />
      )}
      {tvModalOpen && (
        <FoglioCollegaTV
          sopraIlTimer={timerOpen && !timerMinimized}
          erroreIniziale={erroreTVIniziale}
          onChiudi={chiudiFoglioTV}
          onCollega={async (codice, come) => {
            const giro = giroFoglioTV.current
            const esito = await collegaTV(codice, come, { sostituisci: sostituisciTV.current })
            if (esito.ok && giro === giroFoglioTV.current) {
              chiudiFoglioTV()
              dopoCollegamentoTV()
            }
            return esito
          }}
        />
      )}

      {timerOpen && timerSequence.length > 0 && (
        <WorkoutTimer 
         sequence={timerSequence}
          onClose={() => {
            setTimerOpen(false);
            setTimerMinimized(false);
          }}
          // Solo l'atleta con un allenamento ancora da chiudere; la challenge no:
          // è fatta solo dallo STOP del suo cronometro.
          onCompleta={eAtleta && !completato && !inChallenge && !esempioW ? toggleStatus : null}
          tvCode={connectedTvCode}
          tvCodes={connectedTvCodes}
          onGestisciTV={() => setTvCollegateAperto(true)}
          persone={personeTV}
          onPersone={cambiaPersoneTV}
          eserciziPerPersone={eserciziPerPersone}
          blocchi={blocchiTimer}
          isMinimized={timerMinimized}
          onMinimize={() => setTimerMinimized(true)}
          onMaximize={() => setTimerMinimized(false)}
          athleteWorkoutId={esempioW ? null : athleteWorkoutId}
          athleteName={currentAthleteName || user?.user_metadata?.first_name || user?.user_metadata?.full_name || 'Atleta'}
          workoutTitle={workout.title}
          coloreCategoria={coloreCategoria(category)}
          categoriaLiveActivity={category === 'Custom' ? 'LIBERO' : String(category || 'Hyrox').toUpperCase()}
        />
      )}
      {challengeAperta && (
        <Suspense fallback={null}>
          <SessioneChallenge sesso={s.sesso} athleteWorkoutId={condotta ? null : athleteWorkoutId}
            workoutId={condotta ? workout.id : null} per={condotta ? per : null}
            utenteId={user?.id} tvCode={connectedTvCodes.length ? connectedTvCodes : null} schedaId={workout.id}
            onChiudi={() => setChallengeAperta(false)}
            onSalvato={(ms) => {
              if (condotta) setProvaCondottaFatta(true); else setWorkoutStatus('completed')
              // Il tempo vero sul workout, come lo scrive il server
              // (challenge_tempo_2026-12-15.sql): la durata non resta ai 30′ del cap.
              if (ms > 0) setWorkout(w => tempoChallengeSulWorkout(w, ms))
            }}
            onClassifica={() => { setChallengeAperta(false); navigate('/challenge?vista=classifica') }} />
        </Suspense>
      )}
      {domandaLiveActivity && (
        <FoglioLiveActivity onAttiva={() => rispondiLiveActivity(true)} onNonOra={() => rispondiLiveActivity(false)} />
      )}
      {showRpeModal && createPortal(
        <RpeModal 
          score={rpeScore} 
          onScoreChange={setRpeScore} 
          notes={rpeNotes} 
          onNotesChange={setRpeNotes} 
          onSave={handleRpeSubmit} 
          onCancel={annullaRpe} 
          saving={savingNote} 
          scarpa={scarpaCompletamento.propRiga(workout?.sections, athleteWorkoutId)}
          sfida={sfidaCompletamento.riga}
        />,
        document.body
      )}
      {recapAw && createPortal(
        <RecapAllenamento
          aw={recapAw}
          atletaId={queryAthleteId || user?.id}
          onChiudi={() => setRecapAw(null)}
          // ⚠️ Senza, correggere la nota subito dopo il recap la riscriverebbe
          // con il gradimento di prima — cioè cancellerebbe quello appena dato.
          onNote={(_, notes) => {
            noteAw.current = notes
            setAthleteNote(prev => prev ? { ...prev, gradimento: gradimentoDi(notes) } : prev)
          }}
          onApri={(passo) => {
            setRecapAw(null)
            if (passo.workoutId) navigate(percorsoSeduta(passo.workoutId, { atletaId: queryAthleteId || user?.id, awId: passo.id }))
          }}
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

const SCHEMES = {
  prep:  { bg: 'bg-brand', text: 'text-black', sub: 'text-black/70', card: 'bg-black/10 border-black/20 text-black', cardLabel: 'text-black/60', icon: 'text-black', btnBg: 'bg-black text-brand' },
  run:   { bg: 'bg-running', text: 'text-white', sub: 'text-white/80', card: 'bg-black/20 border-white/10 text-white', cardLabel: 'text-white/60', icon: 'text-white', btnBg: 'bg-white text-running' },
  rest:  { bg: 'bg-[#1e1e1e]', text: 'text-green-400', sub: 'text-green-500/80', card: 'bg-[#111] border-green-500/20 text-green-400', cardLabel: 'text-green-500/60', icon: 'text-gray-400', btnBg: 'bg-green-500 text-black' },
  hyrox: { bg: 'bg-custom', text: 'text-white', sub: 'text-white/80', card: 'bg-black/20 border-white/10 text-white', cardLabel: 'text-white/60', icon: 'text-white', btnBg: 'bg-white text-custom' },
  emom:  { bg: 'bg-[#111]', text: 'text-brand', sub: 'text-brand/80', card: 'bg-[#1e1e1e] border-brand/20 text-brand', cardLabel: 'text-brand/60', icon: 'text-gray-400', btnBg: 'bg-brand text-black' },
  base:  { bg: 'bg-[#0B0B0B]', text: 'text-white', sub: 'text-gray-400', card: 'bg-[#1e1e1e] border-[#333] text-white', cardLabel: 'text-muted', icon: 'text-gray-400', btnBg: 'bg-brand text-black' },
  done:  { bg: 'bg-green-500', text: 'text-black', sub: 'text-black/80', card: 'bg-black/10 border-black/20 text-black', cardLabel: 'text-black/60', icon: 'text-black', btnBg: 'bg-black text-green-500' },
  custom: { bg: 'bg-[#0B0B0B]', text: 'text-custom', sub: 'text-custom/80', card: 'bg-[#1e1e1e] border-custom/20 text-custom', cardLabel: 'text-custom/60', icon: 'text-gray-400', btnBg: 'bg-custom text-white' }
}

// «1234, 5678 e 9012»: i codici delle TV in una frase.
const elencoTV = (codici) => codici.length > 1 ? `${codici.slice(0, -1).join(', ')} e ${codici[codici.length - 1]}` : (codici[0] ?? '')

function WorkoutTimer({ sequence, onClose, onCompleta = null, tvCode, tvCodes = [], onGestisciTV, persone = [], onPersone, eserciziPerPersone = null, blocchi = [], isMinimized, onMinimize, onMaximize, athleteWorkoutId, athleteName, workoutTitle, coloreCategoria: coloreLA = BRAND, categoriaLiveActivity = 'HYROX' }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(sequence[0]?.duration || 0);
  // «Indietro» che ricomincia il passo in corso: indice e passo non cambiano,
  // quindi il timer va riancorato a mano (è nelle dipendenze del suo effetto).
  const [riavvio, setRiavvio] = useState(0);
  // Sulla TV il workout intero al posto del carosello, col timer che continua
  // (richiesta del committente, 26/11/2026). Va alla TV nel `timer_state`.
  const [workoutSullaTV, setWorkoutSullaTV] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  // Il timer è partito almeno una volta: prima «Workout sulla TV» non ha senso
  // (sulla TV c'è già il workout in attesa del via; committente, 15/12/2026).
  const timerPartito = isRunning || currentIdx > 0 || timeLeft !== (sequence[0]?.duration || 0);
  const [isMuted, setIsMuted] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const timerRef = useRef(null);
  // Rispecchia timeLeft senza entrare nelle dipendenze dell'effetto del timer.
  const timeLeftRef = useRef(0);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  // Per i beep dei turni di blocco: letti dal tick senza farlo ripartire.
  const turniRef = useRef({ persone, blocchi });
  useEffect(() => { turniRef.current = { persone, blocchi }; }, [persone, blocchi]);
  // Statistiche d'uso, imbuto `timer` (spec §5.2): avviato (il timer si apre) →
  // finito (arrivato a `done`) · oppure chiuso_a_meta con la percentuale fatta, a
  // decine. Non si chiude andando in background: il timer continua (useImbuto.js).
  const idxRef = useRef(0);
  useEffect(() => { idxRef.current = currentIdx; }, [currentIdx]);
  const imbutoTimer = useImbuto('timer', {
    extraUscita: () => ({ percentuale: percentualeTimer(sequence, idxRef.current, timeLeftRef.current) }),
  });
  useEffect(() => { imbutoTimer.passo('avviato'); }, [imbutoTimer]);
  const arrivato = sequence[currentIdx]?.type === 'done';
  useEffect(() => { if (arrivato) imbutoTimer.chiudi('finito'); }, [arrivato, imbutoTimer]);
  const shortBeepAudio = useRef(null);
  const longBeepAudio = useRef(null);
  const longerBeepAudio = useRef(null);
  const audioSbloccatoRef = useRef(false);
  // Un canale per TV (`tv_<codice>`, dal 21/12/2026 possono essere più d'una):
  // codice → { canale, unito }. L'ultimo `timer_state` mandato sta in
  // `statoPerTV`, per darlo SOLO alla TV che arriva o che lo chiede (riaccesa):
  // rimandarlo a tutte le riporterebbe indietro fino a un secondo.
  const tvCanali = useRef(new Map());
  const statoPerTV = useRef(null);
  const [personeAperto, setPersoneAperto] = useState(false);
  // La persona da aprire subito nel foglio (appena aggiunta col tasto «Aggiungi»).
  const [personaDaAprire, setPersonaDaAprire] = useState(null);
  const [reaction, setReaction] = useState(null);
  const [reactionType, setReactionType] = useState(null);
  const [reactionVisible, setReactionVisible] = useState(false);
  const reactionTimeoutRef = useRef(null);
  const liveChannelRef = useRef(null);

  // Il timer si riduce trascinandolo giù (review UX del 20/12/2026, come
  // `useBottomSheet`): il foglio segue il dito scrivendo il suo `transform`,
  // senza uno stato per fotogramma (prima `setCurrentY` ridisegnava a ogni
  // movimento tutto il timer, TV e telecomando compresi); si riduce oltre i
  // 100 px O con uno strappo verso il basso a più di 0,4 px/ms, misurato sugli
  // ultimi 100 ms; un colpetto quando si passa la soglia.
  const foglioTimer = useRef(null);
  const gestoTimer = useRef(null);
  const handleTouchStart = (e) => {
    gestoTimer.current = { partenza: e.touches[0].clientY, y: 0, campioni: [{ y: 0, t: performance.now() }] };
  };
  const handleTouchMove = (e) => {
    const g = gestoTimer.current;
    const el = foglioTimer.current;
    if (!g || !el) return;
    const giu = Math.max(0, e.touches[0].clientY - g.partenza);
    if ((g.y > 100) !== (giu > 100)) battito();
    g.y = giu;
    el.style.transition = 'none';
    el.style.transform = `translateY(${giu}px)`;
    const t = performance.now();
    g.campioni.push({ y: giu, t });
    while (g.campioni.length > 2 && t - g.campioni[0].t > 100) g.campioni.shift();
  };
  const handleTouchEnd = () => {
    const g = gestoTimer.current;
    const el = foglioTimer.current;
    gestoTimer.current = null;
    if (!g || !el || g.y === 0) return;
    const primo = g.campioni[0], ultimo = g.campioni[g.campioni.length - 1];
    const dt = ultimo.t - primo.t;
    const v = dt >= 10 ? (ultimo.y - primo.y) / dt : 0;
    const riduci = g.y > 100 || (v > 0.4 && g.y > 8);
    // Da qui finisce la corsa (giù) o torna su; poi lo stile torna alla classe.
    el.style.transition = riduci ? 'transform 220ms cubic-bezier(.25,.8,.35,1)' : 'transform 300ms cubic-bezier(.16,1,.3,1)';
    el.style.transform = riduci ? 'translateY(100%)' : 'translateY(0)';
    setTimeout(() => { el.style.transition = ''; }, 320);
    if (riduci) onMinimize();
  };

  const chiaveTV = (tvCodes.length ? tvCodes : tvCode ? [tvCode] : []).join(',');
  useEffect(() => {
    const voluti = chiaveTV ? chiaveTV.split(',') : [];
    const mappa = tvCanali.current;
    const manda = (c, event, payload) => { c.canale.send({ type: 'broadcast', event, payload }).catch(() => {}); };
    // Le TV tolte: «timer chiuso», e via il canale. Le altre restano come sono,
    // senza chiudersi e riaprirsi (sulla TV si vedrebbe un salto).
    for (const [codice, c] of mappa) {
      if (voluti.includes(codice)) continue;
      if (c.unito) manda(c, 'timer_close', {});
      supabase.removeChannel(c.canale);
      mappa.delete(codice);
    }
    for (const codice of voluti) {
      if (mappa.has(codice)) continue;
      const c = { unito: false, canale: supabase.channel(`tv_${codice}`, { config: { broadcast: { ack: false } } }) };
      // La TV riaccesa (corrente saltata) chiede lo stato: glielo si rimanda,
      // anche a timer in pausa (src/lib/codiceTVSalvato.js).
      c.canale.on('broadcast', { event: 'tv_pronta' }, () => {
        if (c.unito && statoPerTV.current) manda(c, 'timer_state', statoPerTV.current);
      });
      c.canale.subscribe((status) => {
        if (status !== 'SUBSCRIBED' || c.unito) return;
        c.unito = true;
        if (statoPerTV.current) manda(c, 'timer_state', statoPerTV.current);
      });
      mappa.set(codice, c);
    }
  }, [chiaveTV]);
  // Il timer chiuso: tutte le TV tornano alla locandina.
  useEffect(() => () => {
    for (const c of tvCanali.current.values()) {
      if (c.unito) c.canale.send({ type: 'broadcast', event: 'timer_close', payload: {} }).catch(() => {});
      supabase.removeChannel(c.canale);
    }
    tvCanali.current.clear();
  }, []);

  // Live Coach Cam - Presence & Broadcasting
  useEffect(() => {
    if (!athleteWorkoutId) return;
    
    const presenceChannel = supabase.channel('global_live_workouts', {
      config: { presence: { key: athleteWorkoutId } }
    });

    const coachChannel = supabase.channel(`live_coach_${athleteWorkoutId}`);
    coachChannel.on('broadcast', { event: 'reaction' }, (payload) => {
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
      setReaction(payload.payload.emoji);
      setReactionType('emoji');
      setReactionVisible(true);
      // Il coach ti chiama: due colpi netti, che si sentono col telefono in
      // tasca. Su iPhone `navigator.vibrate` non esiste, e fino al 24/09/2026
      // questa reazione non aveva mai vibrato.
      vibraRichiamo();
      reactionTimeoutRef.current = setTimeout(() => {
        setReactionVisible(false);
        reactionTimeoutRef.current = setTimeout(() => setReaction(null), 500);
      }, 3000);
    }).on('broadcast', { event: 'live_audio' }, (payload) => {
      const audioUrl = payload.payload.url;
      if (audioUrl) {
        if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
        setReaction('🎙️');
        setReactionType('voice');
        setReactionVisible(true);
        vibraRichiamo();
        const audio = new Audio(audioUrl);
        const closeVoice = () => {
           setReactionVisible(false);
           reactionTimeoutRef.current = setTimeout(() => setReaction(null), 500);
        };
        audio.onended = closeVoice;
        audio.onerror = closeVoice;
        audio.play().catch(e => {
          console.error("Error playing live audio:", e);
          closeVoice();
        });
      }
    }).subscribe();

    liveChannelRef.current = coachChannel;

    presenceChannel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await presenceChannel.track({
          athleteWorkoutId, athleteName, workoutTitle, startedAt: new Date().toISOString()
        });
      }
    });

    return () => {
      supabase.removeChannel(presenceChannel);
      supabase.removeChannel(coachChannel);
    };
  }, [athleteWorkoutId, athleteName, workoutTitle]);

  useEffect(() => {
    // `persone`: chi fa l'allenamento insieme e da dove parte (src/lib/personeTV.js).
    // `pause`: questa sequenza ha le pause dopo il Cash In e prima del Cash
    // Out (26/11/2026); la TV la ricostruisce uguale solo se lo sa.
    // Lo stesso stato, nello stesso momento, a tutte le TV collegate.
    statoPerTV.current = { currentIdx, timeLeft, isRunning, step: sequence[currentIdx], persone, pause: true, via: true, mostraWorkout: workoutSullaTV };
    for (const c of tvCanali.current.values()) {
      if (c.unito) c.canale.send({ type: 'broadcast', event: 'timer_state', payload: statoPerTV.current }).catch(()=>{});
    }
    if (liveChannelRef.current) {
      liveChannelRef.current.send({
        type: 'broadcast',
        event: 'timer_state',
        payload: { currentIdx, timeLeft, isRunning, step: sequence[currentIdx] }
      }).catch(()=>{});
    }
  }, [currentIdx, timeLeft, isRunning, sequence, athleteWorkoutId, persone, workoutSullaTV]);

  // La Live Activity (blocco schermo e Dynamic Island, solo iPhone, se l'atleta
  // l'ha attivata). Parte al primo «Avvia» e si aggiorna solo quando cambia il
  // passo o la pausa: il conto alla rovescia lo fa iOS dalle date assolute, non
  // serve un messaggio al secondo (src/lib/liveActivity.js).
  const liveActivityRef = useRef({ avviata: false, idx: 0 });
  useEffect(() => {
    if (!liveActivityAttiva()) return;
    const la = liveActivityRef.current;
    la.idx = currentIdx;
    // Lo stato di adesso più i passi che verranno: col telefono bloccato li
    // cambia il plugin da solo, all'ora giusta.
    const programma = programmaLiveActivity({ sequence, idx: currentIdx, timeLeft: timeLeftRef.current, isRunning, colore: coloreLA });
    if (!la.avviata) {
      if (!isRunning) return;
      la.avviata = true;
      avviaLiveActivity({ titoloWorkout: workoutTitle || 'Allenamento', categoria: categoriaLiveActivity }, programma, { beep: !isMuted });
    } else {
      aggiornaLiveActivity(programma, { beep: !isMuted });
    }
  }, [currentIdx, isRunning, sequence, coloreLA, categoriaLiveActivity, workoutTitle, isMuted]);
  // Alla chiusura del timer: a fine allenamento resta «Completato» un po',
  // altrimenti sparisce subito (lo decide il plugin dalla fase).
  useEffect(() => () => {
    const la = liveActivityRef.current;
    if (!la.avviata) return;
    chiudiLiveActivity(statoLiveActivity({ sequence, idx: la.idx, timeLeft: timeLeftRef.current, isRunning: false, colore: coloreLA }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  
  // Tornando davanti dal blocco schermo (o dalla Live Activity) si richiede di
  // nuovo «ambient»: col telefono bloccato l'audio l'ha tenuto il plugin nativo,
  // e la webview non deve ripartire con una sessione che ferma la musica.
  useEffect(() => {
    const riprendi = () => { if (!document.hidden) suonaSopraLaMusica(); };
    document.addEventListener('visibilitychange', riprendi);
    return () => document.removeEventListener('visibilitychange', riprendi);
  }, []);

  useEffect(() => {
    // Prima di qualunque suono: i beep si mescolano alla musica dell'atleta
    // invece di fermarla (src/lib/sessioneAudio.js).
    suonaSopraLaMusica();
    shortBeepAudio.current = audioBeep(shortBeepURI);
    longBeepAudio.current = audioBeep(longBeepURI);
    longerBeepAudio.current = audioBeep(longerBeepURI);
    
    // Avvia l'animazione di entrata "Slide-Up" 10 millisecondi dopo il rendering
    const t = setTimeout(() => setIsOpening(false), 10);
    return () => { clearTimeout(t); ripristinaSessioneAudio(); };
  }, []);

  const playBeep = useCallback(async (freq, type, duration, isEnd) => {
    if (isMuted) return;
    // Col telefono bloccato i beep li suona il plugin della Live Activity
    // (src/lib/liveActivity.js): se anche la webview fosse ancora sveglia, qui
    // si sentirebbero doppi.
    if (document.hidden && liveActivityRef.current.avviata) return;

    // Vibrazione (più forte alla fine del round)
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: isEnd ? ImpactStyle.Heavy : ImpactStyle.Light });
      } else if (navigator.vibrate) {
        navigator.vibrate(isEnd ? 400 : 100);
      }
    } catch { /* aptica: se il dispositivo non vibra il beep basta da solo */ }

    try {
      let audio;
      if (duration <= 0.2) audio = shortBeepAudio.current;
      else if (duration <= 1.0) audio = longBeepAudio.current;
      else audio = longerBeepAudio.current;

      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      }
    } catch { /* beep: WebAudio resta bloccato finché non c'è stato un tocco */ }
  }, [isMuted]);

  // Inizializza l'audio in modo sicuro al primo tocco
  const initAudioAndPlay = () => {

    // Fino al 29/10/2026 qui partiva anche un audio muto in loop, per far
    // ignorare a iOS il tasto Silenzioso. Ma un audio infinito si prende la
    // sessione audio del telefono: Spotify (o qualunque musica, anche su una
    // cassa Bluetooth) si fermava al primo beep, su iPhone e su Android.
    // Tolto di proposito: la musica dell'atleta conta più del tasto Silenzioso.
    if (!audioSbloccatoRef.current) {
      audioSbloccatoRef.current = true;

      // Sblocca i suoni
      [shortBeepAudio.current, longBeepAudio.current, longerBeepAudio.current].forEach(a => {
        if (a) {
          a.volume = 0;
          a.play().then(() => {
            a.pause();
            a.currentTime = 0;
            a.volume = 1;
          }).catch(()=>{});
        }
      });
    }

    setIsRunning(!isRunning);
  };

  // MANTIENI LO SCHERMO ACCESO
  useEffect(() => {
    let wakeLock = null;
    const keepScreenAwake = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await KeepAwake.keepAwake();
        } catch { /* KeepAwake: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      } else if ('wakeLock' in navigator) {
        try {
          wakeLock = await navigator.wakeLock.request('screen');
        } catch { /* Wake Lock API: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      }
    };

    const allowScreenSleep = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await KeepAwake.allowSleep();
        } catch { /* KeepAwake.allowSleep: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      } else if (wakeLock !== null) {
        try {
          await wakeLock.release();
          wakeLock = null;
        } catch { /* rilascio del wake lock: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      }
    };

    keepScreenAwake();
    return () => { allowScreenSleep(); };
  }, []);

  useEffect(() => {
    if (!isRunning) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      return;
    }

    const currentStep = sequence[currentIdx];
    const isStopwatch = currentStep.type === 'stopwatch' || currentStep.type === 'done';

    // Il tempo si deriva dall'OROLOGIO, non da un decremento per tick.
    //
    // Prima ogni tick faceva prev - 1: quando iOS sospende la webview (schermo
    // bloccato, app in background, chiamata) i timer JS si fermano, e al ritorno
    // il conteggio riprendeva da dov'era — sbagliato di tutto il tempo passato —
    // oppure recuperava sparando decine di tick di fila, ognuno con il suo beep.
    // Ancorando a Date.now() il valore è sempre corretto al risveglio, e il
    // controllo sul salto impedisce la raffica di beep.
    const partenza = Date.now();
    const secondiIniziali = timeLeftRef.current;
    let precedente = secondiIniziali;

    const tick = () => {
      const trascorsi = Math.floor((Date.now() - partenza) / 1000);

      if (isStopwatch) {
        setTimeLeft(secondiIniziali + trascorsi);
      } else {
        const restante = secondiIniziali - trascorsi;
        const salto = precedente - restante;
        precedente = restante;

        if (restante < 0) {
          // Si attraversano TUTTI i passi passati, non solo il successivo: dopo
          // qualche minuto a schermo bloccato si riparte dove si è davvero, nello
          // stesso punto in cui la TV è arrivata contando da sola.
          const dopo = avanzaSequenza(sequence, currentIdx, secondiIniziali, trascorsi);
          setCurrentIdx(dopo.idx);
          setTimeLeft(dopo.timeLeft);
          if (dopo.finito) setIsRunning(false);
          return;
        }

        // I beep solo quando il tempo scorre normalmente (un secondo per tick).
        // Dopo una sospensione il salto è grande: si aggiorna il numero, in
        // silenzio, senza suonare i secondi che l'atleta non ha sentito.
        if (salto === 1) {
          if (beepCorto(sequence[currentIdx], restante)) {
            playBeep(600, 'sine', 0.2, false);
          } else if (restante === 0) {
            const nextStep = sequence[currentIdx + 1];
            playBeep(1200, 'sine', nextStep?.type === 'done' ? 1.5 : 1.0, true);
          } else {
            // I cambi di chi fa un altro blocco nel turno (16/12/2026): il minuto
            // dell'EMOM mentre il timer fa l'AMRAP (src/lib/personeTV.js).
            const altri = beepDegliAltri({ blocks: turniRef.current.blocchi, sequenza: sequence, persone: turniRef.current.persone, stepId: sequence[currentIdx]?.id, restante });
            if (altri === 'corto') playBeep(600, 'sine', 0.2, false);
            else if (altri === 'lungo') playBeep(1200, 'sine', 1.0, true);
          }
        }
        setTimeLeft(restante);
      }

      const prossimoConfine = partenza + (trascorsi + 1) * 1000 - Date.now();
      timerRef.current = setTimeout(tick, Math.max(50, prossimoConfine));
    };

    timerRef.current = setTimeout(tick, Math.max(50, partenza + 1000 - Date.now()));

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [isRunning, currentIdx, sequence, playBeep, riavvio]);

  const handleNext = () => {
    if (currentIdx < sequence.length - 1) {
      const nextStep = sequence[currentIdx + 1];
      if (nextStep.type === 'done') {
        playBeep(1200, 'sine', 1.5, true);
      } else {
        playBeep(1200, 'sine', 1.0, true);
      }
      setCurrentIdx(currentIdx + 1);
      setTimeLeft(nextStep.duration || 0);
      // Arrivati a «Completato!» con Avanti il timer si ferma, come quando ci
      // arriva da solo (`dopo.finito`). Prima restava acceso e «Completato!»,
      // che per avanzaTimer conta all'insù come un cronometro, segnava 0:01,
      // 0:02… senza un tasto pausa per fermarlo (20/12/2026).
      if (nextStep.type === 'done') setIsRunning(false);
    }
  };

  // Come un lettore musicale (src/lib/avanzaTimer.js): il primo tocco
  // ricomincia il passo in corso, il secondo torna a quello prima.
  const handlePrev = () => {
    const dopo = tornaIndietro(sequence, currentIdx, timeLeft);
    setCurrentIdx(dopo.idx);
    setTimeLeft(dopo.timeLeft);
    if (dopo.ricomincia) setRiavvio(n => n + 1);
  };
  const puoIndietro = puoTornareIndietro(sequence, currentIdx, timeLeft);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, 250); // Aspetta che finisca l'uscita (250 ms, più svelta dell'entrata)
  };
  // Il traguardo (20/12/2026): a «Completato!» il posto del play lo prende
  // «Segna come fatto», che chiude il timer e apre la richiesta dell'RPE.
  // Prima a fine timer non c'era niente da toccare: si riduceva il timer, si
  // chiudeva dalla X, e la barra in basso tornava a dire «Avvia allenamento».
  const chiudiECompleta = () => {
    setIsClosing(true);
    setTimeout(() => { onClose(); onCompleta?.(); }, 250);
  };

  const currentStep = sequence[currentIdx];
  const isDone = currentStep?.type === 'done';
  const formatT = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const currentTheme = SCHEMES[currentStep?.theme || 'base'] || SCHEMES.base;

return createPortal(
  <>
    {/* Sopra la barra delle azioni della scheda, che sta sopra la tab bar
        (review UX del 20/12/2026: con `bottom-24` scritto a mano la copriva). La X
        sta a sinistra, lontana da «Avanti»: chiude il timer senza ritorno. */}
    <div
      className={`fixed bottom-[calc(var(--altezza-navbar)+var(--spazio-sotto-barra,0px)+5.5rem)] left-4 right-4 z-[150] bg-[#1e1e1e]/95 backdrop-blur-xl border border-[#333] rounded-3xl py-3 pl-1.5 pr-3 flex items-center justify-between gap-1 shadow-2xl transition-[transform,opacity] motion-reduce:transition-none ${
        isMinimized && !isClosing ? 'duration-300 ease-out translate-y-0 opacity-100 pointer-events-auto' : 'duration-200 ease-in translate-y-32 opacity-0 pointer-events-none'
      }`}
    >
      <button aria-label="Chiudi il timer" onClick={handleClose} className="w-11 h-11 shrink-0 flex items-center justify-center text-gray-500 hover:text-red-400 transition"><X size={20}/></button>
      <div className="flex-1 min-w-0 pr-2 cursor-pointer" onClick={onMaximize}>
        <div className="flex items-center gap-2 mb-1">
          <span className={`w-2 h-2 rounded-full ${currentTheme.bg.replace('bg-', 'bg-')}`}></span>
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest truncate">{currentStep?.title}</p>
        </div>
        <div className="flex items-center gap-3 mb-1">
          <p className="text-3xl font-black text-white tabular-nums leading-none">{formatT(timeLeft)}</p>
        </div>
        <p className="text-sm font-medium text-gray-400 truncate">{currentStep?.task || 'Workout'}</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button data-tocchi-ok aria-label="Passaggio precedente" onClick={handlePrev} className="p-3 text-gray-400 hover:text-white transition"><StepBack size={20}/></button>
        {/* A «Completato!» niente play (farebbe contare all'insù): il traguardo, come nel timer aperto. */}
        {isDone ? (onCompleta && (
          <button aria-label="Segna come fatto" onClick={(e) => { e.stopPropagation(); chiudiECompleta(); }} className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${currentTheme.btnBg}`}>
            <CheckCircle2 size={22} />
          </button>
        )) : (
          <button aria-label={isRunning ? 'Metti in pausa il timer' : 'Avvia il timer'} onClick={(e) => { e.stopPropagation(); initAudioAndPlay(); }} className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${currentTheme.btnBg}`}>
            {isRunning ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-1" />}
          </button>
        )}
        <button data-tocchi-ok aria-label="Passaggio successivo" onClick={handleNext} className="p-3 text-gray-400 hover:text-white transition"><StepForward size={20}/></button>
      </div>
    </div>

    <div className={`fixed inset-0 z-[200] flex flex-col justify-end ${!isMinimized && !isClosing ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      <div 
        className={`absolute inset-0 bg-black transition-opacity motion-reduce:transition-none ${!isMinimized && !isClosing && !isOpening ? 'opacity-60 duration-[400ms] ease-out' : 'opacity-0 duration-[250ms] ease-in'}`}
        onClick={onMinimize} 
      />
      <div
        ref={foglioTimer}
        // Entra in 400 ms ed esce in 250 (si riduce o si chiude): uscire è più
        // svelto di entrare. Prima 500 ms tutti e due.
        className={`relative ${currentTheme.bg} flex flex-col rounded-t-3xl shadow-2xl transition-transform motion-reduce:transition-none ${!isMinimized && !isClosing && !isOpening ? 'duration-[400ms] ease-[cubic-bezier(.16,1,.3,1)]' : 'duration-[250ms] ease-in'}`}
        style={{  
          height: 'calc(100% - var(--margine-alto) - 10px)', 
          transform: !isMinimized && !isClosing && !isOpening ? 'translateY(0)' : 'translateY(100%)'
        }}
      >
        <div 
          className="w-full flex flex-col touch-none cursor-grab active:cursor-grabbing"
          onTouchStart={handleTouchStart} 
          onTouchMove={handleTouchMove} 
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <div className="w-full flex justify-center pt-5 pb-6">
            <div className="w-12 h-1.5 bg-black/20 rounded-full"></div>
          </div>
          <div className="flex justify-between items-center px-6 pb-4">
            <button aria-label="Riduci il timer a icona" 
              onClick={onMinimize}
              onTouchStart={e => e.stopPropagation()} 
              onTouchMove={e => e.stopPropagation()} 
              className={`w-12 h-12 bg-black/20 rounded-full flex items-center justify-center backdrop-blur-md transition hover:scale-105 relative z-10 ${currentTheme.icon}`}
            >
              <ChevronDown size={28} />
            </button>
            <button aria-label={isMuted ? 'Riattiva i suoni' : 'Disattiva i suoni'} 
              onClick={() => setIsMuted(!isMuted)}
              onTouchStart={e => e.stopPropagation()} 
              onTouchMove={e => e.stopPropagation()} 
              className={`w-12 h-12 bg-black/20 rounded-full flex items-center justify-center backdrop-blur-md relative z-10 ${currentTheme.icon}`}
            >
              {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
            </button>
          </div>
        </div>

        {/* Un tocco ricollega la TV senza chiudere il timer (15/12/2026): se salta
            la corrente e la TV torna con un codice nuovo, si scrive o si inquadra
            quello, e la TV riprende dal punto in cui si è. */}
        {tvCode && (
          <button type="button" aria-label={tvCodes.length > 1 ? `${tvCodes.length} TV collegate. Gestisci le TV` : `TV ${tvCode} collegata. Gestisci le TV`}
            onClick={onGestisciTV}
            onTouchStart={e => e.stopPropagation()}
            className="absolute top-10 left-1/2 -translate-x-1/2 z-10 bg-blue-500 text-white px-4 py-1.5 rounded-full font-bold text-xs shadow-xl flex items-center gap-2 whitespace-nowrap active:scale-95 transition-transform">
            {tvCodes.length > 1
              ? <><MonitorUp size={14} /> {tvCodes.length} TV <span className="opacity-60">·</span> Gestisci</>
              : <><MonitorUp size={14} /> TV {tvCode} <span className="opacity-60">·</span> Gestisci</>}
          </button>
        )}

        <div className={`flex-1 min-h-0 flex flex-col items-center justify-between text-center w-full max-w-md mx-auto overflow-y-auto ${tvCode ? 'px-6 py-3' : 'p-6'}`}>
          <div className="w-full">
            <h2 className={`text-4xl font-black tracking-widest uppercase mb-1 drop-shadow-md ${currentTheme.text}`}>{currentStep?.title}</h2>
            <p className={`text-xl font-bold h-7 ${currentTheme.sub}`}>{currentStep?.subtitle || ''}</p>
          </div>

          <div className={`flex flex-col items-center ${tvCode ? 'my-2' : 'my-4'}`}>
            <div className={`backdrop-blur-md rounded-2xl p-4 ${tvCode ? 'mb-3' : 'mb-6'} w-full shadow-lg ${currentTheme.card}`}>
              <p className={`text-xs font-bold uppercase tracking-widest mb-1 ${currentTheme.cardLabel}`}>Esercizio</p>
              <p className="font-bold text-2xl leading-tight min-h-[60px] flex items-center justify-center">{currentStep?.task || 'Workout'}</p>
            </div>
            <div className={`${tvCode ? 'text-[100px]' : 'text-[120px]'} font-black tracking-tighter leading-none drop-shadow-2xl tabular-nums ${currentTheme.text}`}>{formatT(timeLeft)}</div>
          </div>

          <div className="w-full min-h-[70px] flex flex-col items-center justify-center">
            <p className={`font-medium text-sm px-4 h-5 mb-2 ${currentTheme.sub}`}>{currentStep?.pausa ? 'Pausa: quando siete pronti, premi Avanti.' : currentStep?.type === 'stopwatch' ? 'Cronometro libero. Usa le frecce in basso per cambiare blocco.' : ''}</p>
            {currentStep?.nextTask && (
              <div className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full backdrop-blur-md max-w-full ${currentTheme.card}`}>
                <span className={`font-semibold text-sm truncate ${currentTheme.cardLabel}`}>Next: <span className={currentTheme.text}>{currentStep.nextTask}</span></span>
              </div>
            )}
          </div>
        </div>

        {/* Telecomando TV: chi fa l'allenamento insieme e da dove parte (src/lib/personeTV.js).
            Dal 09/12/2026 le persone hanno un tasto pieno, largo quanto lo schermo (variante A
            scelta dal committente fra tre): prima era una pillola uguale a «Workout sulla TV»
            e non si notava. Con il telecomando attivo il timer stringe un po' gli spazi, se
            no la riga «Next» finiva sotto il tasto. */}
        {tvCode && (
          <TastiTelecomando tema={currentStep?.theme || 'base'} currentTheme={currentTheme}
            workoutSullaTV={workoutSullaTV} setWorkoutSullaTV={setWorkoutSullaTV} timerPartito={timerPartito}
            persone={persone} eserciziPerPersone={eserciziPerPersone} onPersone={onPersone}
            onApri={(id) => { setPersonaDaAprire(id ?? null); setPersoneAperto(true) }} />
        )}
        {personeAperto && (
          <FoglioPersoneTV persone={persone} esercizi={eserciziPerPersone.nomi} tipoEsercizi={eserciziPerPersone.tipo} blocchi={eserciziPerPersone.blocchi} piuBlocchi={eserciziPerPersone.piuBlocchi}
            apriId={personaDaAprire} onCambia={onPersone} onChiudi={() => setPersoneAperto(false)} />
        )}

        <div className={`flex items-center justify-center gap-6 shrink-0 ${tvCode ? 'px-8 pt-4 pb-14' : 'p-8 pb-16'}`}>
          <button data-tocchi-ok aria-label="Passaggio precedente" onClick={handlePrev} disabled={!puoIndietro} className={`w-16 h-16 bg-black/20 rounded-full flex items-center justify-center backdrop-blur-md disabled:opacity-30 ${currentTheme.icon}`}><StepBack size={28} /></button>
          {!isDone && (
            <button aria-label={isRunning ? 'Metti in pausa il timer' : 'Avvia il timer'} onClick={initAudioAndPlay} className={`w-24 h-24 rounded-full flex items-center justify-center shadow-2xl hover:scale-105 transition-transform ${currentTheme.btnBg}`}>
              {isRunning ? <Pause size={40} fill="currentColor" /> : <Play size={40} fill="currentColor" className="ml-2" />}
            </button>
          )}
          {isDone && onCompleta && (
            <button type="button" onClick={chiudiECompleta}
              className={`flex-1 max-w-[260px] min-h-[72px] rounded-full font-black text-[17px] px-5 whitespace-nowrap flex items-center justify-center gap-2 shadow-2xl active:scale-[.98] transition-transform ${currentTheme.btnBg}`}>
              <CheckCircle2 size={22} aria-hidden="true" /> Segna come fatto
            </button>
          )}
          {!isDone && (
            <button data-tocchi-ok aria-label="Passaggio successivo" onClick={handleNext} className={`w-16 h-16 bg-black/20 rounded-full flex items-center justify-center backdrop-blur-md disabled:opacity-30 ${currentTheme.icon}`}><StepForward size={28} /></button>
          )}
        </div>

      </div> {/* ← chiude: relative ${currentTheme.bg} flex flex-col rounded-t-3xl */}
    </div> {/* ← chiude: fixed inset-0 z-[200] */}

    {reaction && (
      <div className={`fixed inset-0 z-[300] flex items-center justify-center pointer-events-none transition-all duration-500 ease-out ${reactionVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
        {reactionType === 'emoji' && (
          <span className="text-[200px] drop-shadow-[0_0_60px_rgba(255,255,255,0.4)] animate-bounce" style={{ animationDuration: '0.6s' }}>{reaction}</span>
        )}
        {reactionType === 'voice' && (
          <div className="bg-[#111]/90 backdrop-blur-md border-2 border-brand/50 rounded-[2rem] px-8 py-6 flex items-center gap-5 shadow-[0_0_50px] shadow-brand/30">
            <div className="w-16 h-16 rounded-full bg-brand flex items-center justify-center animate-pulse shrink-0 shadow-lg shadow-brand/40">
               <Mic size={32} className="text-black" />
            </div>
            <div className="flex flex-col">
              <span className="text-brand font-black text-xs uppercase tracking-widest mb-0.5">Walkie-Talkie</span>
              <span className="text-white font-bold text-xl leading-tight">Messaggio dal Coach</span>
            </div>
            <div className="flex items-center gap-1.5 ml-4 h-8 shrink-0">
               {[...Array(4)].map((_, i) => (
                  <div key={i} className="w-1.5 bg-brand rounded-full animate-bounce" style={{ height: '100%', animationDelay: `${i * 0.15}s`, animationDuration: '0.8s' }}></div>
               ))}
            </div>
          </div>
        )}
      </div>
    )}
  </>,
  document.body
);
}

function RunningList({ steps }) {
  const getTypeColor = (t) => {
    switch(t) {
      case 'warmup': return 'text-orange-400'
      case 'run': return 'text-running'
      case 'recover': return 'text-green-400'
      case 'cooldown': return 'text-gray-400'
      case 'repeat': return 'text-purple-400'
      default: return 'text-white'
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {steps.map((step, i) => (
        <div key={step.id || i} className="flex flex-col border-l-2 border-[#333] pl-3 py-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-bold ${getTypeColor(step.type)}`}>
              {nomeFase(step)}
            </span>
            {step.type === 'repeat' && <span className="text-white text-sm font-bold bg-[#0B0B0B] px-2 py-0.5 rounded-full border border-[#333]">x{step.rounds}</span>}
          </div>
          {step.type === 'repeat' ? (
            <div className="text-sm flex flex-col gap-1 mt-1">
              {partiRipetuta(step).map(p => (
                <div key={p.id} className="flex items-center justify-between pr-2">
                  <div><span className="text-gray-400">{etichettaParte(p)}:</span> <span className="text-white">{durataLeggibile(p.duration)}</span> {p.pace && <span className="text-muted text-xs">@{p.pace}</span>}</div>
                  {p.intensity && <div className="flex items-center gap-1"><span className={`text-xs font-bold ${getIntensityColor(p.intensity)}`}>{p.intensity}/10</span><BicepsFlexed size={12} className={getIntensityColor(p.intensity)} /></div>}
                </div>
              ))}
              {step.notes && <p className="text-muted text-xs mt-0.5">{step.notes}</p>}
            </div>
          ) : (
            <div className="text-sm flex items-center justify-between pr-2">
              <div>
                {step.duration && <span className="font-semibold text-white">{durataLeggibile(step.duration)}</span>}
                {step.pace && <span className="ml-2 text-gray-400">@{step.pace}</span>}
                {step.notes && <p className="text-muted text-xs mt-1">{step.notes}</p>}
              </div>
              {step.intensity && <div className="flex items-center gap-1"><span className={`text-xs font-bold ${getIntensityColor(step.intensity)}`}>{step.intensity}/10</span><BicepsFlexed size={12} className={getIntensityColor(step.intensity)} /></div>}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/** Il cerchio di una persona sulla TV: il suo colore e l'iniziale. */
function CerchioPersona({ p, bordo }) {
  return (
    <span aria-hidden="true" className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-black font-black text-sm ring-2 ${bordo}`}
      style={{ background: p.colore }}>{(p.nome || '·').slice(0, 1).toUpperCase()}</span>
  )
}

/** I tasti del telecomando TV sopra i comandi del timer: persone e workout intero. */
function TastiTelecomando({ tema, currentTheme, workoutSullaTV, setWorkoutSullaTV, timerPartito, persone, eserciziPerPersone, onPersone, onApri }) {
  // Pieno al contrario del fondo: nero sulle fasi chiare, bianco su tutte le altre.
  const chiaro = tema === 'prep' || tema === 'done'
  const pieno = chiaro ? 'bg-black text-white' : 'bg-white text-black'
  const puoPersone = !!(eserciziPerPersone && onPersone)
  const piene = persone.length >= MAX_PERSONE

  // Come «Aggiungi persona» del foglio: parte dal primo esercizio libero e si apre
  // subito, perché è lì che le si dà il nome e la partenza.
  const aggiungi = () => {
    if (piene) return
    vibraScelta()
    const nuova = nuovaPersona(persone, { esercizi: eserciziPerPersone.nomi.length, blocchi: eserciziPerPersone.blocchi.length })
    onPersone([...persone, nuova])
    onApri(nuova.id)
  }

  return (
    <div className="w-full max-w-md mx-auto px-6 flex flex-col items-center gap-2 shrink-0">
      {puoPersone && (persone.length === 0 ? (
        <button onClick={aggiungi}
          className={`w-full min-h-[58px] rounded-2xl flex items-center gap-3.5 px-4 shadow-xl active:scale-[.98] transition-transform ${pieno}`}>
          <span aria-hidden="true" className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${chiaro ? 'bg-white/15' : 'bg-black/10'}`}><UserPlus size={22} /></span>
          <span className="flex-1 min-w-0 text-left">
            <span className="block font-black text-[16px] leading-tight">Aggiungi persone</span>
            <span className="block text-[12px] font-semibold opacity-60 leading-tight mt-0.5">Ognuno col suo colore sulla TV</span>
          </span>
          <Plus size={22} className="shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <div className="w-full flex gap-2">
          <button aria-label={`Persone sulla TV: ${persone.map(p => p.nome).join(', ')}`} onClick={() => onApri(null)}
            className={`flex-1 min-w-0 min-h-[58px] rounded-2xl flex items-center gap-3 px-4 shadow-xl active:scale-[.98] transition-transform ${pieno}`}>
            <span className="flex -space-x-2.5">
              {persone.slice(0, 4).map(p => <CerchioPersona key={p.id} p={p} bordo={chiaro ? 'ring-black' : 'ring-white'} />)}
            </span>
            <span className="flex-1 min-w-0 text-left">
              <span className="block font-black text-[16px] leading-tight truncate">{persone.length === 1 ? '1 persona' : `${persone.length} persone`}</span>
              <span className="block text-[12px] font-semibold opacity-60 leading-tight mt-0.5 truncate">Sulla TV: {persone.map(p => p.nome).join(' · ')}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 opacity-60" aria-hidden="true" />
          </button>
          {!piene && (
            <button aria-label="Aggiungi persona" onClick={aggiungi}
              className={`shrink-0 w-16 min-h-[58px] rounded-2xl flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-[.96] transition-transform ${pieno}`}>
              <UserPlus size={22} aria-hidden="true" /><span className="text-[10px] font-bold">Aggiungi</span>
            </button>
          )}
        </div>
      ))}
      {/* Il workout intero sulla TV: il timer qui non si ferma. Solo a timer partito
          (o già acceso, per poterlo spegnere). */}
      {(timerPartito || workoutSullaTV) && <button aria-pressed={workoutSullaTV} onClick={() => setWorkoutSullaTV(v => !v)}
        className={`h-9 px-5 rounded-full flex items-center gap-2.5 backdrop-blur-md font-bold text-[13px] ${workoutSullaTV ? 'bg-white text-black shadow-lg' : currentTheme.card}`}>
        {workoutSullaTV ? <><Timer size={18} /> Torna al timer sulla TV</> : <><ClipboardList size={18} /> Workout sulla TV</>}
      </button>}
    </div>
  )
}
