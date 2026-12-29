import { useState, useEffect, useRef, useMemo, useCallback, memo, lazy, Suspense } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useIndietro } from '../useIndietro'
import { Plus, Trash2, Save, X, ChevronRight, Timer, Dumbbell, ChevronUp, ChevronDown, AlertTriangle, BicepsFlexed, Copy, ChevronLeft, Wand2, Mic, Square, FileText, ArrowRight, Undo2, CalendarDays, ScanText, Repeat2, Repeat, TrendingUp, Minus, BookmarkPlus, Search, Route, Bike, Users } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { traccia } from '../lib/avvioStatistiche'
import { useImbuto, useFoglioSubito } from '../useImbuto'
import { CustomAlert, CustomConfirm } from '../components/CustomModals'
import { Capacitor } from '@capacitor/core'
import { VoiceRecorder } from '@independo/capacitor-voice-recorder'
import FoglioNomeData from '../components/FoglioNomeData'
import { etichettaData } from '../lib/etichettaData'
import { useTouchDrag } from '../useTouchDrag'
import { blockHint } from '../lib/blockHints'
import { cambiaTipoBlocco } from '../lib/cambiaTipoBlocco'
import { format, parseISO, isValid } from 'date-fns'
import { it } from 'date-fns/locale'
import { generaTitolo, titoliDelGiorno } from '../lib/workoutTitle'
import { codiceWorkout, separaCodice, unisciCodice } from '../lib/codiceWorkout'
import { candidatiNome, nuovoSeme, scegliNome, nomeLibero, eNomeGenerato, nomiGiaUsati } from '../lib/nomeCasuale'
import { HYROX_EXERCISES, STAZIONI_HYROX, IN_CIMA_HYROX, FAMIGLIE_HYROX, misuraEsercizio, isErgo, isSled, isCarry, isHybrid, isDistance, isTimed, conBox, ALTEZZE_BOX, testoBox, campiPerEsercizio } from '../lib/esercizi'
import { mostraErrore, mostraSuccesso } from '../lib/alert'
import { assegna as assegnaLezioni, leggiCentro } from '../lib/centroDb'
import { battito, vibraPresa, vibraScelta, vibraSuccesso } from '../lib/aptica'
import { TYPE_COLORS } from '../lib/blockColors'
import { conVelo, coloreDaClasse, BRAND, RUNNING, CUSTOM, GYM, IA } from '../lib/colori'
import { BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_PERICOLO, BOTTONE_QUIETO, CARD, CARTA_MODALE, CARTA_RIGA,
         LABEL, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA, VETRO } from '../lib/stiliCard'
import { durataBlocco, mmss, BLOCCHI_DI_LAVORO, calorieDi } from '../lib/stimaWorkout'
import { caricoPrevisto, collocazioneCarico } from '../lib/previsione'
import {
  TestataCrea, CardCategoria, RiepilogoWorkout, SpinaBlocco, DurataBlocco,
  NumeroEsercizio, CardIA, BottoneGhost, BarraAzioni, CtaPrimaria, BottoneQuadrato,
  RigaUltimaVolta, RigaTesto,
} from '../components/CreaWorkoutUI'
import { chiudiTastieraSuInvio, useTastieraAperta, useFoglioSullaTastiera } from '../useTastiera'
import { messaggioErroreIA } from '../lib/erroreIA'
import { useBottomSheet } from '../useBottomSheet'
import AudioVisualizer from '../components/AudioVisualizer'
import { ThinkingOrb } from 'thinking-orbs'
import { BorderBeam } from 'border-beam'
import { scriviJson } from '../lib/offlineQueue'
import { preparaBlocchiIA } from '../lib/blocchiIA'
import { iaDellaCategoria, haGiaContenuto } from '../lib/iaCategorie'
import { contieneSimulazione, categoriaDalTesto, conPesiCategoria } from '../lib/simulazioneHyrox'
import { intervalliDi, etichetteStazioni, MASSIMO_INTERVALLI } from '../lib/stazioniEmom'
import { TIPI_CON_POI, poiDi, poiValido, quantitaBreve, nomeRiga, specificheRiga } from '../lib/tempoCheResta'
import { TIPI_CON_INCREMENTO, haIncremento, attivaIncremento, disattivaIncremento, campoIncremento, unitaIncremento, aumentoDi, testoAumento, esercizioAlGiro, giriDiEsempio, testoForTime, giriForTime, TIME_CAP_PREDEFINITO } from '../lib/incremento'
import { parseDuration, getNormalizedBlocks } from '../lib/timerSequence'
import { riepilogoGym } from '../lib/gym'
import { durataStimataReale } from '../lib/statistiche'
import { partiRipetuta, campiVecchiRipetuta, intensitaRipetuta, etichettaParte, MAX_PARTI, durataLeggibile } from '../lib/ripetute'
import { MODI_RISCALDAMENTO, modoRiscaldamento, conModo, nomeFase, ZONE_BIKE, eAllunghi } from '../lib/riscaldamentoCorsa'
import { FoglioMisure, FoglioParametri } from '../components/FoglioMisure'
import SfumaturaSotto from '../components/SfumaturaSotto'
import { SCALE, grandezza, testoMisura } from '../lib/scaleMisura'
import { fotoDisponibile } from '../lib/lettoreTesto'
import { useAuth } from '../App'
import { useIaAbilitata, FoglioIaBloccata } from '../useIaAbilitata'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import CreaWorkoutDesktop from '../components/CreaWorkoutDesktop'
import { FoglioSalvaModello, FoglioSalvaAllenamentoTipo } from '../components/FoglioModello'
import { SezioneModelli, CampoNomeModello } from '../components/ModelliUI'
import { bloccoDaModello, contenutoDaBlocco, nomeProposto, nomeValido, salvaSezione, SEZIONE, CATEGORIE_MODELLI } from '../lib/modelliBlocco'
import { leggiModello, salvaModello, aggiornaModello, MESSAGGIO_SENZA_RETE } from '../lib/modelliBloccoDb'
import { eAllenamentoTipo, pezziDaAllenamentoTipo, contenutoDaWorkout, nomePropostoTipo, unisciPezzi, MAX_PEZZI } from '../lib/allenamentiTipo'
import FoglioUsaTipo from '../components/FoglioUsaTipo'
import { segnalaMomentoNotifiche } from '../lib/permessoNotifiche'
import { scelteDellaCopia } from '../lib/templatePdf'
import { puoProporrePdf, segnaPropostaPdf } from '../lib/propostaPdf'
import { DEPOSITO_SETTIMANA } from '../lib/bozzaSettimana'
import { DEPOSITO_WORKOUT } from '../lib/bozzaWorkout'
import { DEPOSITO_SCHELETRO, giornoDiVoce, GIORNI_SCHELETRO, sedutaDaCompletare, senzaSeduta } from '../lib/scheletri'
import { DEPOSITO_RIPROPOSTA, chiaveVoce, togliVoce } from '../lib/riproposta'
import { segnoDi, conSegno } from '../lib/segnoScheletro'
import { trovaSorelle, aggiornaSorelle, testoEsito } from '../lib/sorelle'
import FoglioPerChi from '../components/scheletri/FoglioPerChi'
// Il tutorial del coach (capitolo1.js e capitolo2.js): i `data-guida` e i segnali dei passi «fai».
import { segnalaTutorial, tutorialInCorso } from '../lib/tutorialEventi'
import { mostraAvviso, rimettiInLista, togliConAnnulla } from '../lib/avviso'

// La bozza del builder. Con il tutorial del coach aperto non si propone, non si
// scrive e non si cancella: «Bozza Trovata» finirebbe sotto il velo della guida
// (trappola: niente da toccare), e una bozza vera del coach non va né toccata né
// sostituita da quella del workout della guida (19/12/2026).
const CHIAVE_BOZZA_WORKOUT = 'pushfit_workout_draft'
const bozzaInPausa = () => tutorialInCorso()
function togliBozzaWorkout() {
  if (!bozzaInPausa()) localStorage.removeItem(CHIAVE_BOZZA_WORKOUT)
}
// C'è una bozza scritta da questo builder (20/12/2026). Allora uscire non chiede
// più «Uscire senza salvare?»: si esce e la bozza resta, e alla prossima apertura
// torna «Riprendere la bozza?». Prima confermando la si cancellava, cioè si
// buttava proprio il lavoro che la bozza era lì a proteggere. Modelli e
// «Ritocca» non scrivono bozze: per loro la domanda resta.
const bozzaScritta = () => !bozzaInPausa() && localStorage.getItem(CHIAVE_BOZZA_WORKOUT) != null
const avvisaBozzaTenuta = () => mostraAvviso({ testo: 'Bozza conservata: la ritrovi alla prossima apertura' })

// Il lettore dei workout scritti si scarica solo quando si apre il foglio.
const FoglioDaTesto = lazy(() => import('../components/FoglioDaTesto'))
const FoglioCategoriaGara = lazy(() => import('../components/FoglioCategoriaGara'))
// Il builder della scheda da palestra (13/10/2026): pigro come il foglio
// qui sopra, così chi apre Hyrox non scarica la libreria degli esercizi Gym.
// Note aggiuntive e glossario del PDF di questo workout (22/12/2026).
const PdfDelWorkout = lazy(() => import('../components/PdfDelWorkout'))
const CreaGym = lazy(() => import('../components/CreaGym'))


// ─── COSTANTI ────────────────────────────────────────────────
// Le tassonomie degli esercizi stanno in src/lib/esercizi.js.

// ─── COSTANTI RUNNING ─────────────────────────────────────────
const RUN_PACE_OPTIONS = [
  // «Da fermo» (26/10/2026): la pausa senza correre né camminare, in
  // qualunque fase e in qualunque tratto delle ripetute.
  'Libero', 'Camminata', 'Da fermo', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'All out', 'Gara',
  ...Array.from({ length: 96 }, (_, i) => {
    const s = 120 + i * 5;
    return `${Math.floor(s/60)}:${(s%60).toString().padStart(2,'0')} /km`;
  })
]

const ERGO_PACE_OPTIONS = [
  '-', 'Libero', 'Gara Singola', 'Gara Doppia', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'All out',
  ...Array.from({ length: 61 }, (_, i) => {
    const s = 90 + i * 5;
    return `${Math.floor(s/60)}:${(s%60).toString().padStart(2,'0')} /500m`;
  }),
  ...Array.from({ length: 17 }, (_, i) => `${40 + i * 5} RPM`)
]

// ─── LE SCORCIATOIE DI RIPIEGO ────────────────────────────────────────────
// Sotto il righello il foglio misure mostra i valori che il coach ha usato
// davvero per QUELL'esercizio (lo storico, vedi `rapidiDi`). Queste servono
// solo quando lo storico non dice niente — un esercizio mai programmato, un
// parametro di blocco. Quattro e non cinque: è quante pillole stanno su una
// riga a 375px senza andare a capo.
// ⚠️ Niente pesi qui: i 6/9/14/20 kg erano i pesi della Wall Ball, proposti
// anche sullo Squat. Senza storico, sul peso non si propone niente.
const RAPIDI_REPS = ['10', '15', '20', '30']
const RAPIDI_METRI = ['100m', '250m', '500m', '1000m']
const RAPIDI_CALORIE = ['10 cal', '15 cal', '20 cal', '30 cal']
const RAPIDI_DURATA = ['1:00', '2:00', '3:00', '5:00']
const RAPIDI_REST = ['0:30', '1:00', '1:30', '2:00']
const RAPIDI_LAVORO = ['0:20', '0:30', '0:40', '1:00']
const RAPIDI_INTERVALLO = ['0:30', '1:00', '1:30', '2:00']
const RAPIDI_AMRAP = ['8:00', '10:00', '12:00', '20:00']
const RAPIDI_ROUNDS = ['3', '5', '8', '10']
// I giri di un For Time stanno dentro un time cap: pochi.
const RAPIDI_GIRI = ['2', '3', '4', '5']

// Gli STANDARD di alcuni movimenti (richiesta del committente, 13/10/2026):
// valori fissi che vengono PRIMA dello storico, perché sono quelli che il
// coach programma sempre — i pesi della Wall Ball, degli affondi, della slitta.
// Qui sì un peso per esercizio: è legato al nome, non proposto a tutti.
const STANDARD_ESERCIZIO = [
  { nome: /^wall balls?$/i, kg: ['4 kg', '6 kg', '9 kg', '12 kg', '15 kg'] },
  // Le distanze dello SkiErg sono pari (richiesta del committente, 15/10/2026).
  { nome: /^skierg$/i, meters: ['200m', '400m', '500m', '1000m'] },
  { nome: /lunge/i, kg: ['10 kg', '20 kg', '30 kg'] },
  { nome: /^(sled |prowler )/i, kg: ['100 kg', '150 kg', '200 kg'] },
]
const standardDi = (esercizio, campoEx) =>
  STANDARD_ESERCIZIO.find(s => s.nome.test(esercizio ?? ''))?.[campoEx] ?? null

// ─── IL PASSO CHE NON È UNA SCALA ─────────────────────────────────────────
// «Z3», «All out», «Gara Singola» non stanno su un righello: sono poche voci da
// vedere tutte insieme, e il foglio misure le mostra come pillole. I ritmi e
// le cadenze invece sì, e quelli vivono in src/lib/scaleMisura.js.
//
// ⚠️ Derivate dalle costanti con un `filter`, non ricopiate: i valori ammessi
// restano quelli delle liste, e sono le stringhe che la web app sa leggere.
const SENSAZIONI_ERGO = ERGO_PACE_OPTIONS
  .filter(v => v !== '-' && !v.includes('/500m') && !v.endsWith('RPM'))
  .map(v => ({ valore: v, etichetta: v }))
const SENSAZIONI_CORSA = RUN_PACE_OPTIONS
  .filter(v => !v.includes('/km'))
  .map(v => ({ valore: v, etichetta: v }))

/**
 * Il modo del passo di un esercizio già scritto: ritmo, cadenza, velocità o
 * «a sensazione» (che per la corsa si chiama zona). Senza passo, ritmo.
 */
const modoDelPasso = (ex) => {
  if (ex?.speed && ex.speed !== '-') return 'velocita'
  const v = ex?.ergoPace
  if (!v || v === '-') return 'ritmo'
  if (v.includes('/km') || v.includes('/500m')) return 'ritmo'
  if (v.endsWith('RPM')) return 'cadenza'
  return ex?.name === 'Run' ? 'zona' : 'sensazione'
}

/** «Senza peso» ha avuto due nomi nel tempo: "-" e "Nessun peso". */
const senzaPeso = (kg) => !kg || kg === '-' || kg === 'Nessun peso'

/** I campi di un esercizio di cui si contano i valori per le scorciatoie. */
const CAMPI_RAPIDI = ['reps', 'meters', 'kg', 'exTime', 'ergoPace', 'speed']

/**
 * Un valore dello storico nella forma del foglio misure, o `null` se non è
 * una misura. Il peso è salvato nudo ("9", "2x24") e il foglio lo tiene con
 * l'unità ("9 kg"), come lo teneva lo Stepper.
 */
const valoreRapido = (campoEx, v) => {
  const s = String(v ?? '').trim()
  if (!s || s === '-' || s === 'Max' || s === 'Nessun peso' || s === 'Libero') return null
  if (campoEx === 'kg') return /kg$/i.test(s) ? s : `${s} kg`
  return s
}

const RAPIDI_METRI_CORTI = ['20m', '50m', '100m', '200m']

/** Quanti workout recenti si scandagliano per la riga «ultima volta». */
const STORICO_WORKOUT = 40

// ─── LE TRE CATEGORIE ─────────────────────────────────────────────────────
// Erano tre segmenti dentro un toggle, cioè una scelta presentata come un
// dettaglio di configurazione. È invece LA domanda del primo schermo, e ognuna
// porta una riga che dice cosa aspettarsi: chi non conosce il gergo non deve
// scegliere alla cieca fra «Hyrox» e «Custom».
//
// ⚠️ `id` è il valore salvato in `workouts.sections.category` e NON si tocca:
// il database è condiviso con la web app in produzione. L'etichetta è un'altra
// cosa — «Running» si legge «Corsa».
const CATEGORIE = [
  { id: 'Hyrox',   nome: 'Hyrox',  descrizione: 'Blocchi, esercizi, EMOM e AMRAP', colore: BRAND,   testoSuColore: '#000' },
  { id: 'Running', nome: 'Corsa',  descrizione: 'Fasi, passo e ripetute',          colore: RUNNING, testoSuColore: '#fff' },
  { id: 'Gym',     nome: 'Gym',    descrizione: 'Esercizi, serie, ripetizioni e carichi', colore: GYM, testoSuColore: '#000' },
  { id: 'Custom',  nome: 'Custom', descrizione: 'Solo una descrizione scritta',    colore: CUSTOM,  testoSuColore: '#fff' },
]
const ICONA_CATEGORIA = { Hyrox: Dumbbell, Running: Timer, Gym: BicepsFlexed, Custom: FileText }
const categoriaCorrente = (id) => CATEGORIE.find(c => c.id === id) || CATEGORIE[0]
const COLORE_INTENSITA = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym', Custom: 'bg-custom' }

/**
 * Sul desktop il builder va su due colonne: la colonna di CreaWorkoutDesktop a
 * sinistra, i blocchi a destra (invertite il 05/12/2026: la scelta di esercizi
 * e blocchi entra da destra, e così sta accanto ai blocchi). Sul telefono non
 * aggiunge niente.
 */
function DueColonne({ attive, colonna, children }) {
  if (!attive) return children
  return (
    <div className="flex gap-8 items-start">
      {colonna}
      <div className="flex-1 min-w-0 flex flex-col gap-[18px]">{children}</div>
    </div>
  )
}

/**
 * Il dettaglio di un esercizio in una riga ("500m @ 1:52 · 9kg").
 *
 * Era ricalcolato in tre punti di questo file con tre varianti leggermente
 * diverse (CLAUDE.md §9 punto 1). Una sola copia, e la riga «ultima volta» la
 * riusa senza inventarsi un quarto formato.
 */
const dettaglioEsercizio = (ex) => {
  if (!ex) return ''
  const misura = ex.exTime && ex.exTime !== '-'
    ? ex.exTime
    : ((ex.meters && ex.meters !== '-') ? ex.meters : (ex.reps && ex.reps !== '-' ? `${ex.reps} reps` : ''))
  const passo = (isErgo(ex.name) || ex.name === 'Run') && ex.ergoPace && ex.ergoPace !== '-' && ex.ergoPace !== 'Libero' ? `@ ${ex.ergoPace}` : ''
  const velocita = ex.name === 'Run' && ex.speed && ex.speed !== '-' ? `@ ${ex.speed}` : ''
  const peso = ex.kg ? `${ex.kg}kg` : ''
  return [misura, passo, velocita, peso, testoBox(ex)].filter(Boolean).join(' ')
}

export const getIntensityColor = (val) => {
  const num = parseInt(val, 10);
  if (isNaN(num)) return 'text-muted';
  if (num <= 4) return 'text-gray-400';
  if (num <= 7) return 'text-gray-300';
  if (num <= 9) return 'text-white';
  return 'text-brand';
}


// ─── HELPER REORDER ───────────────────────────────────────────
const moveElement = (list, from, to) => {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list
  const copy = [...list]
  const [moved] = copy.splice(from, 1)
  copy.splice(to, 0, moved)
  return copy
}

// Con `blocco` è il «Cambia tipo di blocco»: il tipo attuale è segnato
// (src/lib/cambiaTipoBlocco.js).
function BlockPickerModal({ onAdd, onClose, blocco, onModello, onTipo }) {
    const blockTypes = ['WarmUp', 'Cash In', 'ON/OFF', 'EMOM', 'AMRAP', 'For Time', 'Interval', 'Rest', 'Cash Out']
  useChiudiConEsc(onClose)

  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[60] flex items-center justify-center p-4 velo-in">
      <div className={`pannello-destra ${CARD} w-full max-w-sm p-5 modal-transition max-h-[85vh] overflow-y-auto hide-scrollbar`}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-white font-bold text-lg">{blocco ? 'Cambia tipo di blocco' : 'Aggiungi Blocco'}</h3>
          <button aria-label="Chiudi" onClick={onClose} className="tocco-ampio text-muted hover:text-white"><X size={20}/></button>
        </div>
        <div className="grid grid-cols-2 gap-3" data-guida={blocco ? undefined : 'tipo-blocco'}>
          {blockTypes.map(t => {
            const attuale = blocco?.type === t
            return (
              <button key={t} onClick={() => onAdd(t)} aria-pressed={blocco ? attuale : undefined}
                className={`bg-[#2a2a2a] border text-white font-medium py-3 px-2 rounded-xl hover:border-brand hover:text-brand transition text-sm flex flex-col items-center gap-0.5 group
                  ${attuale ? 'border-brand text-brand' : 'border-[#383838]'}`}>
                <span>{t}</span>
                <span className="text-[11px] font-normal text-muted group-hover:text-brand/70 leading-tight text-center">{blockHint(t)}</span>
              </button>
            )
          })}
        </div>
        {blocco && (
          <p className="mt-4 text-[12.5px] text-muted leading-snug">
            Esercizi e note restano, e i numeri del blocco dove il tipo nuovo li usa.
            In WarmUp e Rest gli esercizi diventano il testo del blocco, una riga ciascuno.
          </p>
        )}
        {/* Solo in aggiunta: nel «Cambia tipo di blocco» un modello non c'entra.
            Sotto i Blocchi gli Allenamenti tipo; `empty:hidden` toglie il margine
            quando nessuna delle due sezioni ha qualcosa da mostrare. */}
        {!blocco && (onModello || onTipo) && (
          <div className="mt-5 flex flex-col gap-5 empty:hidden">
            {/* `miei-modelli`: il tutorial del coach (capitolo2.js) accende qui i blocchi salvati. */}
            {onModello && <SezioneModelli categoria="Hyrox" onScegli={onModello} guida="miei-modelli" />}
            {onTipo && <SezioneModelli categoria="Hyrox" tipo="allenamento" onScegli={onTipo} />}
          </div>
        )}
        <SfumaturaSotto fondo="#171719" className="-mx-5" />
      </div>
    </div>,
    document.body
  )
}

function IntensityPicker({ value, onChange, activeColor = 'bg-brand' }) {
  const segments = Array.from({ length: 10 }, (_, i) => i + 1);
  const containerRef = useRef(null);
  const isDragging = useRef(false);

  const calculateValue = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    let x = clientX - rect.left;
    if (x < 0) x = 0;
    if (x > rect.width) x = rect.width;
    
    let newValue = Math.ceil((x / rect.width) * 10);
    if (newValue < 1) newValue = 1;
    if (newValue > 10) newValue = 10;
    
    if (String(newValue) !== String(value)) {
      onChange(String(newValue));
      battito()
    }
  };

  const handlePointerDown = (e) => {
    isDragging.current = true;
    const clientX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
    calculateValue(clientX);
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    const clientX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
    calculateValue(clientX);
  };

  useEffect(() => {
    const handlePointerUp = () => { isDragging.current = false; };
    document.addEventListener('mouseup', handlePointerUp);
    document.addEventListener('touchend', handlePointerUp);
    return () => {
      document.removeEventListener('mouseup', handlePointerUp);
      document.removeEventListener('touchend', handlePointerUp);
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className="flex items-center gap-1.5 w-full pt-1 cursor-pointer touch-none select-none"
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
    >
      {segments.map(s => (
        <div
          key={s}
          className={`flex-1 h-8 rounded-lg transition-all duration-75 ${
            s <= parseInt(value)
              ? `${activeColor} shadow-lg`
              : 'bg-[#333]'
          }`}
          style={{
            boxShadow: s <= parseInt(value) ? `0 4px 15px ${conVelo(coloreDaClasse(activeColor), 0.3)}` : 'none',
            pointerEvents: 'none'
          }}
        />
      ))}
    </div>
  );
}

// ─── «GENERA CON IA» ──────────────────────────────────────────
//
// Rifatta il 28/08/2026 sulla cornice del builder. Era l'ultima superficie
// della pagina rimasta al vocabolario di prima — card centrata, bordo #333,
// bottone pieno in fondo — in uno schermo dove tutto il resto è carta
// sollevata, vetro e foglio che sale dal basso.
//
// Le tre cose che NON sono estetica:
//
// 1. 🔴 **L'entrata non esisteva.** La classe era `animate-in fade-in
//    zoom-in-[0.96]`, cioè tw-animate-css, che NON è installato: genera zero
//    CSS (CLAUDE.md §9-duodecies punto 1, la stessa trappola del menu della
//    scheda). La modale compariva di scatto. Ora è un bottom sheet vero, con
//    `useBottomSheet`: entrata, maniglia che si trascina, pagina sotto ferma.
// 2. **La tastiera non sale più da sola.** L'`autoFocus` sul textarea la
//    apriva su una superficie il cui gesto principale è il MICROFONO: si
//    arrivava qui per dettare e si trovava mezzo schermo occupato. Con
//    l'autoFocus se n'è andato anche `-translate-y-36`, che era il rimedio a
//    un problema che non esiste più: il foglio è ancorato in basso, e con
//    `Keyboard.resize: 'native'` la webview si rimpicciolisce, quindi resta
//    sopra la tastiera da sé.
// 3. **La forma d'onda è VERA.** Prima l'alone pulsava su
//    `1 + Math.random() * 0.4` ogni 150ms: si muoveva identico a microfono
//    muto, permesso negato o telefono in tasca — cioè diceva «ti sento»
//    proprio quando non era vero. Ora i livelli arrivano dal microfono
//    (`AudioVisualizer`, lo stesso delle note vocali), quindi il silenzio si
//    vede.

/**
 * I formati che `ai-workout` può girare a Gemini come `inlineData`.
 *
 * ⚠️ `audio/webm` NON è fra questi, ed è la ragione per cui sul web si
 * continua a usare il riconoscimento del browser invece di spedire l'audio:
 * su desktop MediaRecorder produce webm/opus, che Gemini rifiuta. Su iOS
 * `audio/mp4` è supportato, ed è quello che si usa.
 */
const FORMATI_AUDIO = ['audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/wav']

const formatoRegistrabile = () => {
  if (!window.MediaRecorder || !window.MediaRecorder.isTypeSupported) return null
  return FORMATI_AUDIO.find(t => window.MediaRecorder.isTypeSupported(t)) || null
}

/**
 * Le due soglie sul livello del microfono, e sono DUE di proposito.
 *
 * `AudioVisualizer` riporta il **picco** della finestra, non la media (vedi la
 * nota lì dentro: la media su 24 bande resta bassa anche mentre si parla).
 *
 * - `SOGLIA_VOCE` accende «Ti sento»: è un'etichetta, deve seguire il parlato.
 * - `SOGLIA_SEGNALE` è molto più bassa, e serve SOLO a decidere se il microfono
 *   è vivo. 🔴 Le due erano una sola, ed è il motivo per cui «non arriva nessun
 *   suono» compariva mentre il suono arrivava eccome: un avviso che accusa il
 *   microfono deve avere l'asticella dove la mette un guasto vero, non dove la
 *   mette una voce tranquilla.
 */
const SOGLIA_VOCE = 0.22
const SOGLIA_SEGNALE = 0.07

/**
 * Dopo quanti secondi senza MAI un segnale si avvisa.
 *
 * ⚠️ È l'unica cosa in pagina che distingue «funziona» da «morto». Una forma
 * d'onda piatta la si legge come «sto zitto io», non come «il microfono non
 * riceve». Ma un falso allarme costa più del silenzio che previene — chi legge
 * «non ti sento» mentre lo si sente smette di credere all'avviso — quindi la
 * finestra è lunga e l'asticella è bassa.
 */
const SECONDI_MUTO = 6

/** Dopo quanto la generazione smette di essere «pochi secondi». */
const MS_ATTESA_LUNGA = 9000

/**
 * L'orb dell'attesa, uno per ognuno dei DUE lavori che la generazione può
 * fare — e sono due davvero: partendo dalla voce Gemini deve prima ascoltare
 * la registrazione, partendo dal testo legge e basta. La riga sotto l'orb già
 * lo distingue a parole; la figura lo distingue da lontano, che è tutto quello
 * che si guarda mentre si aspetta.
 *
 * ⚠️ `stato` ed `etichetta` stanno nella STESSA riga di proposito: sono due
 * modi di dire la stessa cosa, e tenerli in due tabelle è il modo in cui
 * l'orb finisce a comporre mentre l'etichetta dice che sta ascoltando.
 */
// L'etichetta del lavoro di scrittura dipende dalla categoria («Scrivo le
// fasi»): sta in src/lib/iaCategorie.js, e qui si legge al momento.
const ORB_ATTESA = {
  voce: { stato: 'listening', etichetta: () => 'Ascolto la registrazione' },
  testo: { stato: 'composing', etichetta: (ia) => ia.scrivo },
}

const mmssSecondi = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// `attuali`: l'allenamento già nel builder — blocchi, fasi o descrizione,
// secondo la `categoria` (src/lib/iaCategorie.js). Se c'è, il foglio chiede
// una MODIFICA invece di una generazione (12/10/2026): l'IA riceve
// l'allenamento e lo restituisce intero, cambiato dove il coach ha chiesto.
function AiGenerationModal({ onClose, onGenerate, categoria = 'Hyrox', attuali = [] }) {
  const ia = iaDellaCategoria(categoria)
  const inModifica = haGiaContenuto(attuali)
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onClose)

  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)

  const [isListening, setIsListening] = useState(false)
  const [interimResult, setInterimResult] = useState('')
  const [mediaStream, setMediaStream] = useState(null)
  const [livello, setLivello] = useState(0)
  const [secondi, setSecondi] = useState(0)
  // Se il microfono ha prodotto ALMENO una volta un suono. Non si azzera
  // durante la dettatura: serve a distinguere «ora sto zitto» da «non ha mai
  // funzionato», che a forma d'onda ferma sono la stessa immagine.
  const [haSentito, setHaSentito] = useState(false)
  const [attesaLunga, setAttesaLunga] = useState(false)
  // Da dove arriva l'attesa: dalla voce o dal testo scritto. Sono due lavori
  // diversi — nel primo Gemini deve prima ASCOLTARE — e dirlo storto è il modo
  // di far sembrare rotta un'attesa che sta andando bene.
  const [attesaDaVoce, setAttesaDaVoce] = useState(false)

  const recognitionRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const streamRef = useRef(null)
  const orologio = useRef(null)
  const orologioAttesa = useRef(null)
  // «Annulla» durante la generazione (16/11/2026). Il numero dice QUALE
  // richiesta è ancora voluta: una risposta che arriva dopo l'annullamento
  // porta un numero vecchio e si butta, anche se la rete non l'ha interrotta
  // (sul server Gemini finisce comunque il suo lavoro: si smette solo di
  // aspettarlo). Il controller chiude davvero la connessione dove si può.
  const richiestaIA = useRef(0)
  const interrompiIA = useRef(null)
  // Quale dei due registratori è in uso ADESSO. Non si può ridecidere allo stop
  // guardando `isNativePlatform`: dipende anche da MediaRecorder e dallo stream,
  // che a quel punto potrebbero non esserci più (stessa nota di VoiceRecorder).
  const conPluginNativo = useRef(false)
  // Il foglio si è chiuso mentre il microfono era acceso: `onstop` arriva dopo,
  // e non deve generare niente.
  const annullato = useRef(false)
  // Il testo al momento dello stop, non quello catturato all'avvio: `onstop`
  // nasce quando la registrazione parte, e lì il campo poteva essere vuoto.
  const testoRef = useRef('')
  useEffect(() => { testoRef.current = text })

  const isNative = Capacitor.isNativePlatform()

  // ── Il riconoscimento del browser, per quando si prova l'app dal PC ──────
  useEffect(() => {
    if (isNative) return
    const WebSpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!WebSpeechRecognition) return

    const recognition = new WebSpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'it-IT'

    recognition.onresult = (event) => {
      let finalTrans = ''
      let interimTrans = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) finalTrans += transcript + ' '
        else interimTrans += transcript
      }
      if (finalTrans) setText(prev => (prev + ' ' + finalTrans).trim())
      setInterimResult(interimTrans)
    }
    recognition.onerror = (event) => {
      console.error('Speech recognition error', event.error)
      setIsListening(false)
    }
    recognition.onend = () => {
      setIsListening(false)
      setInterimResult('')
    }
    recognitionRef.current = recognition
  }, [isNative])

  // ── L'attesa ────────────────────────────────────────────────────────────
  // Fermata la registrazione, Gemini deve prima ASCOLTARE e poi scrivere: sono
  // secondi in cui non succede niente a schermo. Prima il foglio tornava al
  // campo di testo — vuoto, perché sul nativo la trascrizione non c'è ancora —
  // e l'unico segnale era la CTA disabilitata al 40%: si leggeva come «non ha
  // funzionato», e il gesto naturale era premere di nuovo il microfono.
  const iniziaAttesa = useCallback((daVoce = false) => {
    setLoading(true)
    setAttesaDaVoce(daVoce)
    setAttesaLunga(false)
    clearTimeout(orologioAttesa.current)
    orologioAttesa.current = setTimeout(() => setAttesaLunga(true), MS_ATTESA_LUNGA)
  }, [])

  const fineAttesa = useCallback(() => {
    clearTimeout(orologioAttesa.current)
    setLoading(false)
    setAttesaLunga(false)
  }, [])

  /** Il livello del microfono, da `AudioVisualizer`. Stabile: entra in un ref. */
  const suLivello = useCallback((v) => {
    setLivello(v)
    if (v > SOGLIA_SEGNALE) setHaSentito(true)
  }, [])

  /** Spegne tutto quello che tiene aperto il microfono. */
  const spegniMicrofono = useCallback(() => {
    clearInterval(orologio.current)
    setLivello(0)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    setMediaStream(null)
  }, [])

  useEffect(() => () => {
    // Si sta chiudendo: qualunque cosa il microfono avesse in canna va buttata.
    annullato.current = true
    clearInterval(orologio.current)
    clearTimeout(orologioAttesa.current)
    richiestaIA.current++
    interrompiIA.current?.abort()
    try { recognitionRef.current?.stop() } catch { /* già ferma */ }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop() } catch { /* già ferma */ }
    }
    if (conPluginNativo.current) VoiceRecorder.stopRecording().catch(() => {})
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
  }, [])

  // ── La chiamata a Gemini, una sola per i due percorsi ────────────────────
  const chiamaIA = useCallback(async (body) => {
    iniziaAttesa(!!body.audioBase64)
    const questa = ++richiestaIA.current
    const controller = new AbortController()
    interrompiIA.current = controller
    const annullata = () => questa !== richiestaIA.current
    try {
      const { data, error } = await supabase.functions.invoke('ai-workout', {
        body: { ...body, categoria, ...(inModifica ? { attuali: ia.perIA(attuali) } : {}) },
        signal: controller.signal,
      })
      if (annullata()) return
      if (error) {
        let errorMsg = error.message
        if (error.context && typeof error.context.json === 'function') {
          // Se il corpo dell'errore non è JSON leggibile resta errorMsg = error.message,
          // che è già il messaggio giusto da mostrare: nessun altro rimedio possibile.
          try { const errBody = await error.context.json(); if (errBody && errBody.error) errorMsg = errBody.error } catch { /* si tiene error.message */ }
        }
        throw new Error(errorMsg)
      }
      if (data?.error) throw new Error(data.error)
      // 🔴 Una funzione pubblicata prima delle categorie non manda `categoria`
      // e scrive SEMPRE blocchi Hyrox: dentro una Corsa sarebbero spazzatura.
      // Per Hyrox va bene com'è; per le altre si dice che manca il deploy.
      if (categoria !== 'Hyrox' && data?.categoria !== categoria) {
        throw new Error('La generazione con IA per questa categoria non è ancora attiva sul server.')
      }
      // ⚠️ Si sostituisce SOLO se il server dice di aver fatto una modifica:
      // una funzione non ancora aggiornata ignora i blocchi attuali e
      // restituisce soltanto i nuovi, e sostituire vorrebbe dire cancellare
      // tutto il resto.
      // Il testo scritto va al builder: dice se la simulazione Hyrox ha già la categoria.
      onGenerate(data?.[ia.chiave] ?? (ia.chiave === 'testo' ? '' : []), data?.modifica === true, body.prompt ?? '')
      traccia('ia_generata', { categoria, esito: 'ok' })
      chiudi()
    } catch (e) {
      // Annullata dal coach: l'interruzione arriva come errore, ma non lo è.
      if (annullata()) return
      // ⚠️ Mai il messaggio grezzo: a quota finita era il JSON intero di
      // Google, e l'avviso usciva dalla finestra (src/lib/erroreIA.js).
      console.error('Errore generazione IA:', e?.message)
      traccia('ia_generata', { categoria, esito: 'errore' })
      mostraErrore(messaggioErroreIA(e?.message))
    } finally {
      // Dopo un annullamento l'attesa l'ha già chiusa `annullaGenerazione`,
      // e magari ne è partita un'altra: non va spenta quella.
      if (!annullata()) fineAttesa()
      if (interrompiIA.current === controller) interrompiIA.current = null
    }
  }, [onGenerate, chiudi, iniziaAttesa, fineAttesa, inModifica, attuali, categoria, ia])

  const inviaAudio = useCallback(async (blob, mimeType) => {
    try {
      const base64 = await new Promise((risolvi, rifiuta) => {
        const lettore = new FileReader()
        lettore.onerror = () => rifiuta(new Error('Audio illeggibile'))
        lettore.onload = () => risolvi(String(lettore.result).split(',')[1] || '')
        lettore.readAsDataURL(blob)
      })
      if (!base64) throw new Error('Registrazione vuota')
      await chiamaIA({ prompt: testoRef.current.trim(), audioBase64: base64, mimeType })
    } catch (e) {
      console.error('Errore elaborazione audio:', e)
      mostraErrore('Errore elaborazione audio: ' + e.message)
      fineAttesa()
    }
  }, [chiamaIA, fineAttesa])

  // ── Avvio ────────────────────────────────────────────────────────────────
  const avviaAscolto = async () => {
    if (isNative) {
      try {
        const perm = await VoiceRecorder.requestAudioRecordingPermission()
        if (!perm.value) {
          return mostraErrore('Devi concedere i permessi per il microfono nelle impostazioni di iOS.')
        }
      } catch (e) {
        // Il permesso vero lo richiede comunque getUserMedia qui sotto: se il
        // plugin non risponde non è una ragione per non provare.
        console.error('Errore permessi microfono:', e)
      }
    }

    // Il microfono si apre SEMPRE da qui: senza stream non c'è forma d'onda, e
    // senza forma d'onda non si distingue «ti sento» da «non ti sento».
    let stream = null
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      }
    } catch (err) {
      console.warn('Microfono non accessibile, nessuna forma d\'onda:', err)
    }

    const formato = stream ? formatoRegistrabile() : null

    if (isNative) {
      // 🔴 Su iOS si registra con MediaRecorder, non col plugin nativo: è la
      // stessa lezione delle note vocali (CLAUDE.md §4). Il plugin dichiarava
      // successo e restituiva un M4A di sola intestazione, perché WebView e
      // recorder nativo si contendono AVAudioSession.
      conPluginNativo.current = !(formato && stream)

      if (!conPluginNativo.current) {
        try {
          const recorder = new MediaRecorder(stream, { mimeType: formato })
          chunksRef.current = []
          recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
          recorder.onstop = () => {
            const tipo = (recorder.mimeType || formato).split(';')[0]
            const blob = new Blob(chunksRef.current, { type: tipo })
            // Prima il controllo, poi lo stato: se il foglio si è già chiuso,
            // `spegniMicrofono` scriverebbe su un componente smontato — e il
            // microfono l'ha già spento la pulizia dell'effetto.
            if (annullato.current) return
            spegniMicrofono()
            if (blob.size === 0) {
              // Un contenitore senza campioni: caricarlo vorrebbe dire far
              // aspettare il coach per una trascrizione di niente.
              console.error('Registrazione vuota:', tipo)
              return mostraErrore('La registrazione è risultata vuota: riprova.')
            }
            inviaAudio(blob, tipo)
          }
          recorder.start()
          recorderRef.current = recorder
        } catch (e) {
          console.error('Errore avvio MediaRecorder:', e)
          spegniMicrofono()
          return mostraErrore('Impossibile avviare la registrazione.')
        }
      } else {
        // Ripiego. ⚠️ Lo stream si CHIUDE prima: tenerlo aperto mentre parte il
        // plugin è esattamente la condizione che produce il file vuoto.
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null }
        try {
          await VoiceRecorder.startRecording()
        } catch (e) {
          console.error('Errore avvio registrazione nativa:', e)
          return mostraErrore("Errore nell'avvio della registrazione: " + e.message)
        }
      }
    } else {
      if (!recognitionRef.current) {
        if (stream) stream.getTracks().forEach(t => t.stop())
        return mostraErrore('Il riconoscimento vocale non è supportato su questo browser. Usa la dettatura della tastiera.')
      }
      try {
        recognitionRef.current.start()
      } catch (e) {
        console.error('Errore avvio riconoscimento vocale:', e)
      }
    }

    streamRef.current = stream
    setMediaStream(stream)
    setInterimResult('')
    setSecondi(0)
    setLivello(0)
    setHaSentito(false)
    setIsListening(true)
    // Il cronometro sta qui e non in un effetto su `isListening`: un effetto che
    // azzera lo stato al primo render è un giro di render in più per un numero
    // che si sa già (react-hooks/set-state-in-effect).
    clearInterval(orologio.current)
    orologio.current = setInterval(() => setSecondi(s => s + 1), 1000)
    // Il microfono che si accende è una PRESA, non un gradino: si detta spesso
    // col telefono lontano dagli occhi, e questo è l'unico modo di saperlo partito.
    vibraPresa()
  }

  // ── Stop ─────────────────────────────────────────────────────────────────
  const fermaAscolto = async () => {
    setIsListening(false)
    clearInterval(orologio.current)
    battito()

    if (!isNative) {
      // Sul web la dettatura ha già riempito il campo: si torna a scrivere, e
      // «Genera» resta un gesto separato.
      try { recognitionRef.current?.stop() } catch { /* già ferma */ }
      spegniMicrofono()
      return
    }

    if (!conPluginNativo.current) {
      // L'attesa parte SUBITO, non quando il blob è pronto: fra lo stop e
      // `onstop` c'è un vuoto in cui il foglio non direbbe niente.
      iniziaAttesa(true)
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop()
        } catch (e) {
          console.error('Errore stop MediaRecorder:', e)
          fineAttesa()
          spegniMicrofono()
          mostraErrore('Registrazione non salvata: riprova.')
        }
      } else {
        fineAttesa()
        spegniMicrofono()
      }
      return
    }

    spegniMicrofono()
    iniziaAttesa(true)
    try {
      const result = await VoiceRecorder.stopRecording()
      // ⚠️ Il plugin può tornare un file VUOTO dicendo che è andato tutto bene.
      if (result.value && result.value.msDuration === 0) {
        console.error('Registrazione nativa vuota:', result.value)
        fineAttesa()
        return mostraErrore('La registrazione è risultata vuota: riprova.')
      }
      if (result.value && result.value.recordDataBase64) {
        await chiamaIA({
          prompt: testoRef.current.trim(),
          audioBase64: result.value.recordDataBase64,
          mimeType: result.value.mimeType || 'audio/aac',
        })
      } else {
        fineAttesa()
      }
    } catch (e) {
      console.error('Errore stop nativo:', e)
      fineAttesa()
      mostraErrore('Errore elaborazione audio: ' + e.message)
    }
  }

  /** «Annulla»: si torna al foglio com'era, con il testo ancora dentro. */
  const annullaGenerazione = () => {
    richiestaIA.current++
    interrompiIA.current?.abort()
    interrompiIA.current = null
    fineAttesa()
  }

  const handleGenerate = () => {
    if (!text.trim() || loading) return
    chiamaIA({ prompt: text.trim() })
  }

  const parla = livello > SOGLIA_VOCE
  const orbAttesa = ORB_ATTESA[attesaDaVoce ? 'voce' : 'testo']

  return createPortal(
    // ⚠️ `touch-action: none` sta sul velo e non sul foglio: impedisce che il
    // dito, muovendosi sullo sfondo, faccia scorrere la pagina sotto.
    // ⚠️ Durante la generazione il velo NON chiude: chiudere qui butterebbe
    // via una registrazione già spedita, senza dire niente a nessuno.
    <div className={`fixed inset-0 z-[60] flex flex-col justify-end bg-black/85 touch-none ${classeVelo}`}
      style={stileVelo} onClick={loading ? undefined : chiudi}>
      {/* ⚠️ `classeFoglio` e `stileFoglio` sono saliti SUL FASCIO, non sono
          rimasti sul foglio: sono l'entrata e il trascinamento della maniglia,
          e lasciandoli sotto il fascio sarebbe rimasto fermo mentre il foglio
          scende sotto il dito — una cornice luminosa sospesa nel vuoto.
          ⚠️ `useBottomSheet` non tiene ref sul nodo, passa solo classe e stile:
          è la ragione per cui questo spostamento è sicuro. */}
      <BorderBeam size="pulse-outside" colorVariant="ocean" theme="dark" strength={1} staticColors
        className={classeFoglio} style={stileFoglio} onClick={(e) => e.stopPropagation()}>
      <div role="dialog" aria-label="Genera con IA"
        className="bg-[#141416] border-t border-ia/20 rounded-t-3xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]
                   flex flex-col max-h-[88dvh] overflow-y-auto overflow-x-hidden overscroll-y-contain
                   shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)]">

        <button type="button" aria-label={loading ? 'Generazione in corso' : 'Chiudi'}
          {...(loading ? {} : maniglia)} disabled={loading}
          className="w-full pt-3 pb-2.5 -mx-4 px-4 flex justify-center shrink-0 touch-none
                     cursor-grab active:cursor-grabbing disabled:cursor-default group">
          <span aria-hidden="true"
            className={`w-10 h-1 rounded-full transition-colors ${loading
              ? 'bg-white/10'
              : 'bg-white/20 group-hover:bg-white/35 group-active:bg-white/45'}`} />
        </button>

        {/* La testata è la stessa della card viola che ha aperto il foglio:
            chi tocca «Genera con IA» ritrova l'icona e la riga che ha letto. */}
        <div className="flex items-center gap-3 pb-4 shrink-0">
          <span aria-hidden="true"
            className="w-11 h-11 rounded-[14px] bg-ia text-white flex items-center justify-center shrink-0
                       shadow-[0_10px_20px_-8px_rgba(168,85,247,.6)]">
            <Wand2 size={21} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-extrabold tracking-[-.015em] text-white">Genera con IA</p>
            <p className="mt-[2px] text-[12.5px] font-medium text-[#c4a6e8]">
              {inModifica ? ia.foglio.modifica : ia.foglio.genera}
            </p>
          </div>
        </div>

        {loading ? (
          // ── L'attesa ────────────────────────────────────────────────────
          // 🔴 Prima qui non c'era NIENTE: fermata la registrazione il foglio
          // tornava al campo di testo, vuoto (sul nativo la trascrizione non
          // esiste ancora), e l'unico segnale era la CTA disabilitata al 40%.
          // Si leggeva come «non ha funzionato», e il gesto che ne seguiva era
          // premere di nuovo il microfono — cioè buttare la registrazione
          // appena spedita. La generazione occupa il foglio INTERO finché non
          // ha finito.
          <div className={`${CARD} px-4 py-7 flex flex-col items-center text-center gap-3.5 shrink-0`}>
            {/* 🔴 `theme` è PINNATO a `dark`, non lasciato su `auto`. Con `auto`
                la libreria cerca un `data-theme`/`.dark` sugli antenati — che
                qui non esiste, l'app è scura e basta — e ricade su
                `prefers-color-scheme` DEL TELEFONO: su un iPhone in modalità
                chiara disegnerebbe inchiostro scuro su #1e1e1e, cioè niente.
                ⚠️ `aria-hidden` perché il paragrafo qui sotto ha già
                `role="status"` e dice la stessa cosa. L'etichetta si passa lo
                stesso: senza, il canvas se ne mette una INGLESE di sua
                iniziativa («Composing…») sopra una riga italiana. */}
            <ThinkingOrb state={orbAttesa.stato} size={64} theme="dark"
              aria-hidden="true" aria-label={orbAttesa.etichetta(ia)} />
            <div>
              <p className="text-white text-[16px] font-extrabold tracking-[-.015em]" role="status">
                {attesaLunga ? 'Ci sta mettendo più del solito…' : inModifica ? 'Sto modificando l\'allenamento' : 'Sto scrivendo l\'allenamento'}
              </p>
              <p className="mt-1.5 text-[13px] text-muted leading-snug max-w-[16rem] mx-auto">
                {attesaLunga
                  ? 'Ancora un momento: se non arriva, il messaggio di errore te lo dice.'
                  : attesaDaVoce
                    ? `${ia.attesa.voce} Ci vogliono pochi secondi.`
                    : `${ia.attesa.testo} Ci vogliono pochi secondi.`}
              </p>
            </div>
            {/* Prima c'era «Non chiudere» e basta: una generazione partita
                con la richiesta sbagliata si poteva solo aspettare. */}
            <button type="button" onClick={annullaGenerazione}
              className={`${BOTTONE_QUIETO} mt-1 px-6`}>
              Annulla
            </button>
          </div>
        ) : isListening ? (
          // ── In ascolto ──────────────────────────────────────────────────
          <div className={`${CARD} px-4 py-4 flex flex-col gap-3.5 shrink-0`}>
            <div className="flex items-center gap-4">
              {/* L'alone segue il livello VERO del microfono: fermo, vuol dire
                  che il microfono non sta ricevendo niente. */}
              <div className="relative w-[72px] h-[72px] flex items-center justify-center shrink-0">
                <span aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-ia/25"
                  style={{ transform: `scale(${1 + Math.min(livello, 1) * 0.3})`, transition: 'transform 140ms ease-out' }} />
                <span aria-hidden="true"
                  className="relative w-14 h-14 rounded-full bg-ia flex items-center justify-center text-white
                             shadow-[0_10px_24px_-8px_rgba(168,85,247,.75)]">
                  <Mic size={24} />
                </span>
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className={`${LABEL} ${parla ? 'text-ia' : ''}`}>
                    {parla ? 'Ti sento' : 'Parla pure…'}
                  </span>
                  <span className="text-[12px] font-extrabold text-gray-300 ml-auto">
                    {mmssSecondi(secondi)}
                  </span>
                </div>

                <div className="h-11 flex items-center">
                  {mediaStream ? (
                    <AudioVisualizer stream={mediaStream} colore={IA} altezza={44} classe="w-full h-11"
                      onLivello={suLivello} />
                  ) : (
                    // ⚠️ Senza analizzatore NON si finge un livello: queste barre
                    // pulsano da sole e non dicono «ti sento», lo dice il
                    // cronometro qui sopra, che è l'unica cosa vera che resta.
                    <div className="flex items-end gap-[3px] h-full w-full" aria-hidden="true">
                      {[...Array(18)].map((_, i) => (
                        <span key={i} className="flex-1 bg-ia/45 rounded-full animate-pulse"
                          style={{ height: `${30 + (i % 5) * 16}%`, animationDelay: `${i * 70}ms` }} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 🔴 Una forma d'onda piatta si legge come «sto zitto io», mai come
                «il microfono non riceve»: senza questa riga si parlerebbe a un
                microfono spento fino a leggere il workout generato a caso. */}
            {!haSentito && secondi >= SECONDI_MUTO && (
              <p className="text-[13px] text-orange-400 leading-snug border-t border-white/[.07] pt-3">
                Non arriva nessun suono. Parla più vicino al microfono, o controlla che
                l'app abbia il permesso nelle impostazioni di iOS.
              </p>
            )}

            {interimResult && (
              <p className="text-white text-[14.5px] leading-snug border-t border-white/[.07] pt-3">{interimResult}</p>
            )}

            <button type="button" onClick={fermaAscolto}
              className="min-h-[52px] rounded-2xl bg-ia text-white text-[15.5px] font-black tracking-[-.01em]
                         flex items-center justify-center gap-2.5 transition hover:brightness-110 active:scale-[.99]
                         shadow-[0_14px_26px_-10px_rgba(168,85,247,.6)]">
              <Square size={17} fill="currentColor" aria-hidden="true" />
              {isNative ? 'Ho finito, genera' : 'Ferma la dettatura'}
            </button>
          </div>
        ) : (
          // ── A riposo ────────────────────────────────────────────────────
          <>
            <div className={`${CARD} p-3.5 flex flex-col gap-3 shrink-0`}>
              <textarea
                className="w-full bg-transparent text-white placeholder-gray-600 focus:outline-none resize-none
                           text-[15px] leading-relaxed min-h-[104px]"
                rows={4}
                placeholder={inModifica ? ia.esempio.modifica : ia.esempio.genera}
                value={text}
                onChange={e => setText(e.target.value)}
              />

              {/* Il microfono è il gesto principale di questa superficie, non
                  un'icona dentro l'angolo del campo: è la ragione per cui la
                  tastiera non si apre più da sola all'ingresso. */}
              <button type="button" onClick={avviaAscolto}
                className={`min-h-12 rounded-2xl ${VETRO} flex items-center justify-center gap-2.5 text-white
                            text-[14.5px] font-extrabold hover:border-ia/50 transition active:scale-[.995]`}>
                <Mic size={18} className="text-ia" aria-hidden="true" />
                {isNative ? 'Detta l\'allenamento' : 'Detta con la voce'}
              </button>
            </div>

            <p className="text-[12px] text-muted leading-snug px-1 pt-3 shrink-0">
              {inModifica ? ia.nota.modifica : ia.nota.genera}
            </p>
          </>
        )}

        {/* La CTA sparisce durante la generazione: il foglio dice già cosa sta
            succedendo, e un bottone spento accanto a un'attesa è il modo in cui
            l'attesa sembra un errore. */}
        {!loading && (
          <div className="pt-3.5 shrink-0">
            <button type="button" onClick={handleGenerate} disabled={!text.trim() || isListening}
              className="w-full min-h-[52px] rounded-2xl bg-ia text-white text-[16.5px] font-black tracking-[-.01em]
                         flex items-center justify-center gap-2.5 transition hover:brightness-110 active:scale-[.99]
                         disabled:opacity-40 shadow-[0_14px_26px_-10px_rgba(168,85,247,.5)]">
              {inModifica ? 'Modifica workout' : 'Genera workout'} <ArrowRight size={19} aria-hidden="true" />
            </button>
          </div>
        )}
        <SfumaturaSotto fondo="#141416" className="-mx-4" />
      </div>
      </BorderBeam>
    </div>,
    document.body
  )
}

// ─── EXERCISE PICKER MODAL ────────────────────────────────────
/**
 * «A ogni giro»: di quanto sale l'esercizio quando il giro ricomincia
 * (src/lib/incremento.js).
 * Tre scorciatoie per i passi più usati, e − / + per tutti gli altri — anche
 * sotto lo zero, per le scale che scendono (21-15-9).
 */
const PASSI_METRI = [50, 100, 200]
const PASSI_REPS = [5, 10, 20]
const PASSI_CALORIE = [2, 5, 10]

/**
 * Il numero dell'aumento, da scrivere a mano (richiesta del committente):
 * i passi rapidi e − / + non bastano per un «+35» o un «+150 m». Si scrive
 * il numero senza unità; il segno «+» è facoltativo, «-» lo fa scendere.
 * Mentre si scrive il testo è libero (un «-» da solo è legittimo); fuori dal
 * campo segue il valore, così i bottoni lo aggiornano.
 */
const testoAumentoCampo = (n) => (n > 0 ? `+${n}` : n < 0 ? `-${Math.abs(n)}` : '')

function CampoAumento({ valore, onChange, unita }) {
  const [testo, setTesto] = useState(() => testoAumentoCampo(valore))
  const [scrivendo, setScrivendo] = useState(false)
  const mostrato = scrivendo ? testo : testoAumentoCampo(valore)
  return (
    <label className="flex-1 min-w-0 flex items-baseline justify-center gap-1 cursor-text">
      <input
        type="text" inputMode="numeric" enterKeyHint="done" aria-label="Aumento a ogni giro"
        value={mostrato} placeholder="Uguale"
        onFocus={() => { setTesto(testoAumentoCampo(valore)); setScrivendo(true) }}
        onBlur={() => setScrivendo(false)}
        onKeyDown={chiudiTastieraSuInvio}
        onChange={(e) => {
          const t = e.target.value.replace(/\s/g, '').replace('−', '-')
          if (!/^[+-]?\d{0,5}$/.test(t)) return
          setTesto(t)
          const n = parseInt(t, 10)
          onChange(Number.isFinite(n) ? n : 0)
        }}
        className={`w-[7ch] bg-transparent text-center text-[20px] font-extrabold tabular-nums outline-none rounded-lg
                    border-b border-dashed border-white/25 focus:border-brand placeholder:text-muted ${valore ? 'text-brand' : 'text-white'}`}
      />
      {unita && valore !== 0 && <span className="text-[15px] font-extrabold text-brand">{unita}</span>}
    </label>
  )
}

function CardAumento({ campo, valore, onChange, quantita }) {
  if (!campo) {
    return (
      <div className={`${CARD} px-4 py-[15px] flex flex-col gap-1.5`}>
        <span className={LABEL}>A ogni giro</span>
        <p className="text-[12.5px] text-muted leading-snug">
          Resta uguale a ogni giro. Per farlo salire scrivi un numero di metri, calorie o ripetizioni (non «Max»).
        </p>
      </div>
    )
  }
  // Metri e calorie stanno tutti e due in `meters`: l'unità dice quale.
  const unita = unitaIncremento(quantita)
  const metri = unita === 'm'
  const passo = metri ? 10 : 1
  const anteprima = [1, 2, 3].map(g => esercizioAlGiro({ ...quantita, aumento: String(valore) }, g)[campo])
  return (
    <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
      <div className="flex items-center justify-between gap-3">
        <span className={LABEL}>A ogni giro</span>
        <span className="text-[12.5px] font-bold text-muted tabular-nums truncate">{anteprima.join(' → ')} …</span>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Aumento più piccolo" onClick={() => { battito(); onChange(valore - passo) }}
          className="w-11 h-11 shrink-0 rounded-xl border bg-white/[.055] border-white/10 text-white flex items-center justify-center active:scale-95">
          <Minus size={18} />
        </button>
        <CampoAumento valore={valore} onChange={onChange} unita={unita} />
        <button type="button" aria-label="Aumento più grande" onClick={() => { battito(); onChange(valore + passo) }}
          className="w-11 h-11 shrink-0 rounded-xl border bg-white/[.055] border-white/10 text-white flex items-center justify-center active:scale-95">
          <Plus size={18} />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Aumenti rapidi">
        {[0, ...(metri ? PASSI_METRI : unita === 'cal' ? PASSI_CALORIE : PASSI_REPS)].map(n => {
          const attivo = valore === n
          return (
            <button key={n} type="button" aria-pressed={attivo}
              onClick={() => { if (!attivo) vibraScelta(); onChange(n) }}
              className={`min-h-11 rounded-xl border text-[13px] font-extrabold tabular-nums transition active:scale-95 ${
                attivo ? 'bg-brand/15 border-brand/45 text-brand' : 'bg-white/[.055] border-white/10 text-[#c9ccd4] hover:border-white/20'
              }`}>
              {n ? `+${n}${unita === 'cal' ? ' cal' : unita}` : 'Uguale'}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * «Di quanto sale?» aperto dalla riga dell'esercizio, senza passare dal
 * foglio intero: con l'incremento acceso è la domanda che si fa a ogni
 * esercizio, e dentro il foglio stava sotto il righello, fuori vista.
 */
function FoglioAumento({ ex, onSalva, onClose }) {
  const [valore, setValore] = useState(() => aumentoDi(ex))
  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Aumento di ${ex.name}`}
        className={`${CARTA_MODALE} text-left`} onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <h2 className={`${TITOLO_MODALE} flex-1 min-w-0 truncate`}>{ex.name}</h2>
          <button type="button" aria-label="Chiudi" onClick={onClose}
            className="w-11 h-11 -mr-2 flex items-center justify-center text-muted hover:text-white shrink-0">
            <X size={20} />
          </button>
        </div>
        <CardAumento campo={campoIncremento(ex)} valore={valore} onChange={setValore} quantita={ex} />
        <div className="flex gap-3 mt-1">
          <button type="button" onClick={onClose} className={BOTTONE_QUIETO}>Annulla</button>
          <button type="button" onClick={() => { vibraScelta(); onSalva(valore ? String(valore) : ''); onClose() }}
            className={BOTTONE_BRAND} disabled={!campoIncremento(ex)}>
            Fatto
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// Le pillole sopra la lista: tutto (si apre lì), le stazioni, le famiglie.
const SCHEDE_ESERCIZI = [
  { id: 'tutti', nome: 'Tutti' },
  { id: 'stazioni', nome: 'Stazioni Hyrox' },
  ...FAMIGLIE_HYROX,
]

/**
 * Un esercizio della lista: una carta staccata dalle altre, con il «+» a
 * destra. Le righe piatte di prima non sembravano toccabili e si fondevano
 * fra loro (design B, scelto dal committente il 30/10/2026). A sinistra il
 * numero di gara per le stazioni, per il resto un'icona di come si misura.
 */
function CartaEsercizio({ nome, onClick }) {
  const stazione = STAZIONI_HYROX.indexOf(nome) + 1
  const misura = misuraEsercizio(nome)
  const Icona = misura === 'tempo' ? Timer : misura.startsWith('metri') ? Route : Dumbbell
  return (
    <button type="button" aria-label={`Scegli ${nome}`} onClick={onClick}
      className={`group w-full min-h-16 pl-3 pr-2.5 py-2.5 ${CARTA_RIGA} flex items-center gap-3 text-left
                  hover:border-brand/40 active:scale-[.98] transition`}>
      {stazione ? (
        <span aria-hidden="true"
          className="shrink-0 w-[42px] h-[42px] rounded-[13px] bg-brand/[.12] border border-brand/30 text-brand text-[16px] font-black flex items-center justify-center tabular-nums">
          {stazione}
        </span>
      ) : (
        <span aria-hidden="true"
          className="shrink-0 w-[42px] h-[42px] rounded-[13px] bg-white/[.05] border border-white/[.08] text-[#c9ccd4] flex items-center justify-center">
          <Icona size={19} />
        </span>
      )}
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-extrabold tracking-[-.01em] text-white truncate">{nome}</span>
        <span className="block mt-[1px] text-[12px] font-semibold text-muted">{misura}</span>
      </span>
      <span aria-hidden="true"
        className={`shrink-0 w-9 h-9 rounded-full ${VETRO} flex items-center justify-center text-white
                    group-hover:bg-brand group-hover:border-brand group-hover:text-black transition`}>
        <Plus size={17} strokeWidth={2.6} />
      </span>
    </button>
  )
}

// Esc chiude, sul desktop, il pannello in primo piano e solo quello: un
// pannello aperto sopra un altro (il «Nel tempo che resta» dentro un esercizio)
// non deve chiudere anche quello sotto. La pila tiene l'ordine di apertura.
const pilaEsc = []
function useChiudiConEsc(onClose) {
  const chiudi = useRef(onClose)
  useEffect(() => { chiudi.current = onClose })
  useEffect(() => {
    const io = {}
    pilaEsc.push(io)
    const tasto = (e) => {
      if (e.key !== 'Escape' || pilaEsc[pilaEsc.length - 1] !== io) return
      e.preventDefault()
      chiudi.current?.()
    }
    window.addEventListener('keydown', tasto)
    return () => {
      window.removeEventListener('keydown', tasto)
      pilaEsc.splice(pilaEsc.indexOf(io), 1)
    }
  }, [])
}

function ExercisePicker({ onAdd, onClose, workoutType, initialExercise, intervalloBlocco, conAumento = false, perPoi = false }) {
  useFoglioSullaTastiera()
  useChiudiConEsc(onClose)
  const [search, setSearch] = useState(initialExercise?.name || '')
  const [selected, setSelected] = useState(initialExercise?.name || null)
  const [hybridMode, setHybridMode] = useState(initialExercise?.meters && initialExercise.meters !== '-' ? 'distance' : 'reps')
  const [runPaceMode, setRunPaceMode] = useState(initialExercise?.speed && initialExercise.speed !== '-' ? 'speed' : 'pace')
  // In un ON/OFF si lavora per tutto il tempo «on»: ripetizioni e distanza
  // partono da Max (richiesta del committente, 28/10/2026). Il peso e il passo no.
  // Anche il secondo esercizio «nel tempo che resta» parte da Max (src/lib/tempoCheResta.js).
  const inizioOnOff = workoutType === 'ON/OFF' || perPoi ? 'Max' : '-'
  const [meters, setMeters] = useState(initialExercise?.meters || inizioOnOff)
  // Un ergometro si misura in metri O in calorie (14/12/2026): le calorie
  // stanno nello stesso campo, «20 cal» (src/lib/scaleMisura.js).
  const [modoErgo, setModoErgo] = useState(calorieDi(initialExercise?.meters) !== null ? 'calorie' : 'metri')
  const [ergoPace, setErgoPace] = useState(initialExercise?.ergoPace || '-')
  const [speed, setSpeed] = useState(initialExercise?.speed || '-')
  const [reps, setReps] = useState(initialExercise?.reps || inizioOnOff)
    const [exTime, setExTime] = useState(initialExercise?.exTime || '-')

  const [kg, setKg] = useState(initialExercise?.kg ? `${initialExercise.kg} kg` : '-')
  // L'altezza della box (Burpees Box Jump): salvata nuda in `box`, tenuta qui con l'unità.
  const [box, setBox] = useState(initialExercise?.box ? `${initialExercise.box} cm` : '-')
  const [intensity, setIntensity] = useState(initialExercise?.intensity || '5')
  const [notes, setNotes] = useState(initialExercise?.notes || '')
  // Solo in un EMOM: quanti intervalli di fila dura questo esercizio. Una
  // stazione continua («minuti 2 e 3: 500 m di vogatore») non è lo stesso
  // esercizio ripetuto due volte — src/lib/stazioniEmom.js.
  const [intervalli, setIntervalli] = useState(() => intervalliDi(initialExercise))
  const secondiIntervallo = parseDuration(intervalloBlocco || '1:00') || 60
  // Solo con l'incremento acceso (src/lib/incremento.js): di quanto sale
  // l'esercizio a ogni giro. 0 = resta uguale (lo sled, un peso fisso).
  const [aumento, setAumento] = useState(() => aumentoDi(initialExercise))
  // Solo in EMOM e ON/OFF: il secondo esercizio, quello «nel tempo che resta»
  // («20 Burpees + Max Wall Balls»). Si sceglie con un secondo foglio uguale.
  const conPoi = !perPoi && TIPI_CON_POI.includes(workoutType)
  const [poi, setPoi] = useState(() => poiDi(initialExercise, workoutType))
  const [pickerPoi, setPickerPoi] = useState(false)

  // Quale scheda del foglio misure è aperta. Se non c'è più (l'esercizio ibrido
  // è passato da ripetizioni a distanza) si torna alla prima.
  const [attiva, setAttiva] = useState(null)
  // Che tipo di passo si sta scrivendo. Si legge dal valore quando c'è; finché
  // il valore è "-" ricorda la pillola toccata — senza, scegliere «Cadenza» su
  // un passo vuoto non cambierebbe niente a schermo.
  const [modoPasso, setModoPasso] = useState(() => modoDelPasso(initialExercise))

  // ── «Ultima volta» ────────────────────────────────────────────────────────
  // I valori dell'ultima volta che questo esercizio è stato programmato. È il
  // dato che il coach andava a cercare in un'altra scheda prima di scegliere un
  // peso — e la ragione per cui una rotella da 300 opzioni sembrava necessaria:
  // senza un riferimento, ogni numero è cieco.
  //
  // Una lettura sola al montaggio, sugli ultimi workout per data: lo schema è
  // congelato (CLAUDE.md regola 0-bis), quindi niente colonna e niente indice —
  // la scansione del jsonb si fa qui, su un numero di righe deliberatamente
  // piccolo. Se fallisce non succede niente: la riga semplicemente non compare.
  const [ultimi, setUltimi] = useState({})
  const [frequenti, setFrequenti] = useState({})
  useEffect(() => {
    let vivo = true
    const carica = async () => {
      try {
        const { data, error } = await supabase
          .from('workouts')
          .select('date, sections')
          .order('date', { ascending: false })
          .limit(STORICO_WORKOUT)
        if (!vivo || error || !Array.isArray(data)) return
        const mappa = {}
        const conteggi = {}
        for (const w of data) {
          for (const b of (w?.sections?.blocks || [])) {
            for (const ex of (b?.exercises || [])) {
              if (!ex?.name) continue
              if (!mappa[ex.name]) mappa[ex.name] = ex
              // Quante volte ogni valore è stato programmato: le scorciatoie
              // sotto il righello sono i valori che il coach USA per quel
              // movimento, non una lista uguale per tutti — i 6, 9 e 14 kg
              // della Wall Ball proposti anche sullo Squat erano il difetto.
              const c = (conteggi[ex.name] ||= {})
              for (const campoEx of CAMPI_RAPIDI) {
                const v = valoreRapido(campoEx, ex[campoEx])
                if (!v) continue
                const perCampo = (c[campoEx] ||= {})
                perCampo[v] = (perCampo[v] || 0) + 1
              }
            }
          }
        }
        setUltimi(mappa)
        setFrequenti(conteggi)
      } catch (e) {
        // Un catch muto qui ha già prodotto due guasti invisibili in questo
        // progetto (CLAUDE.md §9-quater): la riga è facoltativa, il log no.
        console.warn('Storico esercizi non disponibile:', e)
      }
    }
    carica()
    return () => { vivo = false }
  }, [])

  const ultimaVolta = selected ? ultimi[selected] : null
  const testoUltimaVolta = dettaglioEsercizio(ultimaVolta)
  const riusaUltimaVolta = () => {
    if (!ultimaVolta) return
    if (ultimaVolta.reps) setReps(ultimaVolta.reps)
    if (ultimaVolta.meters) setMeters(ultimaVolta.meters)
    if (ultimaVolta.exTime) setExTime(ultimaVolta.exTime)
    if (ultimaVolta.ergoPace) setErgoPace(ultimaVolta.ergoPace)
    if (ultimaVolta.speed) setSpeed(ultimaVolta.speed)
    setKg(ultimaVolta.kg ? `${ultimaVolta.kg} kg` : '-')
    if (ultimaVolta.box) setBox(`${ultimaVolta.box} cm`)
    if (ultimaVolta.intensity) setIntensity(ultimaVolta.intensity)
    // I modi seguono i valori, o il foglio mostrerebbe la scheda sbagliata:
    // un ibrido riusato «a distanza» resterebbe sulle ripetizioni vuote.
    if (ultimaVolta.meters && ultimaVolta.meters !== '-') setHybridMode('distance')
    if (ultimaVolta.meters) setModoErgo(calorieDi(ultimaVolta.meters) !== null ? 'calorie' : 'metri')
    else if (ultimaVolta.reps && ultimaVolta.reps !== '-') setHybridMode('reps')
    setRunPaceMode(ultimaVolta.speed && ultimaVolta.speed !== '-' ? 'speed' : 'pace')
    setModoPasso(modoDelPasso(ultimaVolta))
  }

  /** Le scorciatoie di un campo: i valori più usati per questo esercizio, o un ripiego. */
  const rapidiDi = (campoEx, ripiego = []) => {
    const standard = standardDi(selected, campoEx)
    if (standard) return standard
    const conteggio = frequenti[selected]?.[campoEx]
    if (!conteggio) return ripiego
    return Object.entries(conteggio)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 4)
      .map(([v]) => v)
      .sort((x, y) => (grandezza(x) ?? 0) - (grandezza(y) ?? 0))
  }

  // ── Le schede del foglio misure, una per campo ──────────────────────────
  // Ogni funzione descrive UNA scheda: quale scala, quali scorciatoie, quali
  // pillole. Quali schede ha un esercizio lo decide `misure` più sotto, con
  // le stesse regole del builder di prima (ergometro, slitta, ibrido…).
  const pillolaMax = (valore, set) =>
    ({ id: 'max', titolo: 'Max', attiva: valore === 'Max', onClick: () => set(valore === 'Max' ? '-' : 'Max') })

  // Un esercizio ibrido (Burpees Broad Jumps, affondi…) si misura a
  // ripetizioni O a distanza: due pillole sopra il numero, al posto del
  // segmento con le emoji. Cambiare modo svuota l'altro campo, come prima.
  const modiIbrido = () => isHybrid(selected) ? [
    { id: 'reps', titolo: 'Ripetizioni', attiva: hybridMode === 'reps', onClick: () => { setHybridMode('reps'); setMeters('-') } },
    { id: 'distanza', titolo: 'Distanza', attiva: hybridMode === 'distance', onClick: () => { setHybridMode('distance'); setReps('-') } },
  ] : []

  // Un ergometro: «Metri» o «Calorie» sopra il numero. Cambiare modo svuota
  // il valore, come per l'ibrido: 500 metri non sono 500 calorie.
  const modiErgo = () => [
    { id: 'metri', titolo: 'Metri', attiva: modoErgo === 'metri', onClick: () => { if (modoErgo !== 'metri') { setModoErgo('metri'); setMeters('-') } } },
    { id: 'calorie', titolo: 'Calorie', attiva: modoErgo === 'calorie', onClick: () => { if (modoErgo !== 'calorie') { setModoErgo('calorie'); setMeters('-') } } },
  ]
  // Lo storico e gli standard mescolano metri e calorie: si tengono solo
  // quelli del modo scelto, e se non ne resta nessuno, le scorciatoie fisse.
  const rapidiErgo = (calorie) => {
    const tenuti = rapidiDi('meters').filter(v => (calorieDi(v) !== null) === calorie)
    return tenuti.length ? tenuti : (calorie ? RAPIDI_CALORIE : RAPIDI_METRI)
  }
  const vistaErgo = () => modoErgo === 'calorie'
    ? {
        chiave: 'meters', etichetta: 'Calorie', scala: 'calorie', valore: meters, onChange: setMeters,
        rapidi: rapidiErgo(true),
        pillole: [...modiErgo(), pillolaMax(meters, setMeters)],
      }
    : {
        ...vistaMetri(RAPIDI_METRI),
        rapidi: rapidiErgo(false),
        pillole: [...modiErgo(), pillolaMax(meters, setMeters)],
      }

  const vistaRipetizioni = () => ({
    chiave: 'reps', etichetta: 'Ripetizioni', scala: 'ripetizioni', valore: reps, onChange: setReps,
    rapidi: rapidiDi('reps', RAPIDI_REPS), pillole: [...modiIbrido(), pillolaMax(reps, setReps)],
  })

  const vistaMetri = (ripiego) => ({
    chiave: 'meters', etichetta: 'Distanza', scala: 'metri', valore: meters, onChange: setMeters,
    rapidi: rapidiDi('meters', ripiego), pillole: [...modiIbrido(), pillolaMax(meters, setMeters)],
  })

  const vistaPeso = () => {
    const doppio = /^2x/i.test(kg)
    const senza = senzaPeso(kg)
    const numero = parseFloat(String(kg).replace(/^2x/i, ''))
    return {
      chiave: 'kg', etichetta: 'Peso', valore: senza ? '-' : kg, onChange: setKg,
      scala: doppio ? 'pesoDoppio' : 'peso',
      rapidi: rapidiDi('kg').filter(v => /^2x/i.test(v) === doppio),
      // «Due pesi» è il «2x24 kg» di prima: due manubri o due kettlebell
      // uguali. Passando da uno a due si tiene il numero, quando ha senso.
      pillole: [
        { id: 'uno', titolo: 'Un peso', attiva: !senza && !doppio,
          onClick: () => setKg(doppio && Number.isFinite(numero) ? `${numero} kg` : SCALE.peso.partenza) },
        { id: 'due', titolo: 'Due pesi', attiva: doppio,
          onClick: () => setKg(!senza && Number.isInteger(numero) && numero <= 50 ? `2x${numero} kg` : SCALE.pesoDoppio.partenza) },
        { id: 'senza', titolo: 'Senza peso', attiva: senza, onClick: () => setKg('-') },
      ],
    }
  }

  // L'altezza della box: le tre standard (50, 60, 75) come scorciatoie, e il
  // righello per le altre.
  const vistaBox = () => ({
    chiave: 'box', etichetta: 'Altezza box', scala: 'altezzaBox', valore: box, onChange: setBox,
    rapidi: ALTEZZE_BOX,
  })

  const vistaDurata = () => ({
    chiave: 'exTime', etichetta: 'Durata', scala: 'tempo', valore: exTime, onChange: setExTime,
    rapidi: rapidiDi('exTime', RAPIDI_DURATA),
  })

  // Il Rest tiene la sua durata in `meters` (vedi la nota su `durataEsercizio`
  // in src/lib/stimaWorkout.js): la scheda si chiama Durata ma scrive lì.
  const vistaRecupero = () => ({
    chiave: 'meters', etichetta: 'Durata', scala: 'recupero', valore: meters, onChange: setMeters,
    rapidi: rapidiDi('meters', RAPIDI_REST),
  })

  /** Le pillole dei modi del passo. Cambiare modo svuota il valore: un «Z3» non è un ritmo. */
  const pillolaModo = (id, titolo, svuota) => ({
    id, titolo, attiva: modoPasso === id,
    onClick: () => { if (modoPasso !== id) { setModoPasso(id); svuota() } },
  })
  const pillolaTogli = (valore, set) => (valore && valore !== '-')
    ? [{ id: 'togli', titolo: 'Nessuno', attiva: false, onClick: () => set('-') }] : []

  const vistaPassoErgo = () => {
    const base = {
      chiave: 'ergoPace', etichetta: 'Passo', valore: ergoPace, onChange: setErgoPace,
      pillole: [
        pillolaModo('ritmo', 'Ritmo', () => setErgoPace('-')),
        pillolaModo('cadenza', 'Cadenza', () => setErgoPace('-')),
        pillolaModo('sensazione', 'Sensazione', () => setErgoPace('-')),
        ...pillolaTogli(ergoPace, setErgoPace),
      ],
    }
    if (modoPasso === 'cadenza') return { ...base, scala: 'cadenza', rapidi: rapidiDi('ergoPace').filter(v => /RPM$/.test(v)) }
    if (modoPasso === 'sensazione') return { ...base, scelte: SENSAZIONI_ERGO }
    return { ...base, scala: 'passoErgo', rapidi: rapidiDi('ergoPace').filter(v => v.includes('/500m')) }
  }

  // La corsa dentro un workout Hyrox: ritmo, zona o velocità. La velocità
  // scrive in `speed` e non in `ergoPace` — è il «Passo | Velocità» di prima.
  const vistaPassoCorsa = () => {
    const aPasso = () => { setRunPaceMode('pace'); setSpeed('-'); setErgoPace('-') }
    const pillole = [
      pillolaModo('ritmo', 'Ritmo', aPasso),
      pillolaModo('zona', 'Zona', aPasso),
      pillolaModo('velocita', 'Velocità', () => { setRunPaceMode('speed'); setErgoPace('-') }),
    ]
    if (modoPasso === 'velocita') {
      return { chiave: 'speed', etichetta: 'Velocità', scala: 'velocita', valore: speed, onChange: setSpeed,
        rapidi: rapidiDi('speed'), pillole: [...pillole, ...pillolaTogli(speed, setSpeed)] }
    }
    const base = { chiave: 'ergoPace', etichetta: 'Passo', valore: ergoPace, onChange: setErgoPace,
      pillole: [...pillole, ...pillolaTogli(ergoPace, setErgoPace)] }
    if (modoPasso === 'zona') return { ...base, scelte: SENSAZIONI_CORSA }
    return { ...base, scala: 'passoCorsa', rapidi: rapidiDi('ergoPace').filter(v => v.includes('/km')) }
  }

  // Le stesse regole del builder di prima, ramo per ramo: cambia il gesto,
  // non quali campi ha un esercizio né dove finiscono.
  const misure = !selected ? [] : workoutType === 'Interval'
    ? [vistaDurata(), isErgo(selected) ? vistaPassoErgo() : selected === 'Run' ? vistaPassoCorsa() : vistaPeso()]
    : isErgo(selected) ? [vistaErgo(), vistaPassoErgo()]
    : selected === 'Run' ? [vistaMetri(RAPIDI_METRI), vistaPassoCorsa()]
    : selected === 'Rest' ? [vistaRecupero()]
    : isTimed(selected) ? [vistaDurata()]
    : conBox(selected) ? [vistaRipetizioni(), vistaBox()]
    : isHybrid(selected) ? [hybridMode === 'distance' ? vistaMetri(RAPIDI_METRI_CORTI) : vistaRipetizioni(), vistaPeso()]
    : (isSled(selected) || isCarry(selected)) ? [vistaMetri(RAPIDI_METRI_CORTI), vistaPeso()]
    : isDistance(selected) ? [vistaMetri(RAPIDI_METRI), vistaPeso()]
    : [vistaRipetizioni(), vistaPeso()]
  const schedaAttiva = misure.some(m => m.chiave === attiva) ? attiva : misure[0]?.chiave

  // Rifiltrare 120 esercizi a ogni carattere non è il costo vero, ma renderizzarli
  // sì: la lista non aveva alcun limite, quindi ogni tasto premuto ridisegnava
  // fino a 120 bottoni. Il memo evita il ricalcolo, il limite evita il disegno.
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return HYROX_EXERCISES.filter(ex => ex.toLowerCase().includes(q))
  }, [search])

  // Si apre su «Tutti», e le pillole restringono a una famiglia (richiesta del
  // committente, 30/10/2026). In «Tutti» le otto stazioni stanno in cima, in
  // ordine di gara, e il resto sotto in ordine alfabetico senza ripeterle.
  // Cercando, la lista torna una sola: chi scrive sa già cosa vuole.
  // Dal 25/11/2026 in cima c'è anche il Run, subito dopo Wall Balls, e un
  // esercizio già nel blocco NON sparisce più dalla lista: lo stesso movimento
  // si mette quante volte si vuole (richieste del committente).
  const [scheda, setScheda] = useState('tutti')
  const corpoRef = useRef(null)
  const listaScheda = scheda === 'stazioni' ? STAZIONI_HYROX
    : scheda === 'tutti' ? [...IN_CIMA_HYROX, ...HYROX_EXERCISES.filter(ex => !IN_CIMA_HYROX.includes(ex))]
    : (FAMIGLIE_HYROX.find(f => f.id === scheda)?.voci || [])
  const LIMITE_LISTA = 40
  // Nel secondo foglio niente Rest: il tempo che resta è già riposo (src/lib/tempoCheResta.js).
  const visibili = (search ? filtered.slice(0, LIMITE_LISTA) : listaScheda).filter(ex => !perPoi || ex !== 'Rest')
  const nascosti = search ? filtered.length - visibili.length : 0
  const scegliScheda = (id, bottone) => {
    vibraScelta()
    setScheda(id)
    if (corpoRef.current) corpoRef.current.scrollTop = 0
    bottone?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
  }
  const isCustom = search && !HYROX_EXERCISES.find(e => e.toLowerCase() === search.toLowerCase())

  // Il Rest apre già su un minuto: è il recupero che si programma quasi sempre,
  // e un righello vuoto costringeva ad andare avanti e indietro per «posarlo».
  // Solo se la durata non è già un tempo (un Rest riaperto tiene il suo, e i
  // «500m» di un esercizio scelto prima non sono una durata).
  // ⚠️ Lista e scheda dell'esercizio stanno nello STESSO contenitore che
  // scorre: scelto un esercizio a metà lista, la scheda si apriva scesa
  // all'altezza della lista (segnalato il 05/12/2026). Si torna in cima,
  // in tutti e due i versi.
  const inCima = () => { if (corpoRef.current) corpoRef.current.scrollTop = 0 }
  const handleSelect = (name) => {
    setSelected(name)
    inCima()
    setAttiva(null)
    if (name === 'Rest' && !/^\d+:\d{2}$/.test(meters)) setMeters('1:00')
    if (isTimed(name) && !/^\d+:\d{2}$/.test(exTime)) setExTime('0:30')
  }

  // «Cambia esercizio»: torna alla lista tenendo i numeri già scritti. Serve
  // soprattutto dopo «Genera con IA», quando il movimento è sbagliato ma il
  // resto no — prima bisognava eliminarlo, rifarlo e trascinarlo al suo posto.
  // La ricerca si svuota: aperta su un esercizio esistente conteneva il suo
  // nome, e la lista mostrava solo quello.
  const tornaAllaLista = () => { setSelected(null); inCima(); if (initialExercise) setSearch('') }

  // Quale numero conta per l'esercizio scelto: le stesse regole della conferma
  // (src/lib/esercizi.js, le usa anche «Duplica settimana con IA»).
  const quantita = () => campiPerEsercizio(selected, { meters, reps, modoIbrido: hybridMode })
  const campoAumento = selected && conAumento && selected !== 'Rest' ? campoIncremento(quantita()) : null

  const handleConfirm = () => {
    if (!selected) return
    const { meters: finalMeters, reps: finalReps } = quantita()

    onAdd({
      id: initialExercise ? initialExercise.id : Math.random(),
      name: selected,
      meters: workoutType === 'Interval' ? '' : finalMeters,
      reps: workoutType === 'Interval' ? '' : finalReps,
      exTime: workoutType === 'Interval' || isTimed(selected) ? exTime : undefined,
      ergoPace: isErgo(selected) || (selected === 'Run' && runPaceMode === 'pace') ? ergoPace : undefined,
      speed: selected === 'Run' && runPaceMode === 'speed' ? speed : undefined,
      kg: kg === 'Nessun peso' || kg === '-' || isErgo(selected) || isTimed(selected) || selected === 'Run' || selected === 'Rest' ? '' : kg.replace(' kg', ''),
      box: conBox(selected) && box !== '-' ? box.replace(' cm', '') : undefined,
      intensity: selected === 'Rest' ? undefined : intensity,
      intervals: workoutType === 'EMOM' && intervalli > 1 ? String(intervalli) : undefined,
      poi: conPoi && poi && selected !== 'Rest' ? poi : undefined,
      // Con l'incremento spento l'aumento non si mostra ma si tiene, per
      // quando lo si riaccende (src/lib/incremento.js, `disattivaIncremento`).
      ...(conAumento
        ? { aumento: campoAumento && aumento ? String(aumento) : '' }
        : (initialExercise?.aumento ? { aumento: initialExercise.aumento } : {})),
      notes
    })
    onClose()
  }

  // Sheet a schermo intero anziché card centrata: la lista mostrava tre esercizi
  // su centotrenta, e con la tastiera aperta il bottone di conferma finiva fuori
  // dallo schermo. Due passi con intestazione, come prescrive l'HIG per un
  // sotto-compito immersivo.
  // ⚠️ `sheet-in` e non `modal-transition`: questa non è una carta centrata,
  // è una schermata intera che copre il builder — sale dal basso come i bottom
  // sheet. E anche qui l'entrata di prima (`animate-in slide-in-from-bottom-4`)
  // generava zero CSS.
  return createPortal(
    <>
      {/* Sul desktop il foglio è un pannello a destra (`.pannello-desktop`, src/index.css):
          questo velo copre il builder e chiude cliccandoci. Sul telefono non c'è. */}
      <div aria-hidden="true" onClick={onClose} className="velo-pannello fixed inset-0 z-[60] bg-black/60 velo-in" />
    <div className="pannello-desktop fixed inset-0 z-[60] bg-[#0B0B0B] flex flex-col sheet-in" data-guida="scegli-esercizio">
      <div className="shrink-0 flex items-center gap-2.5 px-4 pb-3 pt-[calc(var(--margine-alto)+0.75rem)] border-b border-white/[.06]">
        {selected && (
          <button type="button" aria-label="Torna alla lista degli esercizi" onClick={tornaAllaLista}
            className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-[17px] font-extrabold tracking-[-.015em] text-white truncate">{selected || 'Scegli esercizio'}</p>
          {!selected && <p className="mt-[2px] text-[12.5px] font-medium text-muted truncate">Tocca il movimento da aggiungere</p>}
        </div>
        <button type="button" aria-label="Chiudi" onClick={onClose}
          className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {!selected && (
        <div className="shrink-0 px-4 pt-3">
          <label className={`flex items-center gap-2.5 rounded-2xl px-3.5 min-h-12 ${VETRO}`}>
            <Search size={17} className="text-muted shrink-0" aria-hidden="true" />
            <input
              className="flex-1 min-w-0 bg-transparent text-[15px] font-semibold text-white placeholder-[#5b6070] focus:outline-none"
              aria-label="Cerca un esercizio"
              placeholder="Cerca o scrivi un esercizio"
              value={search}
              onChange={e => { setSearch(e.target.value); setSelected(null) }}
              enterKeyHint="search"
              onKeyDown={chiudiTastieraSuInvio}
            />
          </label>
          {!search && (
            <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 pt-3" role="group" aria-label="Famiglia di esercizi">
              {SCHEDE_ESERCIZI.map(s => {
                const attiva = scheda === s.id
                return (
                  <button key={s.id} type="button" aria-pressed={attiva}
                    onClick={e => scegliScheda(s.id, e.currentTarget)}
                    className={`shrink-0 min-h-9 px-3.5 rounded-full text-[12.5px] font-extrabold whitespace-nowrap transition border
                      ${attiva ? 'bg-brand text-black border-brand' : 'bg-white/[.06] border-white/[.1] text-[#c9ccd4] hover:border-white/25'}`}>
                    {s.nome}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div ref={corpoRef} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 hide-scrollbar">
          {!selected ? (
            <div className="flex flex-col gap-2">
              {isCustom && (
                <button type="button" onClick={() => { vibraScelta(); handleSelect(search) }}
                  className="w-full min-h-12 rounded-2xl border border-dashed border-brand/40 text-brand text-[13.5px] font-extrabold
                             flex items-center justify-center gap-2 hover:bg-brand/10">
                  <Plus size={16} aria-hidden="true" /> Aggiungi «{search}»
                </button>
              )}
              {visibili.map((ex, i) => (
                <div key={ex} className="flex flex-col">
                  {!search && scheda === 'tutti' && i === 0 && IN_CIMA_HYROX.includes(ex) && (
                    <p className={`${LABEL} px-1 pb-0.5`}>Stazioni Hyrox · ordine di gara</p>
                  )}
                  {!search && scheda === 'tutti' && !IN_CIMA_HYROX.includes(ex) && (i === 0 || IN_CIMA_HYROX.includes(visibili[i - 1])) && (
                    <p className={`${LABEL} px-1 pt-3 pb-0.5`}>Tutti gli esercizi</p>
                  )}
                  {/* Fra due stazioni, in gara, c'è un chilometro di corsa. */}
                  {!search && scheda === 'stazioni' && i > 0 && (
                    <span aria-hidden="true" className="h-5 -mt-2 mb-0 ml-8 pl-2.5 border-l-2 border-dashed border-white/[.12]
                                                        flex items-center text-[10.5px] font-bold tracking-[.06em] text-[#5b6070]">
                      1 KM RUN
                    </span>
                  )}
                  <CartaEsercizio nome={ex} onClick={() => { vibraScelta(); handleSelect(ex) }} />
                </div>
              ))}
              {nascosti > 0 && (
                <p className="text-muted text-[12.5px] font-medium text-center py-3">
                  Altri {nascosti} esercizi. Continua a scrivere per restringere.
                </p>
              )}
              {visibili.length === 0 && !isCustom && (
                <p className="text-center text-[13px] text-muted py-8">
                  {search ? 'Nessun esercizio trovato.' : 'Sono già tutti in questo blocco.'}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {initialExercise && (
                <button type="button" onClick={() => { battito(); tornaAllaLista() }}
                  className={`min-h-11 rounded-2xl px-4 flex items-center gap-3 text-left ${VETRO} hover:border-white/25 transition`}>
                  <Repeat2 size={18} className="text-brand shrink-0" aria-hidden="true" />
                  <span className="flex-1 min-w-0 text-[14px] font-extrabold text-white">Cambia esercizio</span>
                  {selected !== initialExercise.name && (
                    <span className="shrink-0 text-[12px] font-medium text-muted truncate max-w-[45%]">era {initialExercise.name}</span>
                  )}
                </button>
              )}

              {testoUltimaVolta && (
                <RigaUltimaVolta testo={testoUltimaVolta} onRiusa={riusaUltimaVolta} />
              )}

              <FoglioMisure misure={misure} attiva={schedaAttiva} onAttiva={setAttiva} />

              {workoutType === 'EMOM' && !perPoi && (
                <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className={LABEL}>Durata della stazione</span>
                    <span className="text-[12.5px] font-bold text-muted">
                      {intervalli > 1 ? 'Lavoro continuo' : 'Un intervallo'}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Durata della stazione">
                    {Array.from({ length: MASSIMO_INTERVALLI }, (_, i) => i + 1).map(n => {
                      const attivo = intervalli === n
                      return (
                        <button key={n} type="button" aria-pressed={attivo}
                          aria-label={`La stazione dura ${mmssSecondi(secondiIntervallo * n)}`}
                          onClick={() => { if (!attivo) vibraScelta(); setIntervalli(n) }}
                          className={`min-h-11 rounded-xl border text-[13px] font-extrabold tabular-nums transition active:scale-95 ${
                            attivo ? 'bg-brand/15 border-brand/45 text-brand' : 'bg-white/[.055] border-white/10 text-[#c9ccd4] hover:border-white/20'
                          }`}>
                          {mmssSecondi(secondiIntervallo * n)}
                        </button>
                      )
                    })}
                  </div>
                  {intervalli > 1 && (
                    <p className="text-[12px] text-muted leading-snug">
                      Il timer non riparte a metà: è una fase sola da {mmssSecondi(secondiIntervallo * intervalli)}, e conta {intervalli} round.
                    </p>
                  )}
                </div>
              )}

              {conPoi && selected !== 'Rest' && (
                <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`} data-tempo-che-resta>
                  <div className="flex items-center justify-between gap-3">
                    <span className={`${LABEL} whitespace-nowrap`}>Nel tempo che resta</span>
                    <span className="text-[12.5px] font-bold text-muted">
                      {workoutType === 'EMOM' ? 'Fino a fine minuto' : 'Fino a fine ON'}
                    </span>
                  </div>
                  {poi ? (
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="Cambia l'esercizio nel tempo che resta"
                        onClick={() => { battito(); setPickerPoi(true) }}
                        className="flex-1 min-w-0 min-h-11 rounded-xl px-3.5 text-left bg-brand/15 border border-brand/40 text-brand text-[13.5px] font-extrabold truncate transition active:scale-[.98]">
                        + {[quantitaBreve(poi), poi.name].filter(Boolean).join(' ')}
                      </button>
                      <button type="button" aria-label="Togli l'esercizio nel tempo che resta"
                        onClick={() => { battito(); setPoi(null) }}
                        className="shrink-0 w-11 h-11 rounded-xl bg-white/[.055] border border-white/10 text-muted hover:text-red-400 flex items-center justify-center transition active:scale-95">
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" aria-label="Aggiungi un esercizio nel tempo che resta"
                      onClick={() => { battito(); setPickerPoi(true) }}
                      className="min-h-11 rounded-xl border border-dashed border-white/25 text-muted hover:border-white/40 text-[13px] font-extrabold flex items-center justify-center gap-2 transition active:scale-[.98]">
                      <Plus size={15} aria-hidden="true" /> Aggiungi un esercizio
                    </button>
                  )}
                </div>
              )}

              {conAumento && selected !== 'Rest' && (
                <CardAumento campo={campoAumento} valore={aumento} onChange={setAumento} quantita={quantita()} />
              )}

              {selected !== 'Rest' && !perPoi && (
                <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <span className={LABEL}>Intensità</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-sm font-extrabold ${getIntensityColor(intensity)}`}>{intensity}/10</span>
                      <BicepsFlexed size={17} className={getIntensityColor(intensity)} />
                    </div>
                  </div>
                  <IntensityPicker value={intensity} onChange={setIntensity} />
                </div>
              )}

              {!perPoi && <RigaTesto
                icona={FileText}
                etichetta="Note dell'esercizio"
                placeholder="Note (es. vai a cedimento…)"
                valore={notes}
                onChange={setNotes}
              />}

            </div>
          )}
          {/* Con il tutorial aperto, posto in fondo per la sua riga (`--spazio-tutorial`, CorniceTutorial).
              Un elemento e non il `padding` del contenitore: la sfumatura `sticky` si fermerebbe sopra. */}
          <div aria-hidden="true" className="shrink-0 -mt-3" style={{ height: 'var(--spazio-tutorial, 0px)' }} />
          <SfumaturaSotto className="-mx-4 -mt-3" />
      </div>

      {/* Piede fisso: la conferma resta raggiungibile anche con la tastiera aperta */}
      {selected && (
        <div data-piede-foglio="" className="shrink-0 px-4 pt-3 pb-[calc(13px+env(safe-area-inset-bottom))] border-t border-white/[.07] bg-[#0B0B0B]/[.9] backdrop-blur-xl flex">
          <CtaPrimaria onClick={handleConfirm} icona={initialExercise ? Save : Plus}>
            {perPoi
              ? (initialExercise ? 'Salva nel tempo che resta' : 'Aggiungi nel tempo che resta')
              : (initialExercise ? 'Salva modifiche' : 'Aggiungi esercizio')}
          </CtaPrimaria>
        </div>
      )}

      {/* Il secondo foglio, per l'esercizio «nel tempo che resta»: si apre sopra a questo. */}
      {pickerPoi && (
        <ExercisePicker
          perPoi
          workoutType={workoutType}
          initialExercise={poi}
          onClose={() => setPickerPoi(false)}
          onAdd={ex => setPoi(poiValido(ex))}
        />
      )}
    </div>
    </>,
    document.body
  )
}

// ─── BLOCCO ESERCIZIO ─────────────────────────────────────────
function ExerciseRow({ ex, tipo, index, total, inLinea = false, etichetta, aumento, onAumento, onRemove, onMoveUp, onMoveDown, onDragStartIndex, onDragEnterIndex, onDragEndIndex, onEdit, touchHandlers, onDuplicate }) {

  // Il numero c'è sempre, non solo su EMOM e ON/OFF: lì è il minuto, altrove è
  // l'ordine — e l'ordine di un blocco è un'informazione, non un dettaglio.
  // In un EMOM una stazione continua dice i suoi minuti: «2–3».
  // «20 Burpees + Max Wall Balls» (src/lib/tempoCheResta.js): le misure stanno nel nome.
  const conPoi = Boolean(poiDi(ex, tipo))
  const dettaglio = conPoi ? specificheRiga(ex, tipo, isErgo) : dettaglioEsercizio(ex)

  return (
    <div
          {...(touchHandlers ? touchHandlers(index) : {})}
      draggable
      onDragStart={(e) => {
        e.stopPropagation()
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', index.toString())
        setTimeout(() => {
          if (e.target && e.target.classList) {
            e.target.classList.add('opacity-30', 'scale-[0.98]', 'shadow-lg')
          }
        }, 0)
        onDragStartIndex?.(index)
      }}
      onDragEnter={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onDragEnterIndex?.(index)
      }}
   onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'move'
      }}
      onDragEnd={(e) => {
        e.stopPropagation()
        if (e.target && e.target.classList) {
          e.target.classList.remove('opacity-30', 'scale-[0.98]', 'shadow-lg')
        }
        onDragEndIndex?.()
      }}
      data-drag-item
      className="drag-item flex items-center gap-[11px] rounded-[14px] px-[11px] py-[9px] bg-black/40 border border-white/[.06]
                 cursor-move hover:border-white/15 transition-all duration-200"
    >
      <NumeroEsercizio n={etichetta ?? index + 1} />

      <div className="flex-1 min-w-0 cursor-pointer group self-stretch flex flex-col justify-center" onClick={() => onEdit && onEdit(ex)}>
        {/* «20 Burpees + Max Wall Balls» va a capo invece di finire troncato a metà. */}
        {/* Desktop (05/12/2026): nome e misure sulla stessa riga, le misure in
            una colonna allineata di riga in riga — come nella scheda workout
            (`RigaEsercizio inLinea`). Sul telefono vanno una sotto l'altra. */}
        <div className={inLinea ? 'grid grid-cols-[minmax(0,16rem)_minmax(0,1fr)] gap-x-5 items-baseline' : 'contents'} data-riga-in-linea={inLinea || undefined}>
        <p className={`text-sm font-bold text-white group-hover:text-brand transition ${conPoi ? 'leading-snug text-pretty' : 'truncate'}`}>{conPoi ? nomeRiga(ex, tipo) : ex.name}</p>
        {/* Con il secondo esercizio le misure stanno nel nome: il «—» non serve. */}
        {(!conPoi || dettaglio || ex.notes) && (
          <p className={`${inLinea ? 'text-[12.5px]' : 'mt-0.5 text-[11.5px]'} font-semibold tracking-[.02em] text-muted truncate`}>
            {[dettaglio, ex.notes].filter(Boolean).join(' · ') || '—'}
          </p>
        )}
        </div>
        {/* L'incremento a ogni giro (src/lib/incremento.js), su una riga sua: è
            l'informazione nuova, e in coda alle misure finiva troncata. */}
        {onAumento && (
          <button type="button" data-aumento-riga aria-label={aumento ? `Aumento: ${aumento}` : 'Scegli di quanto sale a ogni giro'}
            onClick={(e) => { e.stopPropagation(); battito(); onAumento(ex) }}
            className={`mt-1 self-start max-w-full truncate rounded-full px-2.5 py-1 text-[11.5px] font-extrabold tracking-[.02em] transition active:scale-95 ${
              aumento ? 'bg-brand/15 text-brand border border-brand/40' : 'text-muted border border-dashed border-white/25 hover:border-white/40'
            }`}>
            {aumento || '+ Aumento a ogni giro'}
          </button>
        )}
      </div>

      {ex.intensity && (
        <span className={`shrink-0 text-xs font-extrabold ${getIntensityColor(ex.intensity)}`}
          onClick={() => onEdit && onEdit(ex)}>{ex.intensity}/10</span>
      )}

      <div className="flex items-center shrink-0 -mr-1.5">
        <button aria-label="Sposta l'esercizio su" type="button" onClick={() => onMoveUp && onMoveUp(index)} disabled={index === 0} className="text-[#4a4f5c] hover:text-brand disabled:opacity-0 p-1"><ChevronUp size={15}/></button>
        <button aria-label="Sposta l'esercizio giù" type="button" onClick={() => onMoveDown && onMoveDown(index)} disabled={index === (total || 1) - 1} className="text-[#4a4f5c] hover:text-brand disabled:opacity-0 p-1"><ChevronDown size={15}/></button>
        <button aria-label="Duplica l'esercizio" type="button" onClick={() => onDuplicate && onDuplicate(ex)} className="text-[#4a4f5c] hover:text-brand transition p-1" title="Duplica esercizio">
          <Copy size={15} />
        </button>
        <button aria-label="Rimuovi l'esercizio" type="button" onClick={() => onRemove(ex.id)} className="text-[#4a4f5c] hover:text-red-400 transition p-1">
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  )
}

// ─── BLOCCO HYROX ───────────────────────────────────────
/**
 * I numeri di un blocco: quali sono, con che scala e che ripiego.
 *
 * ⚠️ I ripieghi sono quelli di BlockPickerModal e di `giriBlocco` in
 * src/lib/stimaWorkout.js: un blocco mai toccato deve mostrare in pillola
 * esattamente il numero su cui la durata è stimata.
 * ⚠️ Il rest dei Cash In/Out esiste solo FRA i round: con un round solo non
 * c'è, invece di restare lì a dire «1:00» di una pausa che non avverrà.
 */
const parametriDelBlocco = (block) => {
  const round = (ripiego) => ({ chiave: 'rounds', etichetta: 'Round', scala: 'round', rapidi: RAPIDI_ROUNDS, ripiego })
  switch (block.type) {
    case 'WarmUp':
    case 'Rest':
      return [{ chiave: 'duration', etichetta: 'Durata', scala: 'tempo', rapidi: RAPIDI_DURATA, ripiego: '3:00' }]
    case 'ON/OFF':
      return [
        { chiave: 'on', etichetta: 'ON', scala: 'tempo', rapidi: RAPIDI_LAVORO, ripiego: '1:00' },
        { chiave: 'off', etichetta: 'OFF', scala: 'tempo', rapidi: RAPIDI_LAVORO, ripiego: '1:00' },
        round('10'),
      ]
    case 'EMOM':
      return [{ chiave: 'interval', etichetta: 'Ogni', scala: 'tempo', rapidi: RAPIDI_INTERVALLO, ripiego: '1:00' }, round('10')]
    case 'AMRAP':
      return [{ chiave: 'duration', etichetta: 'Durata', scala: 'tempo', rapidi: RAPIDI_AMRAP, ripiego: '10:00' }]
    // Il For Time è a tempo (decisione del committente, 15/10/2026). Un For
    // Time vecchio senza time cap mostra «—» e resta stimato a giri finché
    // non lo si sceglie. Dal 28/10/2026 ha anche i GIRI: quante volte si
    // ripete la lista entro il time cap («4 giri entro 20:00»). Con
    // l'incremento no: lì i giri li decide il tempo.
    case 'For Time': {
      const cap = { chiave: 'timecap', etichetta: 'Time cap', scala: 'tempo', rapidi: RAPIDI_AMRAP, ripiego: '-' }
      return haIncremento(block) ? [cap] : [cap, { ...round('1'), etichetta: 'Giri', rapidi: RAPIDI_GIRI }]
    }
    case 'Interval':
      return [round('1')]
    case 'Cash In':
    case 'Cash Out':
      return parseInt(block.params?.rounds, 10) > 1
        ? [round('1'), { chiave: 'rest', etichetta: 'Rest', scala: 'recupero', rapidi: RAPIDI_REST, ripiego: '1:00' }]
        : [round('1')]
    default:
      return []
  }
}

/**
 * I primi tre giri scritti per intero, sotto la lista: fanno VEDERE che il giro
 * ricomincia più lungo. Non sono i giri da fare — quelli li decide il tempo.
 */
function AnteprimaIncremento({ block }) {
  const giri = giriDiEsempio(block)
  if (!giri) return null
  const corto = (ex) => {
    const campo = campoIncremento(ex)
    return campo ? `${ex[campo]} ${ex.name}` : ex.name
  }
  return (
    <div className={`${CARD} px-4 py-3 flex flex-col gap-1.5`} data-anteprima-incremento>
      <span className={LABEL}>Come sale</span>
      {giri.map(({ giro, esercizi }) => (
        <p key={giro} className="text-[12.5px] leading-snug text-[#c9ccd4]">
          <span className="font-extrabold text-white tabular-nums">{giro}° giro</span>
          <span className="text-muted"> · </span>
          {esercizi.map(corto).join(' · ')}
        </p>
      ))}
      <p className="text-[12px] text-muted leading-snug">
        …e così via fino allo scadere {block.type === 'For Time' ? `del time cap (${block.params?.timecap || TIME_CAP_PREDEFINITO})` : `dei ${block.params?.duration || '10:00'}`}.
      </p>
    </div>
  )
}

// ⚠️ Memoizzato (BACKLOG #15). Ogni blocco aperto contiene scroll picker da 102
// opzioni: senza memo, un carattere digitato nel titolo ne ridisegna migliaia.
//
// memo confronta le props per RIFERIMENTO, quindi funziona solo finché il padre
// passa gestori stabili. Per questo il contratto è cambiato: i gestori ricevono
// `block.id` e non si appoggiano più alla posizione, così il padre può
// dichiararli con useCallback([]) senza catturare `blocks` né `idx`.
// Se rimetti un'arrow inline al call site, memo smette di servire in silenzio:
// lo cattura src/pages/__tests__/HyroxBlockMemo.test.jsx.
//
// `onUpdate` fa eccezione e riceve il blocco intero: l'id è già lì dentro.
export const HyroxBlock = memo(function HyroxBlock({ block, index, total, isOpen, onToggle, onUpdate, onRemove, onMoveUp, onMoveDown, onDragStartIndex, onDragEnterIndex, onDragEndIndex, onDuplicate, touchHandlers, onDuplicateExerciseRequest, onSalvaModello, inLinea = false }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [cambioTipo, setCambioTipo] = useState(false)
  const [editingExercise, setEditingExercise] = useState(null)
  const [draggedExIdx, setDraggedExIdx] = useState(null)
  // L'esercizio di cui si sta scegliendo l'aumento a ogni giro, o `null`.
  const [esercizioAumento, setEsercizioAumento] = useState(null)

  // Hook touch per riordinare gli ESERCIZI dentro questo blocco
  const { getTouchHandlers: getExTouchHandlers } = useTouchDrag({
    onReorder: (from, to) => {
      onUpdate({ ...block, exercises: moveElement(block.exercises, from, to) })
    }
  })


  const updateParam = (k, v) => onUpdate({ ...block, params: { ...block.params, [k]: v } })
  const updateNotes = (notes) => onUpdate({ ...block, notes })

  // Quale parametro ha il foglio aperto, o `null`. I numeri del blocco non
  // stanno più nella card: lì c'è il loro riepilogo in pillole, e il righello
  // sale dal basso solo quando si tocca. Erano due Stepper da 170px sempre
  // aperti sopra gli esercizi, cioè sopra la cosa che si è venuti a comporre.
  const [foglio, setFoglio] = useState(null)

  // L'incremento a ogni giro (src/lib/incremento.js): la lista è il primo
  // giro, e ogni esercizio dice di quanto sale quando il giro ricomincia.
  const incremento = haIncremento(block)
  const incrementoPossibile = TIPI_CON_INCREMENTO.includes(block.type)
  const esercizi = block.exercises || []
  const aggiornaEsercizi = (nuovi) => onUpdate({ ...block, exercises: nuovi })

  const parametri = parametriDelBlocco(block).map(p => ({
    chiave: p.chiave, etichetta: p.etichetta, scala: p.scala, rapidi: p.rapidi,
    valore: block.params?.[p.chiave] ?? p.ripiego,
    onChange: (v) => updateParam(p.chiave, v),
  }))

  const c = TYPE_COLORS[block.type] || { text: 'text-gray-200', border: 'border-[#444]', bg: 'bg-[#222]' }
  const lavoro = BLOCCHI_DI_LAVORO.has(block.type)
  const conEsercizi = !['WarmUp', 'Rest'].includes(block.type)
  const quantiEsercizi = esercizi.length
  // I giri di un For Time (28/10/2026), o `null` con un giro solo.
  const giriFT = giriForTime(block)
  // In un EMOM il numero accanto all'esercizio sono i suoi minuti, anche «2–3».
  const etichette = etichetteStazioni(esercizi, block.type)

  // ⚠️ Per WarmUp, Rest e AMRAP il riepilogo È la durata, e la durata sta già
  // in testa alla riga: ripeterla a sinistra vorrebbe dire scrivere due volte
  // lo stesso numero a otto centimetri di distanza.
  const riepilogoRipeteLaDurata = ['WarmUp', 'Rest', 'AMRAP'].includes(block.type)

  const getBlockRecap = () => {
    if (['WarmUp', 'Rest'].includes(block.type)) {
      return block.params?.duration ? `${block.params.duration}` : '3:00'
    } else if (block.type === 'ON/OFF') {
      return `${block.params?.on || '1:00'} ON / ${block.params?.off || '1:00'} OFF · ${block.params?.rounds || '10'} rounds`
    } else if (block.type === 'EMOM') {
      return `Ogni ${block.params?.interval || '1:00'} x ${block.params?.rounds || '10'} rounds`
    } else if (block.type === 'AMRAP') {
      return `${block.params?.duration || '10:00'}`
    } else if (block.type === 'For Time') {
      return [block.params?.timecap ? testoForTime(block) : `${block.params?.rounds || '1'} rounds`, incremento ? 'con incremento' : null].filter(Boolean).join(' · ')
       } else if (block.type === 'Interval') {
      return `${block.params?.rounds || '1'} rounds`
    } else if (['Cash In', 'Cash Out'].includes(block.type)) {
      const rounds = block.params?.rounds || '1';
      const rest = (parseInt(rounds, 10) > 1 && block.params?.rest && block.params.rest !== '-') ? ` · ${block.params.rest} rest` : '';
      return rounds !== '1' ? `${rounds} rounds${rest}` : '1 round';
    }
    return ''
  }

  // ⚠️ `scroll-mt-…` sulla radice porta la safe area, e non è decorazione:
  // `scrollIntoView({ block: 'start' })` allinea il blocco al bordo della
  // viewport, che su un iPhone col notch sta SOTTO la barra di stato — il
  // titolo arriverebbe in cima e mezzo coperto proprio mentre lo si apre.
  return (
    <div
      {...(touchHandlers ? touchHandlers(index) : {})}
      draggable
      onDragStart={(e) => {
        e.stopPropagation()
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', index.toString())
        setTimeout(() => {
          if (e.target && e.target.classList) {
            e.target.classList.add('opacity-30', 'scale-[0.98]', 'shadow-lg')
          }
        }, 0)
        onDragStartIndex?.(index)
      }}
       onDragEnter={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onDragEnterIndex?.(index)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'move'
      }}
      onDragEnd={(e) => {
        e.stopPropagation()
        if (e.target && e.target.classList) {
          e.target.classList.remove('opacity-30', 'scale-[0.98]', 'shadow-lg')
        }
        onDragEndIndex?.()
      }}
      data-drag-item
      data-blocco-id={block.id}
      className={`drag-item scroll-mt-[calc(var(--margine-alto)+0.75rem)] relative overflow-hidden rounded-[20px] border cursor-move transition-all duration-200
        shadow-[0_16px_30px_-18px_rgba(0,0,0,.85),inset_0_1px_0_rgba(255,255,255,.05)] ${
        isOpen
          ? 'border-brand/[.26] bg-gradient-to-b from-[#211f18] to-[#191919]'
          : 'border-white/[.07] bg-gradient-to-b from-[#1c1c1f] to-[#171719] hover:border-white/15'
      }`}
    >
      <SpinaBlocco tipo={block.type} aperto={isOpen} lavoro={lavoro} />

      {/* Due righe e non una: la didascalia in chiaro («Blocco di apertura») è la
          risposta al rilievo 3.2.1(viii) di Apple, e su 393px accanto al nome,
          alla durata e a quattro azioni finiva troncata a «Blocco di apert…».
          Sulla seconda riga, che occupa tutta la card, ci sta intera — ed è la
          prima cosa scritta, quindi è l'ultima a cedere se la riga trabocca. */}
      <div className="pl-4 pr-2.5 py-3 cursor-pointer" onClick={() => onToggle(block.id)}>
        <div className="flex items-center gap-2.5">
          <span data-tipo-blocco className={`flex-1 min-w-0 truncate text-[15.5px] font-extrabold tracking-[-.015em] ${isOpen ? 'text-white' : c.text}`}>
            {block.type}
          </span>

          <DurataBlocco testo={mmss(durataBlocco(block))} acceso={isOpen} />

          <div className="flex items-center shrink-0 -mr-1" onClick={e => e.stopPropagation()}>
            {onDuplicate && <button aria-label="Duplica il blocco" type="button" onClick={() => onDuplicate(block.id)} className="text-[#5b6070] hover:text-brand transition p-1" title="Duplica">
              <Copy size={15}/>
            </button>}
            {onSalvaModello && <button aria-label="Salva blocco" type="button" onClick={() => onSalvaModello(block)} data-guida="salva-sezione" className="text-[#5b6070] hover:text-brand transition p-1" title="Salva come modello">
              <BookmarkPlus size={15}/>
            </button>}
            <button aria-label="Sposta il blocco su" type="button" onClick={() => onMoveUp(block.id)} disabled={index===0} className="text-[#5b6070] hover:text-white disabled:opacity-25 p-1"><ChevronUp size={15}/></button>
            <button aria-label="Sposta il blocco giù" type="button" onClick={() => onMoveDown(block.id)} disabled={index===total-1} className="text-[#5b6070] hover:text-white disabled:opacity-25 p-1"><ChevronDown size={15}/></button>
            <button aria-label="Elimina il blocco" type="button" onClick={() => onRemove(block.id)} className="text-[#5b6070] hover:text-red-400 transition p-1"><Trash2 size={15}/></button>
          </div>
        </div>

        <p className="mt-[3px] text-[11.5px] font-bold tracking-[.03em] text-muted truncate">
          {[
            blockHint(block.type),
            conEsercizi ? `${quantiEsercizi} eserciz${quantiEsercizi === 1 ? 'io' : 'i'}` : null,
            riepilogoRipeteLaDurata ? (block.type === 'AMRAP' && incremento ? 'con incremento' : null) : getBlockRecap(),
            !conEsercizi ? block.notes : null,
          ].filter(Boolean).map((pezzo, i, tutti) => (
            <span key={i}>{pezzo}{i < tutti.length - 1 ? ' · ' : ''}</span>
          ))}
        </p>
      </div>

      {isOpen && (
        <div className="px-3.5 pb-[13px] flex flex-col gap-3 animate-in fade-in duration-200">
          {/* Prima l'unico modo era rifare il blocco, esercizio per esercizio. */}
          <button type="button" onClick={() => { battito(); setCambioTipo(true) }}
            className={`min-h-11 rounded-2xl px-4 flex items-center gap-3 text-left ${VETRO} hover:border-white/25 transition`}>
            <Repeat2 size={18} className="text-brand shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-0 text-[14px] font-extrabold text-white">Cambia tipo di blocco</span>
            <span className="shrink-0 text-[12px] font-medium text-muted">{block.type}</span>
          </button>

          {cambioTipo && (
            <BlockPickerModal
              blocco={block}
              onClose={() => setCambioTipo(false)}
              onAdd={(tipo) => {
                setCambioTipo(false)
                if (tipo !== block.type) { vibraScelta(); onUpdate(cambiaTipoBlocco(block, tipo)) }
              }}
            />
          )}

          {/* Finito il giro si ricomincia dal primo esercizio, con più metri o ripetizioni. */}
          {incrementoPossibile && (
            <button type="button" aria-pressed={incremento}
              onClick={() => { vibraScelta(); onUpdate(incremento ? disattivaIncremento(block) : attivaIncremento(block)) }}
              className={`min-h-11 rounded-2xl px-4 flex items-center gap-3 text-left ${VETRO} hover:border-white/25 transition`}>
              <TrendingUp size={18} className="text-brand shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-extrabold text-white">Incremento a ogni giro</span>
                <span className="block text-[11.5px] font-medium text-muted truncate">
                  Il giro riparte aumentando
                </span>
              </span>
              <span className={`shrink-0 relative w-[42px] h-[25px] rounded-full transition ${incremento ? 'bg-brand' : 'bg-white/15'}`} aria-hidden="true">
                <span className={`absolute top-[3px] w-[19px] h-[19px] rounded-full bg-white transition-all ${incremento ? 'left-[20px]' : 'left-[3px]'}`} />
              </span>
            </button>
          )}

          {parametri.length > 0 && (
            <div className="flex gap-2">
              {parametri.map(p => (
                <button key={p.chiave} type="button" onClick={() => setFoglio(p.chiave)}
                  aria-label={`${p.etichetta}: ${testoMisura(p)}`}
                  className={`flex-1 min-w-0 rounded-2xl px-3.5 py-2.5 text-left ${VETRO}
                              hover:border-white/25 transition active:scale-[.98]`}>
                  <span className={`${LABEL} block truncate`}>{p.etichetta}</span>
                  <span className="block mt-[3px] text-[17px] font-extrabold tracking-[-.01em] text-white tabular-nums truncate">
                    {testoMisura(p)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {['WarmUp', 'Rest'].includes(block.type) && (
            <RigaTesto
              icona={FileText}
              etichetta="Note del blocco"
              placeholder="Note (opzionale)…"
              valore={block.notes || ''}
              onChange={updateNotes}
            />
          )}

          {foglio && (
            <FoglioParametri
              titolo={block.type}
              sottotitolo={`Il blocco dura ${durataBlocco(block) > 0 ? mmss(durataBlocco(block)) : '—'}`}
              misure={parametri}
              attiva={foglio}
              onAttiva={setFoglio}
              onChiudi={() => setFoglio(null)}
            />
          )}

          {/* Exercises */}
          {!['WarmUp', 'Rest'].includes(block.type) && (
            <>
              {/* Più giri: la lista sta dentro una parentesi gialla con il
                  numero in testa, così si legge «questi esercizi, 4 volte». */}
              {giriFT && (
                <button type="button" onClick={() => setFoglio('rounds')} data-giri-for-time
                  aria-label={`Ripeti questi esercizi ${giriFT} volte, entro ${block.params?.timecap}. Cambia i giri`}
                  className="-mb-1 self-start flex items-center gap-2 rounded-full bg-brand/10 border border-brand/30 pl-1.5 pr-3 py-1.5
                             hover:bg-brand/15 transition active:scale-[.98]">
                  <span className="flex items-center gap-1 rounded-full bg-brand text-black px-2 py-0.5 text-[13px] font-black tabular-nums">
                    <Repeat size={13} strokeWidth={3} aria-hidden="true" />×{giriFT}
                  </span>
                  <span className="text-[12.5px] font-bold text-brand">
                    Ripeti questi esercizi {giriFT} volte
                  </span>
                </button>
              )}
              <div className={`flex flex-col gap-2 ${giriFT ? 'border-l-2 border-brand/50 pl-2.5 ml-1.5' : ''}`} data-drag-container>
                {esercizi.map((ex, i) => (
                  <ExerciseRow 
                    key={ex.id} ex={ex} tipo={block.type} index={i} total={esercizi.length}
                    inLinea={inLinea}
                    etichetta={etichette[i]}
                    aumento={incremento ? testoAumento(ex) : ''}
                    onAumento={incremento ? setEsercizioAumento : null}
                    onRemove={(id) => {
                      const i = esercizi.findIndex(e => e.id === id)
                      const tolto = esercizi[i]
                      aggiornaEsercizi(esercizi.filter(e => e.id !== id))
                      mostraAvviso({
                        testo: 'Esercizio tolto',
                        onAnnulla: () => onUpdate(b => ({ ...b, exercises: rimettiInLista(b.exercises || [], tolto, i) }), block.id),
                      })
                    }}
                    onMoveUp={(idx) => aggiornaEsercizi(moveElement(esercizi, idx, idx - 1))}
                    onMoveDown={(idx) => aggiornaEsercizi(moveElement(esercizi, idx, idx + 1))}
                    onDragStartIndex={(idx) => setDraggedExIdx(idx)} // Passa al componente ExerciseRow
                    onDragEnterIndex={(idx) => { // Gestisce il riordino in tempo reale
                      if (draggedExIdx !== null && draggedExIdx !== idx) {
                        aggiornaEsercizi(moveElement(esercizi, draggedExIdx, idx))
                        setDraggedExIdx(idx) // Aggiorna l'indice dell'elemento trascinato
                      }
                    }}
                    onDragEndIndex={() => setDraggedExIdx(null)} // Resetta l'indice al termine del drag
                    onEdit={(exToEdit) => {
                      setEditingExercise(exToEdit)
                      setPickerOpen(true)
                    }}
                    onDuplicate={(ex) => onDuplicateExerciseRequest(block.id, ex)}
                    touchHandlers={getExTouchHandlers}
                  />
                ))}
              </div>
              <button type="button" onClick={() => setPickerOpen(true)} data-guida="aggiungi-esercizio"
                className="min-h-11 rounded-[14px] border border-dashed border-brand/[.34] text-brand text-[13.5px] font-extrabold
                           flex items-center justify-center gap-2 hover:bg-brand/10 transition">
                <Plus size={16} aria-hidden="true" /> Esercizio
              </button>
              {incremento && <AnteprimaIncremento block={block} />}
            </>
          )}

          {esercizioAumento && (
            <FoglioAumento
              ex={esercizioAumento}
              onClose={() => setEsercizioAumento(null)}
              onSalva={(aumento) => aggiornaEsercizi(esercizi.map(e => (e.id === esercizioAumento.id ? { ...e, aumento } : e)))}
            />
          )}

          {pickerOpen && (
            <ExercisePicker 
              workoutType={block.type}
              intervalloBlocco={block.params?.interval}
              initialExercise={editingExercise}
              conAumento={incremento}
              onClose={() => { setPickerOpen(false); setEditingExercise(null); }}
              onAdd={ex => {
                if (editingExercise) {
                  aggiornaEsercizi(esercizi.map(e => e.id === ex.id ? ex : e))
                } else {
                  aggiornaEsercizi([...esercizi, ex])
                  segnalaTutorial('esercizio-aggiunto')
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  )
})

// ─── COMPONENTI RUNNING BUILDER ────────────────────────────────

const TIPI_FASE = [
  { id: 'warmup', nome: 'Riscaldamento' },
  { id: 'run', nome: 'Corsa' },
  { id: 'recover', nome: 'Recupero' },
  { id: 'cooldown', nome: 'Defaticamento' },
  { id: 'repeat', nome: 'Ripetute' },
  // Non è un tipo salvato: si salva `type: 'repeat'` con `allunghi: true`
  // (eAllunghi di src/lib/riscaldamentoCorsa.js), così le app vecchie lo leggono.
  { id: 'allunghi', nome: 'Allunghi' },
]

/** Il tipo della fase come lo mostra il foglio: gli allunghi hanno la loro pillola. */
const tipoNelFoglio = (step) => (eAllunghi(step) ? 'allunghi' : step?.type)

/** Ripetute e allunghi hanno la stessa forma: volte più una sequenza di tratti. */
const aTratti = (tipo) => tipo === 'repeat' || tipo === 'allunghi'

/** Gli allunghi come li si mette di solito: 6 × (80m svelti + 1′ camminando). */
const ALLUNGHI_TIPICI = { volte: '6', parti: () => [
  { id: Math.random(), tipo: 'run', duration: '80m', paceMin: 'Z5', paceMax: '-', intensity: '8' },
  { id: Math.random(), tipo: 'recover', duration: '1 min', paceMin: 'Camminata', paceMax: '-', intensity: '2' },
] }

/** Una durata di corsa è un tempo («10 min», «30 sec», «7:30») o una distanza («400m», «5 km»)? */
const eTempoCorsa = (v) => /\b(min|sec)$|^\d+:\d{2}$/.test(String(v ?? '').trim())

/** «3:50 /km» è un ritmo; «Z2», «Libero», «Camminata» sono una zona. */
const eRitmoCorsa = (v) => String(v ?? '').includes('/km')

/**
 * Le schede «quanto» e «passo» di un tratto di corsa, per il foglio misure.
 *
 * Un tratto ha quattro valori — quanto (tempo O distanza), passo da, passo a —
 * e prima erano TRE rotelle verticali strette affiancate più un segmento con
 * le emoji, ripetute due volte per le ripetute: sei rotelle in una finestra.
 *
 * ⚠️ Il formato salvato NON cambia: «10 min», «400m», «1.5 km», e il passo come
 * prima — `paceMin` e `paceMax` separati, più `pace` già composto da
 * `formatPace` («3:50 - 4:00 /km»), che è quello che la scheda e la web app
 * leggono (src/lib/rigaBlocco.js, RunningStepRow).
 */
function tratto({ prefisso = '', etichettaQuanto, quanto, setQuanto, passo, setPasso, passoMax, setPassoMax, modo = 'corsa' }) {
  const aTempo = eTempoCorsa(quanto)
  const ritmo = eRitmoCorsa(passo)
  // Riscaldamento in bici o pre-run (07/12/2026): solo a tempo; la bici a
  // zone (il min/km non ha senso), il pre-run senza passo.
  if (modo !== 'corsa') {
    const durata = {
      chiave: `${prefisso}quanto`, etichetta: 'Durata', scala: 'durataCorsa',
      valore: quanto, onChange: setQuanto, rapidi: ['5 min', '10 min', '15 min', '20 min'],
    }
    if (modo === 'prerun') return [durata]
    return [durata, {
      chiave: `${prefisso}passo`, etichetta: 'Passo', valore: passo, onChange: setPasso,
      scelte: ZONE_BIKE.map(v => ({ valore: v, etichetta: v })),
    }]
  }
  return [
    {
      chiave: `${prefisso}quanto`, etichetta: etichettaQuanto || (aTempo ? 'Durata' : 'Distanza'),
      scala: aTempo ? 'durataCorsa' : 'distanzaCorsa',
      valore: quanto, onChange: setQuanto,
      rapidi: aTempo ? ['5 min', '10 min', '20 min', '30 min'] : ['200m', '400m', '1 km', '5 km'],
      // Tempo o distanza: due pillole al posto del segmento con le emoji.
      // Cambiando modo si parte dal valore tipico di quel modo, perché «10 min»
      // non ha un corrispondente in metri.
      pillole: [
        { id: 'tempo', titolo: 'Tempo', attiva: aTempo, onClick: () => setQuanto(SCALE.durataCorsa.partenza) },
        { id: 'distanza', titolo: 'Distanza', attiva: !aTempo, onClick: () => setQuanto(SCALE.distanzaCorsa.partenza) },
      ],
    },
    {
      chiave: `${prefisso}passo`, etichetta: 'Passo',
      valore: passo, onChange: setPasso,
      ...(ritmo
        ? {
            scala: 'passoCorsa',
            rapidi: ['4:30 /km', '5:00 /km', '5:30 /km', '6:00 /km'],
            // Il secondo estremo è facoltativo: «3:50 – 4:00».
            secondo: { valore: passoMax, onChange: setPassoMax, etichetta: 'Passo fino a' },
          }
        : { scelte: SENSAZIONI_CORSA }),
      pillole: [
        { id: 'ritmo', titolo: 'Ritmo', attiva: ritmo, onClick: () => setPasso(SCALE.passoCorsa.partenza) },
        // Una zona non ha un secondo estremo: tornando alle zone si toglie.
        { id: 'zona', titolo: 'Zona', attiva: !ritmo, onClick: () => { setPasso('Libero'); setPassoMax('-') } },
      ],
    },
  ]
}

/** L'intensità di un tratto, nella stessa card del builder Hyrox ma azzurra. */
function IntensitaCorsa({ valore, onChange }) {
  return (
    <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
      <div className="flex items-center justify-between">
        <span className={LABEL}>Intensità</span>
        <div className="flex items-center gap-1.5">
          <span className={`text-sm font-extrabold ${getIntensityColor(valore)}`}>{valore}/10</span>
          <BicepsFlexed size={17} className={getIntensityColor(valore)} />
        </div>
      </div>
      <IntensityPicker value={valore} onChange={onChange} activeColor="bg-running" />
    </div>
  )
}

/**
 * Una fase di corsa: schermata intera come la scelta dell'esercizio, non più
 * una finestrella con sei rotelle. Stessa testata, stesso foglio misure,
 * stessa conferma fissa in basso — in azzurro, il colore della corsa.
 */
function RunningStepPicker({ onAdd, onClose, initialStep, onModello, onTipo }) {
  useFoglioSullaTastiera()
  useChiudiConEsc(onClose)
  const parseMin = (p) => p ? (p.includes(' - ') ? p.split(' - ')[0] + (p.includes('/km') ? ' /km' : '') : p) : 'Libero'
  const parseMax = (p) => p ? (p.includes(' - ') ? p.split(' - ')[1] : '-') : '-'

  const [type, setType] = useState(tipoNelFoglio(initialStep) || 'run')
  const [modo, setModo] = useState(() => modoRiscaldamento(initialStep))
  const [duration, setDuration] = useState(initialStep?.duration || '10 min')
  const [pace, setPace] = useState(initialStep?.paceMin || parseMin(initialStep?.pace))
  const [paceMax, setPaceMax] = useState(initialStep?.paceMax || parseMax(initialStep?.pace))
  const [intensity, setIntensity] = useState(initialStep?.intensity || '5')
  const [notes, setNotes] = useState(initialStep?.notes || '')
  const [rounds, setRounds] = useState(initialStep?.rounds || '8')
  // Le ripetute sono una sequenza di tratti, quanti se ne vogliono (26/10/2026):
  // «3 × (4′ Z3 + 3′ Z2)» non ha un recupero, e prima era obbligatorio.
  // Nello stato il passo sta come nel tratto singolo, `paceMin` + `paceMax`.
  const trattoInStato = (p) => ({
    id: p.id, tipo: p.tipo, duration: p.duration || '1 min',
    paceMin: p.paceMin || parseMin(p.pace), paceMax: p.paceMax || parseMax(p.pace),
    intensity: p.intensity || (p.tipo === 'recover' ? '3' : '8'),
  })
  const [parti, setParti] = useState(() => initialStep?.type === 'repeat'
    ? partiRipetuta(initialStep).map(trattoInStato)
    : [
        trattoInStato({ id: Math.random(), tipo: 'run', duration: '1 min', intensity: '8' }),
        trattoInStato({ id: Math.random(), tipo: 'recover', duration: '1 min', intensity: '3' }),
      ])
  const cambiaParte = (id, campi) => setParti(ps => ps.map(p => (p.id === id ? { ...p, ...campi } : p)))
  const aggiungiParte = () => {
    vibraScelta()
    setParti(ps => [...ps, trattoInStato({ id: Math.random(), tipo: 'run', duration: '1 min', intensity: '5' })])
  }
  const togliParte = (id) => setParti(ps => (ps.length > 1 ? ps.filter(p => p.id !== id) : ps))

  // Le schede aperte: «Volte» più una per ogni tratto (ciascuno ha il suo
  // foglio), oppure quella del tratto singolo.
  const [attiva, setAttiva] = useState(aTratti(type) ? 'volte' : 'quanto')
  const [attivePerParte, setAttivePerParte] = useState({})

  // Cambiare il tipo di una fase già messa (l'IA ha fatto «Corsa» dove andava
  // «Ripetute», o il contrario) tiene i numeri: il tratto singolo diventa il
  // primo tratto delle ripetute e viceversa. Prima si ripartiva dai valori di
  // partenza, e conveniva eliminarla e rifarla.
  const cambiaTipo = (nuovo) => {
    if (nuovo === type) return
    vibraScelta()
    setAttiva(aTratti(nuovo) ? 'volte' : 'quanto')
    if (nuovo === 'allunghi' && !aTratti(type)) {
      // Da una fase singola i suoi numeri (10 min, Z2) non dicono niente di
      // un allungo: si parte da quelli tipici. Fra ripetute e allunghi i
      // tratti restano quelli che sono.
      setRounds(ALLUNGHI_TIPICI.volte); setParti(ALLUNGHI_TIPICI.parti())
    } else if (nuovo === 'repeat' && !aTratti(type)) {
      setParti(([prima, ...resto]) => [{ ...prima, duration, paceMin: pace, paceMax, intensity }, ...resto])
    } else if (!aTratti(nuovo) && aTratti(type)) {
      const prima = parti[0]
      setDuration(prima.duration); setPace(prima.paceMin); setPaceMax(prima.paceMax); setIntensity(prima.intensity)
    }
    // Tornando a un riscaldamento in bici o pre-run, i numeri messi nel
    // frattempo passano da `conModo`: quello che si vede è quello che si salva.
    if (nuovo === 'warmup' && modo !== 'corsa') {
      const da = aTratti(type) ? parti[0] : { duration, paceMin: pace, paceMax }
      const adattato = conModo({ type: 'warmup', duration: da.duration, pace: da.paceMin, paceMin: da.paceMin, paceMax: da.paceMax }, modo)
      setDuration(adattato.duration); setPace(adattato.paceMin || 'Libero'); setPaceMax(adattato.paceMax)
    }
    setType(nuovo)
  }
  const tipoDiPrima = initialStep && tipoNelFoglio(initialStep) !== type ? TIPI_FASE.find(t => t.id === tipoNelFoglio(initialStep))?.nome : null

  // Il modo del riscaldamento porta durata e passo a quello che accetta:
  // «2 km @ 5:30 /km» in bici diventa «10 min @ Libero» (src/lib/riscaldamentoCorsa.js).
  const cambiaModo = (nuovo) => {
    if (nuovo === modo) return
    vibraScelta()
    const adattato = conModo({ type: 'warmup', duration, pace, paceMin: pace, paceMax }, nuovo)
    setDuration(adattato.duration); setPace(adattato.paceMin || 'Libero'); setPaceMax(adattato.paceMax)
    setAttiva('quanto')
    setModo(nuovo)
  }
  const modoAttivo = type === 'warmup' ? modo : 'corsa'

  const formatPace = (p, pMax) => {
    if (!pMax || pMax === '-') return p
    if (p.includes(' /km') && pMax.includes(' /km')) {
      return `${p.replace(' /km', '')} - ${pMax}`
    }
    return `${p} - ${pMax}`
  }

  const handleAdd = () => {
    const base = {
      id: initialStep ? initialStep.id : Math.random(),
      type,
      duration, pace: formatPace(pace, paceMax), paceMin: pace, paceMax, intensity, notes,
    }
    if (type === 'warmup') { onAdd(conModo(base, modo)); onClose(); return }
    if (!aTratti(type)) { onAdd(base); onClose(); return }
    const salvate = parti.map(p => ({
      id: p.id, tipo: p.tipo, duration: p.duration,
      pace: formatPace(p.paceMin, p.paceMax), paceMin: p.paceMin, paceMax: p.paceMax, intensity: p.intensity,
    }))
    const ripetuta = { ...base, type: 'repeat', rounds, parti: salvate, ...campiVecchiRipetuta(salvate) }
    if (type === 'allunghi') ripetuta.allunghi = true
    // L'intensità della fase è quella del tratto più duro: è quella che la
    // riga del builder e le statistiche mostrano.
    onAdd({ ...ripetuta, intensity: String(intensitaRipetuta(ripetuta) ?? intensity) })
    onClose()
  }

  const misureSingola = tratto({
    quanto: duration, setQuanto: setDuration,
    passo: pace, setPasso: setPace, passoMax: paceMax, setPassoMax: setPaceMax,
    modo: modoAttivo,
  })

  // «Volte» è la prima cosa che si dice di una seduta di ripetute («8 per 400»).
  const misureVolte = [
    { chiave: 'volte', etichetta: 'Volte', scala: 'ripetute', valore: rounds, onChange: setRounds, rapidi: ['3', '4', '6', '8'] },
  ]
  const misureParte = (p) => tratto({
    quanto: p.duration, setQuanto: (v) => cambiaParte(p.id, { duration: v }),
    passo: p.paceMin, setPasso: (v) => cambiaParte(p.id, { paceMin: v }),
    passoMax: p.paceMax, setPassoMax: (v) => cambiaParte(p.id, { paceMax: v }),
  })

  return createPortal(
    <>
      {/* Sul desktop il foglio è un pannello a destra (`.pannello-desktop`, src/index.css):
          questo velo copre il builder e chiude cliccandoci. Sul telefono non c'è. */}
      <div aria-hidden="true" onClick={onClose} className="velo-pannello fixed inset-0 z-[60] bg-black/60 velo-in" />
    <div role="dialog" aria-label={initialStep ? 'Modifica fase' : 'Nuova fase'}
      className="pannello-desktop fixed inset-0 z-[60] bg-[#0B0B0B] flex flex-col sheet-in">
      <div className="shrink-0 flex items-center gap-2 px-4 pb-3 pt-[calc(var(--margine-alto)+0.75rem)] border-b border-[#2a2a2a]">
        <p className="text-white font-bold text-lg flex-1 truncate">{initialStep ? 'Modifica fase' : 'Nuova fase'}</p>
        <button aria-label="Chiudi" onClick={onClose}
          className="w-11 h-11 -mr-2 flex items-center justify-center text-muted hover:text-white shrink-0">
          <X size={22} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
        {/* Solo in aggiunta: in modifica si cambia la fase che c'è. */}
        {!initialStep && onModello && (
          <SezioneModelli categoria="Running" onScegli={(m) => { onModello(m); onClose() }} />
        )}
        {!initialStep && onTipo && (
          <SezioneModelli categoria="Running" tipo="allenamento" onScegli={(m) => { onTipo(m); onClose() }} />
        )}
        {/* Che fase è: cinque voci da vedere tutte insieme. Su una fase già
            messa lo si dice: è da qui che si cambia, senza rifarla. */}
        {initialStep && (
          <div className="flex items-baseline justify-between gap-3 px-1 -mb-1">
            <span className={LABEL}>Cambia tipo di fase</span>
            <span className="text-[12px] font-medium text-muted truncate">
              {tipoDiPrima ? `era ${tipoDiPrima}` : 'i numeri restano'}
            </span>
          </div>
        )}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo di fase">
          {TIPI_FASE.map(t => {
            const on = type === t.id
            return (
              <button key={t.id} type="button" aria-pressed={on}
                // Le ripetute si aprono su «Volte»: è la prima cosa che se ne dice («8 per 400»).
                onClick={() => cambiaTipo(t.id)}
                className={`min-h-10 px-4 rounded-full text-[13px] font-extrabold border transition active:scale-95 ${
                  on ? 'bg-running/15 border-running/45 text-running' : 'bg-white/[.055] border-white/10 text-[#c9ccd4] hover:border-white/20'
                }`}>
                {t.nome}
              </button>
            )
          })}
        </div>

        {/* Solo il riscaldamento si fa anche in bici o come pre-run (07/12/2026). */}
        {type === 'warmup' && (
          <div className="flex flex-col gap-2">
            <span className={`${LABEL} px-1`}>Come si scalda</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Modo del riscaldamento">
              {MODI_RISCALDAMENTO.map(m => {
                const on = modo === m.id
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => cambiaModo(m.id)}
                    className={`min-h-10 px-4 rounded-full text-[13px] font-extrabold border transition active:scale-95 flex items-center gap-1.5 ${
                      on ? 'bg-running/15 border-running/45 text-running' : 'bg-white/[.055] border-white/10 text-[#c9ccd4] hover:border-white/20'
                    }`}>
                    {m.id === 'bike' && <Bike size={15} aria-hidden="true" />}
                    {m.nome}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-4 passo-entra" key={aTratti(type) ? 'ripetute' : `singola-${modoAttivo}`}>
          {aTratti(type) ? (
            <>
              <FoglioMisure misure={misureVolte} attiva="volte" onAttiva={() => {}} accento="running" />

              {parti.map((p, i) => {
                const misure = misureParte(p)
                const aperta = attivePerParte[p.id]
                return (
                  <div key={p.id} className="flex flex-col gap-3" role="group" aria-label={`Tratto ${i + 1}`}>
                    <div className="flex items-center gap-2 px-1 mt-2">
                      <p className={`${LABEL} ${p.tipo === 'recover' ? 'text-green-400' : 'text-running'} flex-1`}>
                        Tratto {i + 1} · {etichettaParte(p)}
                      </p>
                      {/* Corsa o recupero: decide il nome e il colore, non i numeri. */}
                      {['run', 'recover'].map(t => {
                        const on = p.tipo === t
                        return (
                          <button key={t} type="button" aria-pressed={on}
                            onClick={() => { if (!on) { vibraScelta(); cambiaParte(p.id, { tipo: t }) } }}
                            className={`min-h-8 px-3 rounded-full text-[12px] font-extrabold border transition active:scale-95 ${
                              on ? 'bg-running/15 border-running/45 text-running' : 'bg-white/[.055] border-white/10 text-[#c9ccd4]'
                            }`}>
                            {t === 'recover' ? 'Recupero' : 'Corsa'}
                          </button>
                        )
                      })}
                      {parti.length > 1 && (
                        <button type="button" aria-label={`Togli il tratto ${i + 1}`} onClick={() => { vibraScelta(); togliParte(p.id) }}
                          className="w-9 h-9 -mr-2 flex items-center justify-center text-muted hover:text-red-400 shrink-0">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    <FoglioMisure misure={misure} attiva={misure.some(m => m.chiave === aperta) ? aperta : 'quanto'}
                      onAttiva={(c) => setAttivePerParte(a => ({ ...a, [p.id]: c }))} accento="running" />
                    <IntensitaCorsa valore={p.intensity} onChange={(v) => cambiaParte(p.id, { intensity: v })} />
                  </div>
                )
              })}

              {parti.length < MAX_PARTI && (
                <button type="button" onClick={aggiungiParte}
                  className="min-h-12 rounded-2xl border border-dashed border-running/40 text-running text-[14px] font-extrabold
                             flex items-center justify-center gap-2 hover:bg-running/10 active:scale-[.99] transition">
                  <Plus size={17} aria-hidden="true" /> Aggiungi tratto
                </button>
              )}
            </>
          ) : (
            <>
              <FoglioMisure misure={misureSingola} attiva={misureSingola.some(m => m.chiave === attiva) ? attiva : 'quanto'}
                onAttiva={setAttiva} accento="running" />
              <IntensitaCorsa valore={intensity} onChange={setIntensity} />
            </>
          )}

          <RigaTesto
            icona={FileText}
            etichetta="Note della fase"
            placeholder={type === 'allunghi' ? 'Es: progressivi, ritorno camminando…' : type === 'repeat' ? 'Es: ultima tirata a tutta…' : modoAttivo === 'prerun' ? 'Es: skip A, calciata, mobilità anche…' : modoAttivo === 'bike' ? 'Es: cadenza sciolta, ultimi 2 min più forte…' : 'Es: corsa leggera, focus tecnica…'}
            valore={notes}
            onChange={setNotes}
          />
        </div>
        <SfumaturaSotto className="-mx-4 -mt-4" />
      </div>

      {/* Piede fisso, come nella scelta dell'esercizio: la conferma resta
          raggiungibile qualunque sia la lunghezza delle ripetute. */}
      <div className="shrink-0 px-4 pt-3 pb-[calc(13px+env(safe-area-inset-bottom))] border-t border-white/[.07] bg-[#0B0B0B]/[.9] backdrop-blur-xl flex">
        {/* `aggiungi-fase`: il mercoledì della settimana nel tutorial del coach (capitolo2.js). */}
        <button type="button" onClick={handleAdd} data-guida={initialStep ? undefined : 'aggiungi-fase'}
          className="flex-1 min-h-[52px] rounded-2xl bg-running text-white text-[16.5px] font-black tracking-[-.01em]
                     flex items-center justify-center gap-2.5 hover:brightness-110 active:scale-[.99] transition
                     shadow-[0_14px_26px_-10px_rgba(0,148,198,.55),inset_0_1px_0_rgba(255,255,255,.3)]">
          {initialStep ? <Save size={19} aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}
          {initialStep ? 'Salva modifiche' : 'Aggiungi fase'}
        </button>
      </div>
    </div>
    </>,
    document.body
  )
}

// ⚠️ Memoizzato (BACKLOG #15-bis). Guadagno minore di HyroxBlock — le fasi non
// hanno scroll picker da 102 opzioni — ma la dinamica è identica: senza memo,
// ogni carattere digitato nel titolo le ridisegna tutte.
//
// ⚠️ A differenza di HyroxBlock, qui il CONTRATTO NON È CAMBIATO: passava già
// tutto ciò che serve al padre (l'indice a onMoveUp/onMoveDown, step.id a
// onRemove, lo step intero a onEdit/onDuplicate), quindi bastava stabilizzare
// i gestori. L'asimmetria fra i due componenti è quindi VOLUTA e va mantenuta:
// uniformarli romperebbe il riordino delle fasi. Vedi CLAUDE.md §9-quinquies.
export const RunningStepRow = memo(function RunningStepRow({ step, index, total, onRemove, onMoveUp, onMoveDown, onDragStartIndex, onDragEnterIndex, onDragEndIndex, touchHandlers, onEdit, onDuplicate, onSalvaModello }) {

  const getTypeColor = (t) => {
    switch(t) {
      case 'warmup': return 'text-gray-400 bg-[#2a2a2a] border-[#383838]'
      case 'run': return 'text-running bg-running/10 border-running/30'
      case 'recover': return 'text-muted bg-[#1e1e1e] border-[#2a2a2a]'
      case 'cooldown': return 'text-gray-400 bg-[#111] border-[#222]'
      case 'repeat': return 'text-purple-400 bg-purple-400/10 border-purple-400/30'
      default: return 'text-white bg-[#222] border-[#333]'
    }
  }

  return (
    <div 
      {...(touchHandlers ? touchHandlers(index) : {})}
      draggable
      onDragStart={(e) => {
        e.stopPropagation()
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', index.toString())
        setTimeout(() => {
          if (e.target && e.target.classList) {
            e.target.classList.add('opacity-30', 'scale-[0.98]', 'shadow-lg')
          }
        }, 0)
        onDragStartIndex?.(index)
      }}
      onDragEnter={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onDragEnterIndex?.(index)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'move'
      }}
      onDragEnd={(e) => {
        e.stopPropagation()
        if (e.target && e.target.classList) {
          e.target.classList.remove('opacity-30', 'scale-[0.98]', 'shadow-lg')
        }
        onDragEndIndex?.()
      }}
      data-drag-item
      className="drag-item flex items-start gap-3 bg-[#222] border border-[#2e2e2e] rounded-2xl px-4 py-3 hover:border-[#444] transition-all duration-200 cursor-move"
    >
      <div className="flex flex-col items-center justify-center shrink-0 mt-1">
        <button aria-label="Sposta la fase su" type="button" onClick={() => onMoveUp && onMoveUp(index)} disabled={index === 0} className={`text-muted hover:text-running disabled:opacity-0 p-0.5`}><ChevronUp size={16}/></button>
        <button aria-label="Sposta la fase giù" type="button" onClick={() => onMoveDown && onMoveDown(index)} disabled={index === (total || 1) - 1} className={`text-muted hover:text-running disabled:opacity-0 p-0.5`}><ChevronDown size={16}/></button>
      </div>
      <div className="flex-1 cursor-pointer group self-stretch flex flex-col justify-center py-2 -my-2" onClick={() => onEdit && onEdit(step)}>
        <div className="flex items-center gap-2 mb-1 group-hover:opacity-80 transition">
          <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap ${getTypeColor(step.type)}`}>
            {nomeFase(step)}
          </span>
          {step.type === 'repeat' && <span className="text-white text-sm font-bold bg-[#0B0B0B] px-2 py-0.5 rounded-full border border-[#333]">x{step.rounds}</span>}
        </div>
        {step.type === 'repeat' ? (
          <div className="text-sm mt-2 flex flex-col gap-1.5 ml-1 border-l-2 border-[#333] pl-3">
            {partiRipetuta(step).map(p => (
              <div key={p.id}>
                <span className={`${p.tipo === 'recover' ? 'text-muted' : 'text-gray-300'} font-medium`}>{etichettaParte(p)}:</span>{' '}
                <span className={p.tipo === 'recover' ? 'text-gray-400' : 'text-white'}>{durataLeggibile(p.duration)}</span>
                {p.pace && <span className="text-muted text-xs ml-1">@{p.pace}</span>}
              </div>
            ))}
            {step.intensity && (
              <div className="flex items-center gap-1">
                <span className={`text-xs font-bold ${getIntensityColor(step.intensity)}`}>{step.intensity}/10</span><BicepsFlexed size={14} className={getIntensityColor(step.intensity)} />
              </div>
            )}
            {step.notes && <p className="text-muted text-xs mt-0.5">{step.notes}</p>}
          </div>
        ) : (
          <div className="text-sm mt-1 text-gray-300">
            {step.duration && <span className="font-semibold text-white">{durataLeggibile(step.duration)}</span>}
            {step.pace && <span className="ml-2 text-muted">@{step.pace}</span>}
            {step.notes && <p className="text-muted text-xs mt-0.5">{step.notes}</p>}
          </div>
        )}
      </div>
      <div className="flex items-center shrink-0 mt-1">
        {onDuplicate && <button aria-label="Duplica la fase" type="button" onClick={() => onDuplicate(step)} className="text-muted hover:text-running transition shrink-0 p-2" title="Duplica fase">
          <Copy size={15} />
        </button>}
        {onSalvaModello && <button aria-label="Salva fase" type="button" onClick={() => onSalvaModello(step)} className="text-muted hover:text-running transition shrink-0 p-2" title="Salva come modello">
          <BookmarkPlus size={15} />
        </button>}
        <button aria-label="Elimina la fase" type="button" onClick={() => onRemove(step.id)} className="text-gray-700 hover:text-red-400 transition shrink-0 p-2">
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  )
})

// ─── MAIN ─────────────────────────────────────────────────────
// ─── DUE CARD CONDIVISE DAI TRE PASSI 2 ───────────────────────────────────
// Stanno qui e non in CreaWorkoutUI.jsx perché hanno bisogno di IntensityPicker
// e getIntensityColor, che vivono in questo file: importarle di là creerebbe un
// ciclo fra i due moduli per risparmiare venti righe.

/**
 * L'intensità dichiarata dal coach.
 *
 * ⚠️ NON è il «RPE atteso» del riepilogo, che è calcolato dagli esercizi e ha i
 * decimali. Questa è una dichiarazione, finisce in `workouts.sections.intensity`
 * e viene riletta dalla scheda, dal PDF e dalla story: l'artboard non la mostra,
 * ma toglierla vorrebbe dire perdere un campo che il coach controlla e che tre
 * altre superfici leggono.
 */
function CardIntensita({ valore, onChange, classeColore }) {
  return (
    <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
      <div className="flex items-center justify-between">
        <span className={LABEL}>Intensità dichiarata</span>
        <div className="flex items-center gap-1.5">
          <span className={`text-sm font-extrabold ${getIntensityColor(valore)}`}>{valore}/10</span>
          <BicepsFlexed size={17} className={getIntensityColor(valore)} />
        </div>
      </div>
      <IntensityPicker value={valore} onChange={onChange} activeColor={classeColore} />
    </div>
  )
}

/** Le note del coach, nello stesso linguaggio delle altre card. */
function NoteCoach({ valore, onChange, etichetta, nota, placeholder, righe = 3 }) {
  return (
    <div className={`${CARD} px-4 py-[14px]`}>
      <div className="flex items-center justify-between gap-2.5">
        <span className={LABEL}>{etichetta}</span>
        {nota && <span className="text-[11px] font-bold text-[#5b6070]">{nota}</span>}
      </div>
      <textarea
        aria-label={etichetta}
        rows={righe}
        className="w-full mt-2 bg-transparent text-sm font-medium leading-relaxed text-white
                   placeholder-[#5b6070] focus:outline-none resize-none"
        placeholder={placeholder}
        value={valore}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}

/** «Ritocca» su una voce che nella bozza (di Duplica o di Prepara) non c'è più. */
const VOCE_PERSA = 'Questo allenamento non è più nella bozza.'
/** «Ritocca» su una bozza rifatta o spostata (un'altra scheda) mentre il builder era aperto. */
const BOZZA_CAMBIATA = 'La bozza è cambiata: riapri dalla scheda dell\'atleta.'

/**
 * Lo stato di partenza del builder per una voce della bozza della settimana
 * («Ritocca»). Un nome scritto resta nel campo: cambia solo se lo cambia il
 * coach. Un nome GENERATO dal contenuto (quello che `vociDaRisposta` sceglie
 * quando l'IA non dà un titolo) si tratta come in modifica: campo vuoto e
 * `nomeFissato`, così resta finché il contenuto lo giustifica e si rifà se il
 * coach cambia i blocchi (09/12/2026). Il codice non c'è (lo aggiunge l'assegnazione).
 */
function statoDaVoce(voce) {
  const s = voce.sections || {}
  const category = s.category || (s.steps ? 'Running' : 'Hyrox')
  const nome = (voce.nome || '').trim()
  const generato = eNomeGenerato(nome, candidatiNome({
    category, blocks: s.blocks || [], steps: s.steps || [], gym: s.gym || [],
  }))
  return {
    title: generato ? '' : nome,
    nomeFissato: generato ? nome : null,
    workoutIntensity: s.intensity || '5',
    category,
    // Un workout in formato vecchio (warmup/cashIn/main/cashOut) diventa blocchi, come in modifica.
    blocks: s.blocks || (category === 'Hyrox' ? getNormalizedBlocks({ sections: s }) : []),
    runningSteps: s.steps || [],
    gymGroups: s.gym || [],
    coachNotes: voce.coachNotes || '',
    pdfWorkout: s.pdf ?? null,
  }
}

/**
 * L'uscita chiesta dal tasto indietro, che non è una rotta: `pendingPath` porta
 * altrimenti il percorso di un link intercettato. Sono due uscite diverse e la
 * conferma «Sì, esci» le serve entrambe.
 */
const INDIETRO = Symbol('indietro')

/**
 * Il builder dei workout e quello dei modelli stanno sulla stessa rotta
 * (`/create` e `/create?modello=…`), e passando dall'uno all'altro React
 * terrebbe montata la stessa schermata: il blocco del modello restava lì come un
 * workout, e al primo ritocco sovrascriveva la bozza a metà. La chiave la fa
 * ripartire da capo a ogni cambio (CreaModello.test.jsx).
 */
export default function CreateWorkout() {
  const [searchParams] = useSearchParams()
  // Se arrivano più parametri di Ritocca vince il primo di `modoRitocco` (non
  // succede nella pratica, ma va deciso: vedi `Costruttore`).
  const r = modoRitocco(searchParams)
  return <Costruttore key={searchParams.get('modello') ? `modello-${searchParams.get('modello')}-${searchParams.get('tipo') || ''}`
    : r ? `ritocco-${r.modo}-${r.id}-${searchParams.get('voce')}`
    : searchParams.get('da_tipo') ? `da-tipo-${searchParams.get('da_tipo')}` : 'workout'} />
}

/**
 * Quale «Ritocca» chiede l'indirizzo, e la sua bozza: `{ modo, id }` o `null`.
 * Precedenza: `bozza_settimana` > `bozza_workout` > `bozza_scheletro` > `riproposta`.
 * Con `modello` non c'è Ritocca.
 */
function modoRitocco(searchParams) {
  if (searchParams.get('modello')) return null
  for (const modo of ['bozza_settimana', 'bozza_workout', 'bozza_scheletro', 'riproposta']) {
    const id = searchParams.get(modo)
    if (id) return { modo, id }
  }
  return null
}

/**
 * Dove sta la bozza di ogni Ritocca, da cosa si riconosce che è ancora quella
 * aperta (il lunedì per la settimana, il momento di creazione per le altre),
 * dove si torna quando dietro non c'è una pagina dell'app, e cosa si dice se la
 * bozza è cambiata mentre il builder era aperto.
 */
const RITOCCHI = {
  bozza_settimana: { deposito: DEPOSITO_SETTIMANA, chiaveDi: b => b?.daLunedi, ripiego: id => `/athletes/${encodeURIComponent(id)}`, cambiata: BOZZA_CAMBIATA },
  bozza_workout: { deposito: DEPOSITO_WORKOUT, chiaveDi: b => b?.creata, ripiego: id => `/athletes/${encodeURIComponent(id)}`, cambiata: BOZZA_CAMBIATA },
  bozza_scheletro: { deposito: DEPOSITO_SCHELETRO, chiaveDi: b => b?.creata, ripiego: id => `/scheletri/${encodeURIComponent(id)}`,
    cambiata: 'La settimana è cambiata nel frattempo: riapri la seduta da lì.' },
  riproposta: { deposito: DEPOSITO_RIPROPOSTA, chiaveDi: b => b?.creata, ripiego: id => `/scheletri/${encodeURIComponent(id)}/riproponi`,
    cambiata: 'Il mese è cambiato nel frattempo: riapri la seduta dal mese.' },
}

/** La riga sotto la testata in Ritocca. */
function testoRitocco(modo, voce) {
  if (modo === 'bozza_settimana') return 'Stai ritoccando la bozza della settimana'
  if (modo === 'bozza_workout') return 'Stai ritoccando la bozza dei workout'
  if (modo === 'bozza_scheletro') {
    const g = GIORNI_SCHELETRO[giornoDiVoce(voce?.data)]
    return g ? `Stai scrivendo la seduta di ${g.toLowerCase()}` : 'Stai scrivendo una seduta della settimana'
  }
  const d = parseISO(voce?.data || '')
  const giorno = isValid(d) ? format(d, 'EEEE d', { locale: it }) : ''
  const settimana = Number.isInteger(voce?.settimana) ? `la settimana ${voce.settimana + 1}` : 'il mese'
  return `Stai ritoccando ${settimana}${giorno ? ` · ${giorno}` : ''}`
}

function Costruttore() {
  const [searchParams] = useSearchParams()
  // Aperto dalla tab bar il builder è una destinazione, non una pagina in cui
  // si è entrati: al passo 1 niente tasto indietro, come Calendario e Atleti.
  const daBarra = useLocation().state?.daBarra === true
  const editId = searchParams.get('edit')
  const duplicateId = searchParams.get('duplicate')
  const awId = searchParams.get('aw_id')
  const athleteId = searchParams.get('athlete_id')
  const sourceId = editId || duplicateId
  // Statistiche d'uso: da dove è partito questo workout (`workout_creato.da`). Vince il
  // primo modo che compare; mai niente di ciò che c'è scritto dentro.
  const origineWorkout = useRef(duplicateId ? 'duplica' : 'zero')
  const segnaOrigine = (da) => { if (origineWorkout.current === 'zero') origineWorkout.current = da }
  // «Modalità modello» (16/10/2026): il builder per UN blocco, da /modelli.
  // `nuovo` con `categoria`, o l'id di un modello da modificare. Qui dentro la
  // bozza del workout (`pushfit_workout_draft`) non si legge, non si scrive e
  // non si cancella: aprire un modello non deve toccare un workout a metà.
  const modello = searchParams.get('modello')
  const categoriaModello = searchParams.get('categoria')
  // «Allenamenti tipo» (16/12/2026): la stessa modalità, ma per una seduta
  // intera — più blocchi, fasi o gruppi, con l'aggiunta accesa. Un modello nuovo
  // lo dice l'indirizzo (`tipo=allenamento`), uno da modificare il suo contenuto
  // (`tipoLetto`, scritto quando arriva). `unPezzo` = un Blocco: il builder per
  // un pezzo solo, come prima.
  const [tipoLetto, setTipoLetto] = useState(false)
  const tipoAllenamento = (modello === 'nuovo' && searchParams.get('tipo') === 'allenamento') || tipoLetto
  const unPezzo = !!modello && !tipoAllenamento
  // «Ritocca» (Duplica settimana con IA, 06/12/2026): il builder su UNA voce
  // della bozza della settimana (`src/lib/bozzaSettimana.js`), che sta solo sul
  // dispositivo finché il coach non la assegna. Qui il salvataggio riscrive
  // quella voce e torna alla scheda dell'atleta: niente Supabase, niente
  // assegnazione, e la bozza del builder (`pushfit_workout_draft`) non si
  // legge, non si scrive e non si cancella, come nella modalità modello.
  // Dall'08/12/2026 la Ritocca vale anche per la bozza di «Prepara workout»
  // (`bozza_workout`, `src/lib/bozzaWorkout.js`), e dal 16/12/2026 per una
  // seduta dello scheletro in modifica (`bozza_scheletro`, id o `nuovo`) e per
  // una casella del mese della riproposta (`riproposta`, l'id dello scheletro):
  // `modoRitocco` e `RITOCCHI`. `ritocco` è l'id della bozza (vero = «siamo in
  // Ritocca»); il deposito dice DOVE sta la bozza.
  const modoR = modoRitocco(searchParams)
  const ritocco = modoR?.id ?? null
  // Solo il builder normale scrive la bozza (non i modelli né «Ritocca»).
  const tieneBozza = !modello && !ritocco
  const regoleRitocco = modoR ? RITOCCHI[modoR.modo] : null
  // Una seduta della settimana o del mese (review UX del 21/12/2026): il bottone
  // dice «Salva seduta», e salvando l'avviso dice dove è finita.
  const ritoccoSeduta = modoR?.modo === 'bozza_scheletro' || modoR?.modo === 'riproposta'
  const chiaveDi = (b) => regoleRitocco?.chiaveDi(b) ?? null
  const depositoRitocco = { deposito: regoleRitocco?.deposito ?? DEPOSITO_WORKOUT, chiaveDi }
  // «Usa in un workout nuovo» (Allenamenti tipo, 16/12/2026): da /modelli,
  // `?da_tipo=<id>` apre un workout NUOVO che parte con i pezzi di un
  // allenamento tipo. Con una modifica, una copia, un'assegnazione, un modello
  // o una Ritocca il parametro si ignora. Finché il modello non arriva il
  // builder aspetta (`tipoInArrivo`), come un modello da modificare.
  const daTipo = !sourceId && !awId && !modello && !ritocco ? searchParams.get('da_tipo') : null
  const [tipoInArrivo, setTipoInArrivo] = useState(!!daTipo)
  // Da «Assegna» di un allenamento salvato: dopo il salvataggio si sceglie a chi.
  const versoAssegna = !!daTipo && !athleteId && searchParams.get('assegna') === '1'
  // Si legge solo dopo la domanda sulla bozza (o subito, se non ce n'è).
  const [leggiTipo, setLeggiTipo] = useState(false)
  // Solo un intero non negativo scritto davvero: `Number('')` e `Number(null)`
  // fanno 0, e un link senza `voce` avrebbe aperto (e riscritto) la prima voce.
  const voceScritta = searchParams.get('voce') ?? ''
  const indiceVoce = /^\d+$/.test(voceScritta) ? Number(voceScritta) : -1
  // La voce come è arrivata, letta UNA volta all'apertura (la chiave del
  // builder lo rimonta per ogni voce): le sue `sections` fanno da base al
  // salvataggio (`isAutonomous` di un libero, chiavi che il builder non
  // conosce), e `ritoccoIniziale` è lo stato di partenza della pagina.
  // La chiave di confronto serve al salvataggio: si controlla che sia ancora la
  // stessa bozza, o si riscriverebbe la voce di un'altra.
  const [{ voce: voceDiPartenza, chiaveConfronto }] = useState(() => {
    const bozza = ritocco && indiceVoce >= 0 ? depositoRitocco.deposito.leggi(ritocco) : null
    return { voce: bozza?.voci?.[indiceVoce] ?? null, chiaveConfronto: bozza ? chiaveDi(bozza) : null }
  })
  // StrictMode esegue due volte l'effetto d'apertura: senza questa guardia la
  // voce persa farebbe due avvisi e due passi indietro, uscendo dalla scheda.
  const voceGiaPersa = useRef(false)
  const [ritoccoIniziale] = useState(() => (voceDiPartenza ? statoDaVoce(voceDiPartenza) : null))
  // Da dove viene la bozza: una modifica salva SOPRA l'originale, una copia no.
  const modoBozza = editId ? 'modifica' : duplicateId ? 'copia' : 'nuovo'
  // Il workout è arrivato (o non c'era niente da caricare): da qui in poi un
  // cambiamento è del coach, non del caricamento.
  // Con `da_tipo` si aspetta l'allenamento tipo, e i suoi pezzi contano come
  // aggiunti dal coach: la bozza li tiene subito (vedi la lettura di `da_tipo`).
  const [caricato, setCaricato] = useState(!sourceId && !daTipo)
  const bozzaDiPartenza = useRef(null)
  const defaultDate = searchParams.get('date')
  // Aperto da una lezione del centro (piano 2 del Centro, Task 6): il workout
  // nasce del centro, si assegna alle lezioni e si torna alla settimana.
  // Con una modifica, un atleta o un modello i parametri si ignorano: un
  // workout non è di un atleta e di una lezione insieme.
  const lezioniCentro = !editId && !awId && !athleteId && !modello && !ritocco
    ? (searchParams.get('lezioni') || '').split(',').filter(Boolean)
    : []
  const centroId = lezioniCentro.length ? searchParams.get('centro') : null
  const [nomeCentro, setNomeCentro] = useState('')
  useEffect(() => {
    if (!centroId) return undefined
    let vivo = true
    leggiCentro(centroId).then(r => { if (vivo) setNomeCentro(r.centro?.nome || '') }).catch(() => {})
    return () => { vivo = false }
  }, [centroId])

  const [step, setStep] = useState(modello || ritocco || daTipo ? 2 : 1) // 1=tipo, 2=build
  // Il foglio «Nome e data» del passo 2 (telefono).
  const [foglioNomeData, setFoglioNomeData] = useState(false)
  // Sul desktop nome e data stanno nella colonna di sinistra, accanto ai blocchi
  // (src/components/CreaWorkoutDesktop.jsx). Il passo 1 — la categoria come
  // domanda — c'è solo per un workout NUOVO (05/12/2026): prima si partiva da
  // Hyrox, e si poteva chiedere all'IA un workout della categoria sbagliata,
  // sprecando crediti. Modifica e duplica la categoria ce l'hanno già.
  const { role, user: utente, nome: nomeAccount } = useAuth() || {}
  // Un modello (Blocco o allenamento tipo) non ha data né atleti: anche sul
  // desktop basta la colonna del telefono.
  const schermoLargo = useSchermoLargo()
  const desktop = !modello && eDesktop(schermoLargo, role)
  const passo = desktop && sourceId ? 2 : step
  // Serve al fondo pagina: con la tastiera aperta la tab bar non c'è, e lo
  // spazio che le era riservato terrebbe la barra sospesa sopra un vuoto.
  const tastieraAperta = useTastieraAperta()
  const [title, setTitle] = useState(ritoccoIniziale?.title ?? '')
  // Il nome che il workout prende se il campo resta vuoto: i candidati vengono
  // dal contenuto (`src/lib/nomeCasuale.js`), il seme sceglie quale, e il dado
  // cambia il seme. Riaperto in modifica resta quello già salvato
  // (`nomeFissato`) finché i blocchi lo giustificano, e al salvataggio non
  // conta come «già usato» da un altro workout (`nomeDiPartenza`).
  const [semeNome, setSemeNome] = useState(() => nuovoSeme())
  const [nomeFissato, setNomeFissato] = useState(ritoccoIniziale?.nomeFissato ?? null)
  const nomeDiPartenza = useRef(null)
  const [date, setDate] = useState(voceDiPartenza?.data || defaultDate || format(new Date(), 'yyyy-MM-dd'))
  // Una seduta dello scheletro non ha una data ma un giorno della settimana
  // (`data` = «g<giorno>-<n>»): è quello che si mostra al posto della data.
  const giornoScheletro = modoR?.modo === 'bozza_scheletro' ? (GIORNI_SCHELETRO[giornoDiVoce(date)] ?? null) : null
  const [workoutIntensity, setWorkoutIntensity] = useState(ritoccoIniziale?.workoutIntensity ?? '5')
  const [category, setCategory] = useState(ritoccoIniziale?.category
    ?? (modello === 'nuovo' && CATEGORIE_MODELLI.includes(categoriaModello) ? categoriaModello : 'Hyrox'))
  const [blocks, setBlocks] = useState(ritoccoIniziale?.blocks ?? [])
  const [blockPickerOpen, setBlockPickerOpen] = useState(false)
  // Sul desktop la scelta del tipo e poi i numeri del blocco sono lo stesso
  // pannello a destra che cambia contenuto: il secondo non deve rientrare
  // scorrendo (src/index.css, `.pannello-segue`).
  const pannelloSegue = () => {
    document.documentElement.classList.add('pannello-segue')
    setTimeout(() => document.documentElement.classList.remove('pannello-segue'), 900)
  }
  // Il blocco appena scelto nel picker, NON ancora nella lista (12/10/2026):
  // prima chiede i suoi numeri (tempo, round…) e entra solo con «Aggiungi
  // blocco». Chiudere il foglio senza confermare lo scarta.
  const [bloccoInArrivo, setBloccoInArrivo] = useState(null)
  const [parametroInArrivo, setParametroInArrivo] = useState(null)
  const [aiModalOpen, setAiModalOpen] = useState(false)
  // Registrazione aperta (spec §8): con l'IA non abilitata la card resta, col
  // lucchetto, e il tocco apre il foglio che lo spiega: nessuna chiamata.
  const { abilitata: iaAbilitata } = useIaAbilitata()
  const [iaBloccataAperta, setIaBloccataAperta] = useState(false)
  // «Da un'immagine»: l'immagine scelta, e con lei si apre il foglio che la legge.
  // ⚠️ Il campo file sta QUI e non nel foglio: il foglio è pigro, e il
  // selettore si apre solo da un campo che esiste già al momento del tocco.
  const [immagineScelta, setImmagineScelta] = useState(null)
  const inputImmagine = useRef(null)
  const conImmagine = useMemo(() => fotoDisponibile(), [])
  const scegliImmagine = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setImmagineScelta(file)
  }
  // L'ultima modifica fatta dall'IA: i blocchi di prima e quelli che ha
  // scritto. «Annulla» si vede solo finché la lista è ESATTAMENTE quella
  // scritta dall'IA (stesso riferimento): al primo ritocco a mano sparisce,
  // così annullare non butta via anche il lavoro fatto dopo.
  const [modificaIA, setModificaIA] = useState(null)
  // Gli id dei blocchi di una simulazione Hyrox appena scritta senza categoria:
  // apre «Che categoria?» (src/lib/simulazioneHyrox.js).
  const [garaSenzaCategoria, setGaraSenzaCategoria] = useState(null)
  // I blocchi aperti. Un INSIEME e non un id solo dal 12/10/2026: i blocchi
  // scritti dall'IA arrivano tutti aperti, perché il coach li deve rileggere
  // uno per uno — e aprirli a mano, uno alla volta, era la prima cosa che
  // faceva dopo ogni generazione. A mano invece resta una fisarmonica: aprire
  // un blocco chiude gli altri (`bloccoToggle`).
  // ⚠️ Ogni modifica è un Set NUOVO: lo stesso riferimento non farebbe
  // ripartire né il render né l'effetto che porta il blocco sotto gli occhi.
  // «Ritocca» apre l'ultimo blocco, come una modifica.
  const [bloccoAperti, setBloccoAperti] = useState(() => new Set(ritoccoIniziale?.blocks?.length
    ? [ritoccoIniziale.blocks[ritoccoIniziale.blocks.length - 1].id] : []))
  const apriSolo = useCallback((ids) => setBloccoAperti(new Set(ids)), [])
  const draggedBlockIdx = useRef(null)

  // ⚠️ Aggiungere un blocco CHIUDE quello aperto prima, quindi la pagina si
  // accorcia di colpo e il blocco nuovo — che sta in fondo alla lista — finisce
  // fuori schermo: il coach lo crea e non lo vede. Qui si segna quale mostrare,
  // e un effetto lo porta sotto gli occhi dopo che il layout si è assestato.
  // Un ref e non uno stato: non è mai letto durante il render, ed evita il giro
  // in più (stessa ragione di `draggedBlockIdx`).
  const bloccoDaMostrare = useRef(null)
  
  // Running
  const [runningSteps, setRunningSteps] = useState(ritoccoIniziale?.runningSteps ?? [])
  const [runningPickerOpen, setRunningPickerOpen] = useState(false)
  const [editingStep, setEditingStep] = useState(null)
  const draggedStepIdx = useRef(null)

  // Gym: i gruppi della scheda da palestra (`sections.gym`, src/lib/gym.js)
  const [gymGroups, setGymGroups] = useState(ritoccoIniziale?.gymGroups ?? [])
  const [tipoDaSalvare, setTipoDaSalvare] = useState(false) // il foglio «Salva come allenamento tipo»
  const [daSalvare, setDaSalvare] = useState(null) // { categoria, blocco } per «Salva come modello»

  // Note + pause
  const [coachNotes, setCoachNotes] = useState(ritoccoIniziale?.coachNotes ?? '')
  // Note aggiuntive e glossario cambiati SOLO per questo workout (`sections.pdf`);
  // null = vale la base del coach (src/lib/templatePdf.js).
  const [pdfWorkout, setPdfWorkout] = useState(ritoccoIniziale?.pdfWorkout ?? null)
  const [pdfDiPartenza, setPdfDiPartenza] = useState(null)
  const [creatoDa, setCreatoDa] = useState(null)

  // Modal Salvataggio
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [isSavingAsNew, setIsSavingAsNew] = useState(false)
  const [newWorkoutName, setNewWorkoutName] = useState('')
  // Chi riceve il workout se lo si sovrascrive, e l'atleta da cui si è entrati in
  // modifica. Servono alla finestra di salvataggio per dire cosa cambia a CHI:
  // «Sovrascrivi» e «Salva come nuovo» hanno conseguenze opposte sugli atleti, e
  // il coach le deve leggere prima di scegliere, non scoprirle dopo.
  const [atletiAssegnati, setAtletiAssegnati] = useState(null)
  // Le note del coach come sono arrivate dal workout di partenza: «Salva come
  // nuovo» le lascia sull'originale (12/10/2026), salvo che il coach le abbia
  // riscritte qui dentro — quelle sono della copia.
  const [noteDiPartenza, setNoteDiPartenza] = useState('')
  // «Solo per <nome>» o «Per tutto il gruppo» (Scheletri §2.4): dopo «Sovrascrivi»
  // riuscito su una copia di un gruppo. { nome, daAggiornare, fatte, contenuto, dest }
  const [perChi, setPerChi] = useState(null)

  const navigate = useNavigate()
  // «Ritocca» torna alla pagina da cui è partito (la scheda dell'atleta, la
  // settimana dello scheletro, il mese della riproposta): `RITOCCHI[…].ripiego`.
  const indietro = useIndietro(modello ? (tipoAllenamento ? '/modelli?tipo=allenamento' : '/modelli') : ritocco ? regoleRitocco.ripiego(ritocco) : '/')

  // Modalità modello: il nome (vuoto = quello proposto dal blocco, come il nome
  // generato del workout) e com'era il modello all'apertura, per sapere se
  // uscendo c'è qualcosa da perdere.
  const [nomeModello, setNomeModello] = useState(null) // null = non scritto: vale quello proposto
  const [modelloDiPartenza, setModelloDiPartenza] = useState(null)
  const [salvandoModello, setSalvandoModello] = useState(false)

  // Hook touch per riordinare i BLOCCHI HYROX
  // ⚠️ useTouchDrag memoizza getTouchHandlers su onReorder: con un'arrow inline
  // qui, touchHandlers cambierebbe identità a ogni render e annullerebbe memo.
  const riordinaBlocchi = useCallback((from, to) => setBlocks(prev => moveElement(prev, from, to)), [])
  const { getTouchHandlers: getBlockTouchHandlers } = useTouchDrag({ onReorder: riordinaBlocchi })

  // ── Gestori di HyroxBlock, tutti stabili (BACKLOG #15) ──────────────────
  // Nessuno cattura `blocks` o `idx`: lavorano per id dentro un aggiornamento
  // funzionale. Se qui torna un'arrow inline, React.memo sul figlio smette di
  // servire senza che niente lo segnali — tranne HyroxBlockMemo.test.jsx.
  const bloccoToggle = useCallback((id) => {
    setBloccoAperti(prev => {
      if (prev.has(id)) {
        // Chiudere toglie SOLO questo: gli altri aperti (per esempio i blocchi
        // appena scritti dall'IA) restano come sono.
        bloccoDaMostrare.current = null
        const resto = new Set(prev)
        resto.delete(id)
        return resto
      }
      // ⚠️ Aprire un blocco CHIUDE quelli aperti prima. Se quello stava più in
      // ALTO nella lista, la pagina si accorcia sopra la testa del coach e il
      // blocco appena toccato scivola fuori schermo verso l'alto: a schermo non
      // sembra uno scorrimento, sembra che il blocco si sia aperto al contrario.
      // Segnalato dal committente il 15/09/2026. Si segna quale riportare sotto
      // gli occhi; a portarcelo è l'effetto su [blocks, bloccoAperti].
      bloccoDaMostrare.current = id
      return new Set([id])
    })
    // ⚠️ La scrittura del ref sta dentro l'updater perché `bloccoAperti` non può
    // entrare nelle dipendenze: questo gestore deve restare un riferimento
    // stabile o `React.memo` su HyroxBlock smette di servire (§9-quinquies).
    // È idempotente, quindi il doppio invio di StrictMode non cambia nulla.
  }, [])

  // onUpdate riceve il blocco intero: l'id è già dentro, niente da passare.
  // `nuovo` può anche essere una funzione del blocco com'è ora (con `id`): serve
  // all'«Annulla» di un esercizio tolto, che non deve riscrivere un blocco vecchio.
  const bloccoUpdate = useCallback((nuovo, id) => {
    setBlocks(prev => prev.map(b => (typeof nuovo === 'function'
      ? (b.id === id ? nuovo(b) : b)
      : (b.id === nuovo.id ? nuovo : b))))
  }, [setBlocks])

  // Eliminare un blocco non chiede niente, ma si disfa (review UX del 20/12/2026).
  const bloccoRemove = useCallback((id) => {
    togliConAnnulla(setBlocks, id, 'Blocco eliminato')
  }, [setBlocks])

  const bloccoMoveUp = useCallback((id) => {
    setBlocks(prev => {
      const i = prev.findIndex(b => b.id === id)
      return i > 0 ? moveElement(prev, i, i - 1) : prev
    })
  }, [])

  const bloccoMoveDown = useCallback((id) => {
    setBlocks(prev => {
      const i = prev.findIndex(b => b.id === id)
      return i >= 0 && i < prev.length - 1 ? moveElement(prev, i, i + 1) : prev
    })
  }, [])

  const bloccoDuplicate = useCallback((id) => {
    setBlocks(prev => {
      const i = prev.findIndex(b => b.id === id)
      if (i === -1) return prev
      const copia = JSON.parse(JSON.stringify(prev[i]))
      copia.id = Math.random()
      if (copia.exercises) copia.exercises = copia.exercises.map(ex => ({ ...ex, id: Math.random() }))
      const nuovi = [...prev]
      nuovi.splice(i + 1, 0, copia)
      return nuovi
    })
  }, [])

  const bloccoDuplicaEsercizio = useCallback((id, esercizio) => {
    setBlocks(prev => prev.map(b => (b.id === id
      ? { ...b, exercises: [...(b.exercises || []), { ...esercizio, id: Math.random() }] }
      : b)))
  }, [])

  /** Mette il blocco in fondo alla lista, aperto e sotto gli occhi. */
  const aggiungiBlocco = (nuovo) => {
    setBlocks(prev => [...prev, nuovo])
    apriSolo([nuovo.id])
    bloccoDaMostrare.current = nuovo.id
    segnalaTutorial('blocco-aggiunto')
  }

  /**
   * Quello che `FoglioDaTesto` ha letto da un workout scritto (src/lib/leggiWorkout.js).
   * I blocchi passano da `preparaBlocchiIA` come quelli dell'IA: id nuovi e
   * intensità di partenza. Le righe non capite vanno nelle note del coach,
   * IN CODA a quello che c'era: non si sovrascrive una nota già scritta.
   */
  const usaDaTesto = ({ blocchi, fasi, note, sostituisci }) => {
    if (note) setCoachNotes(prev => (prev.trim() ? `${prev.trimEnd()}\n${note}` : note))
    segnaOrigine('testo_scritto')
    if (fasi) {
      const nuove = fasi.map(f => ({ ...f, id: Math.random() }))
      setRunningSteps(prev => (sostituisci ? nuove : [...prev, ...nuove]))
      return
    }
    const nuovi = preparaBlocchiIA(blocchi)
    if (nuovi.length === 0) return
    if (sostituisci) {
      setModificaIA({ categoria: 'Hyrox', prima: blocks, dopo: nuovi, daTesto: true })
      setBlocks(nuovi)
    } else {
      setBlocks(prev => [...prev, ...nuovi])
    }
    // Tutti aperti, come quelli dell'IA: sono da rileggere uno per uno.
    apriSolo(nuovi.map(b => b.id))
    bloccoDaMostrare.current = nuovi[0].id
  }

  const bloccoDragStart = useCallback((i) => { draggedBlockIdx.current = i }, [])
  const bloccoDragEnter = useCallback((i) => {
    const da = draggedBlockIdx.current
    if (da !== null && da !== i) {
      setBlocks(prev => moveElement(prev, da, i))
      draggedBlockIdx.current = i
    }
  }, [])
  const bloccoDragEnd = useCallback(() => { draggedBlockIdx.current = null }, [])

  useEffect(() => {
    const id = bloccoDaMostrare.current
    if (id === null) return
    bloccoDaMostrare.current = null
    // Un frame di attesa: il blocco appena aperto sta ancora montando il suo
    // corpo, e senza questo si scorre verso una posizione che cambia subito dopo.
    requestAnimationFrame(() => {
      // La chiamata è opzionale anche sul metodo: un TypeError dentro un rAF
      // non fa fallire niente, sparisce e basta — che è il modo peggiore di
      // scoprire che un ambiente non implementa scrollIntoView.
      document.querySelector(`[data-blocco-id="${id}"]`)
        ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    })
    // ⚠️ `bloccoAperti` è nelle dipendenze quanto `blocks`: aprire un blocco che
    // c'era già non tocca la lista, quindi con le sole `[blocks]` l'effetto non
    // scatterebbe mai e il titolo resterebbe fuori schermo. Chi compila i
    // parametri di un blocco già aperto non cambia nessuna delle due, e infatti
    // la pagina non si muove — c'è un test che lo pretende.
  }, [blocks, bloccoAperti])

  // Hook touch per riordinare le FASI RUNNING
  // Come per i blocchi: getTouchHandlers è memoizzato su onReorder, quindi
  // un'arrow inline qui renderebbe instabile la prop touchHandlers.
  const riordinaFasi = useCallback((from, to) => setRunningSteps(prev => moveElement(prev, from, to)), [])
  const { getTouchHandlers: getStepTouchHandlers } = useTouchDrag({ onReorder: riordinaFasi })

  // ── Gestori di RunningStepRow, tutti stabili (BACKLOG #15-bis) ─────────
  // Il contratto era già adatto: ricevono indice o id, quindi non serviva
  // cambiarlo. Bastava non richiudersi su `runningSteps`.
  const faseRemove = useCallback((id) => {
    togliConAnnulla(setRunningSteps, id, 'Fase eliminata')
  }, [setRunningSteps])

  // moveElement ignora già gli indici fuori intervallo: nessun controllo qui,
  // o sarebbe una protezione che non protegge (verificato il 26/08/2026).
  const faseMoveUp = useCallback((i) => {
    setRunningSteps(prev => moveElement(prev, i, i - 1))
  }, [])

  const faseMoveDown = useCallback((i) => {
    setRunningSteps(prev => moveElement(prev, i, i + 1))
  }, [])

  const faseEdit = useCallback((fase) => {
    setEditingStep(fase)
    setRunningPickerOpen(true)
  }, [])

  const faseDuplicate = useCallback((fase) => {
    setRunningSteps(prev => [...prev, { ...fase, id: Math.random() }])
  }, [])

  // «Salva come modello»: un foglio solo per Hyrox e Corsa. Le callback hanno
  // dipendenze vuote, o HyroxBlock e RunningStepRow (memo) si ridisegnerebbero
  // tutti a ogni tasto (HyroxBlockMemo.test, RunningStepRowMemo.test).
  const bloccoSalvaModello = useCallback((blocco) => setDaSalvare({ categoria: 'Hyrox', blocco }), [])
  const faseSalvaModello = useCallback((fase) => setDaSalvare({ categoria: 'Running', blocco: fase }), [])

  const faseDragStart = useCallback((i) => { draggedStepIdx.current = i }, [])
  const faseDragEnter = useCallback((i) => {
    const da = draggedStepIdx.current
    if (da !== null && da !== i) {
      setRunningSteps(prev => moveElement(prev, da, i))
      draggedStepIdx.current = i
    }
  }, [])
  const faseDragEnd = useCallback(() => { draggedStepIdx.current = null }, [])


  // Se editId o duplicateId sono presenti, carichiamo i dati del workout
  useEffect(() => {
    // Modalità modello: niente workout da caricare e, soprattutto, niente bozza.
    if (modello) return
    // «Ritocca»: la voce viene dalla bozza della settimana, non dal database,
    // e la bozza del builder non si guarda nemmeno (niente «Bozza Trovata»).
    if (ritocco) {
      // La voce è già nello stato (letta all'apertura). Se non c'è più — bozza
      // assegnata o annullata da un'altra scheda, indice storto — si torna indietro.
      if (!voceDiPartenza && !voceGiaPersa.current) {
        voceGiaPersa.current = true
        mostraErrore(VOCE_PERSA)
        indietro()
      }
      return
    }
    // «Usa in un workout nuovo» (`?da_tipo=`): una bozza a metà si propone
    // PRIMA, come sempre. «Conferma» la ripristina e l'allenamento tipo non si
    // legge; «Annulla» la scarta e si parte dall'allenamento tipo. Senza bozza
    // si parte subito dall'allenamento tipo. Saltare la domanda perdeva la
    // bozza in silenzio: la prima modifica, «Sì, esci» o il salvataggio la
    // cancellavano.
    const avvia = () => (daTipo ? setLeggiTipo(true) : fetchWorkoutToEdit())
    const fetchWorkoutToEdit = async () => {
      if (!sourceId) return
      const { data, error } = await supabase.from('workouts').select('*').eq('id', sourceId).single()
      if (error || !data) { setCaricato(true); return }

      // Il codice in coda al titolo non sta nel campo: si rigenera al
      // salvataggio. Un nome generato non sta nel campo nemmeno lui: in
      // modifica resta quello. Una copia parte SEMPRE senza nome, e al
      // salvataggio ne prende uno nuovo dai blocchi, diverso dall'originale —
      // anche se l'originale aveva un nome scritto a mano. Niente più
      // «(Copia)» (richiesta del committente, 26/10/2026).
      const { nome } = separaCodice(data.title)
      const sezioni = data.sections || {}
      const candidati = candidatiNome({
        category: sezioni.category || (sezioni.steps ? 'Running' : 'Hyrox'),
        blocks: sezioni.blocks || [], steps: sezioni.steps || [], gym: sezioni.gym || [],
      })
      if (duplicateId) {
        setTitle('')
      } else if (eNomeGenerato(nome, candidati)) {
        setTitle('')
        setNomeFissato(nome); nomeDiPartenza.current = nome
      } else {
        setTitle(nome)
      }
      // Una copia parte SENZA le note del coach (richiesta del committente,
      // 12/10/2026): erano scritte per gli atleti dell'originale. Tranne in
      // Custom, dove le note SONO l'allenamento.
      const eCustom = sezioni.category === 'Custom'
      setNoteDiPartenza(data.coach_notes || '')
      setCoachNotes(duplicateId && !eCustom ? '' : (data.coach_notes || ''))
      
      // Le note aggiuntive scritte per l'originale non passano alla copia; il glossario sì.
      const pdf = sezioni.pdf ?? null
      setPdfDiPartenza(pdf)
      setPdfWorkout(duplicateId ? scelteDellaCopia(pdf) : pdf)
      if (!duplicateId) setCreatoDa(data.creato_da ?? null)

      let loadedDate = data.date
      if (awId && !duplicateId) {
        const { data: awData } = await supabase.from('athlete_workouts')
          .select('completed_date').eq('id', awId).single()
        if (awData) loadedDate = awData.completed_date
      }
      if (!duplicateId) setDate(loadedDate)
      
      const s = data.sections || {}
      if (s.blocks || s.steps || s.category) {
        setBlocks(s.blocks || [])
        setRunningSteps(s.steps || [])
        setGymGroups(s.gym || [])
        setWorkoutIntensity(s.intensity || '5')
        setCategory(s.category || (s.steps ? 'Running' : 'Hyrox'))
        if (s.blocks && s.blocks.length > 0) {
          setBloccoAperti(new Set([s.blocks[s.blocks.length - 1].id]))
        }
      } else {
        const migratedBlocks = []
        if (s.warmup) migratedBlocks.push({ id: Math.random(), type: 'WarmUp', params: { duration: s.warmup.duration }, notes: s.warmup.notes })
        if (s.cashIn && s.cashIn.length > 0) migratedBlocks.push({ id: Math.random(), type: 'Cash In', exercises: s.cashIn })
        if (s.main) {
          if (s.main.type === 'Running') {
             setCategory('Running')
             setRunningSteps(s.main.steps || [])
          } else {
             setCategory('Hyrox')
             migratedBlocks.push({
               id: Math.random(),
               type: s.main.type === 'EMOM' && s.main.params?.on ? 'ON/OFF' : s.main.type,
               params: s.main.params || {},
               exercises: s.main.exercises || []
             })
          }
        }
        if (s.cashOut && s.cashOut.length > 0) migratedBlocks.push({ id: Math.random(), type: 'Cash Out', exercises: s.cashOut })
        
        setBlocks(migratedBlocks)
        setWorkoutIntensity(s.intensity || '5')
        if (migratedBlocks.length > 0) {
          setBloccoAperti(new Set([migratedBlocks[migratedBlocks.length - 1].id]))
        }
      }
      setStep(2)
      setCaricato(true)
    }

    const draftStr = bozzaInPausa() ? null : localStorage.getItem(CHIAVE_BOZZA_WORKOUT)
    if (draftStr) {
      try {
        const draft = JSON.parse(draftStr)
        // ⚠️ Si confronta anche il MODO, non solo il workout di partenza. Una
        // bozza nata da «Duplica» e riproposta dentro «Modifica» dello stesso
        // workout caricava la copia — titolo «(Copia)» compreso — su una
        // schermata che salva SOPRA l'originale, cioè sopra il workout di
        // tutti gli atleti a cui era assegnato. Una bozza senza modo è di
        // prima della correzione: non si sa da dove viene, e si scarta.
        if ((draft.sourceId || null) === (sourceId || null) && draft.modo === modoBozza) {
          // ⚠️ «Conferma» chiama `onConfirm` e POI anche `onCancel` (l'onClose
          // di CustomConfirm qui sotto ripassa da `onCancel`): senza questa
          // guardia il ripristino cancellerebbe la bozza e, con `da_tipo`,
          // metterebbe comunque l'allenamento tipo.
          let deciso = false
          setConfirmInfo({
            title: 'Riprendere la bozza?',
            message: 'Hai un allenamento non salvato. Puoi riprenderlo da dove eri rimasto, o ricominciare da capo.',
            confirmLabel: 'Riprendi bozza',
            cancelLabel: 'Ricomincia',
            onConfirm: () => {
              deciso = true
              setTipoInArrivo(false)
              setTitle(draft.title || '')
              setDate(draft.date || format(new Date(), 'yyyy-MM-dd'))
              setWorkoutIntensity(draft.workoutIntensity || '5')
              setCategory(draft.category || 'Hyrox')
              setBlocks(draft.blocks || [])
              setRunningSteps(draft.runningSteps || [])
              setGymGroups(draft.gymGroups || [])
              setCoachNotes(draft.coachNotes || '')
              setPdfWorkout(draft.pdfWorkout ?? null)
              if (draft.title || draft.blocks?.length || draft.runningSteps?.length || draft.gymGroups?.length) setStep(2)
              // La bozza ripristinata È già una modifica: non diventa il punto
              // di riferimento, o la si cancellerebbe al primo render.
              bozzaDiPartenza.current = ''
              setCaricato(true)
              setConfirmInfo(null)
            },
            onCancel: () => {
              if (deciso) return
              deciso = true
              togliBozzaWorkout()
              setConfirmInfo(null)
              avvia()
            }
          })
          return
        } else {
          togliBozzaWorkout()
        }
      } catch {
        togliBozzaWorkout()
      }
    }
    avvia()
  }, [sourceId, duplicateId])

  // Modalità modello: una categoria che non ha modelli, o un id che non c'è
  // più (cancellato, o di un altro coach), riportano a /modelli.
  useEffect(() => {
    if (!modello) return undefined
    if (modello === 'nuovo') {
      if (!CATEGORIE_MODELLI.includes(categoriaModello)) navigate('/modelli', { replace: true })
      return undefined
    }
    let vivo = true
    leggiModello(modello)
      .then(m => {
        if (!vivo) return
        if (!m) {
          mostraErrore('Questo modello non c\'è più.')
          navigate('/modelli', { replace: true })
          return
        }
        // Un allenamento tipo porta tutti i suoi pezzi (id nuovi ovunque); un
        // Blocco uno solo. Si apre solo il primo blocco Hyrox.
        const tipo = eAllenamentoTipo(m)
        const pezzi = tipo ? pezziDaAllenamentoTipo(m) : [bloccoDaModello(m)]
        const b = m.categoria === 'Hyrox' ? pezzi : []
        const r = m.categoria === 'Running' ? pezzi : []
        const g = m.categoria === 'Gym' ? pezzi : []
        setTipoLetto(tipo)
        setCategory(m.categoria)
        setBlocks(b)
        setRunningSteps(r)
        setGymGroups(g)
        if (b.length) apriSolo([b[0].id])
        setNomeModello(m.nome)
        setModelloDiPartenza(JSON.stringify({ n: m.nome, b, r, g }))
      })
      .catch(e => {
        console.warn('Modello non caricato:', e)
        if (!vivo) return
        mostraErrore('Non riesco a caricare il modello. Controlla la connessione e riprova.')
        navigate('/modelli', { replace: true })
      })
    return () => { vivo = false }
  }, [modello, categoriaModello, navigate, apriSolo])

  // `?da_tipo=`: i pezzi dell'allenamento tipo, con id nuovi, nella sua
  // categoria. Un id che non c'è più (cancellato, di un altro coach, o un
  // Blocco) lo dice e lascia il builder vuoto di sempre: niente schermata bianca.
  useEffect(() => {
    if (!daTipo || !leggiTipo) return undefined
    let vivo = true
    leggiModello(daTipo)
      .then(m => {
        if (!vivo) return
        if (!eAllenamentoTipo(m)) {
          mostraErrore('Questo allenamento non c\'è più.')
          return
        }
        const pezzi = pezziDaAllenamentoTipo(m)
        setCategory(m.categoria)
        if (m.categoria === 'Hyrox') setBlocks(pezzi)
        else if (m.categoria === 'Running') setRunningSteps(pezzi)
        else setGymGroups(pezzi)
        if (pezzi.length) {
          apriSolo([pezzi[0].id])
          bloccoDaMostrare.current = pezzi[0].id
        }
        if (origineWorkout.current === 'zero') origineWorkout.current = 'modello'
        // Un workout aperto da un allenamento tipo è un lavoro da tenere, come
        // uno nuovo con dei pezzi aggiunti a mano: la bozza si scrive subito
        // (riferimento vuoto, come una bozza ripristinata). Le uscite con
        // `data-tiene-bozza` («Gestisci in Modelli») escono
        // senza chiedere perché «la bozza conserva il workout»: senza questa
        // riga non lo conservava, e il workout appena aperto si perdeva.
        // Una bozza che c'era non si tocca: qui si arriva solo dopo «Bozza
        // Trovata» → «Annulla», o senza bozza.
        bozzaDiPartenza.current = ''
      })
      .catch(e => {
        console.warn('Allenamento tipo non caricato:', e)
        if (vivo) mostraErrore('Non riesco a caricare l\'allenamento. Controlla la connessione e riprova.')
      })
      .finally(() => {
        if (!vivo) return
        setTipoInArrivo(false)
        setCaricato(true)
      })
    return () => { vivo = false }
  }, [daTipo, leggiTipo, apriSolo])

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [pendingPath, setPendingPath] = useState(null)
  const [alertInfo, setAlertInfo] = useState(null)
  const [confirmInfo, setConfirmInfo] = useState(null)

  // Modalità modello: il blocco unico (o, in un allenamento tipo, tutti i
  // pezzi della categoria), il nome che verrà salvato (scritto dal coach, o
  // proposto dal contenuto finché non lo scrive) e se c'è da perdere qualcosa.
  const pezziModello = !modello ? []
    : category === 'Hyrox' ? blocks : category === 'Running' ? runningSteps : gymGroups
  const bloccoModello = unPezzo ? pezziModello[0] : null
  const nomeDelModello = nomeModello ?? (tipoAllenamento ? nomePropostoTipo(category, pezziModello)
    : bloccoModello ? nomeProposto(category, bloccoModello) : '')
  const modelloCambiato = modello && (modelloDiPartenza === null
    ? pezziModello.length > 0 || nomeModello !== null
    : JSON.stringify({ n: nomeModello, b: blocks, r: runningSteps, g: gymGroups }) !== modelloDiPartenza)

  // Un modello da leggere (non `nuovo`) che non è ancora arrivato: fino ad allora
  // la categoria non si sa, e un builder vuoto da riempire sarebbe una bugia.
  const inAttesaModello = (!!modello && modello !== 'nuovo' && modelloDiPartenza === null) || tipoInArrivo

  // «Ritocca»: la voce ha sempre un contenuto, quindi conta solo se è cambiata
  // da come è arrivata (altrimenti uscire chiederebbe sempre «Sei sicuro?»).
  // Stesse chiavi, nello stesso ordine, di `statoDaVoce`: anche il dado sul nome
  // generato (`nomeFissato` → null) è un cambiamento.
  const ritoccoCambiato = !!ritoccoIniziale && JSON.stringify({
    title, nomeFissato, workoutIntensity, category, blocks, runningSteps, gymGroups, coachNotes, pdfWorkout,
  }) !== JSON.stringify(ritoccoIniziale)
  const hasUnsavedChanges = modello ? !!modelloCambiato
    : ritocco ? ritoccoCambiato
    : title.trim() !== '' || blocks.length > 0 || runningSteps.length > 0 || gymGroups.length > 0

  // 0. Salvataggio automatico bozza in locale
  //
  // ⚠️ La bozza si scrive solo quando il coach ha CAMBIATO qualcosa rispetto a
  // ciò che ha aperto. Prima si scriveva appena il workout era caricato, quindi
  // aprire «Duplica» o «Modifica» e richiudere l'app lasciava una bozza di un
  // lavoro che non esisteva — e la si ritrovava proposta la volta dopo.
  // Il riferimento è il primo stato completo dopo il caricamento.
  useEffect(() => {
    if (modello || ritocco || !caricato || saved) return
    const corpo = { title, date, workoutIntensity, category, blocks, runningSteps, gymGroups, coachNotes, pdfWorkout }
    const firma = JSON.stringify(corpo)
    if (bozzaDiPartenza.current === null) { bozzaDiPartenza.current = firma; return }
    if (firma === bozzaDiPartenza.current) {
      // Tornato com'era aperto: non c'è più niente da ripristinare.
      if (sourceId) togliBozzaWorkout()
      return
    }
    if (hasUnsavedChanges && !bozzaInPausa()) {
      scriviJson(CHIAVE_BOZZA_WORKOUT, { sourceId: sourceId || null, modo: modoBozza, ...corpo })
    }
  }, [title, date, workoutIntensity, category, blocks, runningSteps, gymGroups, coachNotes, pdfWorkout, sourceId, modoBozza, hasUnsavedChanges, saved, caricato, modello, ritocco])

  useEffect(() => {
    if (saved && !modello && !ritocco) togliBozzaWorkout()
  }, [saved, modello, ritocco])

  // Il gesto del dito in corso, per il blocco del «tira giù» qui sotto. In un
  // ref e non dentro l'effetto: se l'effetto si riregistra a metà gesto, il
  // punto di partenza non deve ripartire da zero.
  const gestoDito = useRef({ x: 0, y: 0, direzione: null })

  useEffect(() => {
    // 1. Intercetta chiusura/aggiornamento del tab del browser
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges && !saved) {
        e.preventDefault()
        // I browser moderni (specialmente iOS Safari) ignorano i messaggi personalizzati
        // e richiedono esplicitamente il ritorno di una stringa vuota per attivare il popup nativo
        e.returnValue = ''
        return ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    // Fix specifico per forzare l'avviso su iOS Safari
    window.onbeforeunload = handleBeforeUnload

    // Blocca fisicamente il "Pull to Refresh" (trascinamento verso il basso) su mobile
    if (hasUnsavedChanges && !saved) {
      document.body.style.overscrollBehavior = 'none'
      document.documentElement.style.overscrollBehavior = 'none'
    } else {
      document.body.style.overscrollBehavior = 'auto'
      document.documentElement.style.overscrollBehavior = 'auto'
    }

    // Blocca fisicamente il "Pull to Refresh" tramite Javascript per Safari iOS
    //
    // 🔴 Si annulla SOLO un vero «tirare giù»: più verticale che orizzontale, e
    // non dentro qualcosa che può ancora scorrere verso l'alto. Prima bastava
    // che il dito scendesse di mezzo pixel: con un foglio aperto la pagina è
    // bloccata (`position: fixed`, quindi `scrollY` vale sempre 0), e ogni
    // trascinamento orizzontale del righello veniva annullato — il righello non
    // si muoveva. Trovato sull'emulatore il 07/10/2026; jsdom non lo vede.
    //
    // 🔴 E la direzione si decide UNA volta, al primo movimento chiaro, poi
    // resta quella fino al dito staccato. Prima si misurava a ogni touchmove dal
    // punto di partenza: trascinando il righello lontano e tornando vicino a
    // dove il dito si era posato, l'orizzontale totale si azzerava, e pochi
    // pixel di discesa sembravano un tirare giù — su iPhone il righello si
    // fermava a metà gesto, «a caso» (committente, 14/10/2026).
    const SOGLIA_DIREZIONE = 8
    const puoScorrereSu = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 0 && n.scrollHeight > n.clientHeight) return true
      }
      return false
    }
    const handleTouchStart = (e) => {
      if (e.touches && e.touches.length > 0) {
        gestoDito.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, direzione: null }
      }
    }
    const handleTouchMove = (e) => {
      if (!e.touches || e.touches.length === 0) return
      const g = gestoDito.current
      if (g.direzione === null) {
        const giu = e.touches[0].clientY - g.y
        const lato = Math.abs(e.touches[0].clientX - g.x)
        if (Math.max(Math.abs(giu), lato) < SOGLIA_DIREZIONE) return
        g.direzione = giu > lato ? 'giu' : 'altro'
      }
      if (g.direzione !== 'giu') return               // non è un tirare giù
      if (!hasUnsavedChanges || saved || window.scrollY > 0) return
      if (puoScorrereSu(e.target)) return          // lo consuma una lista interna
      e.preventDefault() // Annulla il ricaricamento manuale
    }
    document.addEventListener('touchstart', handleTouchStart, { passive: false })
    document.addEventListener('touchmove', handleTouchMove, { passive: false })

    // 2. Intercetta i click sui link di navigazione interna (es. bottoni della Navbar)
    const handleLinkClick = (e) => {
      if (hasUnsavedChanges && !saved && tieneBozza && bozzaScritta()) {
        const link = e.target.closest('a')
        if (link && link.host === window.location.host && link.pathname !== window.location.pathname) avvisaBozzaTenuta()
      } else if (hasUnsavedChanges && !saved) {
        const link = e.target.closest('a')
        // `data-tiene-bozza`: un'uscita che la bozza conserva già («Gestisci in
        // Modelli» nel foglio di aggiunta). Niente «Sei sicuro?»,
        // che confermando cancellerebbe proprio quella bozza.
        // Col tutorial aperto, la voce della barra che la guida fa toccare (ha un
        // `data-guida`) esce senza chiedere: nel capitolo 2 il workout del capitolo 1
        // si apre solo per salvarne dei modelli, e resta com'è apposta (21/12/2026).
        const daGuida = tutorialInCorso() && link?.hasAttribute('data-guida')
        if (link && !daGuida && !link.hasAttribute('data-tiene-bozza') && link.host === window.location.host && link.pathname !== window.location.pathname) {
          e.preventDefault()
          e.stopPropagation()
          setPendingPath(link.pathname + link.search)
          setShowExitConfirm(true)
        }
      }
    }
    // Usiamo 'capture: true' per bloccare l'evento prima che React Router faccia cambiare pagina
    document.addEventListener('click', handleLinkClick, { capture: true })

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.onbeforeunload = null
      document.removeEventListener('click', handleLinkClick, { capture: true })
      document.removeEventListener('touchstart', handleTouchStart)
      document.removeEventListener('touchmove', handleTouchMove)
      document.body.style.overscrollBehavior = 'auto'
      document.documentElement.style.overscrollBehavior = 'auto'
    }
  }, [hasUnsavedChanges, saved, tieneBozza])

  // Dal passo 2 alle card della categoria. Con dei blocchi (o delle fasi) già
  // composti chiede conferma: si legge come «butto via tutto», anche se lo
  // stato resta. La usa la freccia (solo per un workout nuovo: in modifica la
  // freccia esce) e la pillola della categoria, che invece torna alle card
  // ANCHE in modifica — è l'unico modo di cambiare categoria a un workout
  // aperto, da quando il titolo apre il foglio «Nome e data» (26/11/2026).
  const tornaAlleCategorie = () => {
    const composti = category === 'Running' ? runningSteps.length : category === 'Hyrox' ? blocks.length
      : category === 'Gym' ? gymGroups.length : 0
    if (composti > 0) {
      setConfirmInfo({
        title: 'Cambiare categoria?',
        message: 'Torni alla scelta della categoria. I blocchi restano, ma se ne scegli un\'altra non verranno salvati.',
        confirmLabel: 'Cambia categoria',
        onConfirm: () => setStep(1),
      })
    } else {
      setStep(1)
    }
  }

  const handleBack = () => {
    // Modalità modello: niente passo 1 e niente bozza da cancellare.
    if (modello) {
      if (hasUnsavedChanges && !saved) {
        setPendingPath(INDIETRO)
        setShowExitConfirm(true)
      } else {
        indietro()
      }
      return
    }
    // «Ritocca» esce come una modifica: la freccia non torna alle categorie.
    if (step === 2 && !sourceId && !ritocco) {
      tornaAlleCategorie()
    } else if (hasUnsavedChanges && !saved && tieneBozza && bozzaScritta()) {
      avvisaBozzaTenuta()
      indietro()
    } else {
      if (hasUnsavedChanges && !saved) {
        setPendingPath(INDIETRO)
        setShowExitConfirm(true)
      } else {
        if (!ritocco) togliBozzaWorkout()
        togliSedutaVuota()
        indietro()
      }
    }
  }

  // Il nome è facoltativo per tutte le categorie: Hyrox e Corsa ne prendono
  // uno dal contenuto (`src/lib/nomeCasuale.js`), Custom la data. Il codice segue
  // SEMPRE il nome, ricalcolato a ogni blocco toccato, così il coach vede il
  // titolo che verrà salvato mentre lo costruisce.
  const codice = useMemo(
    () => codiceWorkout({ category, blocks, steps: runningSteps, gym: gymGroups, intensity: workoutIntensity }),
    [category, blocks, runningSteps, gymGroups, workoutIntensity])
  const conNomeCasuale = category === 'Hyrox' || category === 'Running' || category === 'Gym'
  const candidati = useMemo(
    () => candidatiNome({ category, blocks, steps: runningSteps, gym: gymGroups }),
    [category, blocks, runningSteps, gymGroups])
  const nomeCasuale = nomeFissato && eNomeGenerato(nomeFissato, candidati)
    ? nomeFissato
    : scegliNome(candidati, semeNome)
  const nomeAutomatico = conNomeCasuale ? nomeCasuale : generaTitolo(date)
  // Una seduta della settimana non ha una data vera: senza nome si chiama col suo
  // giorno, non «Allenamento libero» (che una corsa o un Hyrox non sono).
  const nomeMostrato = title.trim() || nomeAutomatico || (giornoScheletro ? `Seduta di ${giornoScheletro.toLowerCase()}` : generaTitolo(date))

  // I tre numeri in cima allo step 2 e i segmenti della barra. Un useMemo e non
  // uno stato aggiornato da un effetto: sono una funzione dei blocchi, e uno
  // stato derivato può restare indietro di un render (CLAUDE.md §9-septies).
  const riepilogo = useMemo(() => caricoPrevisto(blocks), [blocks])
  // Gym: durata stimata, esercizi e serie totali (src/lib/gym.js). Niente RPE
  // atteso: gli esercizi di una scheda non hanno un'intensità loro.
  const numeriGym = useMemo(() => riepilogoGym(gymGroups), [gymGroups])
  // ⚠️ Con la scheda vuota niente riepilogo: «0 min · 0 · 0» è un dato finto.
  const riepilogoGymCard = numeriGym.esercizi > 0 && (
    <RiepilogoWorkout secondi={numeriGym.secondi} blocchi={numeriGym.esercizi} rpe={null} segmenti={[]}
      etichettaBlocchi="Esercizi" terzaCella={{ etichetta: 'Serie', valore: numeriGym.serie }} carico={null} />
  )

  // ── «Genera con IA» per categoria (12/10/2026) ─────────────────────────
  // L'allenamento che l'IA legge e riscrive, e chi lo scrive, per ognuna
  // delle categorie (src/lib/iaCategorie.js). 🔴 Una categoria nuova si
  // aggiunge in queste due tabelle oltre che in `CATEGORIE`: il foglio e la
  // card la servono da sé.
  const iaCategoria = iaDellaCategoria(category)
  const contenutoIA = { Hyrox: blocks, Running: runningSteps, Gym: gymGroups, Custom: coachNotes }[category]
  const impostaContenutoIA = { Hyrox: setBlocks, Running: setRunningSteps, Gym: setGymGroups, Custom: setCoachNotes }[category]

  // ── Statistiche d'uso (spec §5.2, §5.3) ────────────────────────────────
  // Imbuto `crea_workout`: aperto → primo_blocco → salvato · oppure abbandonato
  // (uscito senza salvare). Solo per un workout NUOVO, anche duplicato: una
  // modifica, un modello o una Ritocca non creano un workout.
  // `primo_blocco` = il primo contenuto, da qualunque parte arrivi (a mano, IA,
  // modello, duplica): un blocco, una fase, un gruppo o, in Custom, le note.
  // 🔒 Mai il contenuto: solo che c'è.
  const misuraCrea = !editId && !modello && !ritocco
  const imbutoCrea = useImbuto('crea_workout')
  useEffect(() => { if (misuraCrea) imbutoCrea.passo('aperto') }, [misuraCrea, imbutoCrea])
  const haContenuto = blocks.length + runningSteps.length + gymGroups.length > 0
    || (category === 'Custom' && coachNotes.trim() !== '')
  useEffect(() => { if (haContenuto) imbutoCrea.passo('primo_blocco') }, [haContenuto, imbutoCrea])
  // I pezzi della categoria aperta, cioè quelli che il workout salverà: tornato
  // alle categorie, lo stato tiene anche i pezzi delle altre, ma non contano.
  const pezziCategoria = category === 'Hyrox' ? blocks : category === 'Running' ? runningSteps
    : category === 'Gym' ? gymGroups : []

  // «Allenamenti tipo» (16/12/2026) dai fogli «Aggiungi». Con il workout vuoto
  // i pezzi entrano e basta; con dei pezzi si chiede «Aggiungi in coda» o
  // «Sostituisci tutto» (FoglioUsaTipo). In Gym si sostituiscono i gruppi di
  // TUTTE le fasi e ogni pezzo va nella fase del modello, non in quella da cui
  // si è aperto il picker. Si apre e si mostra il primo pezzo nuovo; nessuno
  // chiede i numeri (9-blocco-confermato): li hanno già.
  // `tipoDaUsare` = { tipo, dalFoglio }: `dalFoglio` se viene dal foglio dei
  // blocchi Hyrox o delle fasi di corsa, i due che le statistiche contano.
  const [tipoDaUsare, setTipoDaUsare] = useState(null)
  // Fogli chiusi entro 2 s senza sceglierci niente. Il foglio delle fasi di corsa
  // conta solo in aggiunta: aperto su una fase esistente è una modifica.
  // ⚠️ Un allenamento tipo toccato in un workout con dei contenuti chiude il
  // foglio e apre FoglioUsaTipo: per le statistiche è lo stesso foglio, che
  // resta «aperto» finché lì non si sceglie. Senza, il foglio risultava chiuso
  // a vuoto prima ancora di «Aggiungi in coda».
  const bloccoScelto = useFoglioSubito('aggiungi_blocco',
    blockPickerOpen || (runningPickerOpen && !editingStep) || !!tipoDaUsare?.dalFoglio)
  const inserisciTipo = (m, modo) => {
    const nuovi = pezziDaAllenamentoTipo(m)
    const imposta = { Hyrox: setBlocks, Running: setRunningSteps, Gym: setGymGroups }[m.categoria]
    if (!nuovi.length || !imposta) return
    // Statistiche d'uso: il foglio «Aggiungi» ha fatto la sua cosa solo ora,
    // quando i pezzi entrano. Segnarlo al tocco contava come scelta anche un
    // «Annulla» in FoglioUsaTipo. (Fuori da una sessione del foglio, per
    // esempio da Gym, non fa niente: l'apertura del foglio lo azzera.)
    bloccoScelto()
    imposta(prev => unisciPezzi(prev, nuovi, modo))
    apriSolo([nuovi[0].id])
    bloccoDaMostrare.current = nuovi[0].id
    segnaOrigine('modello')
    vibraScelta()
  }
  const usaAllenamentoTipo = (m, dalFoglio = false) => {
    if (pezziCategoria.length === 0) inserisciTipo(m, 'coda')
    else setTipoDaUsare({ tipo: m, dalFoglio })
  }
  const iaUsata = useFoglioSubito('crea_workout_ia', aiModalOpen && Boolean(iaCategoria))

  /** Quello che l'IA ha scritto, aggiunto in coda o al posto di quello che c'era. */
  const usaIA = (risultato, modifica, testo = '') => {
    iaUsata()
    let nuovo = iaCategoria.prepara(risultato)
    // Simulazione Hyrox (07/12/2026): con la categoria detta, i pesi si
    // rimettono dalla tabella (l'IA può sbagliarli); senza, si chiede.
    let chiediCategoria = false
    if (category === 'Hyrox' && !modifica && contieneSimulazione(nuovo)) {
      const detta = categoriaDalTesto(testo)
      if (detta) nuovo = conPesiCategoria(nuovo, detta)
      else chiediCategoria = true
    }
    const vuoto = !haGiaContenuto(nuovo)
    // 🔴 Una risposta vuota non è «togli tutto»: è quasi sempre una risposta
    // storta. Si tiene quello che c'era.
    if (vuoto && (modifica || category === 'Custom')) return mostraErrore(iaCategoria.vuoto)
    if (vuoto) return
    segnaOrigine('ia')
    if (modifica) {
      setModificaIA({ categoria: category, prima: contenutoIA, dopo: nuovo })
      impostaContenutoIA(nuovo)
    } else if (category === 'Custom') {
      setCoachNotes(prev => (prev.trim() ? `${prev.trimEnd()}\n${nuovo}` : nuovo))
    } else {
      impostaContenutoIA(prev => [...prev, ...nuovo])
    }
    if (category !== 'Hyrox') return
    if (chiediCategoria) setGaraSenzaCategoria(nuovo.map(b => b.id))
    // Aperti TUTTI i blocchi appena scritti (in una modifica, tutto
    // l'allenamento riscritto); quelli che c'erano già si chiudono, come
    // quando si aggiunge un blocco a mano. Si mostra il PRIMO: l'IA ne scrive
    // parecchi in un colpo, e il coach deve vedere da dove comincia.
    apriSolo(nuovo.map(b => b.id))
    bloccoDaMostrare.current = nuovo[0].id
  }

  // ⚠️ `ocean` e non `colorful`: qui OGNI colore significa già una
  // categoria (giallo Hyrox, azzurro Corsa, magenta Custom, bianco
  // Gara), e un arcobaleno si leggerebbe come una quinta corsia che
  // non esiste. `ocean` è blu-viola, il vicinato di `--color-ia`.
  // ⚠️ `staticColors` spegne l'oscillazione di tinta: con essa accesa
  // l'`hue-rotate(±30deg)` porta il bordo fino al VERDE — che in
  // questa app vuol dire «completato» (§9-duetricies).
  // ⚠️ Il raggio non si passa: la libreria lo legge dal primo figlio,
  // quindi segue `rounded-[20px]` di `CardIA` da sé.
  // 🔴 Il fascio sta QUI e non dentro `CardIA` perché `CreaWorkoutUI`
  // è un chunk condiviso con `WorkoutDetail`.
  // ⚠️ Sta SOPRA la lista, in ogni categoria: è il modo di PARTIRE da zero,
  // quindi deve essere visibile quando la lista è vuota o corta. L'artboard la
  // disegnava sotto; alla prova sul dispositivo, con cinque blocchi aperti,
  // non la trovava più nessuno.
  // Il `div` porta il nome che il tutorial del coach cerca (capitolo1.js).
  const cardPdf = !modello && (
    <Suspense fallback={<div className={`${CARD} h-[108px] animate-pulse`} />}>
      <PdfDelWorkout scelte={pdfWorkout} onScelte={setPdfWorkout} creatoDa={creatoDa} utente={utente?.id}
        nomeAccount={nomeAccount} titolo={nomeMostrato} />
    </Suspense>
  )
  const cardIA = iaCategoria && (
    <div data-guida="genera-ia">
      <BorderBeam size="md" colorVariant="ocean" theme="dark" strength={0.6} staticColors>
        <CardIA bloccata={iaAbilitata === false}
          onClick={() => (iaAbilitata === false ? setIaBloccataAperta(true) : setAiModalOpen(true))}
          sottotitolo={haGiaContenuto(contenutoIA) ? iaCategoria.card.modifica : iaCategoria.card.genera} />
      </BorderBeam>
    </div>
  )

  // La stessa fascia serve a due sostituzioni: quella dell'IA (viola) e
  // quella dell'immagine letta, che non è IA e non ne porta il colore. Si vede
  // finché l'allenamento è ESATTAMENTE quello scritto: al primo ritocco a mano
  // sparisce, e annullare non butta via il lavoro fatto dopo.
  const fasciaIA = modificaIA && modificaIA.categoria === category && modificaIA.dopo === contenutoIA && (
    <div role="status" className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 ${modificaIA.daTesto
      ? `${VETRO}` : 'border border-ia/30 bg-ia/10'}`}>
      <p className={`flex-1 text-[13px] font-semibold ${modificaIA.daTesto ? 'text-gray-300' : 'text-[#c4a6e8]'}`}>
        {modificaIA.daTesto ? 'Blocchi sostituiti dall\'immagine' : iaCategoria?.modificati}
      </p>
      <button type="button"
        onClick={() => { impostaContenutoIA(modificaIA.prima); setModificaIA(null); battito() }}
        className="flex items-center gap-1.5 text-[13px] font-extrabold text-white hover:text-ia transition px-1 -mx-1 min-h-9">
        <Undo2 size={15} aria-hidden="true" /> Annulla
      </button>
    </div>
  )

  // Dove sta questa seduta rispetto a quelle che il coach scrive di solito.
  // ⚠️ Il termine di paragone si legge UNA volta all'apertura della pagina, e
  // se la lettura fallisce la riga semplicemente non compare: un confronto è
  // un di più, e non deve poter togliere il riepilogo a chi sta lavorando.
  const [sedutePassate, setSedutePassate] = useState([])
  // Finché lo storico non è letto, la riga del confronto ha già il suo posto
  // (review UX del 20/12/2026): comparendo dopo spingeva giù il builder.
  const [storicoLetto, setStoricoLetto] = useState(false)
  useEffect(() => {
    let vivo = true
    supabase.from('workouts').select('sections').order('date', { ascending: false })
      .limit(STORICO_WORKOUT)
      .then(({ data, error }) => {
        if (vivo) setStoricoLetto(true)
        if (!vivo || error || !Array.isArray(data)) {
          if (error) console.error('Storico carichi non disponibile:', error)
          return
        }
        setSedutePassate(data)
      })
    return () => { vivo = false }
  }, [])

  const collocazione = useMemo(
    () => collocazioneCarico(riepilogo.carico, sedutePassate, category),
    [riepilogo.carico, sedutePassate, category])

  const sottotitoloWorkout = useMemo(() => {
    const d = date && isValid(parseISO(date)) ? format(parseISO(date), 'EEE d MMM', { locale: it }) : giornoScheletro
    return [d, categoriaCorrente(category).nome].filter(Boolean).join(' · ')
  }, [date, category, giornoScheletro])


  const handleSave = async () => {
    if (category === 'Hyrox' && blocks.length === 0) return setAlertInfo({ title: 'Dati mancanti', message: 'Aggiungi almeno un blocco!', type: 'error' })
    if (category === 'Running' && runningSteps.length === 0) return setAlertInfo({ title: 'Dati mancanti', message: 'Aggiungi almeno una fase di corsa!', type: 'error' })
    if (category === 'Gym' && gymGroups.length === 0) return setAlertInfo({ title: 'Dati mancanti', message: 'Aggiungi almeno un esercizio!', type: 'error' })
    if (category === 'Custom' && !coachNotes.trim()) return setAlertInfo({ title: 'Dati mancanti', message: 'Inserisci una descrizione per l\'allenamento!', type: 'error' })
    
    if (editId) {
      setNewWorkoutName(title)
      setIsSavingAsNew(false)
      setAtletiAssegnati(null)
      setShowSaveModal(true)
      // A quanti atleti cambia il workout se lo si sovrascrive. Se la lettura
      // fallisce la riga non compare: la scelta resta possibile.
      const { data: righe, error } = await supabase.from('athlete_workouts')
        .select('athlete_id').eq('workout_id', editId)
      if (!error && Array.isArray(righe)) setAtletiAssegnati(new Set(righe.map(r => r.athlete_id)).size)
    } else {
      performSave(false)
    }
  }

  /**
   * «Ritocca»: riscrive la voce nella bozza della settimana e torna alla scheda
   * dell'atleta. Nessuna scrittura su Supabase: il workout nasce solo quando il
   * coach assegna la settimana (`assegnaSettimana`). Del resto della bozza —
   * le altre voci, le mosse fatte e scartate, gli avvisi — non cambia niente.
   */
  const salvaRitocco = () => {
    const bozza = depositoRitocco.deposito.leggi(ritocco)
    if (!bozza?.voci?.[indiceVoce]) {
      mostraErrore(VOCE_PERSA)
      setSaved(true)
      indietro()
      return
    }
    // La bozza si rilegge qui, ma l'indice viene dall'apertura: se nel frattempo
    // è stata rifatta (un'altra settimana) o le voci si sono spostate, in quella
    // posizione c'è un altro allenamento, e riscriverlo lo perderebbe.
    // Con più sedute nello stesso giorno la data non basta: conta anche quale
    // seduta (`chiaveVoce`, data e numero; senza `seduta` resta la sola data).
    if (chiaveDi(bozza) !== chiaveConfronto || chiaveVoce(bozza.voci[indiceVoce]) !== chiaveVoce(voceDiPartenza || {})) {
      mostraErrore(regoleRitocco.cambiata)
      setSaved(true)
      indietro()
      return
    }
    // Le sezioni partono da quelle della voce (un libero resta `isAutonomous`),
    // senza il contenuto vecchio: blocchi, fasi e gruppi sono quelli in pagina.
    const base = { ...(voceDiPartenza?.sections || {}) }
    for (const k of ['blocks', 'steps', 'gym', 'durataStimata', 'warmup', 'cashIn', 'main', 'cashOut', 'pdf']) delete base[k]
    if (category !== 'Custom') delete base.isAutonomous
    const sections = {
      ...base,
      intensity: workoutIntensity,
      category,
      ...(category === 'Hyrox' ? { blocks } : {}),
      ...(category === 'Running' ? { steps: runningSteps } : {}),
      ...(category === 'Gym' ? { gym: gymGroups } : {}),
      ...(pdfWorkout ? { pdf: pdfWorkout } : {}),
    }
    const durataStimata = durataStimataReale(sections)
    if (durataStimata != null) sections.durataStimata = durataStimata
    // Il nome è quello del campo. Svuotato dal coach, vale quello che la testata
    // mostrava (Custom: nessuno, l'assegnazione mette la data).
    const nome = title.trim() || (conNomeCasuale ? (nomeCasuale || '') : '')
    const voci = bozza.voci.map((v, i) => (i === indiceVoce ? { ...v, nome, sections, coachNotes } : v))
    depositoRitocco.deposito.salva(ritocco, { ...bozza, voci })
    setSaved(true)
    vibraSuccesso()
    indietro()
    // Tornando alla settimana (o al mese) la seduta è una fra tante: si dice che è
    // salvata, e che agli atleti ancora non arriva niente (principi 36 e 58).
    if (ritoccoSeduta) {
      mostraAvviso({ testo: modoR.modo === 'riproposta' ? 'Seduta aggiornata nel mese' : 'Seduta salvata nella settimana' })
    }
  }

  /**
   * Una seduta appena aggiunta e lasciata vuota (review UX del 21/12/2026): uscendo
   * senza scriverci niente si toglie da sola, invece di restare «Da completare» e
   * bloccare «Salva» e «Assegna» (principio 14: lo fa l'app, non il coach). Solo se
   * la bozza è ancora quella aperta: le pagine la rileggono montandosi.
   */
  const togliSedutaVuota = () => {
    if (!ritoccoSeduta || !voceDiPartenza || !sedutaDaCompletare(voceDiPartenza)) return
    const deposito = depositoRitocco.deposito
    const bozza = deposito.leggi(ritocco)
    const voce = bozza?.voci?.[indiceVoce]
    if (!voce || chiaveDi(bozza) !== chiaveConfronto || chiaveVoce(voce) !== chiaveVoce(voceDiPartenza)) return
    deposito.salva(ritocco, modoR.modo === 'riproposta' ? togliVoce(bozza, chiaveVoce(voce)) : senzaSeduta(bozza, indiceVoce))
  }

  const performSave = async (saveAsNew) => {
    setShowSaveModal(false)
    if (ritocco) return salvaRitocco()
    setSaving(true)
    // Un nome scritto resta com'è. Quello casuale si ricontrolla qui contro
    // TUTTI i workout salvati — chi sovrascrive non conta il proprio — e se è
    // già preso se ne sceglie un altro. Custom prende la data, numerata.
    // In modifica il nome arriva dalla finestra di salvataggio, dove si può
    // cambiare anche sovrascrivendo (richiesta del committente, 29/10/2026).
    const scritto = (saveAsNew || editId ? newWorkoutName : title).trim()
    let finalTitle
    if (scritto) {
      finalTitle = unisciCodice(scritto, codice)
    } else if (conNomeCasuale) {
      const usati = await nomiGiaUsati(supabase)
      const proprio = !saveAsNew && editId ? usati.indexOf(nomeDiPartenza.current) : -1
      if (proprio >= 0) usati.splice(proprio, 1)
      const preso = usati.some(n => n.toLowerCase() === nomeCasuale?.toLowerCase())
      const nome = (preso ? nomeLibero(candidati, usati, semeNome) : nomeCasuale) || generaTitolo(date)
      finalTitle = unisciCodice(nome, codice)
    } else {
      finalTitle = generaTitolo(date, await titoliDelGiorno(supabase, date))
    }

    const sections = {
      intensity: workoutIntensity,
      category: category,
      blocks: category === 'Hyrox' ? blocks : undefined,
      steps: category === 'Running' ? runningSteps : undefined,
      gym: category === 'Gym' ? gymGroups : undefined,
    }
    // Come le note del coach: «Salva come nuovo» non porta quelle dell'originale non toccate.
    const pdf = saveAsNew && editId && pdfWorkout?.note === pdfDiPartenza?.note ? scelteDellaCopia(pdfWorkout) : pdfWorkout
    if (pdf) sections.pdf = pdf
    // La durata stimata (minuti) la scrive il builder: il server non sa stimare
    // Hyrox e Gym e l'abbinamento delle attività Garmin la legge da qui.
    const durataStimata = durataStimataReale(sections)
    if (durataStimata != null) sections.durataStimata = durataStimata
    // Sovrascrivendo è ancora la stessa copia dello scheletro: il segno resta.
    // «Salva come nuovo» e la creazione non lo portano.
    // Il segno si legge dal database adesso, non al caricamento: una bozza
    // ripristinata non passa dal caricamento, e il segno andrebbe perso.
    // Se la rilettura fallisce non si salva: sovrascrivere senza segno farebbe
    // uscire in silenzio la copia dal suo gruppo.
    let segno = null
    if (!saveAsNew && editId) {
      const { data: attuale, error: erroreSegno } = await supabase.from('workouts').select('sections').eq('id', editId).single()
      if (erroreSegno) {
        setSaving(false)
        setAlertInfo({ title: 'Errore', message: `Workout non salvato: ${erroreSegno.message}`, type: 'error' })
        return
      }
      segno = segnoDi(attuale?.sections)
      if (segno) Object.assign(sections, conSegno({}, segno))
    }

    // «Salva come nuovo» da una modifica: la copia non porta le note scritte
    // per l'originale, se il coach non le ha toccate. In Custom sì, sono il
    // contenuto.
    const noteCopia = saveAsNew && editId && category !== 'Custom' && coachNotes === noteDiPartenza
    const payload = { title: finalTitle, date, sections, coach_notes: noteCopia ? '' : coachNotes }
    let targetId = saveAsNew ? null : editId
    // L'id della copia locale di Marco, se il workout è stato creato per lui.
    let copiaEsempio = null

    if (targetId) {
      // 🔴 Entrando da un atleta (`aw_id`) la data in pagina è la SUA, non quella
      // del workout: scriverla su `workouts.date` spostava il workout per tutti
      // gli altri. La data di quell'atleta si aggiorna sulla sua assegnazione.
      const aggiornamento = { ...payload }
      if (awId) delete aggiornamento.date
      const { error } = await supabase.from('workouts').update(aggiornamento).eq('id', editId)
      if (awId) {
        await supabase.from('athlete_workouts').update({ completed_date: date }).eq('id', awId)
      }
      setSaving(false)
      if (error) { setAlertInfo({ title: 'Errore', message: error.message, type: 'error' }); return }
    } else {
      const riga = centroId ? { ...payload, centro_id: centroId } : payload
      const { data: newWorkout, error } = await supabase.from('workouts').insert(riga).select().single()
      if (error) { 
        setSaving(false)
        setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
        return 
      }
      targetId = newWorkout.id
      traccia('workout_creato', { categoria: category, da: origineWorkout.current })
      imbutoCrea.chiudi('salvato')
      // La prima volta la scheda propone il PDF da personalizzare (propostaPdf.js).
      const proponiPdf = puoProporrePdf({ uid: utente?.id, email: utente?.email, role, centro: !!centroId, tutorial: tutorialInCorso() })

      // 🔴 Una copia nata da «Modifica» NON eredita gli atleti dell'originale
      // (richiesta del committente, 12/10/2026). Fino ad allora, entrando da un
      // atleta, la sua assegnazione passava alla copia — con stato, RPE e note
      // scritti sull'originale. Ora l'originale resta com'è per tutti, e la
      // copia si assegna dalla sua scheda.
      // `athlete_id` assegna solo quando si crea o si duplica DA un atleta: lì
      // è l'atleta per cui si sta programmando, non uno «precedente».
      // 🔴 Marco, l'atleta di esempio, non va MAI nel database: la sua seduta
      // resta sul dispositivo, senza notifica, e si apre la sua copia locale.
      const m = athleteId && !editId ? await import('../lib/atletaEsempio') : null
      if (m?.separaEsempio([athleteId]).esempio) {
        m.aggiungiAssegnatiEsempio(utente?.id, [{ titolo: finalTitle, sections, data: date }])
        copiaEsempio = m.memoriaEsempio(utente?.id).assegnati.at(-1)?.workouts.id || null
      } else if (athleteId && !editId) {
        const { data: newAssignment, error: awError } = await supabase.from('athlete_workouts').insert({
          athlete_id: athleteId,
          workout_id: targetId,
          completed_date: date,
          status: 'pending'
        }).select('id').single()
        if (awError) {
          console.error("Errore assegnazione:", awError)
        } else if (newAssignment) {
          supabase.functions.invoke('send-reminders', {
            body: { mode: 'immediate', record_id: newAssignment.id }
          }).catch(console.error)
          // Mai due inviti insieme: le notifiche aspettano la prossima assegnazione.
          if (!proponiPdf) segnalaMomentoNotifiche('coach')
        }
      }
      if (proponiPdf) segnaPropostaPdf(copiaEsempio || targetId)
      // Per il centro «Salva» resta bloccato fino alla fine dell'assegnazione:
      // un secondo tocco farebbe un secondo workout (revisione finale).
      if (!centroId) setSaving(false)
    }

    setSaved(true)
    if (centroId) {
      // Il workout è salvato comunque: se l'assegnazione non riesce si dice,
      // e si torna lo stesso alla settimana (si riprova dalla lezione).
      // Il workout è nuovo, quindi ogni lezione deve cambiare: se ne cambiano
      // meno, alcune non ci sono più (classe cambiata nel frattempo) e
      // `centro_assegna` non lo dice con un errore.
      try {
        const cambiate = await assegnaLezioni(lezioniCentro, targetId)
        if (cambiate < lezioniCentro.length) {
          mostraErrore('Workout salvato, ma alcune lezioni non ci sono più: controlla la settimana.')
        } else {
          vibraSuccesso()
        }
      } catch (e) {
        console.warn('Lezioni non assegnate:', e)
        mostraErrore('Workout salvato, ma non assegnato: riprova dalla lezione.')
      }
      // Partito dalla Home del centro (`da=home`) si torna lì: la Home riapre
      // la visuale Centro, che è l'ultima scelta. Se no, alla settimana.
      navigate(searchParams.get('da') === 'home' ? '/' : `/centro/${centroId}?giorno=${defaultDate || date}`, { replace: true })
      return
    }
    // Si esce dal builder senza nessun messaggio: la scheda che si apre è
    // l'esito, e la vibrazione è la conferma che il salvataggio è riuscito.
    vibraSuccesso()
    segnalaTutorial('salvato', { workoutId: targetId })
    const conAtleta = athleteId && !(saveAsNew && editId)
    // Tornando dalla modifica di UNA data (`aw_id`) si riapre quella (14/12/2026).
    const conAw = conAtleta && awId && !saveAsNew
    // «Assegna» da un allenamento salvato (`&assegna=1`, 18/12/2026): la scheda
    // apre subito il foglio degli atleti.
    const poiAssegna = !conAtleta && versoAssegna
    const dest = copiaEsempio
      ? `/workout/${copiaEsempio}?athlete_id=${athleteId}`
      : `/workout/${targetId}${conAtleta ? `?athlete_id=${athleteId}${conAw ? `&aw=${awId}` : ''}` : poiAssegna ? '?assegna=1' : ''}`
    // Sovrascritta la copia di un gruppo: prima di uscire, a chi vale la modifica.
    if (!saveAsNew && editId && segno?.gruppo) {
      const foglio = await leggiPerChi(segno)
      if (foglio) {
        // Un nome generato (dai blocchi o dalla data) non si copia: ogni sorella
        // tiene il suo, col codice nuovo. Un nome scritto dal coach sì.
        setPerChi({ ...foglio, team: segno.team === true, dest, contenuto: {
          title: payload.title, sections, coach_notes: payload.coach_notes, nomeGenerato: !scritto, codice,
        } })
        return
      }
    }
    navigate(dest, { replace: true })
  }

  /**
   * Il foglio «Solo per <nome> / Per tutto il gruppo» si apre solo se il workout
   * ha UNA assegnazione (assegnato anche ad altri dalla scheda vale la finestra
   * di salvataggio di sempre) e ci sono sorelle da aggiornare. Una lettura
   * fallita non lo apre: la sovrascrittura è fatta e resta.
   */
  const leggiPerChi = async (segno) => {
    try {
      const { data: righe, error } = await supabase.from('athlete_workouts')
        .select('id, athletes(name)').eq('workout_id', editId)
      if (error) throw new Error(error.message)
      if (righe?.length !== 1) return null
      const { daAggiornare, fatte } = await trovaSorelle(supabase, editId, segno)
      if (!daAggiornare.length) return null
      return { nome: righe[0].athletes?.name?.trim() || 'questo atleta', daAggiornare, fatte }
    } catch (e) {
      console.warn('Sorelle del gruppo non lette:', e)
      return null
    }
  }

  /** «Per tutto il gruppo»: le sorelle non completate prendono il contenuto nuovo. Nessuna notifica. */
  const aggiornaGruppo = async () => {
    let esito
    try {
      esito = await aggiornaSorelle(supabase, perChi.daAggiornare, perChi.contenuto)
    } catch (e) {
      // La rilettura delle completate non è riuscita: niente è stato scritto.
      navigate(perChi.dest, { replace: true })
      mostraErrore(`Il workout di ${perChi.nome} è salvato, quelli del ${perChi.team ? 'team' : 'gruppo'} no: ${e.message}`)
      return
    }
    const { aggiornati, errori, fatte } = esito
    navigate(perChi.dest, { replace: true })
    const testo = testoEsito(aggiornati, [...perChi.fatte, ...fatte], errori.length)
    if (errori.length) mostraErrore(testo, 'Non tutti aggiornati')
    else mostraSuccesso(testo)
  }

  /** Un blocco nuovo del tipo scelto: dal foglio «Aggiungi blocco» o, sul desktop, dalla colonna. */
  const aggiungiTipo = (type) => {
    const newBlock = { id: Math.random(), type, params: {}, exercises: [] }
    if (type === 'WarmUp' || type === 'Rest') newBlock.params.duration = '3:00'
    if (type === 'ON/OFF') { newBlock.params.on = '1:00'; newBlock.params.off = '1:00'; newBlock.params.rounds = '10' }
    if (type === 'EMOM') { newBlock.params.interval = '1:00'; newBlock.params.rounds = '10' }
    if (type === 'AMRAP') { newBlock.params.duration = '10:00' }
    if (type === 'For Time') { newBlock.params.timecap = TIME_CAP_PREDEFINITO }
    if (type === 'Interval') { newBlock.params.rounds = '1' }

    if (type === 'Cash In' || type === 'Cash Out') { newBlock.params.rounds = '1' }
    const misure = parametriDelBlocco(newBlock)
    if (misure.length === 0) return aggiungiBlocco(newBlock)
    // Prima i numeri del blocco, poi la conferma: il foglio si apre
    // sul primo parametro (Durata, Ogni, ON, Round…).
    setParametroInArrivo(misure[0].chiave)
    setBloccoInArrivo(newBlock)
  }

  // ⌘S salva, sul desktop. Il riferimento evita di rimontare l'ascolto a ogni render.
  const salvaRef = useRef(null)
  useEffect(() => {
    if (!desktop) return
    const suTasto = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvaRef.current?.() }
    }
    window.addEventListener('keydown', suTasto)
    return () => window.removeEventListener('keydown', suTasto)
  }, [desktop])

  const azioniSalva = (
    <>
      {pezziCategoria.length > 0 && CATEGORIE_MODELLI.includes(category) && !modello && (
        <BottoneQuadrato etichetta="Salva allenamento" icona={BookmarkPlus} guida="salva-allenamento"
          onClick={() => setTipoDaSalvare(true)} />
      )}
      {editId && (
        <BottoneQuadrato
          etichetta="Salva come nuovo allenamento"
          onClick={() => { setNewWorkoutName(title); setIsSavingAsNew(true); setShowSaveModal(true) }}
        />
      )}
      {/* ⚠️ `attesa` solo qui fra tutte le CtaPrimaria dell'app: le altre
          aprono un modale, e contrarsi per 570ms vorrebbe dire ritardarlo.
          L'etichetta «Salvo…» resta nel DOM anche se trasparente — è il
          nome accessibile del bottone mentre è una pillola. */}
      <CtaPrimaria onClick={handleSave} disabled={saving} attesa={saving} icona={Save} guida="salva-workout">
        {saving ? 'Salvo…' : saved ? 'Salvato!' : versoAssegna ? 'Salva e assegna' : ritoccoSeduta ? 'Salva seduta' : 'Salva workout'}
      </CtaPrimaria>
    </>
  )
  useEffect(() => { salvaRef.current = handleSave })

  const salvaQuestoModello = async () => {
    if (!pezziModello.length || !nomeValido(nomeDelModello) || salvandoModello) return
    // Oltre il limite la riga non si rileggerebbe (`modelloValido`): sparirebbe.
    if (tipoAllenamento && pezziModello.length > MAX_PEZZI) {
      mostraErrore(`Un allenamento arriva al massimo a ${MAX_PEZZI} ${category === 'Gym' ? 'gruppi' : category === 'Running' ? 'fasi' : 'blocchi'}.`)
      return
    }
    setSalvandoModello(true)
    try {
      if (!utente?.id) throw new Error('Nessun utente')
      const contenuto = tipoAllenamento ? contenutoDaWorkout(category, pezziModello) : contenutoDaBlocco(category, bloccoModello)
      if (modello === 'nuovo') {
        await salvaModello({ coach: utente.id, categoria: category, nome: nomeDelModello, contenuto })
      } else {
        await aggiornaModello(modello, { nome: nomeDelModello, contenuto })
      }
      traccia('modello_salvato', { categoria: category })
      vibraSuccesso()
      setSaved(true)
      navigate(`/modelli?${tipoAllenamento ? 'tipo=allenamento&' : ''}categoria=${category}`, { replace: true })
    } catch (e) {
      console.warn('Modello non salvato:', e)
      mostraErrore(MESSAGGIO_SENZA_RETE)
      setSalvandoModello(false)
    }
  }

  // «Assegna» (18/12/2026): un allenamento salvato si assegna facendone un
  // workout nuovo (`?da_tipo=`), che salvato apre il foglio degli atleti. Con
  // modifiche non salvate prima si salva il modello: `da_tipo` legge quello salvato.
  const assegnabile = !!tipoAllenamento && !!modello && modello !== 'nuovo'
  const assegnaQuestoModello = async () => {
    if (!assegnabile || salvandoModello) return
    if (modelloCambiato) {
      if (!pezziModello.length || !nomeValido(nomeDelModello)) return
      setSalvandoModello(true)
      try {
        await aggiornaModello(modello, { nome: nomeDelModello, contenuto: contenutoDaWorkout(category, pezziModello) })
      } catch (e) {
        console.warn('Modello non salvato:', e)
        mostraErrore(MESSAGGIO_SENZA_RETE)
        setSalvandoModello(false)
        return
      }
    }
    vibraScelta()
    navigate(`/create?da_tipo=${encodeURIComponent(modello)}&assegna=1`, { replace: true })
  }

  // Con `?da_tipo=`, finché l'allenamento tipo non è arrivato la colonna non
  // c'è: mostrava per un attimo la categoria Hyrox e «Salva workout» (come
  // `inAttesaModello` fa sul telefono, resta solo il segnaposto). La modalità
  // modello non c'entra: lì `desktop` è sempre falso.
  const colonnaDesktop = desktop && !inAttesaModello && (
    <CreaWorkoutDesktop
      categorie={CATEGORIE} categoria={category} onCategoria={setCategory}
      nome={title} onNome={setTitle}
      segnapostoNome={nomeAutomatico || 'Facoltativo · lo scelgo dai blocchi'}
      onAltroNome={conNomeCasuale && nomeCasuale && !title.trim()
        ? () => { vibraScelta(); setNomeFissato(null); setSemeNome(x => x + 1) } : null}
      data={date} onData={ritocco ? null : setDate} testoData={giornoScheletro}
      riepilogo={category === 'Hyrox' ? <RiepilogoWorkout {...riepilogo} collocazione={collocazione} collocazioneInArrivo={!storicoLetto} />
        : category === 'Gym' ? riepilogoGymCard : null}
      intensita={<CardIntensita valore={workoutIntensity} onChange={setWorkoutIntensity} classeColore={COLORE_INTENSITA[category]} />}
      azioni={azioniSalva}
    />
  )

  return (
    // ⚠️ Con la tastiera aperta il fondo pagina si azzera, e non è cosmesi: quel
    //    padding riserva l'altezza della capsula della tab bar, che mentre si
    //    scrive è nascosta (Navbar). Tenendolo, la barra non ancorata resterebbe
    //    sospesa 115px sopra la tastiera, su un vuoto. Senza, cade dove la mette
    //    iOS: subito sopra i tasti.
    /* ⚠️ Niente `page-transition`, e qui è una correzione: la pagina che sale
       di 15px MENTRE il passo entra da destra è movimento doppio — lo stesso
       che è uscito dalle altre nove schermate il 21/09. Il passo si muove, la
       pagina no.
       ⚠️ E `TestataCrea` NON prende una voce di cascata, benché non sia
       `sticky`. In un flusso a passi la testata è la CORNICE: porta l'indietro
       e il titolo del workout, e i passi le scorrono dentro. Farla entrare
       insieme al passo vorrebbe dire due gesti in direzioni diverse nello
       stesso istante, su una schermata che ne ha già uno. */
    <div className={`${desktop ? 'px-10 max-w-[1240px] desktop-largo' : 'px-4 max-w-2xl'} mx-auto min-h-[100dvh] flex flex-col gap-[18px]
                    pt-[calc(var(--margine-alto)+1rem)]
                    ${tastieraAperta ? 'pb-3' : 'pb-[var(--fondo-pagina)]'}`}>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .drag-item {
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
          -webkit-user-drag: element;
        }
        .drag-item input, .drag-item textarea, .drag-item select, .drag-item button {
          -webkit-user-select: auto;
          user-select: auto;
          -webkit-user-drag: auto;
        }
      `}</style>
      <TestataCrea
        passo={step}
        etichettaIndietro={ritoccoSeduta ? (modoR.modo === 'riproposta' ? 'Torna al mese' : 'Torna alla settimana') : null}
        onIndietro={passo === 1 && daBarra && !sourceId ? null : handleBack}
        titolo={modello ? (tipoAllenamento ? `${modello === 'nuovo' ? 'Nuovo' : 'Modifica'} allenamento` : `${modello === 'nuovo' ? `Nuov${(SEZIONE[category] || SEZIONE.Hyrox).o}` : 'Modifica'} ${(SEZIONE[category] || SEZIONE.Hyrox).nome}`) : passo === 2 ? nomeMostrato : null}
        codice={passo === 2 && !modello ? codice : null}
        // Sul telefono data e categoria le dicono le pillole sotto la testata.
        sottotitolo={modello ? categoriaCorrente(category).nome : passo === 2 && desktop ? sottotitoloWorkout : null}
        onTitolo={passo === 2 && !desktop && !modello ? () => setFoglioNomeData(true) : null}
        // Sul desktop il passo 1 non c'è: i pallini «1 / 2» non dicevano niente.
        senzaPassi={!!modello || desktop}
      />
      {centroId && nomeCentro && (
        <p data-per-centro className="-mt-1 text-[13px] font-bold text-brand">
          Per {nomeCentro} · {lezioniCentro.length === 1 ? '1 lezione' : `${lezioniCentro.length} lezioni`}
        </p>
      )}
      {ritocco && (
        <p data-ritocco className="-mt-1 text-[13px] font-bold text-brand">
          {testoRitocco(modoR.modo, voceDiPartenza)}
        </p>
      )}

      {/* Le due pillole del passo 2: la categoria (torna alle card, anche in
          modifica, con la conferma se ci sono blocchi) e la data (apre il
          foglio). Solo telefono: sul desktop stanno nella colonna di destra. */}
      {passo === 2 && !desktop && !modello && !inAttesaModello && (
        <div className="flex flex-wrap gap-2 -mt-1.5">
          {(() => {
            const c = categoriaCorrente(category)
            const Icona = ICONA_CATEGORIA[c.id]
            return (
              <button type="button" onClick={tornaAlleCategorie} aria-label={`Cambia categoria: ${c.nome}`}
                className="h-[30px] px-[11px] rounded-full border inline-flex items-center gap-1.5 text-[12.5px] font-bold active:scale-95 transition"
                style={{ background: `${c.colore}1f`, borderColor: `${c.colore}55`, color: c.colore }}>
                <Icona size={14} aria-hidden="true" /> {c.nome}
              </button>
            )
          })()}
          <button type="button" onClick={() => setFoglioNomeData(true)}
            className={`h-[30px] px-[11px] rounded-full ${VETRO} inline-flex items-center gap-1.5 text-[12.5px] font-bold text-gray-300 active:scale-95 transition`}>
            <CalendarDays size={14} aria-hidden="true" /> {giornoScheletro ?? etichettaData(date)}
          </button>
        </div>
      )}
      {foglioNomeData && (
        <FoglioNomeData
          nome={title} onNome={setTitle}
          segnaposto={nomeAutomatico || (category === 'Gym' ? 'Facoltativo · lo scelgo dagli esercizi' : 'Facoltativo · lo scelgo dai blocchi')}
          onAltroNome={conNomeCasuale && nomeCasuale && !title.trim() ? () => { setNomeFissato(null); setSemeNome(s => s + 1) } : null}
          // «Ritocca»: la data resta quella della voce, qui non si cambia.
          data={date} onData={ritocco ? null : setDate} testoData={giornoScheletro}
          onChiudi={() => setFoglioNomeData(false)}
        />
      )}

      {modello && !inAttesaModello && (tipoAllenamento
        ? <CampoNomeModello valore={nomeDelModello} onChange={setNomeModello}
            etichetta="Nome dell'allenamento" segnaposto={category === 'Hyrox' ? 'Aggiungi prima i blocchi' : category === 'Running' ? 'Aggiungi prima le fasi' : 'Aggiungi prima gli esercizi'} />
        : <CampoNomeModello valore={nomeDelModello} onChange={setNomeModello} />)}
      {inAttesaModello && <div className={`${CARD} h-40 animate-pulse`} aria-label="Carico il modello" />}

      {/* ── STEP 1: LA CATEGORIA COME DOMANDA ────────────────────── */}
      {passo === 1 && (
        /* ⚠️ `passo-entra` (src/index.css): il cambio di passo era netto.
            Entra da DESTRA, non dal basso: è un passaggio dentro un flusso,
            non un elemento che arriva in una lista. */
        <div className={desktop ? 'max-w-[760px] w-full mx-auto pt-8 flex flex-col gap-[22px] passo-entra' : 'flex flex-col gap-[18px] passo-entra'}>
          <div className={desktop ? 'text-center' : undefined}>
            <p className={`${LABEL} text-brand mb-[5px] tracking-[.11em]`}>{editId || ritocco ? 'Modifica workout' : 'Nuovo workout'}</p>
            <h1 className={`${desktop ? 'text-[38px]' : 'text-[29px]'} font-black tracking-[-.035em] leading-[1.1] text-white`}>
              Che tipo di{desktop ? ' ' : <br />}allenamento è?
            </h1>
            {/* Dal 26/11/2026 nome e data non stanno più qui: spingevano il
                bottone in fondo allo schermo, ed erano facoltativi. Il tocco
                sulla card porta dritto al builder; nome e data si cambiano dal
                foglio che si apre dalla testata (FoglioNomeData). */}
            <p className="mt-2 text-[13.5px] font-medium text-muted">
              {desktop ? 'Scegli prima la categoria: i blocchi e l\'IA lavorano su questa.' : 'Tocca per iniziare. Nome e data li cambi dopo, se servono.'}
            </p>
          </div>

          {/* Sul desktop le quattro card vanno su due colonne. */}
          <div className={desktop ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-[11px]'}>
            {CATEGORIE.map(c => (
              <CardCategoria
                key={c.id}
                attiva={category === c.id}
                colore={c.colore}
                testoSuColore={c.testoSuColore}
                icona={ICONA_CATEGORIA[c.id]}
                nome={c.nome}
                descrizione={c.descrizione}
                guida={c.id === 'Hyrox' ? 'categoria-hyrox' : undefined}
                onClick={() => { setCategory(c.id); setStep(2); segnalaTutorial('categoria-scelta', { categoria: c.id }) }}
              />
            ))}
          </div>

        </div>
      )}

      <DueColonne attive={desktop && passo === 2 && !inAttesaModello} colonna={colonnaDesktop}>
      {/* ── STEP 2: IL BUILDER CON IL RIEPILOGO ──────────────────── */}
      {passo === 2 && !inAttesaModello && category === 'Hyrox' && (
        <div className="flex flex-col gap-3.5 passo-entra">

          {/* Il builder era cieco: si aggiungevano blocchi senza sapere quanto
              dura la seduta. La barra sotto i tre numeri dice COME la durata è
              distribuita — un riscaldamento che si mangia metà seduta si vede a
              occhio, senza leggere un solo tempo. */}
          {/* Un allenamento tipo tiene la durata stimata (è lo scheletro di una
              seduta), ma non il confronto con le sedute passate: non sta in una settimana. */}
          {!desktop && !unPezzo && <RiepilogoWorkout {...riepilogo} collocazione={modello ? null : collocazione} collocazioneInArrivo={!modello && !storicoLetto} />}

          {!desktop && !modello && <CardIntensita
            valore={workoutIntensity}
            onChange={setWorkoutIntensity}
            classeColore="bg-brand"
          />}

          {!modello && cardIA}

          {!modello && conImmagine && (
            <BottoneGhost icona={ScanText} onClick={() => inputImmagine.current?.click()}>Da un'immagine</BottoneGhost>
          )}

          {!modello && fasciaIA}

          <div className="flex flex-col gap-[11px]" data-drag-container>
            {blocks.map((block, idx) => (
              <HyroxBlock
                key={block.id} block={block} index={idx} total={blocks.length}
                isOpen={bloccoAperti.has(block.id)}
                onToggle={bloccoToggle}
                onUpdate={bloccoUpdate}
                onRemove={bloccoRemove}
                onMoveUp={bloccoMoveUp}
                onMoveDown={bloccoMoveDown}
                onDragStartIndex={bloccoDragStart}
                onDragEnterIndex={bloccoDragEnter}
                onDragEndIndex={bloccoDragEnd}
                onDuplicate={unPezzo ? null : bloccoDuplicate}
                onDuplicateExerciseRequest={bloccoDuplicaEsercizio}
                onSalvaModello={modello ? null : bloccoSalvaModello}
                touchHandlers={getBlockTouchHandlers}
                inLinea={desktop}
              />
            ))}
          </div>

          {/* Un Blocco è un blocco solo: messo quello, non se ne aggiungono altri. */}
          {!unPezzo ? (
            <BottoneGhost guida="aggiungi-blocco"
              onClick={() => { setBlockPickerOpen(true); segnalaTutorial('foglio-aperto', { foglio: 'blocco' }) }}>Aggiungi blocco</BottoneGhost>
          ) : blocks.length === 0 && (
            <BottoneGhost onClick={() => setBlockPickerOpen(true)}>Scegli il blocco</BottoneGhost>
          )}

          {!modello && <NoteCoach
            valore={coachNotes}
            onChange={setCoachNotes}
            etichetta="Note coach"
            nota="Nel PDF"
            placeholder="Es: vai a cedimento sull'ultimo esercizio, tieni il ritmo sul row…"
          />}
          {cardPdf}
        </div>
      )}

      {blockPickerOpen && (
        <BlockPickerModal 
          onClose={() => setBlockPickerOpen(false)}
          onAdd={(type) => { bloccoScelto(); pannelloSegue(); setBlockPickerOpen(false); aggiungiTipo(type) }}
          // Un blocco da modello ha già i suoi numeri: entra senza FoglioParametri.
          onModello={modello ? undefined : (m) => { bloccoScelto(); setBlockPickerOpen(false); segnaOrigine('modello'); aggiungiBlocco(bloccoDaModello(m)); segnalaTutorial('modello-inserito') }}
          onTipo={modello ? undefined : (m) => { setBlockPickerOpen(false); usaAllenamentoTipo(m, true) }}
        />
      )}

      {bloccoInArrivo && (
        <FoglioParametri
          titolo={bloccoInArrivo.type}
          sottotitolo={`Il blocco dura ${durataBlocco(bloccoInArrivo) > 0 ? mmss(durataBlocco(bloccoInArrivo)) : '—'}`}
          misure={parametriDelBlocco(bloccoInArrivo).map(p => ({
            chiave: p.chiave, etichetta: p.etichetta, scala: p.scala, rapidi: p.rapidi,
            valore: bloccoInArrivo.params?.[p.chiave] ?? p.ripiego,
            onChange: (v) => setBloccoInArrivo(b => ({ ...b, params: { ...b.params, [p.chiave]: v } })),
          }))}
          attiva={parametroInArrivo}
          onAttiva={setParametroInArrivo}
          conferma="Aggiungi blocco"
          guida="parametri-blocco"
          onConferma={() => { aggiungiBlocco(bloccoInArrivo); setBloccoInArrivo(null) }}
          onChiudi={() => setBloccoInArrivo(null)}
        />
      )}

      {iaBloccataAperta && (
        <FoglioIaBloccata onChiudi={() => setIaBloccataAperta(false)} />
      )}

      {aiModalOpen && iaCategoria && (
        <AiGenerationModal
          onClose={() => setAiModalOpen(false)}
          categoria={category}
          attuali={contenutoIA}
          onGenerate={usaIA}
        />
      )}

      {conImmagine && (
        <input ref={inputImmagine} type="file" accept="image/*" className="hidden" onChange={scegliImmagine}
          aria-label="Immagine del workout" />
      )}

      {garaSenzaCategoria && (
        <Suspense fallback={null}>
          <FoglioCategoriaGara
            onChiudi={() => setGaraSenzaCategoria(null)}
            onScegli={(cat) => {
              const ids = garaSenzaCategoria
              setBlocks(prev => prev.map(b => (ids.includes(b.id) ? conPesiCategoria([b], cat)[0] : b)))
              setGaraSenzaCategoria(null)
            }}
          />
        </Suspense>
      )}

      {immagineScelta && (
        <Suspense fallback={null}>
          <FoglioDaTesto
            categoria={category}
            haGia={category === 'Running' ? runningSteps.length > 0 : blocks.length > 0}
            file={immagineScelta}
            onClose={() => setImmagineScelta(null)}
            onUsa={usaDaTesto}
          />
        </Suspense>
      )}

      {/* ── STEP 2: LE FASI DI CORSA ─────────────────────────────── */}
      {/* ⚠️ Il corpo di questa schermata NON è stato ridisegnato: l'artboard
          «Crea Workout» copre lo step 1 (tutte e tre le categorie) e lo step 2
          Hyrox. Qui cambiano la cornice condivisa — testata, card, barra fissa —
          e non il modo di comporre le fasi, che resta quello di prima. */}
      {passo === 2 && !inAttesaModello && category === 'Running' && (
        <div className="flex flex-col gap-3.5 passo-entra">
          {!desktop && !modello && <CardIntensita
            valore={workoutIntensity}
            onChange={setWorkoutIntensity}
            classeColore="bg-running"
          />}

          {!modello && cardIA}

          {!modello && conImmagine && (
            <BottoneGhost icona={ScanText} onClick={() => inputImmagine.current?.click()}>Da un'immagine</BottoneGhost>
          )}

          {!modello && fasciaIA}

          <div className={`${CARD} px-4 py-[15px] flex flex-col gap-3`}>
            <div className="flex items-center justify-between">
              <span className={LABEL}>{unPezzo ? 'La fase' : 'Fasi dell\'allenamento'}</span>
              {!unPezzo && <button aria-label="Aggiungi una fase di corsa" type="button" onClick={() => { setEditingStep(null); setRunningPickerOpen(true) }}
                className="text-running hover:brightness-125 transition p-1 -m-1">
                <Plus size={18} />
              </button>}
            </div>

            {runningSteps.length === 0 ? (
              // `prima-fase`: senza una fase la seduta non si salva; il tutorial (capitolo2.js) la fa aggiungere prima di Salva.
              <button type="button" onClick={() => { setEditingStep(null); setRunningPickerOpen(true) }} data-guida={unPezzo ? undefined : 'prima-fase'}
                className="min-h-12 rounded-[14px] border border-dashed border-running/40 text-running text-[13.5px] font-extrabold
                           flex items-center justify-center gap-2 hover:bg-running/10 transition">
                <Plus size={16} aria-hidden="true" /> {unPezzo ? 'Scegli la fase' : 'Aggiungi la prima fase'}
              </button>
            ) : (
              <div className="flex flex-col gap-2" data-drag-container>
                {runningSteps.map((step, i) => (
                  <RunningStepRow
                    key={step.id}
                    step={step}
                    index={i}
                    total={runningSteps.length}
                    onRemove={faseRemove}
                    onMoveUp={faseMoveUp}
                    onMoveDown={faseMoveDown}
                    onDragStartIndex={faseDragStart}
                    onDragEnterIndex={faseDragEnter}
                    onDragEndIndex={faseDragEnd}
                    onEdit={faseEdit}
                    onDuplicate={unPezzo ? null : faseDuplicate}
                    onSalvaModello={modello ? null : faseSalvaModello}
                    touchHandlers={getStepTouchHandlers}
                  />
                ))}
                {!unPezzo && <button type="button" onClick={() => { setEditingStep(null); setRunningPickerOpen(true) }}
                  className="min-h-11 rounded-[14px] border border-dashed border-running/40 text-running text-[13.5px] font-extrabold
                             flex items-center justify-center gap-2 hover:bg-running/10 transition mt-1">
                  <Plus size={16} aria-hidden="true" /> Aggiungi fase
                </button>}
              </div>
            )}
          </div>

          {!modello && <NoteCoach
            valore={coachNotes}
            onChange={setCoachNotes}
            etichetta="Note coach"
            nota="Nel PDF"
            placeholder="Es: parti tranquillo, chiudi progressivo…"
          />}
          {cardPdf}
        </div>
      )}

      {/* ── STEP 2: LA SCHEDA DA PALESTRA (13/10/2026) ─────────────── */}
      {passo === 2 && !inAttesaModello && category === 'Gym' && (
        <div className="flex flex-col gap-3.5 passo-entra">
          {!desktop && !unPezzo && riepilogoGymCard}

          {!desktop && !modello && <CardIntensita
            valore={workoutIntensity}
            onChange={setWorkoutIntensity}
            classeColore="bg-gym"
          />}

          {!modello && cardIA}

          {!modello && fasciaIA}

          <Suspense fallback={<div className={`${CARD} h-40 animate-pulse`} />}>
            <CreaGym gruppi={gymGroups} setGruppi={setGymGroups} modello={unPezzo} tipoAllenamento={tipoAllenamento}
              onDaModello={() => segnaOrigine('modello')} onTipo={modello ? undefined : usaAllenamentoTipo} />
          </Suspense>

          {!modello && <NoteCoach
            valore={coachNotes}
            onChange={setCoachNotes}
            etichetta="Note coach"
            nota="Nel PDF"
            placeholder="Es: scarico la settimana prossima, tieni 2 ripetizioni in riserva…"
          />}
          {cardPdf}
        </div>
      )}

      {/* ── STEP 2: L'ALLENAMENTO DESCRITTO A PAROLE ─────────────── */}
      {passo === 2 && category === 'Custom' && (
        <div className="flex flex-col gap-3.5 passo-entra">
          {!desktop && <CardIntensita
            valore={workoutIntensity}
            onChange={setWorkoutIntensity}
            classeColore="bg-custom"
          />}

          {cardIA}

          {fasciaIA}

          <NoteCoach
            valore={coachNotes}
            onChange={setCoachNotes}
            etichetta="Descrizione per l'atleta"
            nota="Obbligatoria"
            righe={10}
            placeholder="Descrivi l'allenamento in dettaglio. Questa descrizione apparirà a tutti gli atleti a cui assegnerai questo workout."
          />
          {cardPdf}
        </div>
      )}

      </DueColonne>

      {/* La stessa barra serve i tre passi 2 e il passo 1, ma qui NON è
          ancorata: `mt-auto` la tiene al fondo della viewport finché il
          contenuto è corto, e da lì in poi la si raggiunge scorrendo. In un
          builder l'azione è la conclusione del lavoro, non la ragione per cui
          si è aperta la pagina — vedi la nota su `ancorata` in CreaWorkoutUI. */}
      {/* ⚠️ Nella seduta dello scheletro (18/12/2026) la tab bar non c'è (Navbar.jsx)
          e la barra è ANCORATA al fondo: il coach è lì solo per scrivere quella
          seduta e salvarla, e la barra in flusso finiva a metà sotto la tab bar.
          Al passo 1 resta in flusso, per la nota del 22/09 su `ancorata`. */}
      {!desktop && (<>
      <div className="mt-auto" />
      {/* Anche su un allenamento salvato aperto (18/12/2026): lì «Assegna» è il
          motivo per cui lo si apre, e deve stare in vista senza scorrere. */}
      <BarraAzioni ancorata={(modoR?.modo === 'bozza_scheletro' || assegnabile) && passo !== 1}>
        {/* Al passo 1 niente: la card è il bottone (26/11/2026). */}
        {/* Un allenamento salvato (18/12/2026): «Salva» sempre visibile accanto ad
            «Assegna» (il committente). Toccato, «Assegna» salva prima: «Salva e assegna». */}
        {passo === 1 ? null : inAttesaModello ? null : modello ? (assegnabile ? (<>
          <button type="button" onClick={salvaQuestoModello} disabled={!pezziModello.length || !nomeValido(nomeDelModello) || salvandoModello}
            className={`min-h-[52px] shrink-0 px-5 rounded-2xl ${VETRO} text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 hover:border-white/25 transition active:scale-[.97] disabled:opacity-40`}>
            <Save size={18} aria-hidden="true" />Salva
          </button>
          <CtaPrimaria onClick={assegnaQuestoModello} icona={Users} guida="assegna-modello" disabled={salvandoModello || (modelloCambiato && (!pezziModello.length || !nomeValido(nomeDelModello)))}>
            {modelloCambiato ? 'Salva e assegna' : 'Assegna'}
          </CtaPrimaria>
        </>) : (
          <CtaPrimaria onClick={salvaQuestoModello} disabled={!pezziModello.length || !nomeValido(nomeDelModello)} attesa={salvandoModello}>
            {tipoAllenamento ? 'Salva allenamento' : salvaSezione(category)}
          </CtaPrimaria>
        )) : (
          azioniSalva
        )}
      </BarraAzioni>
      </>)}

      {/* RUNNING STEP PICKER MODAL */}
      {runningPickerOpen && (
        <RunningStepPicker
          initialStep={editingStep}
          onModello={editingStep || modello ? undefined : (m) => { bloccoScelto(); segnaOrigine('modello'); setRunningSteps(prev => [...prev, bloccoDaModello(m)]) }}
          onTipo={editingStep || modello ? undefined : (m) => usaAllenamentoTipo(m, true)}
          onAdd={step => {
            bloccoScelto()
            if (editingStep) {
              setRunningSteps(runningSteps.map(s => s.id === step.id ? step : s))
            } else {
              setRunningSteps([...runningSteps, step])
            }
          }}
          onClose={() => setRunningPickerOpen(false)}
        />
      )}

      {/* SAVE MODAL */}
      {showSaveModal && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div className={`${CARD} w-full max-w-sm p-6 flex flex-col gap-4 modal-transition`}>
            <div className="flex justify-between items-center mb-2">
               <h2 className="text-xl font-bold text-white">Salvataggio</h2>
               <button aria-label="Chiudi" onClick={() => setShowSaveModal(false)} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
            </div>
            
            {!isSavingAsNew ? (
              <>
                {/* Il nome si cambia anche qui: dal passo 2 l'unica strada era
                    toccare il titolo in cima, e non lo trovava nessuno. */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-bold text-muted uppercase tracking-[.08em]">Nome</span>
                  <input
                    aria-label="Nome al salvataggio"
                    className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand w-full text-base"
                    value={newWorkoutName}
                    onChange={(e) => setNewWorkoutName(e.target.value)}
                    placeholder={nomeAutomatico || 'Facoltativo'}
                  />
                </label>
                <p className="text-gray-400 text-sm">Vuoi salvarlo come un allenamento nuovo o sovrascrivere quello esistente?</p>
                {/* ⚠️ «Salva come nuovo» è il bottone pieno e sta SOPRA: è la
                    scelta che non tocca nessun altro. Prima il giallo era
                    «Sovrascrivi», e chi confermava senza leggere cambiava il
                    workout a tutti gli atleti che l'avevano assegnato. */}
                <div className="flex flex-col gap-3 mt-2">
                  <button onClick={() => setIsSavingAsNew(true)} className={`w-full ${BOTTONE_BRAND}`}>
                    Salva come nuovo
                  </button>
                  <button onClick={() => performSave(false)} className={`w-full ${BOTTONE_QUIETO}`}>
                    Sovrascrivi esistente
                  </button>
                  {atletiAssegnati > 0 && (
                    <p data-avviso-sovrascrivi className="text-[12.5px] leading-snug text-amber-300/90 text-center -mt-1">
                      Sovrascrivendo cambia il workout per {atletiAssegnati === 1 ? '1 atleta' : `${atletiAssegnati} atleti`} a cui è assegnato.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-gray-400 text-sm">Nome del nuovo allenamento — se lo lasci vuoto ne scelgo uno io:</p>
                {/* La copia parte pulita: nessun atleta, nessuna nota
                    dell'originale (12/10/2026). Va detto prima di confermare. */}
                {editId && (
                  <p data-avviso-copia className="text-[12.5px] leading-snug text-amber-300/90">
                    La copia non è assegnata a nessun atleta{category !== 'Custom' && noteDiPartenza && coachNotes === noteDiPartenza ? ' e non porta le note dell\'originale' : ''}. L'originale resta com'è.
                  </p>
                )}
                <input 
                  autoFocus
                  className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand w-full mt-1 text-base"
                  value={newWorkoutName}
                  onChange={(e) => setNewWorkoutName(e.target.value)}
                  placeholder="Facoltativo"
                />
                <div className="flex gap-3 mt-4">
                  <button 
                    onClick={() => setIsSavingAsNew(false)}
                    className="flex-1 py-3 bg-[#2a2a2a] text-white font-semibold rounded-xl hover:bg-[#333] transition text-sm"
                  >
                    Indietro
                  </button>
                  <button 
                    onClick={() => performSave(true)}
                    disabled={saving}
                    className="flex-1 py-3 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50 text-sm"
                  >
                    {saving ? 'Salvataggio...' : 'Conferma'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* EXIT CONFIRM MODAL
          ⚠️ Resta scritta a mano e NON diventa una `CustomConfirm`: la sua
          conferma è distruttiva e si chiama «Sì, esci», mentre quel componente
          ha due etichette fisse e la primaria gialla. Prende però lo stesso
          vocabolario — carta sollevata, velo che sfuma, `modal-transition` —
          o sulla stessa schermata convivrebbero due dialoghi di due epoche.
          🔴 L'entrata che aveva prima era `animate-in fade-in zoom-in-[.96]`,
          cioè tw-animate-css, che NON è installato: generava ZERO CSS. È la
          quinta comparsa della stessa trappola (§9-duodecies, §9-quindecies,
          §9-duodetricies, §9-septtricies). */}
      {showExitConfirm && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
          <div role="dialog" aria-modal="true" aria-label="Uscire senza salvare?" className={CARTA_MODALE}>
            <div className={`${BOLLA_MODALE} ${TONO_BOLLA.errore}`}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h2 className={TITOLO_MODALE}>Uscire senza salvare?</h2>
            <p className={TESTO_MODALE}>
              Hai delle modifiche non salvate: se esci ora, andranno perse.
            </p>
            <div className="flex gap-3 mt-2">
              <button 
                onClick={() => setShowExitConfirm(false)}
                className={BOTTONE_QUIETO}
              >
                Annulla
              </button>
              <button 
                onClick={() => {
                  if (!modello && !ritocco) togliBozzaWorkout()
                  togliSedutaVuota()
                  // ⚠️ `pendingPath` è o una rotta intercettata (una stringa)
                  // o la sentinella del tasto indietro, che NON è una rotta:
                  // passarla a `navigate` porterebbe su `/-1`.
                  if (pendingPath === INDIETRO) indietro()
                  else navigate(pendingPath)
                }}
                className={BOTTONE_PERICOLO}
              >
                Esci senza salvare
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      
      {perChi && (
        <FoglioPerChi nome={perChi.nome} team={perChi.team} quanti={perChi.daAggiornare.length} fatte={perChi.fatte.length}
          onSolo={() => navigate(perChi.dest, { replace: true })} onGruppo={aggiornaGruppo} />
      )}
      {tipoDaSalvare && (
        <FoglioSalvaAllenamentoTipo categoria={category} pezzi={pezziCategoria}
          onChiudi={() => setTipoDaSalvare(false)} />
      )}
      {tipoDaUsare && (
        <FoglioUsaTipo nome={tipoDaUsare.tipo.nome}
          onScegli={(modo) => { inserisciTipo(tipoDaUsare.tipo, modo); setTipoDaUsare(null) }}
          onChiudi={() => setTipoDaUsare(null)} />
      )}
      {daSalvare && (
        <FoglioSalvaModello categoria={daSalvare.categoria} blocco={daSalvare.blocco} onChiudi={() => setDaSalvare(null)} />
      )}

      {createPortal(
        <>
          <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />
          <CustomConfirm info={confirmInfo} onClose={() => {
            if (confirmInfo?.onCancel) confirmInfo.onCancel()
            else setConfirmInfo(null)
          }} />
        </>,
        document.body
      )}
    </div>
  )
}