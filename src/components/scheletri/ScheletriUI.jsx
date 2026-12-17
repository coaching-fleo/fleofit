// ScheletriUI.jsx — i pezzi della lista «Scheletri» (16/12/2026).
//
// La riga di uno scheletro con la mini-settimana a pallini, il menu ⋯, il
// foglio per rinominarlo e quello che sceglie la categoria di una seduta nuova
// (o l'allenamento tipo, o il workout dell'archivio, da cui parte).
// I fogli sono su CorniceFoglio: lo stile del foglio dei feedback (regola del
// committente). Solo presentazione: chi li usa decide cosa fa ogni scelta.

import { useEffect, useRef, useState } from 'react'
import { Archive, CalendarPlus, ChevronLeft, Copy, LayoutTemplate, Pencil, TextCursorInput, Trash2 } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { CardModello } from '../ModelliUI'
import { CampoRicerca, RigaWorkout } from '../ArchivioUI'
import { corsia, categoriaDi } from '../../lib/categorie'
import {
  CATEGORIE_SCHELETRO, ETICHETTE_CATEGORIA, MAX_NOME_SCHELETRO, disciplineDi, riassunto, sedutaVuota,
} from '../../lib/scheletri'
import { sedutaDaAllenamentoTipo, sedutaDaWorkout } from '../../lib/allenamentiTipo'
import { leggiArchivioCoach } from '../../lib/sceltaArchivio'
import { metaWorkout } from '../../lib/rigaArchivio'
import { elencoModelli } from '../../lib/modelliBloccoDb'
import { chiudiTastieraSuInvio } from '../../useTastiera'
import { LABEL } from '../../lib/stiliCard'
import { vibraScelta } from '../../lib/aptica'

const INIZIALI = ['L', 'M', 'M', 'G', 'V', 'S', 'D']

/** La settimana a pallini: un pallino per seduta, col colore della categoria. */
function MiniSettimana({ giorni }) {
  return (
    <span aria-hidden="true" className="shrink-0 flex gap-1.5">
      {(giorni || []).map((g, i) => (
        <span key={i} className="w-3 flex flex-col items-center gap-1">
          <span className="text-[9.5px] font-black text-[#5b6070] leading-none">{INIZIALI[i]}</span>
          <span className="flex flex-col items-center gap-[3px]">
            {(g?.sedute || []).length === 0
              ? <span className="w-2 h-2 rounded-full bg-white/[.08]" />
              : g.sedute.map((s, n) => <span key={n} className={`w-2 h-2 rounded-full ${corsia(categoriaDi(s?.sections)).dot}`} />)}
          </span>
        </span>
      ))}
    </span>
  )
}

/** Uno scheletro nella lista: nome, giorni e sedute, discipline, la settimana a pallini. */
export function RigaScheletro({ scheletro, onClick, menu }) {
  const discipline = disciplineDi(scheletro.giorni).map(c => ETICHETTE_CATEGORIA[c])
  return (
    <div data-testid="riga-scheletro"
      className="relative overflow-hidden rounded-[18px] border border-white/[.07] bg-white/[.035] flex items-center transition hover:border-white/20">
      <button type="button" onClick={onClick} className="flex-1 min-w-0 pl-4 pr-2 py-3 text-left flex items-center gap-3">
        <span className="flex-1 min-w-0">
          <span data-nome className="block text-[15px] font-extrabold text-white truncate">{scheletro.nome}</span>
          <span className="block text-[12.5px] font-medium text-muted truncate mt-0.5">{riassunto(scheletro.giorni)}</span>
          {discipline.length > 0 && (
            <span className="block text-[11.5px] font-bold text-[#5b6070] truncate mt-1">{discipline.join(' · ')}</span>
          )}
        </span>
        <MiniSettimana giorni={scheletro.giorni} />
      </button>
      {menu}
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
            <button type="button" onClick={() => scegli('riproponi')} className={`${VOCE_MENU} text-brand`}>
              <CalendarPlus size={18} aria-hidden="true" />Riproponi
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
        <input aria-label="Nome dello scheletro" enterKeyHint="done" onKeyDown={chiudiTastieraSuInvio}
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
 * «Rinomina lo scheletro»: solo il nome. Il salvataggio lo fa chi lo apre
 * (`onSalva(nome)`, true se è riuscito): finché non riesce il foglio resta aperto.
 */
export function FoglioRinominaScheletro({ scheletro, onSalva, onChiudi }) {
  const [salvando, setSalvando] = useState(false)
  return (
    <CorniceFoglio titolo="Rinomina lo scheletro" bloccata={salvando} onChiudi={onChiudi}>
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
  return (
    <div className="flex flex-col gap-2">
      <TornaCategorie onClick={onIndietro} />
      {!stato.caricato ? (
        <p className="px-1 text-[13.5px] text-gray-400">Carico gli allenamenti tipo…</p>
      ) : stato.errore ? (
        <p role="alert" className="px-1 text-[13.5px] text-red-500">Non riesco a caricare gli allenamenti tipo.</p>
      ) : stato.tipi.length === 0 ? (
        <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">Non hai ancora allenamenti tipo. Li salvi da un workout, o li crei in Modelli.</p>
      ) : stato.tipi.map(m => (
        <CardModello key={m.id} modello={m} onClick={() => { vibraScelta(); onScegliTipo(m) }} />
      ))}
    </div>
  )
}

/** «Categorie»: dalla lista (allenamenti tipo, archivio) di nuovo alle categorie. */
function TornaCategorie({ onClick }) {
  return (
    <button type="button" onClick={onClick}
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
        <div className="flex flex-col gap-2.5">
          {ordine.map(c => (
            <button key={c} type="button" onClick={() => { vibraScelta(); onSeduta(sedutaVuota(c)) }} data-proposta={proposte.includes(c) || undefined}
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
          <button type="button" onClick={() => { vibraScelta(); setVista('tipo') }} className={DA_ALTRO}>
            <LayoutTemplate size={18} aria-hidden="true" className="text-gray-400" />Da un allenamento tipo
          </button>
          <button type="button" onClick={() => { vibraScelta(); setVista('archivio') }} className={DA_ALTRO}>
            <Archive size={18} aria-hidden="true" className="text-gray-400" />Dall'archivio
          </button>
        </div>
      )}
    </CorniceFoglio>
  )
}
