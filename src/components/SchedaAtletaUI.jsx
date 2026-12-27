// SchedaAtletaUI.jsx — i pezzi visivi della scheda di un atleta.
//
// Stesso patto di HomeAtletaUI, HomeCoachUI, CreaWorkoutUI e WorkoutDetailUI:
// SOLA PRESENTAZIONE. Ricevono numeri già calcolati (src/lib/andamento.js) e
// callback già esistenti. Se qui dentro compare una `supabase`, un `useEffect`
// di rete o una regola su come si misura il carico, è finito nel file sbagliato.
//
// Il rework in una riga: la pagina apriva con il logo, poi una foto da 96px con
// quattro celle di anagrafica, poi tre celle di settimana, poi tre tab — e il
// dato per cui il coach entra qui, se questo atleta sta seguendo il programma e
// con quanto carico, era nella terza tab, dietro due tocchi e quattro grafici
// che non si parlavano. Ora è la prima cosa in pagina, e le tab non ci sono più.

import { ChartNoAxesColumn, CalendarClock, Camera, CheckCircle2, Circle, ChevronDown, ChevronLeft, ChevronRight, Footprints, Layers, MessageSquareText, Mic, MoreHorizontal, Trash2, UserCog, UsersRound } from 'lucide-react'
import { ETICHETTA_NUMERO } from './SedutaUI'
import TestataFoto from './TestataFoto'
import { BOTTONE_SU_FOTO, PILLOLA_SU_FOTO } from '../lib/testataFoto'
import { RIGA } from '../lib/stiliCard'
import { DOMANDE, fasciaComeStai, parolaRisposta, punteggio } from '../lib/comeStai'
import { BRAND, conVelo } from '../lib/colori'
import { testoKm } from '../lib/kmScarpe'
import { NOME_APP } from '../lib/marchio'
import { ValoreDurata } from './ValoreDurata'

// ── La testata con la foto (25/11/2026) ──────────────────────────────────
// Era una foto da 56px accanto al nome. Ora è lo stile del foglio veloce di
// «In allenamento oggi», piaciuto al committente: la foto grande in testa
// (TestataFoto, che sceglie fra foto piena e foto intera a destra per non
// tagliare il viso), il nome grande sopra, social e anagrafica sotto il nome.
// Indietro e menu sono bottoni di vetro sulla foto. Sul telefono va da bordo a
// bordo e passa sotto la barra di stato; sul desktop sta nella colonna, con i
// bottoni della scheda in basso a destra.
// Senza foto: il monogramma, e chi può modificare la scheda vede «Aggiungi foto».
// ⚠️ Il nome resta un <h1>: i test della scheda lo cercano lì.

export function TestataAtleta({
  foto, nome, anagrafica, social, pillola, onErroreFoto, onIndietro, onMenu, onAggiungiFoto, azioni, desktop = false,
}) {
  return (
    <TestataFoto foto={foto} nome={nome} fondo="#0B0B0B" onErroreFoto={onErroreFoto}
      classe={desktop ? 'h-[300px] rounded-[28px]' : 'h-[calc(var(--margine-alto)+312px)]'}
      margineAlto={desktop ? '0px' : 'var(--margine-alto)'}
      sopraSinistra={onIndietro && (
        <button type="button" aria-label="Torna indietro" onClick={onIndietro} className={`-ml-1 ${BOTTONE_SU_FOTO}`}>
          <ChevronLeft size={23} aria-hidden="true" />
        </button>
      )}
      sopraDestra={(
        <button type="button" aria-label="Altre azioni" onClick={onMenu} className={BOTTONE_SU_FOTO}>
          <MoreHorizontal size={21} aria-hidden="true" />
        </button>
      )}
      etichetta={pillola && <div className="mb-2">{pillola}</div>}
      titolo={(
        <h1 className={`${desktop ? 'text-[40px]' : 'text-[32px]'} leading-[1.04] font-black tracking-[-.035em] text-white text-balance break-words`}>
          {nome}
        </h1>
      )}
      sotto={(anagrafica || social) && (
        <div className="mt-2 flex items-center gap-2.5 flex-wrap">
          {social && <span className="flex items-center gap-2.5">{social}</span>}
          {anagrafica && <p className="text-[13px] font-semibold text-white/70 tracking-[.01em]">{anagrafica}</p>}
        </div>
      )}
      senzaFoto={onAggiungiFoto && (
        <button type="button" onClick={onAggiungiFoto} className={PILLOLA_SU_FOTO}>
          <Camera size={15} aria-hidden="true" /> Aggiungi foto
        </button>
      )}
      azione={azioni} />
  )
}

// ── La testata compatta (02/12/2026) ─────────────────────────────────────
// Sul telefono del coach la foto da 312px prendeva il primo schermo, e la
// risposta per cui il coach apre la scheda («segue il programma?») stava
// sotto. Ora la foto è un tondo da 52px accanto al nome; il desktop tiene
// TestataAtleta. Spec docs/superpowers/specs/2026-12-02-scheda-atleta-e-profilo-design.md.
const VETRO = 'tocco-ampio w-10 h-10 shrink-0 rounded-full bg-white/[.06] border border-white/10 backdrop-blur-xl text-gray-200 flex items-center justify-center transition active:scale-95 hover:text-white'
const iniziali = (nome = '') => nome.trim().split(/\s+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase()

/**
 * La scheda mentre si carica (review UX del 20/12/2026): la cornice della
 * pagina vera, la testata compatta del coach sul telefono con le sue misure, e
 * blocchi grigi al posto delle card. Prima c'era solo «Caricamento scheda
 * atleta...» in alto a sinistra, e poi arrivava tutta la pagina in un colpo.
 */
export function ScheletroScheda({ compatta = false, desktop = false, onIndietro }) {
  const grigio = 'bg-white/[.06] animate-pulse motion-reduce:animate-none'
  const carta = 'bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse motion-reduce:animate-none'
  return (
    <div aria-hidden="true" data-scheletro-scheda
      className={`${desktop ? 'px-10 max-w-[1320px] pt-6 gap-6' : 'px-4 max-w-2xl gap-7 pt-[calc(var(--margine-alto)+1rem)]'} mx-auto min-h-[100dvh] flex flex-col pb-[var(--altezza-navbar)]`}>
      {compatta ? (
        <div className="flex items-center gap-3 pt-1">
          {onIndietro && <span className={VETRO} />}
          <span className={`w-[52px] h-[52px] shrink-0 rounded-full ${grigio}`} />
          <span className="flex-1 min-w-0 flex flex-col gap-1.5">
            <span className={`h-[22px] w-40 rounded-md ${grigio}`} />
            <span className={`h-[14px] w-28 rounded-md ${grigio}`} />
          </span>
          <span className={VETRO} />
        </div>
      ) : (
        <div className={`${desktop ? 'h-[300px] rounded-[28px]' : 'h-[312px] rounded-3xl'} ${grigio}`} />
      )}
      {/* Le misure del telefono del coach, prese dalla pagina vera: la riga del
          coach, la settimana (255) e il calendario (464). */}
      {compatta && <span className={`h-[21px] w-32 rounded-md ${grigio}`} />}
      <div className={`${carta} ${compatta ? 'h-[255px] rounded-[16px]' : 'h-[148px] rounded-3xl'}`} />
      <div className={`${carta} ${compatta ? 'h-[464px] rounded-[22px]' : 'h-[220px] rounded-3xl'}`} />
      {!compatta && <div className={`${carta} h-[120px] rounded-3xl`} />}
    </div>
  )
}

export function TestataCompatta({ foto, nome, anagrafica, social, pillola, onErroreFoto, onIndietro, onMenu, onAggiungiFoto }) {
  return (
    <header className="flex items-center gap-3 pt-1">
      {onIndietro && (
        <button type="button" aria-label="Torna indietro" onClick={onIndietro} className={VETRO}>
          <ChevronLeft size={21} aria-hidden="true" />
        </button>
      )}
      {foto ? (
        <img src={foto} alt="" onError={onErroreFoto}
          className="w-[52px] h-[52px] shrink-0 rounded-full object-cover border-2 border-brand" />
      ) : (
        <button type="button" onClick={onAggiungiFoto} aria-label="Aggiungi foto" disabled={!onAggiungiFoto}
          className="w-[52px] h-[52px] shrink-0 rounded-full border-2 border-brand bg-brand/10 text-brand text-[18px] font-black grid place-items-center">
          {iniziali(nome) || <Camera size={18} aria-hidden="true" />}
        </button>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-[20px] leading-tight font-black tracking-[-.02em] text-white truncate">{nome}</h1>
        {(anagrafica || social) && (
          <div className="mt-0.5 flex items-center gap-2 min-w-0">
            {anagrafica && <p className="text-[12.5px] font-semibold text-gray-400 truncate">{anagrafica}</p>}
            {social && <span className="flex items-center gap-2.5 shrink-0">{social}</span>}
          </div>
        )}
        {pillola && <div className="mt-1.5">{pillola}</div>}
      </div>
      <button type="button" aria-label="Altre azioni" onClick={onMenu} className={VETRO}>
        <MoreHorizontal size={20} aria-hidden="true" />
      </button>
    </header>
  )
}

/**
 * Un social accanto al nome: 15px, grigio.
 *
 * Erano due bottoni tondi da 40px sotto il nome, cioè due bersagli grandi
 * quanto una CTA per un collegamento che si apre una volta l'anno. `href`
 * quando il profilo c'è, `onClick` quando va ancora inserito.
 */
export function IconaSocial({ etichetta, icona: Icona, href, colore, onClick }) {
  const classe = `tocco-ampio shrink-0 w-7 h-7 -m-1 rounded-full flex items-center justify-center transition
                  hover:bg-white/[.07]`
  const stile = colore ? { color: colore } : undefined
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={etichetta} aria-label={etichetta}
        className={`${classe} text-gray-300`} style={stile}>
        <Icona size={15} aria-hidden="true" />
      </a>
    )
  }
  return (
    <button type="button" onClick={onClick} title={etichetta} aria-label={etichetta}
      className={`${classe} text-[#5b6070] hover:text-gray-300`}>
      <Icona size={15} aria-hidden="true" />
    </button>
  )
}

// ── Il ridisegno della pagina (25/11/2026) ────────────────────────────────
// Il committente: «salva questo stile e applicalo anche alla scheda atleta.
// Voglio proprio cambiare tutta la scheda». L'ordine è il suo: obiettivo, dati,
// oggi, calendario; poi il resto. Lo stile è quello del foglio veloce: superfici
// `#18181b` a 24px, titoli di sezione grandi (niente etichette in maiuscoletto
// sopra), NUMERI grandi con le tacche, il colore della corsia dove c'è una
// categoria. DESIGN.md, «La scheda atleta».

/** La pelle di ogni sezione: la stessa del foglio veloce. */
export const SUPERFICIE = 'rounded-[24px] bg-[#18181b] border border-white/[.08]'

/** Il titolo di una sezione: grande, bianco, con un dettaglio a destra se serve. */
export function TitoloSezione({ titolo, dettaglio, azione }) {
  return (
    <div className="flex items-end justify-between gap-3 px-1">
      <h2 className="text-[20px] leading-tight font-black tracking-[-.02em] text-white">{titolo}</h2>
      {azione || (dettaglio != null && <span className="pb-0.5 text-[13px] font-bold text-muted tabular-nums">{dettaglio}</span>)}
    </div>
  )
}

const quando = (giorni) => giorni <= 0 ? 'Oggi' : giorni === 1 ? 'Domani' : null

/**
 * L'obiettivo: la prossima gara. Il conto alla rovescia è il numero più grande
 * della pagina, ed è giusto: è la data verso cui tende tutta la programmazione.
 * Il tocco apre la gara. Senza gara la sezione non c'è.
 */
export function CardObiettivo({ titolo, data, giorni, onClick }) {
  const subito = quando(giorni)
  const settimane = Math.floor(giorni / 7)
  return (
    <button type="button" onClick={onClick} aria-label={`Obiettivo: ${titolo}, ${subito || `fra ${giorni} giorni`}`}
      className={`${SUPERFICIE} group relative w-full overflow-hidden isolate p-5 pr-4 text-left transition hover:border-white/25 active:scale-[.99]`}>
      {/* Il velo bianco della corsia Gara, in alto a destra dove sta il numero. */}
      <span className="absolute inset-0 -z-10" aria-hidden="true"
        style={{ background: 'radial-gradient(90% 120% at 100% 0%, rgba(255,255,255,.09), transparent 60%)' }} />
      <span className="flex items-center gap-5">
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-white/85">
            <i className="w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,.6)]" aria-hidden="true" />Obiettivo
          </span>
          <b className="mt-1.5 block text-[22px] leading-[1.1] font-black tracking-[-.02em] text-white break-words [text-wrap:balance]">{titolo}</b>
          <span className="mt-1.5 block text-[13px] font-bold text-gray-300 first-letter:uppercase">{data}</span>
        </span>
        <span className="shrink-0 text-right">
          {subito ? (
            <b className="block text-[40px] leading-none font-black tracking-[-.04em] text-white">{subito}</b>
          ) : (<>
            <b className="block text-[64px] leading-[.85] font-black tracking-[-.06em] text-white tabular-nums">{giorni}</b>
            <span className="mt-1.5 block text-[13px] font-extrabold text-gray-400">{settimane >= 2 ? `giorni · ${settimane} sett.` : 'giorni'}</span>
          </>)}
        </span>
      </span>
    </button>
  )
}

/** Dieci tacche: la stessa misura dell'intensità del foglio veloce. */
export function Tacche({ piene, colore, totale = 10 }) {
  return (
    <span className="mt-2 flex gap-[3px]" aria-hidden="true">
      {Array.from({ length: totale }, (_, i) => (
        <i key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < piene ? colore : 'rgba(255,255,255,.1)' }} />
      ))}
    </span>
  )
}

const CIFRA = 'block mt-1 text-[30px] leading-none font-black tracking-[-.04em] text-white tabular-nums'
const UNITA = 'ml-0.5 text-[14px] font-extrabold tracking-normal text-gray-400'
const UNITA_PICCOLA = 'text-[12px] font-extrabold tracking-normal text-gray-400'

/**
 * «Come sta andando»: i dati in una sezione sola. Tre numeri grandi in fila
 * (aderenza con le sue tacche, volume, sforzo con le fasce di RPE), poi il
 * carico delle ultime quattro settimane e la frase che li mette insieme — è la
 * riga su cui si decide se caricare o scaricare.
 */
export function CardAnalisi({ aderenza, volume, sforzo, settimane, delta, frase, dettaglio, children }) {
  const massimo = Math.max(...settimane.map(s => s.load), 1)
  const suGiu = delta == null ? null : delta >= 0
  return (
    <section className={`${SUPERFICIE} p-5 flex flex-col gap-5`} aria-label="Andamento">
      <div className="grid grid-cols-[1fr_1.2fr_1fr] [&>*+*]:border-l [&>*+*]:border-white/[.08] [&>*+*]:pl-3.5 [&>*]:pr-3.5 [&>*:last-child]:pr-0">
        <div className="min-w-0" role="img" aria-label={`Aderenza ${aderenza.percentuale}%, ${aderenza.fatti}/${aderenza.assegnati} allenamenti`}>
          <span className={ETICHETTA_NUMERO} aria-hidden="true">Aderenza</span>
          <b className={CIFRA} aria-hidden="true">{aderenza.percentuale}<small className={UNITA}>%</small></b>
          <Tacche piene={Math.round(aderenza.percentuale / 10)} colore={BRAND} />
          <span className="mt-1.5 block text-[12px] font-bold text-muted" aria-hidden="true">{aderenza.fatti} su {aderenza.assegnati}</span>
        </div>
        <div className="min-w-0">
          <span className={ETICHETTA_NUMERO}>Volume</span>
          {/* Sopra l'ora «3 h 15 min» a 30px andrebbe a capo: più piccolo, alla stessa altezza. */}
          <b className={volume.minuti >= 60 ? `${CIFRA.replace('text-[30px] leading-none', 'text-[21px] leading-[30px]')} whitespace-nowrap` : CIFRA}>
            <ValoreDurata minuti={volume.minuti} unita={volume.minuti >= 60 ? UNITA_PICCOLA : UNITA} />
          </b>
          <span className={`mt-2 block text-[12px] font-bold leading-snug ${volume.notaColore}`}>{volume.nota}</span>
        </div>
        <div className="min-w-0">
          <span className={ETICHETTA_NUMERO}>Sforzo</span>
          <b className={CIFRA}>{sforzo.valore}{sforzo.unita && <small className={UNITA}>{sforzo.unita}</small>}</b>
          {sforzo.distribuzione && <BarraFasce distribuzione={sforzo.distribuzione} />}
          <span className="mt-1.5 block text-[12px] font-bold leading-snug text-muted">{sforzo.nota}</span>
        </div>
      </div>

      <div className="pt-4 border-t border-white/[.08]">
        <div className="flex items-baseline justify-between">
          <span className={ETICHETTA_NUMERO}>Carico · 4 settimane</span>
          {suGiu !== null && (
            <span className={`text-[13px] font-extrabold tabular-nums ${suGiu ? 'text-green-400' : 'text-orange-400'}`}>
              {suGiu ? '+' : ''}{delta}%
            </span>
          )}
        </div>
        <div className="mt-3 flex items-end gap-2 h-[76px]" role="img"
          aria-label={settimane.map(s => `${s.breve}: ${Math.round(s.load)} punti`).join(', ')}>
          {settimane.map((s, i) => {
            const ultima = i === settimane.length - 1
            return (
              <div key={s.startStr} className="flex-1 flex flex-col items-center gap-1.5">
                <div className="w-full rounded-[7px] transition-[height] duration-700 ease-out"
                  style={{
                    // Il minimo di 3px: una settimana a zero e una senza dati sono due cose diverse.
                    height: `${Math.max((s.load / massimo) * 56, s.load > 0 ? 3 : 0)}px`,
                    background: ultima ? BRAND : 'rgba(255,255,255,.14)',
                    boxShadow: ultima ? '0 8px 20px -8px rgba(241,197,23,.6)' : undefined,
                  }} />
                <span className={`text-[11px] font-bold ${ultima ? 'text-brand' : 'text-muted'}`}>{s.breve}</span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-[14px] leading-[1.45] text-gray-200 text-pretty">
          {frase}{dettaglio && <span className="text-muted"> {dettaglio}</span>}
        </p>
      </div>
      {children}
    </section>
  )
}

// ── I riquadri (02/12/2026) ──────────────────────────────────────────────
// I numeri di CardAnalisi rimontati a griglia, sul telefono del coach. Il largo
// in testa risponde alla domanda del committente: «se segue il programma».
// Un riquadro che non ha dati non c'è, e la griglia si richiude.
const TESSERA = `${SUPERFICIE} p-4 min-w-0`

export function RiquadriAtleta({ aderenza, sforzo, carico, volume, obiettivo, comeStai, frase, dettaglio, onReport }) {
  const nessuno = aderenza.assegnati === 0
  const massimo = Math.max(...carico.settimane.map(s => s.load), 1)
  const suGiu = carico.delta == null ? null : carico.delta >= 0
  const fascia = comeStai ? fasciaComeStai(punteggio(comeStai)) : null
  const piccoli = [
    obiettivo && (
      <button key="obiettivo" type="button" onClick={obiettivo.onClick}
        aria-label={`Obiettivo: ${obiettivo.titolo}, ${obiettivo.giorni <= 0 ? 'oggi' : obiettivo.giorni === 1 ? 'domani' : `fra ${obiettivo.giorni} giorni`}`}
        className={`${TESSERA} text-left transition hover:border-white/25 active:scale-[.99]`}
        style={{ backgroundImage: 'radial-gradient(90% 120% at 100% 0%, rgba(255,255,255,.09), transparent 60%)' }}>
        <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-white/85">
          <i className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true" />Obiettivo
        </span>
        <b className={CIFRA}>{obiettivo.giorni <= 0 ? 'Oggi' : obiettivo.giorni === 1 ? 'Domani' : <>{obiettivo.giorni}<small className={UNITA}>gg</small></>}</b>
        <span className="mt-1.5 block text-[12.5px] font-bold text-gray-300 truncate">{obiettivo.titolo}</span>
      </button>
    ),
    <div key="sforzo" className={TESSERA}>
      <span className={ETICHETTA_NUMERO}>Sforzo</span>
      <b className={CIFRA}>{sforzo.valore}{sforzo.unita && <small className={UNITA}>{sforzo.unita}</small>}</b>
      {sforzo.distribuzione && <BarraFasce distribuzione={sforzo.distribuzione} />}
      <span className="mt-1.5 block text-[12px] font-bold leading-snug text-muted">{sforzo.nota}</span>
    </div>,
    <div key="carico" className={TESSERA}>
      <span className="flex items-baseline justify-between gap-2">
        <span className={ETICHETTA_NUMERO}>Carico</span>
        {suGiu !== null && (
          <span className={`text-[13px] font-extrabold tabular-nums ${suGiu ? 'text-green-400' : 'text-orange-400'}`}>{suGiu ? '+' : ''}{carico.delta}%</span>
        )}
      </span>
      <div className="mt-2 flex items-end gap-1.5 h-[38px]" role="img"
        aria-label={carico.settimane.map(s => `${s.breve}: ${Math.round(s.load)} punti`).join(', ')}>
        {carico.settimane.map((s, i) => {
          const ultima = i === carico.settimane.length - 1
          return <div key={s.startStr} className="flex-1 rounded-[5px]"
            style={{ height: `${Math.max((s.load / massimo) * 38, s.load > 0 ? 3 : 0)}px`, background: ultima ? BRAND : 'rgba(255,255,255,.14)' }} />
        })}
      </div>
      <span className="mt-1.5 block text-[12px] font-bold text-muted">Volume <b className="text-white tabular-nums">{volume.minuti}</b> min · <span className={volume.notaColore}>{volume.nota}</span></span>
    </div>,
    fascia && (
      <div key="comestai" className={TESSERA}>
        <span className={ETICHETTA_NUMERO}>Come sta oggi</span>
        <b className="block mt-1 text-[22px] leading-tight font-black tracking-[-.02em] text-white">{fascia.etichetta}</b>
        <span className="mt-2 flex flex-col gap-0.5 text-[12px] font-bold leading-snug">
          {DOMANDE.filter(d => parolaRisposta(d, comeStai[d.chiave])).map(d => (
            <span key={d.chiave} className="text-muted">
              {d.titolo.split(' ')[0]} <span className="text-gray-200 lowercase">{parolaRisposta(d, comeStai[d.chiave])}</span>
            </span>
          ))}
        </span>
      </div>
    ),
  ].filter(Boolean)

  return (
    <section className="flex flex-col gap-3" aria-label="Dati">
      <TitoloSezione titolo="Come sta andando" dettaglio="30 giorni" />
      <div className={`${SUPERFICIE} p-5`}
        role="group" aria-label={nessuno ? 'Aderenza: niente assegnato' : `Aderenza ${aderenza.percentuale}%, ${aderenza.fatti}/${aderenza.assegnati} allenamenti`}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="block text-[13px] font-extrabold text-white/85 whitespace-nowrap">Segue il programma</span>
            <b className="block mt-1.5 text-[40px] leading-none font-black tracking-[-.05em] text-white tabular-nums">
              {nessuno ? '—' : <>{aderenza.percentuale}<small className={UNITA}>%</small></>}
            </b>
          </div>
          <span className="pb-1 text-right text-[13px] font-extrabold text-gray-300">
            {nessuno ? 'niente assegnato' : <>{`${aderenza.fatti} su ${aderenza.assegnati} fatti`}<span className="block text-[12px] font-bold text-muted">ultimi 30 giorni</span></>}
          </span>
        </div>
        <Tacche piene={nessuno ? 0 : Math.round(aderenza.percentuale / 10)} colore={BRAND} />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {piccoli.map((el, i) => (
          <div key={el.key} className={`flex ${i === piccoli.length - 1 && piccoli.length % 2 ? 'col-span-2' : ''} [&>*]:flex-1`}>{el}</div>
        ))}
      </div>
      <p className="px-1 text-[14px] leading-[1.45] text-gray-200 text-pretty">
        {frase}{dettaglio && <span className="text-muted"> {dettaglio}</span>}
      </p>
      {onReport && <BottoneReport onClick={onReport} />}
    </section>
  )
}

/**
 * Sotto «Come sta andando»: il report settimanale di questo atleta
 * (/report/:id). Solo il coach: chi lo monta lo passa solo a lui.
 */
export function BottoneReport({ onClick }) {
  return (
    <button type="button" onClick={onClick}
      className={`${SUPERFICIE} w-full px-4 py-3.5 flex items-center gap-3 text-left transition active:scale-[.99] hover:border-white/20`}>
      <span aria-hidden="true" className="shrink-0 w-9 h-9 rounded-full bg-brand/10 border border-brand/30 text-brand flex items-center justify-center">
        <ChartNoAxesColumn size={17} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-extrabold text-white">Report</span>
        <span className="block text-[12px] font-bold text-muted truncate">La sua settimana e cosa fare dopo</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-gray-500" />
    </button>
  )
}

/** Le quattro fasce di RPE come una barra sola. */
export function BarraFasce({ distribuzione }) {
  const { light, moderate, hard, extreme, total } = distribuzione
  if (!total) return <div className="mt-2 h-1.5 rounded-full bg-white/[.1]" />
  const fasce = [
    ['Leggero 1-4', light, '#22c55e'],
    ['Moderato 5-6', moderate, '#f1c517'],
    ['Impegnativo 7-8', hard, '#f97316'],
    ['Massimale 9-10', extreme, '#ef4444'],
  ]
  return (
    <div className="mt-2 flex gap-[3px] h-1.5" role="img"
      aria-label={fasce.filter(([, n]) => n > 0).map(([e, n]) => `${e}: ${n}`).join(', ')}>
      {fasce.map(([etichetta, n, colore]) => n > 0 && (
        <div key={etichetta} className="rounded-full" style={{ width: `${(n / total) * 100}%`, background: colore }} />
      ))}
    </div>
  )
}

/**
 * Un allenamento in programma, in una riga: il giorno grande a sinistra (come
 * un'agenda), il puntino della corsia, il titolo. Il tocco apre l'allenamento.
 * La nota (scritta e vocale) si apre sotto la riga col bottone della nota
 * (25/11/2026, il committente: «rimetti le note nei prossimi allenamenti»):
 * chiusa, la riga ne mostra l'inizio, così si vede chi l'ha già.
 */
// `onSposta` (26/11/2026): il coach sposta la data, §9-sposta-coach.
// Nella settimana del coach (02/12/2026) la riga è senza colonna del giorno
// (il giorno è già nella rotaia), dice lo `stato` e porta «Segna fatto».
const COLORE_STATO = { Fatto: 'text-green-400', Saltato: 'text-red-400' }
export function RigaProssimo({ giorno, mese, settimana, titolo, categoria, colore, dettaglio, onApri, onRimuovi, onSposta,
  anteprimaNota, vocale = false, notaAperta = false, onNota, stato, onFatto, fatto = false, children }) {
  const conNota = !!anteprimaNota || vocale
  return (
    <li className={`flex flex-col rounded-[18px] transition-colors ${notaAperta ? 'bg-white/[.04]' : ''}`}>
      <div className="relative flex items-stretch">
        <button type="button" onClick={onApri}
          className={`flex-1 min-w-0 flex items-center gap-4 py-3 ${giorno ? 'pl-4' : 'pl-3.5'} pr-2 text-left transition hover:bg-white/[.04] rounded-[18px]`}>
          {giorno && (
            <span className="shrink-0 w-11 text-center">
              <span className="block text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">{settimana}</span>
              <b className="block text-[24px] leading-none font-black tracking-[-.03em] text-white tabular-nums">{giorno}</b>
              <span className="block mt-0.5 text-[11px] font-bold text-muted">{mese}</span>
            </span>
          )}
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-white/70">
              <i className="w-2 h-2 rounded-full shrink-0" style={{ background: colore, boxShadow: `0 0 8px ${conVelo(colore, 0.5)}` }} aria-hidden="true" />
              {categoria}{dettaglio && <span className="font-bold text-muted">· {dettaglio}</span>}
              {stato && <span className={`ml-auto pl-2 shrink-0 font-extrabold ${COLORE_STATO[stato] || 'text-muted'}`}>{stato}</span>}
            </span>
            <b className="mt-0.5 block text-[16px] leading-snug font-extrabold text-white line-clamp-2 break-words">{titolo}</b>
            {conNota && !notaAperta && (
              <span className="mt-1 flex items-center gap-1.5 text-[13px] text-gray-400 min-w-0">
                {vocale && <Mic size={13} className="shrink-0" style={{ color: colore }} aria-label="Nota vocale" />}
                {anteprimaNota && <span className="truncate">{anteprimaNota}</span>}
              </span>
            )}
          </span>
          {!onRimuovi && !onNota && !onSposta && !onFatto && <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden="true" />}
        </button>
        {onFatto && (
          <button type="button" onClick={onFatto} aria-label="Segna fatto" aria-pressed={fatto}
            title={fatto ? 'Segna come da fare' : 'Segna fatto'}
            className={`shrink-0 ${giorno ? 'w-11' : 'w-9'} grid place-items-center transition ${fatto ? 'text-green-400' : 'text-muted hover:text-green-400'}`}>
            {fatto ? <CheckCircle2 size={19} aria-hidden="true" /> : <Circle size={19} aria-hidden="true" />}
          </button>
        )}
        {onNota && (
          <button type="button" onClick={onNota} aria-expanded={notaAperta} aria-label="Nota"
            className={`relative shrink-0 ${giorno ? 'w-11' : 'w-9'} grid place-items-center transition ${notaAperta ? 'text-white' : 'text-muted hover:text-white'}`}>
            <MessageSquareText size={18} aria-hidden="true" />
            {conNota && !notaAperta && <i className="absolute top-[calc(50%-12px)] right-2 w-2 h-2 rounded-full" style={{ background: colore }} aria-hidden="true" />}
          </button>
        )}
        {onSposta && (
          <button type="button" onClick={onSposta} aria-label="Sposta l'allenamento" title="Sposta a un altro giorno"
            className={`shrink-0 ${giorno ? 'w-11' : 'w-9'} grid place-items-center text-muted hover:text-brand transition`}>
            <CalendarClock size={17} aria-hidden="true" />
          </button>
        )}
        {onRimuovi && (
          <button type="button" onClick={onRimuovi} aria-label="Elimina l'allenamento" title="Rimuovi assegnazione"
            className={`shrink-0 ${giorno ? 'w-11' : 'w-9 mr-1'} grid place-items-center text-muted hover:text-red-500 transition`}>
            <Trash2 size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {notaAperta && <div className="px-3 pb-3">{children}</div>}
    </li>
  )
}

/** Il contenitore delle righe del profilo: una superficie sola, righe divise da un filo. */
export const GRUPPO_RIGHE = `${SUPERFICIE} overflow-hidden divide-y divide-white/[.07] empty:hidden`
const RIGA_IN_GRUPPO = 'w-full px-4 py-[15px] flex items-center gap-3 text-left'

/**
 * Una sezione che si apre in pagina.
 *
 * Sostituisce due delle tre tab. La differenza che conta non è estetica: una
 * tab nasconde il contenuto E l'esistenza del contenuto, mentre la riga dice
 * quanto c'è dentro prima di aprirla — 34 allenamenti, 6 record.
 */
export function RigaApribile({ icona: Icona, titolo, conteggio, aperta, onToggle }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={aperta}
      className={`${RIGA} w-full px-[15px] py-[13px] flex items-center gap-3 text-left
                  hover:bg-white/[.055] transition`}>
      <Icona size={18} className={aperta ? 'text-brand shrink-0' : 'text-muted shrink-0'} aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">{titolo}</span>
      {conteggio != null && (
        <span className="shrink-0 text-[11px] font-bold text-muted">{conteggio}</span>
      )}
      <ChevronDown size={17} aria-hidden="true"
        className={`shrink-0 transition-transform ${aperta ? 'rotate-180 text-brand' : 'text-muted'}`} />
    </button>
  )
}

/** Una riga che è un comando e basta: nessun conteggio, nessuna apertura. */
export function RigaAzione({ icona: Icona, titolo, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className={`${RIGA} w-full px-[15px] py-[13px] flex items-center gap-3 text-left
                  hover:bg-white/[.055] transition`}>
      <Icona size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">{titolo}</span>
      <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden="true" />
    </button>
  )
}

/** La pillola «In pausa». ⚠️ Il chiamante la nasconde all'atleta (§9-decies). */
export function PillolaPausa({ dal }) {
  return (
    <p className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap
                  bg-orange-500/10 border border-orange-500/30 text-orange-400
                  text-[11px] font-bold uppercase tracking-[.06em]">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-orange-400" />
      In pausa{dal ? ` dal ${dal}` : ''}
    </p>
  )
}

/** «Test»: l'atleta finto del centro demo (`[TEST]` nella nota, src/lib/pausa.js). */
export function PillolaTest() {
  return (
    <p className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap
                  bg-white/[.06] border border-white/[.12] text-gray-300
                  text-[11px] font-bold uppercase tracking-[.06em]">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-gray-400" />
      Test
    </p>
  )
}

/** «Coach: <nome>» — solo per gli admin; apre la scelta di chi segue l'atleta. */
export function RigaCoach({ nome, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className={`${RIGA_IN_GRUPPO} hover:bg-white/[.04] transition`}>
      <UserCog size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">Coach: {nome}</span>
      <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden="true" />
    </button>
  )
}

/**
 * «Scarpe: Pegasus 41 · 412 km» — la principale dell'atleta, per il coach.
 * Solo lettura (nessun bottone: il coach non scrive le scarpe). Con una scarpa
 * attiva oltre la soglia aggiunge «da cambiare». Senza principale, «Scarpe: 2
 * attive» solo se c'è da avvisare. Senza scarpe attive: niente.
 */
/**
 * Team (06/11/2026): i team del coach in cui l'atleta è dentro o invitato.
 * Senza team, niente riga. Il tocco apre il primo team (o la lista, se sono più).
 */
export function RigaTeamCoach({ team, onApri }) {
  if (!team?.length) return null
  const nomi = team.map(t => (t.stato === 'invitato' ? `${t.nome} (invitato)` : t.nome)).join(', ')
  return (
    <button type="button" onClick={onApri}
      className={`${RIGA_IN_GRUPPO} hover:bg-white/[.04] transition`}>
      <UsersRound size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">{`Team: ${nomi}`}</span>
      <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-muted" />
    </button>
  )
}

/**
 * Gruppi (16/11/2026): i gruppi del coach in cui c'è l'atleta. Senza gruppi,
 * niente riga (l'azione resta nel menu). Il tocco apre «Gruppi e team».
 */
export function RigaGruppiCoach({ gruppi, onApri }) {
  if (!gruppi?.length) return null
  return (
    <button type="button" onClick={onApri}
      className={`${RIGA_IN_GRUPPO} hover:bg-white/[.04] transition`}>
      <Layers size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">{`Gruppi: ${gruppi.map(g => g.nome).join(', ')}`}</span>
      <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-muted" />
    </button>
  )
}

export function RigaScarpeCoach({ scarpe }) {
  const attive = (scarpe || []).filter(s => !s.ritirata_at)
  const principale = attive.find(s => s.principale)
  const daCambiare = attive.some(s => s.stato === 'oltre')
  // Senza principale la riga serve solo per l'avviso: allora dice quante sono attive.
  if (!principale && !daCambiare) return null
  const testo = principale
    ? `Scarpe: ${principale.modello} · ${testoKm(principale.km)} km`
    : `Scarpe: ${attive.length} ${attive.length === 1 ? 'attiva' : 'attive'}`
  return (
    <div className={RIGA_IN_GRUPPO}>
      <Footprints size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm font-bold text-white truncate">
        {testo}
      </span>
      {daCambiare && <span className="shrink-0 text-[12px] font-bold text-red-500">da cambiare</span>}
    </div>
  )
}

/**
 * Marco, l'atleta di esempio (tutorial del coach): dice cos'è e offre le due
 * cose che si fanno solo su di lui. Solo presentazione: le azioni arrivano dalla pagina.
 */
export function CartaEsempio({ onGuarda, onNascondi, desktop = false }) {
  // Sul PC una riga: testo a sinistra, bottoni a destra alla loro misura. Impilati a
  // tutta larghezza, «Guarda come lo vede l'atleta» era una fascia gialla di 1.400 px
  // (il committente, 21/12/2026).
  return (
    <section className={`${SUPERFICIE} p-4 flex ${desktop ? 'flex-row items-center gap-5 px-5' : 'flex-col gap-3'}`} aria-label="Atleta di esempio">
      <p className={`text-[13.5px] leading-[1.5] text-gray-300 text-pretty ${desktop ? 'flex-1 min-w-0' : ''}`}>
        Marco è un atleta di esempio: esiste solo su questo dispositivo e serve a mostrarti come funziona {NOME_APP}.
        Gli allenamenti che vedi qui sono finti.
      </p>
      <div className={desktop ? 'shrink-0 flex items-center gap-1' : 'contents'}>
        <button type="button" data-guida="guarda-come-atleta" onClick={onGuarda}
          className={`h-11 rounded-xl bg-brand text-black text-sm font-extrabold hover:brightness-110 active:scale-[.98] transition ${desktop ? 'px-5 order-2' : ''}`}>
          Guarda come lo vede l'atleta
        </button>
        <button type="button" onClick={onNascondi}
          className={`h-10 rounded-xl text-[13px] font-bold text-gray-400 hover:text-white transition ${desktop ? 'px-3 order-1' : ''}`}>
          Nascondi l'atleta di esempio
        </button>
      </div>
    </section>
  )
}
