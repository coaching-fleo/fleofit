import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, FilePlus2, Pencil, TextCursorInput, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CARD, LABEL } from '../lib/stiliCard'
import { chiudiTastieraSuInvio } from '../useTastiera'
import { useBottomSheet } from '../useBottomSheet'
import { Foglio } from './FoglioMessaggio'
import { anteprimaModello, MAX_NOME } from '../lib/modelliBlocco'
import { strutturaAllenamento, strutturaSezione } from '../lib/strutturaAllenamento'
import { misureCard } from '../lib/misureCard'
import { useModelliBlocco } from '../useModelliBlocco'
import { ValoreDurata } from './ValoreDurata'
import { testoMinuti } from '../lib/durataLibera'

// «Modelli di blocco»: le card dei modelli, nei fogli «Aggiungi» del builder e
// nella pagina /modelli. Solo presentazione: chi le usa decide cosa fa il tocco.

/** Il titolo delle sezioni salvate nel foglio «Aggiungi», nella lingua della categoria. */
const TITOLO_SEZIONI = { Hyrox: 'Blocchi salvati', Running: 'Fasi salvate', Gym: 'Gruppi salvati' }

/** Il colore della categoria, con le classi scritte per intero (Tailwind le cerca nel testo). */
const TONO = {
  Hyrox: { barra: 'bg-brand', bordo: 'hover:border-brand/50' },
  Running: { barra: 'bg-running', bordo: 'hover:border-running/50' },
  Gym: { barra: 'bg-gym', bordo: 'hover:border-gym/50' },
}

/** «Modificato il 20 ott», o «Salvato il …» se non è mai stato toccato. */
const dataModello = (m) => {
  const quando = m.modificato_at ?? m.creato_at
  if (!quando) return null
  return `${m.modificato_at ? 'Modificato' : 'Salvato'} il ${format(parseISO(quando), 'd MMM yyyy', { locale: it })}`
}

/** Colori della card di un allenamento: pieno per il lavoro, attenuato per il contorno. */
const TONO_ALLENAMENTO = {
  Hyrox: { pieno: 'bg-brand', leggero: 'bg-brand/45', testo: 'text-brand', punto: 'bg-brand', etichetta: 'Hyrox' },
  Running: { pieno: 'bg-running', leggero: 'bg-running/45', testo: 'text-[#3db6e3]', punto: 'bg-running', etichetta: 'Corsa' },
  Gym: { pieno: 'bg-gym', leggero: 'bg-gym/45', testo: 'text-gym', punto: 'bg-gym', etichetta: 'Gym' },
}

/**
 * La card «con la struttura» di Modelli (proposta B, 18/12/2026): il nome, la
 * durata stimata in grande, una barra divisa in tratti lunghi quanto pesano
 * (pieni il lavoro, attenuati il contorno) e una riga sotto. In fondo la
 * categoria, la data e il menu (fuori dal bottone: niente bottoni annidati).
 * La usano gli Allenamenti e le Sezioni; le Settimane hanno la loro striscia.
 */
function CardStruttura({ modello, minuti, tratti, riga, onClick, menu, compatta = false, guida }) {
  const k = misureCard(compatta)
  const tono = TONO_ALLENAMENTO[modello.categoria] || TONO_ALLENAMENTO.Hyrox
  const quando = modello.modificato_at ?? modello.creato_at
  return (
    <div data-testid="card-modello"
      className={`${k.raggio} border border-[#2a2a2a] bg-[#1e1e1e] shadow-[0_10px_24px_-16px_rgba(0,0,0,.9)] hover:border-white/15 transition`}>
      <button type="button" onClick={onClick} data-guida={guida} className={`block w-full text-left ${k.dentro} active:scale-[.995] transition`}>
        <span className="flex items-baseline gap-2.5">
          <span data-nome className={`flex-1 min-w-0 ${k.titolo} tracking-[-.01em] text-white truncate`}>{modello.nome}</span>
          {minuti != null && (
            <span className={`shrink-0 whitespace-nowrap ${k.minuti} tracking-[-.02em] text-white tabular-nums`}>
              <ValoreDurata valore={testoMinuti(minuti)} unita={`${k.unita} text-muted`} />
            </span>
          )}
        </span>
        {tratti?.length > 0 && (
          <span aria-hidden="true" className={`flex gap-[3px] ${k.barra}`}>
            {tratti.map((t, i) => (
              <span key={i} className={`rounded-[3px] ${t.leggero ? tono.leggero : tono.pieno}`} style={{ flex: t.peso }} />
            ))}
          </span>
        )}
        {riga && <span className={`block ${k.pezzi} text-muted truncate`}>{riga}</span>}
      </button>
      <div className={`flex items-center gap-2 ${compatta ? 'mx-3' : 'mx-3.5'} ${k.piede} border-t border-white/[.06] text-[#6b7080]`}>
        <span className={`inline-flex items-center gap-1.5 ${k.corsia} ${tono.testo}`}>
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${tono.punto}`} />{tono.etichetta}
        </span>
        <span className="flex-1" />
        {quando && <span>{format(parseISO(quando), 'd MMM', { locale: it })}</span>}
        <span className="-mr-2 -my-1">{menu}</span>
      </div>
    </div>
  )
}

// Quanto aspettano le card d'attesa prima di comparire: una lettura veloce non fa lampeggiare niente.
const ATTESA_SAGOME_MS = 300

/**
 * Le card d'attesa di Modelli (review UX del 21/12/2026): la forma delle card vere
 * mentre la lista si legge, così niente salta quando arriva. Compaiono dopo 300 ms
 * (sotto, la lista arriva e basta) e sono alte come le card vere.
 */
export function SagomeCard({ quante = 3, compatta = false, griglia = '' }) {
  const [visibili, setVisibili] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVisibili(true), ATTESA_SAGOME_MS)
    return () => clearTimeout(t)
  }, [])
  const k = misureCard(compatta)
  return (
    <div aria-busy="true" aria-label="Caricamento" className={griglia || 'flex flex-col gap-2.5'}>
      {Array.from({ length: quante }, (_, i) => (
        <div key={i} data-testid="sagoma-card"
          className={`${k.raggio} border border-[#2a2a2a] bg-[#1e1e1e] ${compatta ? 'h-[104px]' : 'h-[134px]'} ${visibili ? 'animate-pulse' : 'invisible'}`} />
      ))}
    </div>
  )
}

/** Un allenamento salvato: i suoi pezzi nella barra, con i nomi e i minuti sotto. */
// `guida`: il `data-guida` del tutorial del coach (capitolo2.js), sulla card più recente.
export function CardAllenamento({ modello, onClick, menu, compatta = false, guida }) {
  const s = strutturaAllenamento(modello)
  const riga = s?.pezzi.length > 0 && s.pezzi.map((p, i) => (
    <span key={i}>
      {i > 0 && <span className="mx-1.5 text-[#5b6070]">·</span>}
      <span className={i === 0 ? `text-gray-300 ${misureCard(compatta).primo}` : undefined}>{p.minuti != null ? `${p.nome} ${p.minuti} min` : p.nome}</span>
    </span>
  ))
  return <CardStruttura modello={modello} minuti={s?.minuti} tratti={s?.pezzi} riga={riga} onClick={onClick} menu={menu} compatta={compatta} guida={guida} />
}

/** Una sezione salvata: com'è fatta dentro nella barra, l'anteprima di sempre sotto. */
export function CardSezione({ modello, onClick, menu, compatta = false }) {
  const s = strutturaSezione(modello)
  return <CardStruttura modello={modello} minuti={s?.minuti} tratti={s?.tratti} riga={s?.riga} onClick={onClick} menu={menu} compatta={compatta} />
}

/**
 * Un modello: nome e anteprima, con la barra del colore della categoria.
 * `menu`, se c'è, sta a destra fuori dal bottone (la pagina /modelli ci mette
 * le sue azioni); `conData` aggiunge la data dell'ultima modifica.
 */
export function CardModello({ modello, onClick, menu, conData = false }) {
  const tono = TONO[modello.categoria] || TONO.Hyrox
  return (
    <div data-testid="card-modello" className={`relative overflow-hidden rounded-[16px] border border-white/[.07] bg-white/[.035] flex items-center transition ${tono.bordo}`}>
      <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-[3px] ${tono.barra}`} />
      <button type="button" onClick={onClick} className="flex-1 min-w-0 min-h-14 pl-4 pr-3 py-2.5 text-left">
        <span data-nome className="block text-[14.5px] font-extrabold text-white truncate">{modello.nome}</span>
        <span className="block text-[12px] font-medium text-muted truncate mt-0.5">{anteprimaModello(modello)}</span>
        {conData && dataModello(modello) && (
          <span className="block text-[11px] font-bold text-[#5b6070] mt-1">{dataModello(modello)}</span>
        )}
      </button>
      {menu}
    </div>
  )
}

/**
 * «I miei modelli» dentro un foglio di aggiunta. Non mostra niente finché non
 * ha caricato, se la lettura fallisce o se non ci sono modelli: è un foglio che
 * serve ad altro, e lì uno stato vuoto o un errore sarebbero rumore.
 */
// `guida`: il `data-guida` del tutorial del coach, sulla sezione solo quando ha qualcosa da mostrare.
export function SezioneModelli({ categoria, onScegli, tipo = 'blocco', guida }) {
  const { modelli, caricato, errore } = useModelliBlocco(categoria, tipo)
  if (!caricato || errore || modelli.length === 0) return null
  const tipi = tipo === 'allenamento'
  // Dal 18/12/2026 niente «I miei modelli» né «Allenamenti tipo»: si dice cosa sono.
  const titolo = tipi ? 'Allenamenti salvati' : TITOLO_SEZIONI[categoria] || TITOLO_SEZIONI.Hyrox

  return (
    <section className="flex flex-col gap-2" aria-label={titolo} data-guida={guida}>
      <p className={`${LABEL} px-1`}>{titolo}</p>
      {modelli.map(m => (
        <CardModello key={m.id} modello={m} onClick={() => onScegli(m)} />
      ))}
      {/* data-tiene-bozza: il builder non chiede conferma, la bozza conserva il workout. */}
      <Link to={tipi ? `/modelli?tipo=allenamento&categoria=${categoria}` : `/modelli?categoria=${categoria}`} data-tiene-bozza
        className="self-start min-h-9 px-1 flex items-center gap-1 text-[12.5px] font-bold text-muted hover:text-white">
        Gestisci in Modelli <ChevronRight size={14} aria-hidden="true" />
      </Link>
    </section>
  )
}

/**
 * Il menu di un modello nella pagina /modelli: [Usa in un workout nuovo, solo per gli allenamenti tipo] · Modifica · Rinomina · Elimina.
 * `onChiudi(scelta)` arriva a uscita FINITA, come nel menu dei messaggi: un
 * foglio aperto mentre questo sta ancora uscendo resterebbe con lo
 * scorrimento bloccato.
 * ⚠️ X «Chiudi» e «Annulla»: il tasto indietro di Android li trova.
 */
export function MenuModello({ modello, onChiudi, conUsa = false }) {
  const scelta = useRef(null)
  const sheet = useBottomSheet(() => onChiudi(scelta.current))
  const scegli = (s) => { scelta.current = s; sheet.chiudi() }
  const voce = 'w-full min-h-[52px] flex items-center gap-3 px-4 rounded-2xl bg-[#222] border border-[#333] text-left text-[15px] font-bold transition hover:border-[#444]'
  return (
    <Foglio titolo={modello.nome} {...sheet}>
      <div className="flex flex-col gap-2">
        {conUsa && (
          <button type="button" onClick={() => scegli('usa')} className={`${voce} text-white`}>
            <FilePlus2 size={18} aria-hidden="true" />Usa in un workout nuovo
          </button>
        )}
        <button type="button" onClick={() => scegli('modifica')} className={`${voce} text-white`}>
          <Pencil size={18} aria-hidden="true" />Modifica
        </button>
        <button type="button" onClick={() => scegli('rinomina')} className={`${voce} text-white`}>
          <TextCursorInput size={18} aria-hidden="true" />Rinomina
        </button>
        <button type="button" onClick={() => scegli('elimina')} className={`${voce} text-red-500`}>
          <Trash2 size={18} aria-hidden="true" />Elimina
        </button>
        <button type="button" onClick={sheet.chiudi} className="w-full min-h-[48px] text-[15px] font-bold text-gray-400 hover:text-white">
          Annulla
        </button>
      </div>
    </Foglio>
  )
}

/**
 * Il nome del modello in cima al builder in modalità modello. Finché il coach
 * non lo scrive mostra quello proposto dal blocco (chi lo usa decide quale).
 */
export function CampoNomeModello({ valore, onChange, etichetta = 'Nome', segnaposto = 'Scegli prima il blocco' }) {
  return (
    <label className={`${CARD} px-4 py-3.5 flex flex-col gap-1.5`}>
      <span className={LABEL}>{etichetta}</span>
      <input
        aria-label={etichetta}
        enterKeyHint="done"
        onKeyDown={chiudiTastieraSuInvio}
        maxLength={MAX_NOME}
        placeholder={segnaposto}
        value={valore}
        onChange={e => onChange(e.target.value)}
        className="w-full bg-transparent text-[15.5px] font-bold text-white placeholder-[#5b6070] focus:outline-none"
      />
    </label>
  )
}
