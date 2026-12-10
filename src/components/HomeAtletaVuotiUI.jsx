// HomeAtletaVuotiUI.jsx — il giorno 1 della Home atleta: lo storico non c'è
// ancora. Due versioni: con il coach (il blocco giallo «ti segue da oggi») e
// SENZA coach (proposta «D», scelta dal committente il 10/12/2026: la settimana,
// «Cosa fai oggi?» con le quattro tessere, «Si comincia da qui», «Hai un coach?»).
//
// 🔴 Questo file è PIGRO: lo carica `HomeGiornoUno.jsx`, mai Home.jsx in testa
// (chunk d'ingresso `index`, limite 620 KB). La prima settimana e il giorno di
// riposo, che servono più spesso, stanno in `HomeAtletaRiposoUI.jsx`
// (`HomeChunk.test.jsx` controlla che Home.jsx non carichi questo file).
//
// Sono componenti di SOLA PRESENTAZIONE, come `HomeAtletaUI.jsx`: ricevono i
// dati che `Home.jsx` già calcola e i callback che esistono già. Nessun fetch,
// nessuno stato, nessuna regola di dominio.
//
// 🔴 La regola del rework, ed è l'unica cosa da tenere in mente rimettendoci
// mano: *nessuna cella mostra uno zero. Al posto di un dato che non esiste
// ancora va la cosa che lo farà esistere.* Un anello 0/0, una serie a «0
// giorni» e un volume a «0 min» non sono uno stato vuoto: sono tre numeri veri
// che dicono all'atleta appena arrivato che è già indietro.
//
// ⚠️ NESSUNA di queste card dichiara la propria entrata, ed è voluto: a farle
// entrare è `cascata` sul contenitore in `Home.jsx`, che le sfasa di 65ms l'una
// dall'altra. Rimettere `hero-transition` qui non aggiunge un'entrata — ne mette
// una SECONDA di pari specificità sullo stesso nodo, e a decidere quale vince
// sarebbe l'ordine nel foglio di stile, in silenzio (§9-octodecies).
//
// ⚠️ E non si usa `animate-in fade-in slide-in-from-bottom-2`: quelle classi
// vengono da **tw-animate-css, che in questo progetto NON è installato** e
// generano zero CSS (CLAUDE.md §9-duodecies, verificato sul bundle:
// `grep -c "animate-in" dist/assets/*.css` → 0). Il disegno le usa perché
// altrove sono la convenzione; qui sarebbero un'animazione che nessuno vede.

import { CalendarDays, ChevronRight, Plus, User, Dumbbell, Flame, Footprints, PenLine, Flag, Watch, Medal, Check } from 'lucide-react'
// ⚠️ CARD e LABEL vivono in `lib/stiliCard.js`, non in `HomeAtletaUI.jsx`: un
// file di componenti che esporta anche una costante perde il Fast Refresh per
// intero (`react-refresh/only-export-components`, CLAUDE.md §9-octies punto 3).
import { CARD, LABEL } from '../lib/stiliCard'
import { coloreCategoria } from '../lib/colori'
import { DISCIPLINE_LIBERE, contaPassi } from '../lib/primiPassi'

// ── 2a · Il blocco giallo del giorno 1 ────────────────────────────────────
//
// 🔴 È l'UNICO punto dell'app con il Gesso Ambra a **pieno campo**, ed è
// un'eccezione nominata alla Regola del Tratto Unico (DESIGN.md): vale perché
// succede una volta sola nella vita dell'atleta, su una schermata che non ha
// nient'altro da mettere in gerarchia. Non va riusato altrove.
// La Regola del Nero Sopra il Giallo vale anche qui: il testo è nero.
export function BenvenutoCoach({ coach, onProfilo }) {
  return (
    <div className="relative overflow-hidden rounded-[26px] bg-brand p-[22px] pt-6
                    shadow-[0_26px_50px_-22px_rgba(241,197,23,.5),inset_0_1px_0_rgba(255,255,255,.4)]">
      <div aria-hidden="true" className="absolute -top-4 -right-3 opacity-[.13] -rotate-12 text-black">
        <Dumbbell size={132} />
      </div>
      <div className="relative flex flex-col gap-4">
        <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-black/60">Il tuo coach</p>
        <h2 className="text-[30px] font-black leading-[1.02] tracking-[-.035em] text-black text-pretty">
          {coach ? <>{coach}<br />ti segue da oggi</> : <>Il tuo coach<br />ti segue da oggi</>}
        </h2>
        <p className="max-w-[290px] text-[14.5px] font-semibold leading-[1.45] text-black/70">
          Sta preparando la tua prima settimana. Appena è pronta la trovi qui, e ti arriva una notifica.
        </p>
        <button onClick={onProfilo} aria-label="Completa il tuo profilo"
          className="flex min-h-[52px] items-center gap-3 rounded-[14px] bg-black px-4 text-left
                     transition active:scale-[.99]">
          <User size={18} className="shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-extrabold text-white">Completa il tuo profilo</span>
            <span className="block text-xs font-semibold text-muted">Peso, altezza, data di nascita</span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

// ── 2a · Una sola domanda, non un onboarding ──────────────────────────────
// Il giorno 1 non è il posto per un questionario: è il posto per la sola cosa
// che cambia la programmazione della settimana dopo.
// Solo per chi HA un coach: senza coach la stessa domanda è il secondo dei
// «primi passi» (`CardPrimiPassi`, 10/12/2026).
export function CampoObiettivo({ onFissa }) {
  return (
    <div className={`${CARD} flex flex-col gap-3.5 p-[18px]`}>
      <div>
        <p className={LABEL}>Una cosa sola, adesso</p>
        <p className="mt-2 text-[19px] font-black tracking-[-.02em] text-white">Hai una gara in programma?</p>
        <p className="mt-1 text-[13px] font-medium leading-[1.45] text-muted">
          La data serve al coach per costruire il programma. Puoi cambiarla quando vuoi.
        </p>
      </div>
      <button onClick={onFissa} aria-label="Aggiungi il tuo obiettivo"
        className="flex min-h-[50px] items-center gap-3 rounded-[15px] border border-brand/30 bg-black/40 px-3.5
                   shadow-[inset_0_1px_0_rgba(255,255,255,.04)] transition hover:border-brand/60 active:scale-[.99]">
        <CalendarDays size={18} className="text-brand" aria-hidden="true" />
        {/* ⚠️ `text-muted` e non il grigio del disegno (#6f7482): quello sta a
            3,7:1 sul fondo delle card, sotto il 4,5:1 che DESIGN.md pretende
            su qualunque testo. Il secondario del sistema è uno solo. */}
        <span className="flex-1 text-left text-[15px] font-semibold text-muted">Aggiungi il tuo obiettivo</span>
        <ChevronRight size={17} className="text-[#5b6070]" aria-hidden="true" />
      </button>
    </div>
  )
}

// ── 2a · Il primo allenamento libero, come card e non come tratteggio ─────
export function CardPrimoLibero({ onAggiungi }) {
  return (
    <button onClick={onAggiungi} aria-label="Registra il primo allenamento"
      className={`${CARD} flex w-full items-center gap-4 p-[18px] text-left transition hover:border-brand/40 active:scale-[.99]`}>
      <span className="min-w-0 flex-1">
        <span className={`block ${LABEL}`}>Nel frattempo</span>
        <span className="mt-2 block text-[17px] font-black tracking-[-.02em] text-white">Registra il primo allenamento</span>
        <span className="mt-1 block text-[12.5px] font-medium leading-[1.4] text-muted">
          Anche quello che fai da solo entra nello storico.
        </span>
      </span>
      <span aria-hidden="true" className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[15px]
                       border border-brand/30 bg-brand/[.14] text-brand">
        <Plus size={22} />
      </span>
    </button>
  )
}

// ── 2a · Come funziona: tre righe, non tre card ───────────────────────────
// Tre card sarebbero tre superfici per tre frasi: qui il contenuto è il testo,
// e la Regola della Carta Sollevata dice che un livello si dichiara quando
// serve, non a ogni profondità.
const PASSI = [
  'Il coach ti assegna gli allenamenti sul calendario.',
  'Tu li completi e segni come è andata, con RPE e note.',
  'Lui vede i tuoi dati e aggiusta la settimana dopo.',
]

export function ComeFunziona() {
  return (
    <div className="px-1 pt-1">
      <p className={`${LABEL} mb-3`}>Come funziona</p>
      <ol className="flex flex-col gap-2.5">
        {PASSI.map((t, i) => (
          <li key={i} className="flex items-baseline gap-3">
            <span aria-hidden="true" className="w-5 shrink-0 text-xs font-extrabold text-brand">0{i + 1}</span>
            <p className="text-[13.5px] font-medium leading-[1.45] text-[#b6bac4]">{t}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ── Senza coach · «Cosa fai oggi?» (proposta D, 10/12/2026) ───────────────
//
// Quattro tessere di peso diverso: Hyrox grande (la disciplina dell'app),
// Corsa e Palestra quadrate, «Altro allenamento» larga. Il colore è quello
// della categoria (`coloreCategoria`, gli stessi valori dei token di
// src/index.css): luce radiale nell'angolo, ombra colorata, «+» pieno.
// Il tocco apre l'allenamento libero CON la disciplina (`onScegli(id)`).
const ICONE = { Hyrox: Flame, Running: Footprints, Gym: Dumbbell, Custom: PenLine }

function Tessera({ id, nome, onClick, grande = false, larga = false }) {
  const Icona = ICONE[id]
  const colore = coloreCategoria(id)
  return (
    <button type="button" onClick={onClick} aria-label={`Registra: ${nome}`}
      className={`group relative overflow-hidden rounded-[24px] border text-left transition duration-200 active:scale-[.97]
        ${grande ? 'row-span-2 p-5 flex flex-col justify-end min-h-[232px]' : larga ? 'col-span-2 p-4 flex items-center gap-3 min-h-[76px]' : 'p-4 pt-[54px]'}`}
      style={{
        background: `radial-gradient(120% 90% at 100% 0%, ${colore}55, transparent 60%), linear-gradient(170deg, ${colore}26, #151517 75%)`,
        borderColor: `${colore}66`,
        boxShadow: `0 18px 34px -18px ${colore}88, 0 4px 10px -4px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.12)`,
      }}>
      <Icona aria-hidden="true" size={grande ? 150 : larga ? 70 : 76}
        className={`absolute -rotate-12 ${grande ? '-right-8 top-4 opacity-30' : larga ? 'right-14 -top-3 opacity-20' : '-right-3 -top-3 opacity-30'}`}
        style={{ color: colore }} />
      <span className={`relative min-w-0 ${larga ? 'flex-1' : 'pr-10'}`}>
        <span className={`block font-black tracking-[-.02em] text-white ${grande ? 'text-[26px]' : 'text-[18px]'}`}>{nome}</span>
        <span className="block text-[12px] font-bold text-white/60">{grande ? 'Box, gara o simulazione' : 'Registra'}</span>
      </span>
      <span aria-hidden="true"
        className={`${larga ? 'relative' : 'absolute right-3.5 bottom-3.5'} grid h-9 w-9 shrink-0 place-items-center rounded-full text-black`}
        style={{ background: colore, boxShadow: `0 6px 14px -4px ${colore}` }}>
        <Plus size={19} strokeWidth={2.6} />
      </span>
    </button>
  )
}

export function CosaFaiOggi({ onScegli }) {
  const [hyrox, corsa, palestra, altro] = DISCIPLINE_LIBERE
  return (
    <div>
      <h2 className="px-1 text-[28px] font-black leading-[1.05] tracking-[-.03em] text-white">Cosa fai oggi?</h2>
      <p className="mt-1 px-1 text-[13.5px] font-medium text-muted">Scegli e registra: la settimana si riempie con te.</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Tessera {...hyrox} grande onClick={() => onScegli(hyrox.id)} />
        <Tessera {...corsa} onClick={() => onScegli(corsa.id)} />
        <Tessera {...palestra} onClick={() => onScegli(palestra.id)} />
        <Tessera {...altro} larga onClick={() => onScegli(altro.id)} />
      </div>
    </div>
  )
}

// ── Senza coach · «Si comincia da qui» ────────────────────────────────────
//
// I tre passi si spuntano DAVVERO (`primiPassi` di src/lib/primiPassi.js):
// primo allenamento completato, una gara in calendario, un orologio
// collegato. Il prossimo da fare è acceso in giallo; un passo fatto non è più
// un bottone. 🔴 Il contatore non scrive mai «0 di 3» (`contaPassi`).
// `soglia`: la prima medaglia «Allenamenti» (10, `MEDAGLIE` di medaglie.js).
// Conta anche i liberi: NON scrivere «al primo allenamento».
const TESTI_PASSI = {
  primo: { titolo: 'Il primo allenamento', icona: Plus },
  obiettivo: { titolo: 'Fissa il tuo obiettivo', dettaglio: 'Una gara o una data: vedi quanto manca', icona: Flag },
  orologio: { titolo: 'Collega l\u2019orologio', dettaglio: 'Garmin o Apple Watch: gli allenamenti arrivano da soli', icona: Watch },
}
const FATTI = { primo: 'Fatto: è nel tuo storico', obiettivo: 'Fatto: è nel calendario', orologio: 'Fatto: è collegato' }

export function CardPrimiPassi({ stato, dettaglioPrimo, soglia, onPasso }) {
  const { passi, prossimo } = stato
  return (
    <div className="rounded-[24px] border border-white/[.08] bg-gradient-to-b from-[#202024] to-[#151517] p-[18px]
                    shadow-[0_22px_40px_-22px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.08)]">
      <div className="flex items-end justify-between gap-3">
        <h3 className="text-[19px] font-black tracking-[-.02em] text-white">Si comincia da qui</h3>
        <span className="shrink-0 text-[13px] font-extrabold text-brand tabular-nums">{contaPassi(stato)}</span>
      </div>
      <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
        {passi.map(p => (
          <span key={p.id} className={`h-1.5 flex-1 rounded-full ${p.fatto ? 'bg-brand' : p.id === prossimo ? 'bg-brand/45' : 'bg-white/[.08]'}`} />
        ))}
      </div>
      <ol className="mt-2 flex flex-col">
        {passi.map((p, i) => {
          const { titolo, icona: Icona } = TESTI_PASSI[p.id]
          const dettaglio = p.fatto ? FATTI[p.id] : (p.id === 'primo' ? dettaglioPrimo : TESTI_PASSI[p.id].dettaglio)
          const acceso = p.id === prossimo
          const contenuto = (
            <>
              <span className={`grid h-[41px] w-[41px] shrink-0 place-items-center rounded-full border
                ${p.fatto ? 'border-brand/40 bg-brand/[.14] text-brand'
                  : acceso ? 'border-brand bg-brand text-black shadow-[0_8px_20px_-8px_rgba(241,197,23,.8)]'
                  : 'border-white/[.14] bg-white/[.03] text-gray-300'}`}>
                {p.fatto ? <Check size={18} strokeWidth={2.6} aria-hidden="true" /> : <Icona size={18} aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14.5px] font-extrabold ${p.fatto ? 'text-gray-400' : 'text-white'}`}>{titolo}</span>
                <span className="block text-[12px] font-medium text-muted">{dettaglio}</span>
              </span>
            </>
          )
          return (
            <li key={p.id} className="relative" data-passo={p.id} data-fatto={p.fatto ? 'si' : 'no'}>
              {i < passi.length - 1 && <span aria-hidden="true" className="absolute left-[20px] top-[48px] bottom-[-4px] w-px bg-white/[.1]" />}
              {p.fatto ? (
                <div className="flex w-full items-center gap-3 py-2">{contenuto}</div>
              ) : (
                <button type="button" onClick={() => onPasso(p.id)}
                  className="flex w-full items-center gap-3 py-2 text-left transition active:scale-[.99]">
                  {contenuto}
                  <ChevronRight size={16} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <div className="mt-2 flex items-center gap-3 rounded-[16px] border border-brand/25 bg-brand/[.07] px-3.5 py-3">
        <Medal size={20} className="shrink-0 text-brand" aria-hidden="true" />
        <p className="text-[12.5px] font-semibold text-gray-300">
          A {soglia} allenamenti arriva la tua <span className="font-extrabold text-white">prima medaglia</span>.
        </p>
      </div>
    </div>
  )
}
