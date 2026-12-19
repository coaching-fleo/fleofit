// ScheletriUI.jsx — i pezzi della lista «Scheletri» (16/12/2026).
//
// La riga di uno scheletro con la mini-settimana a pallini, il menu ⋯, il
// foglio per rinominarlo e quello che sceglie la categoria di una seduta nuova
// (o l'allenamento tipo, o il workout dell'archivio, da cui parte).
// I fogli sono su CorniceFoglio: lo stile del foglio dei feedback (regola del
// committente). Solo presentazione: chi li usa decide cosa fa ogni scelta.

import { useEffect, useRef, useState } from 'react'
import { Archive, CalendarPlus, CalendarRange, ChevronLeft, Copy, LayoutTemplate, Pencil, TextCursorInput, Trash2 } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { CardModello } from '../ModelliUI'
import { CampoRicerca, RigaWorkout } from '../ArchivioUI'
import { categoriaDi } from '../../lib/categorie'
import {
  CATEGORIE_SCHELETRO, ETICHETTE_CATEGORIA, MAX_NOME_SCHELETRO, disciplineDi, riassunto, sedutaVuota,
} from '../../lib/scheletri'
import { sedutaDaAllenamentoTipo, sedutaDaWorkout } from '../../lib/allenamentiTipo'
import { leggiArchivioCoach } from '../../lib/sceltaArchivio'
import { metaWorkout } from '../../lib/rigaArchivio'
import { elencoModelli } from '../../lib/modelliBloccoDb'
import { elencoScheletri } from '../../lib/scheletriDb'
import { chiudiTastieraSuInvio } from '../../useTastiera'
import { LABEL } from '../../lib/stiliCard'
import { strutturaSettimana, oreMinuti } from '../../lib/strutturaAllenamento'
import { misureCard } from '../../lib/misureCard'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { vibraScelta } from '../../lib/aptica'

const INIZIALI = ['L', 'M', 'M', 'G', 'V', 'S', 'D']

/** I colori delle sedute nella striscia: classi per intero (Tailwind le cerca nel testo). */
const COLORE_SEDUTA = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym', Custom: 'bg-custom' }
const TESTO_DISCIPLINA = { Hyrox: 'text-brand', Running: 'text-[#3db6e3]', Gym: 'text-gym', Custom: 'text-custom' }

/**
 * Una settimana nella lista di Modelli (18/12/2026, lo stile della card degli
 * Allenamenti): il nome e il tempo totale in grande, una striscia di sette
 * giorni dove ogni seduta è un tratto del colore della sua categoria, lungo
 * quanto dura, e il riposo resta grigio; sotto le iniziali dei giorni. In fondo
 * le discipline, la data e il menu (fuori dal bottone: niente bottoni annidati).
 */
export function RigaScheletro({ scheletro, onClick, menu, compatta = false }) {
  const k = misureCard(compatta)
  const discipline = disciplineDi(scheletro.giorni)
  const s = strutturaSettimana(scheletro.giorni)
  const tempo = oreMinuti(s.minuti)
  const quando = scheletro.modificato_at ?? scheletro.creato_at
  return (
    <div data-testid="riga-scheletro"
      className={`${k.raggio} border border-[#2a2a2a] bg-[#1e1e1e] shadow-[0_10px_24px_-16px_rgba(0,0,0,.9)] hover:border-white/15 transition`}>
      <button type="button" onClick={onClick} className={`block w-full text-left ${k.dentro} active:scale-[.995] transition`}>
        <span className="flex items-baseline gap-2.5">
          <span data-nome className={`flex-1 min-w-0 ${k.titolo} tracking-[-.01em] text-white truncate`}>{scheletro.nome}</span>
          {tempo && (
            <span className={`shrink-0 ${k.minuti} tracking-[-.02em] text-white tabular-nums`}>
              {tempo.valore}{tempo.unita && <span className={`${k.unita} text-muted ml-px`}>{tempo.unita}</span>}
            </span>
          )}
        </span>
        <span aria-hidden="true" className={`grid grid-cols-7 gap-[3px] ${k.giorni}`}>
          {s.giorni.map((g, i) => (
            <span key={i} className="flex flex-col gap-1.5">
              <span className={`flex gap-[2px] ${compatta ? 'h-1.5' : 'h-2'}`}>
                {g.sedute.length === 0
                  ? <span className="flex-1 rounded-[3px] bg-white/[.07]" />
                  : g.sedute.map((x, n) => (
                    <span key={n} className={`rounded-[3px] ${COLORE_SEDUTA[x.categoria] || COLORE_SEDUTA.Hyrox}`} style={{ flex: x.peso }} />
                  ))}
              </span>
              <span className={`text-center ${k.iniziali} leading-none ${g.sedute.length ? 'text-gray-300' : 'text-[#5b6070]'}`}>{INIZIALI[i]}</span>
            </span>
          ))}
        </span>
        <span className={`block ${k.pezzi} text-muted truncate`}>{riassunto(scheletro.giorni)}</span>
      </button>
      <div className={`flex items-center gap-3 ${compatta ? 'mx-3' : 'mx-3.5'} ${k.piede} border-t border-white/[.06] text-[#6b7080]`}>
        <span className="flex-1 min-w-0 flex items-center gap-3 overflow-hidden whitespace-nowrap">
          {discipline.map(c => (
            <span key={c} className={`inline-flex items-center gap-1.5 ${k.corsia} ${TESTO_DISCIPLINA[c]}`}>
              <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${COLORE_SEDUTA[c]}`} />{ETICHETTE_CATEGORIA[c]}
            </span>
          ))}
        </span>
        {quando && <span className="shrink-0">{format(parseISO(quando), 'd MMM', { locale: it })}</span>}
        <span className="-mr-2 -my-1">{menu}</span>
      </div>
    </div>
  )
}

const VOCE_MENU = 'w-full min-h-[52px] flex items-center gap-3 px-4 rounded-2xl bg-white/[.05] border border-white/[.08] text-left text-[15px] font-bold transition hover:border-white/20'

/**
 * Il menu ⋯ di uno scheletro: Riproponi · Modifica · Duplica · Rinomina · Elimina.
 * `onChiudi(scelta)` arriva a uscita FINITA (null = chiuso senza scegliere):
 * un foglio aperto mentre questo esce resterebbe con lo scorrimento bloccato.
 */
export function MenuScheletro({ scheletro, onChiudi }) {
  const scelta = useRef(null)
  return (
    <CorniceFoglio titolo={scheletro.nome} sottotitolo={riassunto(scheletro.giorni)} onChiudi={() => onChiudi(scelta.current)}>
      {(chiudi) => {
        const scegli = (s) => { vibraScelta(); scelta.current = s; chiudi() }
        return (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => scegli('riproponi')} data-guida="menu-assegna-settimana" className={`${VOCE_MENU} text-brand`}>
              <CalendarPlus size={18} aria-hidden="true" />Assegna
            </button>
            <button type="button" onClick={() => scegli('modifica')} className={`${VOCE_MENU} text-white`}>
              <Pencil size={18} aria-hidden="true" />Modifica
            </button>
            <button type="button" onClick={() => scegli('duplica')} className={`${VOCE_MENU} text-white`}>
              <Copy size={18} aria-hidden="true" />Duplica
            </button>
            <button type="button" onClick={() => scegli('rinomina')} className={`${VOCE_MENU} text-white`}>
              <TextCursorInput size={18} aria-hidden="true" />Rinomina
            </button>
            <button type="button" onClick={() => scegli('elimina')} className={`${VOCE_MENU} text-red-500`}>
              <Trash2 size={18} aria-hidden="true" />Elimina
            </button>
            <button type="button" onClick={chiudi} className="w-full min-h-[48px] text-[15px] font-bold text-gray-400 hover:text-white">
              Annulla
            </button>
          </div>
        )
      }}
    </CorniceFoglio>
  )
}

const nomeValido = (n) => { const t = String(n ?? '').trim(); return t.length >= 1 && t.length <= MAX_NOME_SCHELETRO }

function CorpoRinomina({ scheletro, onSalva, chiudi, setSalvando, salvando }) {
  const [nome, setNome] = useState(scheletro.nome)
  const salva = async () => {
    if (!nomeValido(nome) || salvando) return
    setSalvando(true)
    const ok = await onSalva(nome.trim())
    setSalvando(false)
    if (ok) chiudi()
  }
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className={LABEL}>Nome</span>
        <input aria-label="Nome della settimana" enterKeyHint="done" onKeyDown={chiudiTastieraSuInvio}
          maxLength={MAX_NOME_SCHELETRO} value={nome} onChange={e => setNome(e.target.value)}
          className="w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] font-bold text-white
                     placeholder-[#5b6070] focus:outline-none focus:border-brand" />
      </label>
      <div className="flex gap-3">
        <button type="button" onClick={chiudi} disabled={salvando}
          className="flex-1 min-h-12 rounded-2xl bg-white/[.07] border border-white/[.12] text-[15px] font-bold text-white">
          Annulla
        </button>
        <button type="button" onClick={salva} disabled={!nomeValido(nome) || salvando}
          className="flex-1 min-h-12 rounded-2xl bg-brand text-black text-[15px] font-black hover:brightness-110 disabled:opacity-40">
          Salva
        </button>
      </div>
    </div>
  )
}

/**
 * «Rinomina la settimana»: solo il nome. Il salvataggio lo fa chi lo apre
 * (`onSalva(nome)`, true se è riuscito): finché non riesce il foglio resta aperto.
 */
export function FoglioRinominaScheletro({ scheletro, onSalva, onChiudi }) {
  const [salvando, setSalvando] = useState(false)
  return (
    <CorniceFoglio titolo="Rinomina la settimana" bloccata={salvando} onChiudi={onChiudi}>
      {(chiudi) => (
        <CorpoRinomina scheletro={scheletro} onSalva={onSalva} chiudi={chiudi} salvando={salvando} setSalvando={setSalvando} />
      )}
    </CorniceFoglio>
  )
}

const DA_ALTRO = 'text-left w-full min-h-[52px] rounded-2xl border border-dashed border-white/[.14] px-4 py-3 inline-flex items-center gap-3 text-[15px] font-bold text-white hover:border-white/30 transition'
const BARRA = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym', Custom: 'bg-custom' }
const COSA = {
  Hyrox: 'Blocchi, esercizi, EMOM e AMRAP',
  Running: 'Fasi, passo e ripetute',
  Gym: 'Esercizi, serie, ripetizioni e carichi',
  Custom: 'Solo una descrizione scritta',
}

/** Gli allenamenti tipo del coach, di tutte le categorie, per partire da uno. */
function ListaTipi({ onScegliTipo, onIndietro }) {
  const [stato, setStato] = useState({ caricato: false, tipi: [], errore: false })
  useEffect(() => {
    let vivo = true
    elencoModelli(null, { tipo: 'allenamento' })
      .then(tipi => { if (vivo) setStato({ caricato: true, tipi, errore: false }) })
      .catch(e => { console.warn('Allenamenti tipo non caricati:', e); if (vivo) setStato({ caricato: true, tipi: [], errore: true }) })
    return () => { vivo = false }
  }, [])
  // Senza allenamenti salvati il segno del tutorial (capitolo2.js, tappa C) passa a
  // «Categorie»: il passo spiega di tornare indietro e scrivere la seduta da zero.
  const vuota = stato.caricato && (stato.errore || stato.tipi.length === 0)
  return (
    <div className="flex flex-col gap-2">
      <TornaCategorie onClick={onIndietro} guida={vuota ? 'seduta-modello' : undefined} />
      {!stato.caricato ? (
        <p className="px-1 text-[13.5px] text-gray-400">Carico gli allenamenti salvati…</p>
      ) : stato.errore ? (
        <p role="alert" className="px-1 text-[13.5px] text-red-500">Non riesco a caricare gli allenamenti salvati.</p>
      ) : stato.tipi.length === 0 ? (
        <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">Non hai ancora allenamenti salvati. Li salvi da un workout, o li crei in Modelli.</p>
      ) : stato.tipi.map((m, i) => (
        // Il più recente porta il `data-guida` del tutorial del coach (capitolo2.js, tappa C).
        <div key={m.id} data-guida={i === 0 ? 'seduta-modello' : undefined}>
          <CardModello modello={m} onClick={() => { vibraScelta(); onScegliTipo(m) }} />
        </div>
      ))}
    </div>
  )
}

/**
 * «Parti da una settimana salvata» (18/12/2026): un bottone SOPRA la settimana,
 * non una voce di «Aggiungi seduta» — quel foglio è di un giorno, e una
 * settimana intera non sta in un giorno (il committente). Il foglio consegna la
 * scelta a uscita FINITA (`onChiudi(scheletro | null)`), come `MenuScheletro`:
 * la conferma che può seguire non deve aprirsi mentre il foglio esce.
 */
export function BottoneDaSettimana({ onClick }) {
  return (
    <button type="button" onClick={() => { vibraScelta(); onClick() }} className={DA_ALTRO} data-guida="da-settimana-salvata">
      <CalendarRange size={18} aria-hidden="true" className="text-gray-400" />Parti da una settimana salvata
    </button>
  )
}

export function FoglioSettimanaSalvata({ escludi = null, onChiudi }) {
  const scelta = useRef(null)
  return (
    <CorniceFoglio titolo="Da una settimana salvata" sottotitolo="Le sue sedute vanno ai loro giorni." onChiudi={() => onChiudi(scelta.current)}>
      {(chiudi) => <ListaSettimaneSalvate escludi={escludi} onScegli={(s) => { scelta.current = s; chiudi() }} />}
    </CorniceFoglio>
  )
}

/**
 * Le settimane salvate, per partire da una settimana intera.
 * `escludi`: la settimana che si sta modificando, che copiata su sé stessa non
 * direbbe niente.
 */
function ListaSettimaneSalvate({ escludi, onScegli }) {
  const [stato, setStato] = useState({ caricato: false, settimane: [], errore: false })
  useEffect(() => {
    let vivo = true
    elencoScheletri()
      .then(({ scheletri }) => { if (vivo) setStato({ caricato: true, settimane: (scheletri || []).filter(s => s.id !== escludi), errore: false }) })
      .catch(e => { console.warn('Settimane non caricate:', e); if (vivo) setStato({ caricato: true, settimane: [], errore: true }) })
    return () => { vivo = false }
  }, [escludi])
  return (
    <div className="flex flex-col gap-2">
      {!stato.caricato ? (
        <p className="px-1 text-[13.5px] text-gray-400">Carico le settimane salvate…</p>
      ) : stato.errore ? (
        <p role="alert" className="px-1 text-[13.5px] text-red-500">Non riesco a caricare le settimane salvate.</p>
      ) : stato.settimane.length === 0 ? (
        <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">Non hai altre settimane salvate. Le trovi in Modelli → Settimane.</p>
      ) : stato.settimane.map(s => (
        <RigaScheletro key={s.id} scheletro={s} onClick={() => { vibraScelta(); onScegli(s) }} />
      ))}
    </div>
  )
}

/** «Categorie»: dalla lista (allenamenti tipo, archivio) di nuovo alle categorie. */
function TornaCategorie({ onClick, guida }) {
  return (
    <button type="button" onClick={onClick} data-guida={guida}
      className="self-start min-h-9 px-1 inline-flex items-center gap-1 text-[13px] font-bold text-muted hover:text-white">
      <ChevronLeft size={15} aria-hidden="true" />Categorie
    </button>
  )
}

// Quanto aspetta la ricerca dopo l'ultimo tasto prima di chiedere al server.
const ATTESA_RICERCA_MS = 250

/**
 * I workout dell'archivio del coach (`leggiArchivioCoach`: le regole
 * dell'archivio, dal più recente, a pagine), con la ricerca nel titolo sul
 * server e «Mostra altri». Il campo NON prende il fuoco da solo: la tastiera
 * aperta coprirebbe la lista (il committente, provando la guida).
 */
function ListaArchivio({ onScegliWorkout, onIndietro }) {
  const [testo, setTesto] = useState('')
  const [stato, setStato] = useState({ caricato: false, workouts: [], pagina: 0, altri: false, errore: false })
  const [altriInCorso, setAltriInCorso] = useState(false)
  // Solo l'ultima lettura chiesta scrive: una risposta lenta di una ricerca
  // vecchia non deve coprire quella nuova.
  const ultima = useRef(0)

  useEffect(() => {
    const n = ++ultima.current
    const leggi = () => leggiArchivioCoach({ testo, pagina: 0 })
      .then(({ workouts, altri }) => { if (ultima.current === n) setStato({ caricato: true, workouts, pagina: 0, altri, errore: false }) })
      .catch(e => {
        console.warn('Archivio non caricato:', e)
        if (ultima.current === n) setStato({ caricato: true, workouts: [], pagina: 0, altri: false, errore: true })
      })
    if (!testo.trim()) { leggi(); return undefined }
    const t = setTimeout(leggi, ATTESA_RICERCA_MS)
    return () => clearTimeout(t)
  }, [testo])

  const mostraAltri = () => {
    if (altriInCorso) return
    const n = ultima.current
    const pagina = stato.pagina + 1
    setAltriInCorso(true)
    leggiArchivioCoach({ testo, pagina })
      .then(({ workouts, altri }) => {
        if (ultima.current !== n) return
        setStato(prima => {
          const visti = new Set(prima.workouts.map(w => w.id))
          return { ...prima, workouts: [...prima.workouts, ...workouts.filter(w => !visti.has(w.id))], pagina, altri }
        })
      })
      .catch(e => {
        console.warn('Archivio non caricato:', e)
        if (ultima.current === n) setStato(prima => ({ ...prima, errore: true }))
      })
      .finally(() => setAltriInCorso(false))
  }

  return (
    <div className="flex flex-col gap-2">
      <TornaCategorie onClick={onIndietro} />
      <CampoRicerca valore={testo} onCambia={setTesto} etichetta="Cerca nell'archivio" placeholder="Cerca per titolo" />
      <div className="mt-1 flex flex-col gap-2">
        {!stato.caricato ? (
          <p className="px-1 text-[13.5px] text-gray-400">Carico l'archivio…</p>
        ) : stato.errore && stato.workouts.length === 0 ? (
          <p role="alert" className="px-1 text-[13.5px] text-red-500">Non riesco a caricare l'archivio.</p>
        ) : stato.workouts.length === 0 && !stato.altri ? (
          <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">
            {testo.trim() ? 'Nessun workout con questo titolo.' : 'Nessun workout nell\'archivio.'}
          </p>
        ) : stato.workouts.map(w => (
          <RigaWorkout key={w.id} categoria={categoriaDi(w.sections)} titolo={w.title || 'Senza titolo'} meta={metaWorkout(w)}
            onApri={() => { vibraScelta(); onScegliWorkout(w) }} />
        ))}
        {stato.caricato && stato.errore && stato.workouts.length > 0 && (
          <p role="alert" className="px-1 text-[13.5px] text-red-500">Non riesco a caricare gli altri.</p>
        )}
        {stato.caricato && stato.altri && (
          <button type="button" onClick={mostraAltri} disabled={altriInCorso}
            className="w-full min-h-[48px] rounded-2xl bg-white/[.05] border border-white/[.08] text-[14px] font-bold text-white hover:border-white/20 disabled:opacity-50">
            {altriInCorso ? 'Carico…' : 'Mostra altri'}
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * «Aggiungi seduta»: la categoria della seduta nuova, un allenamento tipo
 * salvato o un workout dell'archivio da cui partire. Il foglio fa da sé la
 * seduta e la consegna subito (`onSeduta(seduta)`, la forma `{ nome, sections,
 * coachNotes }`): chi apre il foglio la aggiunge e porta il coach nel builder.
 * È uno solo per la guida, la settimana in modifica e il mese della
 * riproposta. Un allenamento tipo di una categoria che le sedute non conoscono
 * chiude il foglio senza niente (`onChiudi`).
 * `proposte` (la guida): le discipline scelte dal coach, che vengono prima e
 * si dicono «Proposta». Le altre restano, sotto: non sono vincoli.
 */
export function FoglioCategoriaSeduta({ giorno, onSeduta, onChiudi, proposte = [] }) {
  // 'categorie' | 'tipo' | 'archivio'
  const [vista, setVista] = useState('categorie')
  const consegna = (seduta) => (seduta ? onSeduta(seduta) : onChiudi())
  const ordine = [...CATEGORIE_SCHELETRO.filter(c => proposte.includes(c)), ...CATEGORIE_SCHELETRO.filter(c => !proposte.includes(c))]
  return (
    <CorniceFoglio titolo="Aggiungi seduta" sottotitolo={giorno} onChiudi={onChiudi}>
      {vista === 'tipo' ? (
        <ListaTipi onScegliTipo={(m) => consegna(sedutaDaAllenamentoTipo(m))} onIndietro={() => setVista('categorie')} />
      ) : vista === 'archivio' ? (
        <ListaArchivio onScegliWorkout={(w) => consegna(sedutaDaWorkout(w))} onIndietro={() => setVista('categorie')} />
      ) : (
        // I `data-guida` sono del tutorial del coach (capitolo2.js, tappa C).
        <div className="flex flex-col gap-2.5" data-guida="seduta-scelta">
          {ordine.map(c => (
            <button key={c} type="button" onClick={() => { vibraScelta(); onSeduta(sedutaVuota(c)) }} data-proposta={proposte.includes(c) || undefined}
              data-guida={c === 'Running' ? 'seduta-corsa' : undefined}
              className={`relative overflow-hidden text-left w-full rounded-2xl bg-white/[.05] border pl-5 pr-4 py-3.5 hover:border-white/25 active:scale-[.98] transition ${
                proposte.includes(c) ? 'border-white/20' : 'border-white/[.08]'}`}>
              <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-[3px] ${BARRA[c]}`} />
              <span className="flex items-center gap-2">
                <span className="text-[16px] font-black text-white">{ETICHETTE_CATEGORIA[c]}</span>
                {proposte.includes(c) && (
                  <span className="text-[10.5px] font-bold uppercase tracking-[.08em] text-gray-300 bg-white/[.08] rounded-full px-2 py-0.5">Proposta</span>
                )}
              </span>
              <span className="block mt-0.5 text-[12.5px] font-semibold text-gray-400">{COSA[c]}</span>
            </button>
          ))}
          <button type="button" onClick={() => { vibraScelta(); setVista('tipo') }} className={DA_ALTRO} data-guida="seduta-da-salvato">
            <LayoutTemplate size={18} aria-hidden="true" className="text-gray-400" />Da un allenamento salvato
          </button>
          <button type="button" onClick={() => { vibraScelta(); setVista('archivio') }} className={DA_ALTRO}>
            <Archive size={18} aria-hidden="true" className="text-gray-400" />Dall'archivio
          </button>
        </div>
      )}
    </CorniceFoglio>
  )
}
