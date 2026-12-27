// ArchivioUI.jsx — i pezzi visivi dell'archivio dei workout.
//
// Stesso patto di HomeAtletaUI, HomeCoachUI, CreaWorkoutUI, WorkoutDetailUI e
// SchedaAtletaUI: SOLA PRESENTAZIONE. Ricevono testo già formattato e callback
// già esistenti. Se qui dentro compare una `supabase`, un `useEffect` di rete o
// una regola su quanto dura un blocco, è finito nel file sbagliato — quella
// roba sta in `src/lib/rigaArchivio.js`.
//
// Il rework in una riga: la pagina apriva con TRE righe di intestazione (il
// logo FLEOFIT, un secondo h1 «Archivio Workout» e un sottotitolo che lo
// ripeteva) prima di far vedere un solo workout, su una schermata che si
// raggiunge già da un link chiamato «Archivio». Ora l'intestazione è una riga
// sola e porta un numero, e sotto di essa i filtri restano fermi mentre la
// lista scorre.

import { ChevronLeft, ChevronRight, Search, Users, Check, X, MonitorUp } from 'lucide-react'
import { CARTA_RIGA, VETRO } from '../lib/stiliCard'
import { corsia } from '../lib/categorie'
import { vibraScelta } from '../lib/aptica'
import { strutturaWorkout } from '../lib/strutturaAllenamento'
import { misureCard } from '../lib/misureCard'
import { giornoBreve } from '../lib/rigaArchivio'
import { ValoreDurata } from './ValoreDurata'
import { testoMinuti } from '../lib/durataLibera'

// ── Modalità scelta per la TV ──────────────────────────────────────────────

/**
 * La striscia di `/archive?tv=<codice>`: si è arrivati dal QR della TV
 * («Cerca nell'archivio» di CollegaTV) e il tocco su un workout lo manda in
 * TV invece di aprire la scheda e basta. La X esce dalla modalità: resta
 * l'archivio normale, dove si era.
 */
export function StrisciaTV({ onEsci }) {
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-brand/30 bg-brand/10 pl-3.5 pr-1 py-1">
      <MonitorUp size={17} className="text-brand shrink-0" aria-hidden="true" />
      <p className="flex-1 min-w-0 text-sm font-bold text-white leading-tight">
        Scegli il workout da mandare in TV
      </p>
      <button aria-label="Esci dalla scelta per la TV" onClick={onEsci}
        className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-gray-300 hover:text-white">
        <X size={18} />
      </button>
    </div>
  )
}

// ── Testata ───────────────────────────────────────────────────────────────

/**
 * La testata, con la ricerca e i filtri sotto di sé: tutto il blocco resta
 * appiccicato in cima mentre la lista scorre.
 *
 * ⚠️ È appiccicato perché su una schermata di sola lista i filtri sono
 * l'unico comando che c'è: se scorrono via, per cambiare corsia si deve
 * risalire tutto lo scroll che si è appena fatto — cioè proprio quando la
 * lista è lunga, che è l'unico caso in cui filtrare serve.
 *
 * ⚠️ La safe area la porta QUESTO elemento, non la pagina: un `pt` sul
 * contenitore lascerebbe scorrere il contenuto sotto la barra di stato,
 * perché l'elemento appiccicato si ferma a `top-0`.
 */
export function TestataArchivio({ onIndietro, dettaglio, titolo = 'Archivio', children }) {
  return (
    <div className="sticky top-0 z-30 -mx-4 px-4 pt-[calc(var(--margine-alto)+0.875rem)] pb-3
                    bg-[#0B0B0B]/85 backdrop-blur-xl border-b border-white/[.06]">
      <div className="flex items-center gap-3">
        {onIndietro && (
          <button aria-label="Torna indietro" onClick={onIndietro}
            className={`tocco-ampio w-10 h-10 rounded-full flex items-center justify-center text-gray-200
                        hover:text-white transition shrink-0 ${VETRO}`}>
            <ChevronLeft size={19} />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-black tracking-[-.03em] text-white leading-none">{titolo}</h1>
          {dettaglio && (
            <p className="mt-0.5 text-sm font-medium text-gray-400 leading-tight">
              {dettaglio}
            </p>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}

/**
 * Il campo di ricerca. L'icona sta a sinistra, dove si guarda per prima.
 *
 * ⚠️ Lo usa anche la rubrica atleti, ed è il motivo per cui il testo è
 * parametrico invece che scritto qui dentro: una seconda copia sarebbe il modo
 * in cui i due campi cominciano a divergere di un raggio o di un focus (§9
 * punto 1). I default restano quelli dell'archivio, così il suo chiamante non
 * cambia.
 */
export function CampoRicerca({
  valore, onCambia,
  etichetta = "Cerca nell'archivio",
  placeholder = 'Cerca titolo, blocco, esercizio',
}) {
  return (
    <div className="relative mt-3.5">
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      <input
        type="search"
        aria-label={etichetta}
        placeholder={placeholder}
        value={valore}
        onChange={e => onCambia(e.target.value)}
        className="campo-ricerca w-full bg-black/50 border border-white/[.08] rounded-[14px] py-2.5 pl-10 pr-9
                   text-[15px] font-medium text-white placeholder:text-[#6b7080]
                   shadow-[inset_0_1px_0_rgba(255,255,255,.04)]
                   focus:outline-none focus:border-brand/60 transition"
      />
      {valore && (
        <button aria-label="Cancella la ricerca" onClick={() => onCambia('')}
          className="tocco-ampio absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full
                     flex items-center justify-center text-muted hover:text-white transition">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

/**
 * I chip di corsia. Riducono con un tocco quello che prima si poteva ridurre
 * solo digitando il titolo esatto.
 *
 * 🔴 VANNO A CAPO, NON SCORRONO (05/10/2026). La fila scorreva in orizzontale,
 * e il committente non vuole dover scorrere per vedere un filtro: un chip
 * fuori schermo è un filtro che non c'è. Con le corsie di oggi stanno in una
 * riga; quando ne arriveranno altre, la fila guadagna una riga invece di
 * nasconderle.
 */
// `etichette` (Modelli, 18/12/2026): i nomi da usare al posto di quelli dell'archivio
// («Corsa» invece di «Running», come nel builder).
export function FiltriCorsia({ corsie, attiva, totale, onCambia, onTutti, tuttiAttivo = attiva === null, etichette = {} }) {
  return (
    <div role="group" aria-label="Filtra per categoria" className="flex flex-wrap gap-1.5 mt-3">
      <ChipCorsia etichetta="Tutti" conteggio={totale} attivo={tuttiAttivo}
        onClick={() => (onTutti ? onTutti() : onCambia(null))} />
      {corsie.map(({ categoria, n }) => (
        <ChipCorsia key={categoria} etichetta={etichette[categoria] || corsia(categoria).etichetta} conteggio={n}
          punto={corsia(categoria).dot} attivo={attiva === categoria}
          onClick={() => onCambia(attiva === categoria ? null : categoria)} />
      ))}
    </div>
  )
}

/**
 * I tipi di blocco, su una riga SUA sotto le corsie (05/10/2026).
 *
 * La storia, perché non si ripeta: prima dietro un'icona con un foglio (due
 * tocchi di troppo), poi in coda alla fila delle corsie (bisognava scorrere
 * per vederli). Ora sono una riga sola larga quanto lo
 * schermo: tutti visibili, mai da scorrere, e separati dalle corsie perché
 * rispondono a un'altra domanda — le corsie si escludono fra loro, i tipi si
 * SOMMANO (più tipi valgono in OR, src/lib/rigaArchivio.js).
 *
 * ⚠️ Niente conteggio dentro il chip: cinque colonne su 393px lasciano ~70px a
 * testa, e «For Time 20» non ci sta senza troncare. Quanti workout restano lo
 * dice già la testata («12 di 128 workout»).
 */
export function FiltriTipo({ tipi, scelti, onCambia }) {
  return (
    <div role="group" aria-label="Filtra per tipo di blocco"
      // Una riga, larga quanto lo schermo: ogni chip parte dalla sua parola e
      // si allarga a riempire (18/12/2026). Con colonne uguali «For Time», la
      // parola più lunga, usciva tagliata in «For Ti…».
      className="flex flex-wrap gap-1 mt-1.5">
      {tipi.map(({ tipo, n }) => {
        const attivo = scelti.includes(tipo)
        // Nessun workout con questo tipo: c'è, ma spento (premuto svuoterebbe la pagina).
        const vuoto = n === 0 && !attivo
        return (
          <button key={tipo} onClick={() => { vibraScelta(); onCambia(tipo) }} aria-pressed={attivo}
            disabled={vuoto}
            aria-label={vuoto ? `${tipo}, nessun workout` : `${tipo}, ${n} workout`}
            className={`tocco-ampio flex-auto max-w-[5.5rem] px-[5px] py-1.5 rounded-full border text-[12.5px] font-extrabold whitespace-nowrap transition ${attivo
              ? 'bg-brand border-brand text-black shadow-[0_8px_18px_-8px_rgba(241,197,23,.6)]'
              : vuoto
                ? 'bg-transparent border-white/[.06] text-[#4f5462] cursor-default'
                : 'bg-white/[.05] border-white/[.09] text-gray-200 hover:bg-white/[.08]'}`}>
            {tipo}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Gli esercizi, a tre stati (12/10/2026): un tocco «Con Ski», il secondo
 * «Senza Ski», il terzo spegne. Una riga sua, sotto i tipi, per la stessa
 * regola: nessun filtro fuori schermo.
 *
 * ⚠️ L'etichetta resta SEMPRE «Ski» / «Row» (scelta del committente,
 * 12/10/2026): lo stato lo dice solo il colore — giallo «con», rosso «senza».
 * Chi legge lo schermo lo sente da `aria-label`.
 */
export function FiltriEsercizio({ esercizi, scelte, onCambia }) {
  return (
    <div role="group" aria-label="Filtra per esercizio" className="flex flex-wrap gap-1.5 mt-1.5">
      {esercizi.map(({ id, etichetta, n }) => {
        const stato = scelte[id]
        return (
          <button key={id} onClick={() => { vibraScelta(); onCambia(id) }}
            aria-pressed={stato ? 'true' : 'false'}
            aria-label={stato === 'con' ? `Solo con ${etichetta}`
              : stato === 'senza' ? `Solo senza ${etichetta}` : `${etichetta}, ${n} workout`}
            className={`tocco-ampio shrink-0 px-3.5 py-1.5 rounded-full border text-[13px] font-extrabold transition ${stato === 'con'
              ? 'bg-brand border-brand text-black shadow-[0_8px_18px_-8px_rgba(241,197,23,.6)]'
              : stato === 'senza'
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : 'bg-white/[.05] border-white/[.09] text-gray-200 hover:bg-white/[.08]'}`}>
            {etichetta}
          </button>
        )
      })}
    </div>
  )
}

// ⚠️ Acceso o spento il chip ha la STESSA larghezza (18/12/2026): stesso peso del
// carattere, bordo anche da acceso (del colore del fondo) e il pallino che resta.
// Prima l'acceso era più largo, e in una fila che ci stava giusta toccare un chip
// mandava a capo l'ultimo e lo riportava su al tocco seguente.
function ChipCorsia({ etichetta, conteggio, punto, attivo, onClick }) {
  return (
    <button onClick={() => { vibraScelta(); onClick() }} aria-pressed={attivo}
      className={`tocco-ampio shrink-0 inline-flex items-center gap-1 px-[9px] py-1.5 rounded-full border
                  text-[13px] font-extrabold transition ${attivo
        ? 'bg-brand border-brand text-black shadow-[0_8px_18px_-8px_rgba(241,197,23,.6)]'
        : 'bg-white/[.05] border-white/[.09] text-gray-200 hover:bg-white/[.08]'}`}>
      {punto && <span className={`w-1.5 h-1.5 rounded-full ${attivo ? 'bg-black/50' : punto}`} />}
      {etichetta}
      <span className={attivo ? 'opacity-60' : 'text-muted'}>{conteggio}</span>
    </button>
  )
}

// ── La lista ──────────────────────────────────────────────────────────────

/**
 * L'intestazione di un gruppo: nell'archivio è il mese, nella rubrica atleti è
 * lo stato. È la struttura dello scroll, ed è la stessa riga in entrambi i
 * casi — etichetta, filo, conteggio.
 *
 * ⚠️ NON è appiccicata, e non è una dimenticanza. Sarebbe dovuta stare
 * `top-<altezza della testata>`, ma quell'altezza cambia — il sottotitolo può
 * mancare, i chip possono essere due o cinque — e un `top` sbagliato non dà
 * errore: incolla l'intestazione a metà dei filtri, o la lascia scorrere
 * sotto di essi. Il gruppo dà già la struttura; a dire dove si è basta lui.
 */
export function IntestazioneSezione({ etichetta, conteggio, voce }) {
  return (
    <div style={voce} className={`flex items-center gap-2.5 px-0.5 pt-3.5 pb-1.5${voce ? ' cascata-voce' : ''}`}>
      <span className="text-[11px] font-bold uppercase tracking-[.14em] text-white leading-none">
        {etichetta}
      </span>
      <span className="flex-1 h-px bg-white/[.08]" />
      <span className="text-[11px] font-bold tracking-[.1em] text-muted leading-none">
        {conteggio}
      </span>
    </div>
  )
}

/**
 * Una riga dell'archivio.
 *
 * ⚠️ La categoria è la SPINA colorata a sinistra, non un chip di testo: è la
 * stessa Regola della Corsia del builder e della scheda, e la spina costa 3px
 * là dove il chip ne costava novanta — novanta pixel presi al titolo, che è
 * l'unica cosa per cui si scorre un archivio.
 *
 * `assegnati` e `completato` si escludono: il coach guarda a quante persone
 * ha dato questo workout, l'atleta se l'ha fatto. Sono la stessa colonna e due
 * domande diverse, ed è il ruolo di chi guarda a decidere quale — come il
 * verso della nota vocale in `WorkoutDetail` (§9-duodecies punto 7).
 */
export function RigaWorkout({ categoria, titolo, meta, assegnati, completato, pillola, onApri, voce }) {
  const c = corsia(categoria)
  return (
    <button onClick={onApri} style={voce}
      className={`${CARTA_RIGA} w-full text-left px-3.5 py-3 flex items-center gap-3
                  hover:border-white/[.14] transition${voce ? ' cascata-voce' : ''}`}>
      <span className={`w-[3px] self-stretch rounded-full shrink-0 ${c.bg}`} />
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-bold tracking-[-.01em] text-white truncate">
          {titolo}
        </span>
        {meta && (
          <span className="block mt-[3px] text-[13px] font-medium text-muted leading-tight truncate">
            {meta}
          </span>
        )}
      </span>
      <span className="shrink-0 flex items-center gap-2.5">
        {/* Una lezione del centro: il nome del centro (piano 3). */}
        {pillola && (
          <span className="max-w-[9rem] truncate px-2 py-0.5 rounded-full bg-white/[.06] border border-white/[.1]
                           text-xs font-bold text-gray-300">
            {pillola}
          </span>
        )}
        {assegnati !== undefined && (
          <span className="flex items-center gap-1 text-gray-200"
            title={`Assegnato a ${assegnati} ${assegnati === 1 ? 'atleta' : 'atleti'}`}>
            <Users size={13} className="text-[#5b6070]" aria-hidden="true" />
            <span className="text-sm font-black tracking-[-.02em]">{assegnati}</span>
            <span className="sr-only">
              assegnato a {assegnati} {assegnati === 1 ? 'atleta' : 'atleti'}
            </span>
          </span>
        )}
        {completato && (
          <span className="w-[22px] h-[22px] rounded-full bg-green-500/15 border border-green-500/30
                           flex items-center justify-center text-green-500">
            <Check size={13} strokeWidth={3} aria-hidden="true" />
            <span className="sr-only">completato</span>
          </span>
        )}
        <ChevronRight size={16} className="text-[#4f5462]" aria-hidden="true" />
      </span>
    </button>
  )
}

/** I colori della barra: pieno il lavoro, attenuato il contorno (classi per intero). */
const BARRA_PIENA = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym' }
const BARRA_TENUE = { Hyrox: 'bg-brand/45', Running: 'bg-running/45', Gym: 'bg-gym/45' }

/**
 * Un workout dell'archivio (18/12/2026, lo stile delle card di Modelli): il
 * titolo, la durata stimata in grande, la barra divisa nei suoi blocchi lunghi
 * quanto durano e i loro nomi sotto. In fondo categoria e giorno, e a destra
 * quanti atleti l'hanno ricevuto (coach) o la spunta di completato (atleta).
 * Custom e gare non hanno blocchi: niente barra, sotto il titolo la riga di sempre.
 */
export function CardWorkout({ workout, categoria, titolo, meta, assegnati, completato, pillola, onApri, voce, compatta = false }) {
  const c = corsia(categoria)
  // Sul desktop la griglia ne mostra molte insieme: a misura di telefono erano
  // troppo grandi e troppo nere (18/12/2026). `compatta` scala tutto, non cambia niente.
  const k = misureCard(compatta)
  const s = strutturaWorkout(workout)
  const giorno = giornoBreve(workout?.date)
  return (
    <button onClick={onApri} style={voce} data-testid="card-workout"
      className={`w-full text-left ${k.card} border border-[#2a2a2a] bg-[#1e1e1e]
                  shadow-[0_10px_24px_-16px_rgba(0,0,0,.9)] hover:border-white/15 active:scale-[.995] transition${voce ? ' cascata-voce' : ''}`}>
      <span className="flex items-baseline gap-2.5">
        <span className={`flex-1 min-w-0 ${k.titolo} tracking-[-.01em] text-white truncate`}>{titolo}</span>
        {s?.minuti != null && (
          <span className={`shrink-0 whitespace-nowrap ${k.minuti} tracking-[-.02em] text-white tabular-nums`}>
            <ValoreDurata valore={testoMinuti(s.minuti)} unita={`${k.unita} text-muted`} />
          </span>
        )}
      </span>
      {s ? (
        <>
          <span aria-hidden="true" className={`flex gap-[3px] ${k.barra}`}>
            {s.pezzi.map((p, i) => (
              <span key={i} className={`rounded-[3px] ${(p.leggero ? BARRA_TENUE : BARRA_PIENA)[categoria]}`} style={{ flex: p.peso }} />
            ))}
          </span>
          <span className={`block ${k.pezzi} text-muted truncate`}>
            {s.pezzi.map((p, i) => (
              <span key={i}>
                {i > 0 && <span className="mx-1.5 text-[#5b6070]">·</span>}
                <span className={i === 0 ? `text-gray-300 ${k.primo}` : undefined}>{p.minuti != null ? `${p.nome} ${p.minuti} min` : p.nome}</span>
              </span>
            ))}
          </span>
        </>
      ) : meta && (
        <span className={`block mt-1 ${k.pezzi} text-muted truncate`}>{meta}</span>
      )}
      <span className={`flex items-center gap-2 ${k.piede} border-t border-white/[.06] text-[#6b7080]`}>
        <span className={`inline-flex items-center gap-1.5 ${k.corsia} ${c.txt}`}>
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />{c.etichetta}
        </span>
        {giorno && <span>· {giorno}</span>}
        <span className="flex-1" />
        {pillola && (
          <span className="max-w-[9rem] truncate px-2 py-0.5 rounded-full bg-white/[.06] border border-white/[.1] text-xs font-bold text-gray-300">
            {pillola}
          </span>
        )}
        {assegnati !== undefined && (
          <span className="flex items-center gap-1 text-gray-200" title={`Assegnato a ${assegnati} ${assegnati === 1 ? 'atleta' : 'atleti'}`}>
            <Users size={13} className="text-[#5b6070]" aria-hidden="true" />
            <span className={`${k.numero} tracking-[-.02em]`}>{assegnati}</span>
            <span className="sr-only">assegnato a {assegnati} {assegnati === 1 ? 'atleta' : 'atleti'}</span>
          </span>
        )}
        {completato && (
          <span className="w-[22px] h-[22px] rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center text-green-500">
            <Check size={13} strokeWidth={3} aria-hidden="true" />
            <span className="sr-only">completato</span>
          </span>
        )}
      </span>
    </button>
  )
}

/**
 * Il posto dei filtri mentre l'archivio si legge (review UX del 20/12/2026):
 * le righe che c'erano l'ultima volta su questo telefono (`righe`), con le
 * misure vere — categorie 34 px a 12 dal campo, tipi 33 e esercizi 34 a 6.
 * Prima comparivano a lettura finita e spingevano giù la lista.
 */
export function PostoFiltri({ righe }) {
  const pillola = 'h-full rounded-full bg-white/[.05] border border-white/[.07] animate-pulse motion-reduce:animate-none'
  return (
    <div aria-hidden="true" data-posto-filtri>
      {righe.corsie && <div className="mt-3 h-[34px] flex gap-1.5">{[64, 78, 66, 58].map((l, i) => <span key={i} className={pillola} style={{ width: l }} />)}</div>}
      {righe.tipi && <div className="mt-1.5 h-[33px] flex gap-1">{[0, 1, 2, 3, 4].map(i => <span key={i} className={`flex-auto ${pillola}`} />)}</div>}
      {righe.esercizi && <div className="mt-1.5 h-[34px] flex gap-1.5">{[52, 52].map((l, i) => <span key={i} className={pillola} style={{ width: l }} />)}</div>}
    </div>
  )
}

/** La riga sotto il titolo mentre si legge: tiene il posto di «14 workout · 3 corsie». */
export function DettaglioInArrivo() {
  return <span aria-hidden="true" className="inline-block h-[.9em] w-32 align-middle rounded bg-white/[.06] animate-pulse motion-reduce:animate-none" />
}

/**
 * Le card finte del caricamento, con le misure di quelle vere (review UX del
 * 20/12/2026, misurate nel browser): l'intestazione del mese da 31 px e card da
 * 144 px a 10 px l'una dall'altra. Prima erano righe da 60 px: arrivando i dati
 * la lista si allungava di più del doppio.
 */
export function ScheletroArchivio() {
  return (
    <div aria-hidden="true" data-scheletro-archivio>
      <div className="h-[31px] flex items-center px-0.5 pt-2">
        <span className="h-[11px] w-28 rounded bg-white/[.08] animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="flex flex-col gap-2.5">
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="h-[144px] rounded-[20px] border border-[#2a2a2a] bg-[#1e1e1e] animate-pulse motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  )
}

/**
 * Il vuoto. Sono due vuoti diversi: un archivio davvero vuoto è uno stato
 * normale del prodotto, una ricerca senza esiti è un vicolo cieco — e da un
 * vicolo cieco serve la via d'uscita, cioè il bottone che azzera i filtri.
 */
export function VuotoArchivio({ conFiltri, onAzzera, storico = false }) {
  return (
    <div className="mt-6 text-center px-6 py-10 rounded-3xl border border-dashed border-white/[.12]">
      <p className="text-gray-300 font-bold">
        {conFiltri ? 'Nessun workout con questi filtri' : storico ? 'Nessun allenamento passato' : 'Nessun workout in archivio'}
      </p>
      <p className="mt-1.5 text-sm text-muted">
        {conFiltri
          ? 'Prova con un altro termine, o togli un filtro.'
          : storico ? 'Gli allenamenti che fai finiscono qui. 🏋️' : 'Gli allenamenti che crei finiscono qui. 🏋️'}
      </p>
      {conFiltri && (
        <button onClick={onAzzera}
          className={`mt-5 px-4 py-2 rounded-xl text-sm font-bold text-white transition
                      hover:bg-white/[.12] ${VETRO}`}>
          Azzera i filtri
        </button>
      )}
    </div>
  )
}
