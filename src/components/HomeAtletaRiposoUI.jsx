// HomeAtletaRiposoUI.jsx — gli stati della Home atleta con poco storico:
// la prima settimana (`BannerObiettivoVuoto`) e il giorno di riposo.
//
// Fino al 10/12/2026 stavano in `HomeAtletaVuotiUI.jsx` insieme al giorno 1.
// Sono usciti perché il giorno 1 è diventato PIGRO (la Home senza coach,
// proposta D): un file si carica intero, e questi servono a chi apre la Home
// in un giorno di riposo, quindi restano nel chunk d'ingresso.
//
// Sono componenti di SOLA PRESENTAZIONE: ricevono i dati che `Home.jsx` già
// calcola. 🔴 La regola resta quella di `HomeAtletaVuotiUI.jsx`: *nessuna
// cella mostra uno zero. Al posto di un dato che non esiste ancora va la cosa
// che lo farà esistere.*
//
// ⚠️ Nessuna di queste card dichiara la propria entrata: le fa entrare
// `cascata` sul contenitore in `Home.jsx` (§9-octodecies), e `animate-in`
// genera zero CSS (tw-animate-css non è installato, §9-duodecies).

import { ChevronRight, Plus, Archive } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CARD, LABEL } from '../lib/stiliCard'
import { ValoreDurata } from './ValoreDurata'

// ── 2b · Le celle della prima settimana ───────────────────────────────────

/**
 * Il primo allenamento completato è un DATO, non un contatore a 1.
 *
 * ⚠️ `minuti` sono quelli di QUELL'allenamento, non della settimana: la data e
 * l'RPE accanto vengono da lì, e un totale settimanale sotto una data singola
 * darebbe tre numeri che non parlano della stessa cosa — «0 min · mar 2 · RPE
 * 7» per chi ha completato il primo allenamento la settimana scorsa.
 * ⚠️ `rpe` è quello **dichiarato** (`rpeDichiarato`, mai `parseNotesAndRpe`,
 * che torna 5 quando il marcatore manca): senza dichiarazione la voce sparisce
 * invece di inventare un 5 alla prima misura della vita dell'atleta.
 */
export function CellaPrimoDato({ minuti, data, rpe }) {
  return (
    <div className={`${CARD} flex-1 p-4`}>
      <p className={LABEL}>Primo dato</p>
      <p className="mt-2.5 text-[30px] font-black leading-none tracking-[-.04em] text-white">
        <ValoreDurata minuti={minuti} unita="text-[13px] font-semibold text-muted tracking-normal" />
      </p>
      <p className="mt-2 text-xs font-semibold capitalize text-muted">
        {format(parseISO(data), 'EEE d', { locale: it })}{rpe != null ? ` · RPE ${rpe}` : ''}
      </p>
    </div>
  )
}

/**
 * La cella che non ha ancora un valore dice cosa la accende, e a che punto è.
 *
 * Tratteggiata: nel sistema il tratteggio non vuol più dire «vuoto» — il vuoto
 * ora ha card piene — ma «non ancora pieno».
 *
 * ⚠️ `soglia` è facoltativa. Senza, la barra di progresso NON compare: una
 * cella che si accende al primo allenamento mostrerebbe «0/1», cioè proprio lo
 * zero che questo rework esiste per togliere. La soglia si dichiara solo
 * quando c'è un progresso da raccontare.
 */
export function CellaBloccata({ etichetta, testo, fatti = 0, soglia }) {
  const conProgresso = Number.isFinite(soglia) && soglia > 1
  const pct = conProgresso ? Math.min(100, Math.round((fatti / soglia) * 100)) : 0
  return (
    <div className="flex flex-1 flex-col justify-center gap-2.5 rounded-[22px] border border-dashed
                    border-white/[.13] bg-gradient-to-b from-[#1a1a1c] to-[#161618] p-4">
      <p className={LABEL}>{etichetta}</p>
      <p className="text-[12.5px] font-semibold leading-[1.35] text-muted">{testo}</p>
      {conProgresso && (
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="block h-1 flex-1 overflow-hidden rounded-full bg-white/[.09]">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-[11px] font-extrabold text-muted">{fatti}/{soglia}</span>
        </div>
      )}
    </div>
  )
}

// ── 2b · L'obiettivo non fissato prende il posto del countdown ────────────
// ⚠️ Sta SOLO nel ramo della prima settimana: al giorno 1 la stessa domanda la
// fa già `CampoObiettivo`, e farla due volte nella stessa schermata è
// un'insistenza, non un invito.
export function BannerObiettivoVuoto({ onFissa }) {
  return (
    <button onClick={onFissa} aria-label="Fissa il tuo obiettivo"
      className={`${CARD} flex w-full items-center gap-3.5 border-brand/[.18] px-[18px] py-4 text-left
                  transition hover:border-brand/40 active:scale-[.99]`}>
      <span className="min-w-0 flex-1">
        <span className={`block ${LABEL}`}>Prossimo obiettivo</span>
        <span className="mt-1.5 block text-base font-black tracking-[-.02em] text-white">Non l'hai ancora fissato</span>
        <span className="mt-0.5 block text-[12.5px] font-medium text-muted">Una gara, una data, e qui compare il countdown.</span>
      </span>
      <span aria-hidden="true" className="flex min-h-[44px] shrink-0 items-center rounded-[14px] border border-brand/30
                       bg-brand/[.14] px-4 text-[13.5px] font-extrabold text-brand">Fissa</span>
    </button>
  )
}

// ── 2c · Il giorno di riposo come contenuto pieno ─────────────────────────
//
// Sostituisce `HeroRest`, che era un tratteggio con «Recupera le energie»: il
// riposo non è l'assenza di un allenamento, è una giornata con un suo carico
// alle spalle e un suo seguito.
//
// ⚠️ Corsia **Running** per il colore, e non è arbitrario: il giallo è la
// corsia Hyrox, e tingere di giallo una giornata senza allenamento la
// leggerebbe come un Hyrox mancato (Regola della Corsia).
//
// 🔴 Quello che questa schermata NON può distinguere: il riposo *programmato*
// dal coach che non ha assegnato niente. Nei dati sono la stessa riga —
// `todayWorkouts.length === 0` — e non esiste un campo che dica «oggi è rest».
// La frase «È parte del piano» è vera nel primo caso; è la versione onesta
// possibile finché quel campo non c'è, e per chi non ha NIENTE in assoluto
// interviene prima il ramo del giorno 1.
export function HeroRiposo({ minutiSettimana, giorniAttivi, onRivedi }) {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-running/[.28] p-[22px]
                    bg-gradient-to-br from-[#16202a] via-[#181a1d] to-[#151517]
                    shadow-[0_24px_48px_-20px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.07)]">
      {/* ⚠️ `alone` (src/index.css) e non `blur-2xl`: la sfocatura cambiava
          colore nell'istante in cui la cascata finiva — misurato, Y 48,1 → 52,3.
          Le misure sono quelle del disco da 240px PIÙ lo spegnimento della
          sfocatura, o l'alone verrebbe tagliato di netto. */}
      <div aria-hidden="true" style={{ '--alone-rgb': '0 148 198' }}
        className="alone -top-[208px] -right-[176px] h-[400px] w-[400px]" />
      <div className="relative flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-running px-2.5 py-1 text-[11px] font-black uppercase tracking-[.08em] text-white">Riposo</span>
          <span className={LABEL}>Previsto dal programma</span>
        </div>
        <h2 className="text-[28px] font-black leading-[1.05] tracking-[-.03em] text-white text-pretty">
          Oggi non ti alleni.<br />È parte del piano.
        </h2>
        {minutiSettimana > 0 && (
          <p className="max-w-[300px] text-sm font-medium leading-[1.5] text-[#a8adb8]">
            Hai chiuso {minutiSettimana} minuti in {giorniAttivi} {giorniAttivi === 1 ? 'giorno' : 'giorni'}. Il carico regge solo se oggi recuperi.
          </p>
        )}
        <button onClick={onRivedi} aria-label="Rivedi la settimana"
          className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[15px] border border-white/[.12]
                     bg-white/[.07] text-[14.5px] font-extrabold text-white
                     shadow-[inset_0_1px_0_rgba(255,255,255,.08)] transition active:scale-[.98]">
          <Archive size={17} aria-hidden="true" /> Rivedi la settimana
        </button>
      </div>
    </div>
  )
}

/**
 * Il carico della settimana in corso, con lo scarto sulla precedente.
 *
 * `barre` = percentuali 0-100, una per giorno: le dà `barreUltimiGiorni` con
 * `quanti = 7`.
 *
 * ⚠️ `scarto` può essere `null` — settimana precedente vuota — e la card lo
 * omette da sé: «+214 min sulla scorsa» su una settimana in cui non esistevi è
 * un dato finto.
 */
export function CardSettimanaChiusa({ minuti, scarto, fatti, totale, barre = [] }) {
  const chiusa = totale > 0 && fatti === totale
  return (
    <div className={`${CARD} flex flex-col gap-4 p-[18px]`}>
      <div className="flex items-baseline justify-between">
        <p className={LABEL}>{chiusa ? 'Settimana chiusa' : 'Settimana'}</p>
        <span className={`text-[11px] font-extrabold uppercase tracking-[.06em]
                          ${chiusa ? 'text-green-500' : 'text-muted'}`}>{fatti} / {totale}</span>
      </div>
      <div className="flex items-end gap-3.5">
        <p className="text-[52px] font-black leading-[.86] tracking-[-.05em] text-white">
          <ValoreDurata minuti={minuti} unita="text-[15px] font-semibold tracking-normal text-muted" />
        </p>
        {scarto != null && scarto !== 0 && (
          <p className="mb-1.5 text-[12.5px] font-semibold leading-[1.35] text-muted">
            {scarto > 0 ? '+' : ''}{scarto} min<br />sulla scorsa
          </p>
        )}
      </div>
      <div aria-hidden="true" className="flex h-10 items-end gap-1.5">
        {barre.map((v, i) => (
          <span key={i} style={{ height: `${Math.max(10, v)}%` }}
            className={`flex-1 rounded-[3px] ${v >= 85 ? 'bg-brand shadow-[0_0_10px_rgba(241,197,23,.5)]' : v > 0 ? 'bg-brand/40' : 'bg-white/10'}`} />
        ))}
      </div>
    </div>
  )
}

/**
 * Cosa arriva dopo il riposo.
 *
 * ⚠️ `etichetta` esiste perché questa card mostra il **primo in arrivo**, non
 * «domani»: se il prossimo assegnato è fra tre giorni, scrivere «Domani» è una
 * riga che mente. Il chiamante passa «In arrivo» quando la data non è domani.
 */
export function CardDomani({ workout, quando, meta, etichetta = 'Domani', onOpen }) {
  return (
    <button onClick={onOpen} aria-label={`Apri ${workout?.title || 'allenamento'}`}
      className={`${CARD} flex w-full items-center gap-3.5 p-[18px] text-left transition hover:border-brand/40 active:scale-[.99]`}>
      <span className="min-w-0 flex-1">
        <span className={`block ${LABEL}`}>{etichetta}</span>
        <span className="mt-2 block truncate text-[17px] font-black tracking-[-.02em] text-white">{workout?.title}</span>
        {/* ⚠️ `capitalize` sta sul SOLO giorno. Su tutta la riga maiuscola
            ogni parola — `text-transform: capitalize` non conosce le frasi — e
            si leggeva «Gio 10 · 2 Blocchi · 56′». Trovato guardando la pagina,
            non il codice: nessun test lo avrebbe preso, perché nel DOM il testo
            è già quello giusto e a cambiarlo è il foglio di stile. */}
        <span className="mt-0.5 block text-[12.5px] font-medium text-muted">
          <span className="capitalize">{quando}</span>{meta ? ` · ${meta}` : ''}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
    </button>
  )
}

// Il tratteggio finale del giorno di riposo. Non «Aggiungi allenamento libero»
// — che è l'ultima voce di una lista, e qui quella lista non c'è — ma la frase
// giusta per chi si è allenato lo stesso.
export function RigaFattoComunque({ onAggiungi }) {
  return (
    <button onClick={onAggiungi} aria-label="Registra un allenamento fatto oggi"
      className="inline-flex items-center justify-center gap-2 rounded-[18px] border border-dashed border-white/[.13]
                 px-4 py-3 text-[13.5px] font-bold text-gray-400 transition hover:border-brand/50 hover:text-brand">
      <Plus size={16} className="text-brand" aria-hidden="true" /> Ho fatto qualcosa comunque
    </button>
  )
}
