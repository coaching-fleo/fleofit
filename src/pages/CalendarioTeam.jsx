// CalendarioTeam.jsx — il calendario del coach sulla versione desktop.
//
// Bozza «2 · Calendario» approvata il 13/10/2026: una settimana, un atleta per
// riga, e la libreria dei workout a destra da TRASCINARE su un atleta e un
// giorno. È la cosa che il desktop fa e il telefono no.
//
// Si monta solo da Calendar.jsx quando `eDesktop` è vero, e si carica pigra.
// La logica della griglia sta in src/lib/calendarioTeam.js (coperta da test);
// qui ci sono le letture, le due scritture e il disegno.
//
// ⚠️ Le scritture sono le stesse del telefono, sullo stesso database condiviso
// con la web app in produzione (CLAUDE.md §1.1):
// - assegnare = una riga in `athlete_workouts` (status 'pending') e la push
//   `send-reminders` in modalità `immediate`, come AthleteDetail e WorkoutDetail;
// - spostare = cambiare `completed_date` di una sessione non ancora fatta.
// 🔴 Marco, l'atleta di esempio (src/lib/atletaEsempio), è la prima riga ma vive
// solo sul dispositivo: assegnargli o copiargli una settimana scrive in locale,
// le sue sedute non si spostano e la sua settimana non si copia agli altri
// (i suoi workout non esistono nel database).
//
// 👆 Col DITO (iPhone Duo aperto, dal 10/12/2026) il trascinamento HTML5 non
// esiste: WebKit su iPhone non lo avvia al tocco. Lì si «prende e mette»:
// tocca un workout della Libreria (o tieni premuta una sessione), poi tocca il
// giorno. Le scritture sono le stesse del trascinamento (`metti`).
// Sotto i 1024px (il Duo: 867pt utili) la Libreria è un pannello a scomparsa,
// se no la griglia mostrava solo tre giorni.

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { addWeeks, format, isToday } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Flag, GripVertical, Search, Check, CalendarDays, User, Copy, X } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { vibraPresa } from '../lib/aptica'
import { useAuth } from '../App'
import NuovoEvento from '../components/NuovoEvento'
import { categoriaDi, corsia } from '../lib/categorie'
import { separaCodice } from '../lib/codiceWorkout'
import { giorniSettimana, chiave, grigliaTeam, caricoGiorni, spostamentoValido, copiaSettimana, liberoDellAtleta } from '../lib/calendarioTeam'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { notifichePerAtleta } from '../lib/dateAssegnazione'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import PillolaEsempio from '../components/PillolaEsempio'

const FILTRI = [
  { valore: null, etichetta: 'Tutti' },
  { valore: 'Hyrox', etichetta: 'Hyrox' },
  { valore: 'Running', etichetta: 'Corsa' },
  { valore: 'Gym', etichetta: 'Gym' },
  { valore: 'Custom', etichetta: 'Libero' },
  { valore: 'Event', etichetta: 'Gare' },
]

/** Il fondo di una chip: il colore della corsia, attenuato. Le gare restano bianche piene. */
const FONDO = {
  Hyrox: 'bg-brand/10 border-brand/30',
  Running: 'bg-running/[.13] border-running/40',
  Gym: 'bg-gym/[.13] border-gym/40',
  Custom: 'bg-custom/[.13] border-custom/40',
  Event: 'bg-white border-white',
}

const TIPO_DATI = 'application/x-fleofit'

/** Un dito, non un mouse: niente trascinamento, si prende e si mette. */
const aTocco = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches

/** Vero sotto i 1024px: la Libreria non sta più accanto alla griglia. */
function useStretto() {
  const media = '(max-width: 1023px)'
  const [stretto, setStretto] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(media).matches)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(media)
    const cambia = () => setStretto(mq.matches)
    cambia()
    mq.addEventListener?.('change', cambia)
    return () => mq.removeEventListener?.('change', cambia)
  }, [])
  return stretto
}

const PRESA_MS = 450

/** Le sedute di Marco fra due giorni, nella forma delle righe lette dal database. */
const seduteEsempio = (m, uid, da, a) => m.assegnazioniEsempio(new Date(), uid)
  .filter(x => x.completed_date >= da && x.completed_date <= a)
  .map(x => ({ ...x, workout_id: x.workouts.id }))

function Volto({ foto, nome }) {
  const iniziali = (nome || '').split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase()
  return (
    <span className="w-8 h-8 rounded-full bg-[#2a2a2a] shrink-0 overflow-hidden flex items-center justify-center text-gray-300 text-xs font-extrabold">
      {foto
        ? <img loading="lazy" src={foto} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0 }} />
        : (iniziali || <User size={14} aria-hidden="true" />)}
    </span>
  )
}

/**
 * «Copia settimana» (piano desktop fase 2, #5). La finestra È la conferma:
 * dice quante sedute, a chi e in quali giorni, prima di scrivere qualcosa.
 */
function FoglioCopia({ atleta, quante, altri, etichettaSettimana, etichettaDopo, onCopia, onClose }) {
  const [destinazione, setDestinazione] = useState('dopo')
  const nomeDestinazione = destinazione === 'dopo' ? atleta.nome : altri.find(a => a.id === destinazione)?.nome
  return (
    <div className="fixed inset-0 z-[150] bg-black/85 flex items-center justify-center p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Copia la settimana di ${atleta.nome}`}
        onClick={(e) => e.stopPropagation()}
        className="modal-transition w-full max-w-md bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-white">Copia la settimana di {atleta.nome}</h2>
            <p className="text-sm text-gray-400 mt-1">
              {quante} {quante === 1 ? 'allenamento' : 'allenamenti'} del {etichettaSettimana}, tutte le categorie. Le copie partono da fare.
            </p>
          </div>
          <button type="button" aria-label="Chiudi" onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white shrink-0">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-gray-500">Dove</span>
          <select value={destinazione} onChange={(e) => setDestinazione(e.target.value)}
            className="h-11 px-3 rounded-xl bg-[#111] border border-[#333] text-sm text-white">
            <option value="dopo">A {atleta.nome}, nella settimana dopo ({etichettaDopo})</option>
            {altri.map(a => <option key={a.id} value={a.id}>A {a.nome}, negli stessi giorni</option>)}
          </select>
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-[#2a2a2a] text-sm font-bold text-gray-300 hover:text-white">Annulla</button>
          <button type="button" disabled={quante === 0} onClick={() => onCopia(destinazione)}
            className="flex-1 h-11 rounded-xl bg-brand text-black text-sm font-bold hover:brightness-110 disabled:opacity-40">
            Copia a {nomeDestinazione}
          </button>
        </div>
      </div>
    </div>
  )
}

function Chip({ chip, onApri, onTrascina, onPrendi, preso }) {
  const gara = chip.categoria === 'Event'
  // Col dito: tenere premuto prende la sessione, il clic che segue non la apre.
  const timer = useRef(null)
  const presa = useRef(false)
  const lascia = () => { clearTimeout(timer.current); timer.current = null }
  const inizia = () => {
    if (chip.completato) return
    presa.current = false
    lascia()
    timer.current = setTimeout(() => { presa.current = true; vibraPresa(); onPrendi(chip) }, PRESA_MS)
  }
  useEffect(() => lascia, [])
  return (
    <button type="button"
      onClick={(e) => { e.stopPropagation(); if (presa.current) { presa.current = false; return } onApri() }}
      onTouchStart={inizia} onTouchMove={lascia} onTouchEnd={lascia} onTouchCancel={lascia}
      draggable={!chip.completato}
      onDragStart={(e) => onTrascina(e, chip)}
      title={chip.completato ? 'Completato' : 'Trascina per cambiare giorno'}
      className={`w-full text-left px-2.5 py-2 rounded-xl border flex flex-col gap-0.5 transition hover:brightness-125 [-webkit-touch-callout:none]
                  ${FONDO[chip.categoria] || FONDO.Hyrox} ${chip.completato ? '' : 'cursor-grab active:cursor-grabbing'}
                  ${preso ? 'outline outline-2 outline-brand outline-offset-1' : ''}`}>
      <span className="flex items-center gap-1.5 min-w-0">
        <span aria-hidden="true" className={`w-[7px] h-[7px] rounded-full shrink-0 ${gara ? 'bg-black' : corsia(chip.categoria).dot}`} />
        <span className={`text-xs font-bold truncate ${gara ? 'text-black' : 'text-white'}`}>{chip.titolo}</span>
      </span>
      <span className={`pl-[13px] text-[11px] flex items-center gap-1 ${gara ? 'text-gray-700' : 'text-gray-400'}`}>
        {chip.completato && <Check size={12} strokeWidth={3} className="text-green-500" aria-label="completato" />}
        <span className="truncate">{gara ? 'gara' : chip.codice || corsia(chip.categoria).etichetta}{chip.rpe != null ? ` · RPE ${chip.rpe}` : ''}</span>
      </span>
    </button>
  )
}

// `conEsempio`: la riga di Marco. Senza la prop c'è finché il coach non l'ha
// nascosto; la guida passa `true` per mostrarlo comunque.
export default function CalendarioTeam({ onVistaMese, conEsempio }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [riferimento, setRiferimento] = useState(() => new Date())
  const [atleti, setAtleti] = useState([])
  const [assegnazioni, setAssegnazioni] = useState([])
  const [libreria, setLibreria] = useState([])
  const [cerca, setCerca] = useState('')
  const [filtro, setFiltro] = useState(null)
  const [caricamento, setCaricamento] = useState(true)
  const [sopra, setSopra] = useState(null)        // `${atletaId}|${data}` della cella sotto il puntatore
  const [avviso, setAvviso] = useState(null)      // { testo, errore }
  const [eventoAperto, setEventoAperto] = useState(false)
  const [tocco] = useState(aTocco)
  const stretto = useStretto()
  const [libreriaAperta, setLibreriaAperta] = useState(false)
  // Col dito: ciò che è stato preso e aspetta un giorno. { tipo, id, nome }
  const [preso, setPreso] = useState(null)

  const giorni = useMemo(() => giorniSettimana(riferimento), [riferimento])
  const da = chiave(giorni[0])
  const a = chiave(giorni[6])

  // `giro` cambia per ricaricare dopo una scrittura; la lettura sta tutta
  // nell'effetto, e `vivo` scarta la risposta di una settimana già lasciata.
  const [giro, setGiro] = useState(0)
  const carica = () => setGiro(g => g + 1)

  useEffect(() => {
    let vivo = true
    Promise.all([
      supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
      supabase.from('athlete_workouts')
        .select('id, athlete_id, workout_id, completed_date, status, notes, workouts(id, title, sections, coach_notes)')
        .gte('completed_date', da).lte('completed_date', a),
      import('../lib/atletaEsempio'),
    ]).then(([aRes, sRes, m]) => {
      if (!vivo) return
      if (aRes.error || sRes.error) setAvviso({ testo: 'Non riesco a caricare la settimana.', errore: true })
      const conMarco = conEsempio ?? !m.memoriaEsempio(user?.id).nascosto
      const sue = conMarco ? seduteEsempio(m, user?.id, da, a) : []
      setAtleti([...(conMarco ? [m.atletaEsempio()] : []), ...(aRes.data || [])])
      setAssegnazioni([...(sRes.data || []), ...sue])
      setCaricamento(false)
    })
    return () => { vivo = false }
  }, [da, a, giro, conEsempio, user?.id])

  useEffect(() => {
    supabase.from('workouts').select('id, title, date, sections')
      .order('date', { ascending: false }).limit(80)
      .then(({ data }) => setLibreria((data || []).filter(w => categoriaDi(w.sections) !== 'Event')))
  }, [])

  useEffect(() => {
    if (!avviso) return
    const t = setTimeout(() => setAvviso(null), 3500)
    return () => clearTimeout(t)
  }, [avviso])

  // Marco in cima, gli altri nell'ordine della griglia.
  const righe = useMemo(() => {
    const tutte = grigliaTeam(atleti, assegnazioni, giorni, { filtro })
    return [...tutte.filter(r => eEsempio(r.id)), ...tutte.filter(r => !eEsempio(r.id))]
  }, [atleti, assegnazioni, giorni, filtro])
  const carico = useMemo(() => caricoGiorni(righe), [righe])

  const libreriaFiltrata = useMemo(() => {
    const q = cerca.trim().toLowerCase()
    const visti = new Set()
    return libreria.filter(w => {
      const { nome } = separaCodice(w.title || '')
      if (q && !(w.title || '').toLowerCase().includes(q)) return false
      // Lo stesso workout duplicato in più date compare una volta sola.
      const k = `${nome}|${categoriaDi(w.sections)}`
      if (visti.has(k)) return false
      visti.add(k)
      return true
    }).slice(0, 30)
  }, [libreria, cerca])

  const nomeDi = (id) => righe.find(r => r.id === id)?.nome || 'l\'atleta'
  const giornoLeggibile = (data) => format(new Date(`${data}T12:00:00`), 'EEE d MMMM', { locale: it })

  const assegna = async (workout, atletaId, data) => {
    // 🔴 Marco non va MAI nel database: la seduta resta sul dispositivo, senza notifica.
    const m = await import('../lib/atletaEsempio')
    if (m.separaEsempio([atletaId]).esempio) {
      m.aggiungiAssegnatiEsempio(user?.id, [{ titolo: workout.title, sections: workout.sections, data }])
      setAvviso({ testo: `«${separaCodice(workout.title).nome}» assegnato a ${nomeDi(atletaId)}, ${giornoLeggibile(data)}` })
      carica()
      return
    }
    const { data: nuove, error } = await supabase.from('athlete_workouts')
      .insert({ athlete_id: atletaId, workout_id: workout.id, completed_date: data, status: 'pending' })
      .select('id')
    if (error) { setAvviso({ testo: `Assegnazione non riuscita: ${error.message}`, errore: true }); return }
    ;(nuove || []).forEach(n => {
      supabase.functions.invoke('send-reminders', { body: { mode: 'immediate', record_id: n.id } }).catch(console.error)
    })
    setAvviso({ testo: `«${separaCodice(workout.title).nome}» assegnato a ${nomeDi(atletaId)}, ${giornoLeggibile(data)}` })
    carica()
  }

  const sposta = async (chip, data) => {
    if (eEsempio(chip.atletaId)) {
      setAvviso({ testo: 'Marco è un atleta di esempio: le sue sedute non si spostano.' })
      return
    }
    const prima = assegnazioni
    // Aggiornamento ottimistico, con ritorno indietro se il database dice no (CLAUDE.md §8).
    setAssegnazioni(lista => lista.map(x => (x.id === chip.id ? { ...x, completed_date: data } : x)))
    const { error } = await supabase.from('athlete_workouts').update({ completed_date: data }).eq('id', chip.id)
    if (error) {
      setAssegnazioni(prima)
      setAvviso({ testo: `Spostamento non riuscito: ${error.message}`, errore: true })
    } else {
      setAvviso({ testo: `Spostato a ${giornoLeggibile(data)}` })
    }
  }

  const [copiaDi, setCopiaDi] = useState(null) // la riga dell'atleta da copiare
  // 🔴 Una copia alla volta. La finestra si chiude subito e la scrittura arriva
  // dopo: un coach che riapre e riclicca nel frattempo leggerebbe la settimana
  // d'arrivo ancora vuota e la riempirebbe due volte, push comprese.
  const copiaInCorso = useRef(false)
  const [copiando, setCopiando] = useState(false)

  // Gli allenamenti liberi dell'atleta non si copiano (`liberoDellAtleta`): il
  // conteggio della finestra non li promette.
  const sedute = (atletaId) => assegnazioni.filter(x => x.athlete_id === atletaId
    && x.completed_date >= da && x.completed_date <= a && !liberoDellAtleta(x))

  const copia = async (atleta, destinazione) => {
    setCopiaDi(null)
    if (copiaInCorso.current) return
    copiaInCorso.current = true
    setCopiando(true)
    try {
      await eseguiCopia(atleta, destinazione)
    } finally {
      copiaInCorso.current = false
      setCopiando(false)
    }
  }

  const eseguiCopia = async (atleta, destinazione) => {
    const dopo = destinazione === 'dopo'
    const aAtleta = dopo ? atleta.id : destinazione
    const m = await import('../lib/atletaEsempio')
    if (m.separaEsempio([aAtleta]).esempio) return copiaAEsempio(m, atleta, dopo)
    // I workout di Marco non esistono nel database: la sua settimana non va agli altri.
    if (m.separaEsempio([atleta.id]).esempio) {
      setAvviso({ testo: 'Le sedute di Marco sono un esempio: si copiano solo a lui.', errore: true })
      return
    }
    setAvviso({ testo: 'Copio la settimana…' })
    let elenco = assegnazioni
    if (dopo) {
      // La settimana dopo non è caricata: senza le sue righe i doppioni non si
      // vedrebbero, e un secondo clic raddoppierebbe la settimana.
      const giorniDopo = giorni.map(g => chiave(addWeeks(g, 1)))
      const { data: arrivo, error } = await supabase.from('athlete_workouts')
        .select('id, athlete_id, workout_id, completed_date')
        .eq('athlete_id', aAtleta).gte('completed_date', giorniDopo[0]).lte('completed_date', giorniDopo[6])
      if (error) { setAvviso({ testo: `Copia non riuscita: ${error.message}`, errore: true }); return }
      elenco = [...assegnazioni, ...(arrivo || [])]
    }
    const { nuove, saltate, liberi } = copiaSettimana(elenco, {
      daAtleta: atleta.id, aAtleta, giorni: giorni.map(chiave), scartoGiorni: dopo ? 7 : 0,
    })
    const destinatario = dopo ? atleta.nome : nomeDi(aAtleta)
    if (nuove.length === 0) {
      setAvviso({ testo: saltate > 0 ? `${destinatario} ha già tutti questi allenamenti` : 'Niente da copiare' })
      return
    }
    const { data: create, error } = await supabase.from('athlete_workouts').insert(nuove).select('id, athlete_id, completed_date')
    if (error) { setAvviso({ testo: `Copia non riuscita: ${error.message}`, errore: true }); return }
    // Una notifica per atleta, non una per allenamento copiato (21/12/2026).
    notifichePerAtleta(create).forEach(corpo => {
      supabase.functions.invoke('send-reminders', { body: corpo }).catch(console.error)
    })
    setAvviso({
      testo: `${nuove.length} ${nuove.length === 1 ? 'allenamento copiato' : 'allenamenti copiati'} a ${destinatario}`
        + (saltate > 0 ? ` · ${saltate} già ${saltate === 1 ? 'presente' : 'presenti'}` : '')
        + (liberi > 0 ? ` · ${liberi} ${liberi === 1 ? 'allenamento libero' : 'allenamenti liberi'} dell'atleta non ${liberi === 1 ? 'copiato' : 'copiati'}` : ''),
    })
    carica()
  }

  /**
   * La copia verso Marco: le sedute vanno sul dispositivo, senza notifiche.
   * Una seduta con lo stesso titolo già lì quel giorno non si raddoppia.
   */
  const copiaAEsempio = (m, atleta, dopo) => {
    const giaSue = new Set(m.assegnazioniEsempio(new Date(), user?.id)
      .map(x => `${x.workouts?.title}|${x.completed_date}`))
    const { nuove, liberi } = copiaSettimana(assegnazioni, {
      daAtleta: atleta.id, aAtleta: '__esempio__', giorni: giorni.map(chiave), scartoGiorni: dopo ? 7 : 0,
    })
    const perId = new Map(assegnazioni.map(r => [r.workout_id || r.workouts?.id, r.workouts]))
    let saltate = 0
    const voci = []
    for (const n of nuove) {
      const w = perId.get(n.workout_id)
      if (!w) continue
      const k = `${w.title}|${n.completed_date}`
      if (giaSue.has(k)) { saltate++; continue }
      giaSue.add(k)
      voci.push({ titolo: w.title, sections: w.sections, data: n.completed_date })
    }
    if (voci.length === 0) {
      setAvviso({ testo: saltate > 0 ? 'Marco ha già tutti questi allenamenti' : 'Niente da copiare' })
      return
    }
    m.aggiungiAssegnatiEsempio(user?.id, voci)
    setAvviso({
      testo: `${voci.length} ${voci.length === 1 ? 'allenamento copiato' : 'allenamenti copiati'} a Marco`
        + (saltate > 0 ? ` · ${saltate} già ${saltate === 1 ? 'presente' : 'presenti'}` : '')
        + (liberi > 0 ? ` · ${liberi} ${liberi === 1 ? 'allenamento libero' : 'allenamenti liberi'} dell'atleta non ${liberi === 1 ? 'copiato' : 'copiati'}` : ''),
    })
    carica()
  }

  const iniziaDaLibreria = (e, workout) => {
    e.dataTransfer.setData(TIPO_DATI, JSON.stringify({ tipo: 'libreria', id: workout.id }))
    e.dataTransfer.effectAllowed = 'copy'
  }
  const iniziaDaChip = (e, chip) => {
    e.dataTransfer.setData(TIPO_DATI, JSON.stringify({ tipo: 'sessione', id: chip.id }))
    e.dataTransfer.effectAllowed = 'move'
  }

  const rilascia = (e, atletaId, data) => {
    e.preventDefault()
    setSopra(null)
    let dati
    try { dati = JSON.parse(e.dataTransfer.getData(TIPO_DATI)) } catch { return }
    metti(dati, atletaId, data)
  }

  /** Mette ciò che è stato trascinato (o preso col dito) su un atleta e un giorno. */
  const metti = (dati, atletaId, data) => {
    if (dati?.tipo === 'libreria') {
      const w = libreria.find(x => x.id === dati.id)
      if (w) assegna(w, atletaId, data)
    } else if (dati?.tipo === 'sessione') {
      const chip = righe.flatMap(r => r.celle.flatMap(c => c.chips)).find(c => c.id === dati.id)
      if (spostamentoValido(chip, atletaId, data)) sposta(chip, data)
      else if (chip && chip.atletaId !== atletaId) setAvviso({ testo: 'Una sessione si sposta solo di giorno, non di atleta.', errore: true })
    }
  }

  const prendiDaLibreria = (w) => {
    if (preso?.tipo === 'libreria' && preso.id === w.id) { setPreso(null); return }
    setPreso({ tipo: 'libreria', id: w.id, nome: separaCodice(w.title || '').nome || 'Allenamento' })
    if (stretto) setLibreriaAperta(false)
  }
  const prendiSessione = (chip) => setPreso({ tipo: 'sessione', id: chip.id, nome: chip.titolo })
  const mettiPreso = (atletaId, data) => {
    if (!preso) return
    metti(preso, atletaId, data)
    setPreso(null)
  }

  const libreriaVisibile = !stretto || libreriaAperta

  const titolo = `${format(giorni[0], 'd', { locale: it })} – ${format(giorni[6], 'd MMMM yyyy', { locale: it })}`

  return (
    <div className="px-10 pt-8 max-lg:px-4 max-lg:pt-5 pb-[var(--fondo-pagina)] flex flex-col gap-5 min-h-screen cascata">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3.5">
          <h1 className="text-3xl font-black tracking-[-.03em] text-white">{titolo}</h1>
          <div className="flex gap-1.5">
            <button type="button" aria-label="Settimana precedente" onClick={() => setRiferimento(d => addWeeks(d, -1))}
              className="w-10 h-10 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] text-gray-300 flex items-center justify-center hover:text-white">
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Settimana successiva" onClick={() => setRiferimento(d => addWeeks(d, 1))}
              className="w-10 h-10 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] text-gray-300 flex items-center justify-center hover:text-white">
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <button type="button" onClick={() => setRiferimento(new Date())}
            className="h-10 px-3.5 rounded-xl border border-[#383838] text-gray-300 text-[13px] font-bold hover:text-white">Oggi</button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Vista" className="flex gap-1 bg-[#111] border border-[#333] p-1 rounded-2xl">
            <span className="h-[34px] px-3.5 rounded-xl bg-[#2a2a2a] text-white text-[13px] font-bold inline-flex items-center">Settimana</span>
            <button type="button" onClick={onVistaMese}
              className="h-[34px] px-3.5 rounded-xl text-gray-400 text-[13px] font-bold hover:text-white">Mese</button>
          </div>
          <div role="group" aria-label="Filtra per categoria" className="flex gap-1.5">
            {FILTRI.map(f => (
              <button key={f.etichetta} type="button" onClick={() => setFiltro(f.valore)} aria-pressed={filtro === f.valore}
                className={`h-[34px] px-3 rounded-full border text-xs font-bold transition ${
                  filtro === f.valore ? 'bg-white text-black border-white' : 'border-[#333] text-gray-400 hover:text-white'}`}>
                {f.etichetta}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setEventoAperto(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white text-black text-[13px] font-extrabold hover:brightness-95">
            <Flag size={16} aria-hidden="true" />Nuova gara
          </button>
          {stretto && (
            <button type="button" onClick={() => setLibreriaAperta(v => !v)} aria-expanded={libreriaAperta}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-brand text-black text-[13px] font-extrabold hover:brightness-110">
              <GripVertical size={16} aria-hidden="true" />Libreria
            </button>
          )}
        </div>
      </header>

      {preso && (
        <div role="status" className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-brand/10 border border-brand/40">
          <span className="text-sm font-bold text-white min-w-0 truncate">
            {preso.tipo === 'libreria' ? 'Tocca un giorno per assegnare' : 'Tocca il giorno dove spostare'} «{preso.nome}»
          </span>
          <button type="button" onClick={() => setPreso(null)}
            className="h-9 px-3.5 rounded-xl bg-[#2a2a2a] text-sm font-bold text-gray-200 shrink-0">Annulla</button>
        </div>
      )}

      <div className="flex gap-5 items-start">
        {/* 🔴 La griglia scorre DENTRO il suo riquadro, non con la pagina: è
            l'unico modo perché la riga dei giorni resti in cima (sticky) anche
            con trenta atleti — un contenitore `overflow-x-auto` diventa il
            riferimento dello sticky, e con la pagina che scorre i giorni se ne
            andavano (segnalato dal committente il 13/10/2026). */}
        <div className="flex-1 min-w-0 overflow-auto max-h-[calc(100vh-150px)] rounded-3xl bg-[#141414] border border-[#2a2a2a]">
          <div className="min-w-[900px] grid grid-cols-[190px_repeat(7,minmax(0,1fr))] max-lg:min-w-[760px] max-lg:grid-cols-[140px_repeat(7,minmax(0,1fr))]">
            <div className="sticky top-0 left-0 z-30 bg-[#141414] px-4 py-3.5 border-b border-[#262626] text-xs font-bold text-gray-400 flex items-end">
              {righe.length} {righe.length === 1 ? 'atleta' : 'atleti'}
            </div>
            {giorni.map(g => (
              <div key={chiave(g)}
                className={`sticky top-0 z-20 bg-[#141414] px-2.5 py-3 border-b border-[#262626] border-l border-[#1f1f1f] flex flex-col gap-0.5 ${isToday(g) ? 'shadow-[inset_0_0_0_999px_rgba(241,197,23,.06)]' : ''}`}>
                <span className={`text-xs font-bold uppercase tracking-[.06em] ${isToday(g) ? 'text-brand' : 'text-gray-400'}`}>
                  {format(g, 'EEE', { locale: it })}
                </span>
                <span className={`text-[22px] font-black tracking-[-.02em] ${isToday(g) ? 'text-brand' : 'text-white'}`}>{format(g, 'd')}</span>
              </div>
            ))}

            {caricamento ? (
              <div className="col-span-8 h-80 animate-pulse" />
            ) : righe.map(r => (
              <div key={r.id} className="contents">
                <div className={`sticky left-0 z-10 bg-[#141414] border-b border-[#222] flex items-center group/riga ${r.inPausa ? 'opacity-50' : ''}`}>
                  <button type="button" onClick={() => navigate(`/athletes/${r.id}`)}
                    className="flex-1 min-w-0 pl-4 py-2.5 flex items-center gap-2.5 text-left group">
                    <Volto foto={r.foto} nome={r.nome} />
                    <span className="min-w-0 flex flex-col">
                      <span className="text-[13px] font-bold text-white truncate group-hover:text-brand transition">{r.nome}</span>
                      {/* Sotto il nome, non accanto: nella colonna stretta la pillola lasciava
                          a «Marco» 17px, e si leggeva «M…» (prova della Home sul PC, 21/12/2026). */}
                      {eEsempio(r.id) && <span className="mt-1 self-start"><PillolaEsempio /></span>}
                      {r.inPausa && <span className="text-[11px] text-gray-400">in pausa</span>}
                    </span>
                  </button>
                  <button type="button" onClick={() => setCopiaDi(r)} aria-label={`Copia la settimana di ${r.nome}`}
                    disabled={copiando}
                    title="Copia la settimana"
                    className="mr-2 w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/[.06]
                               opacity-0 group-hover/riga:opacity-100 focus:opacity-100 transition disabled:cursor-wait disabled:opacity-30">
                    <Copy size={15} aria-hidden="true" />
                  </button>
                </div>
                {r.celle.map((c, i) => {
                  const k = `${r.id}|${c.data}`
                  return (
                    <div key={c.data}
                      onDragOver={(e) => { e.preventDefault(); if (sopra !== k) setSopra(k) }}
                      onDragLeave={() => setSopra(s => (s === k ? null : s))}
                      onDrop={(e) => rilascia(e, r.id, c.data)}
                      onClick={() => { if (preso) mettiPreso(r.id, c.data) }}
                      onDoubleClick={() => navigate(`/create?date=${c.data}&athlete_id=${r.id}`)}
                      title="Doppio clic per creare un workout per questo atleta e questo giorno"
                      className={`min-h-[76px] p-1.5 border-b border-[#222] border-l border-[#1f1f1f] flex flex-col gap-1.5 transition-colors
                        ${isToday(giorni[i]) ? 'bg-brand/[.03]' : ''}
                        ${preso ? 'cursor-pointer hover:bg-brand/[.06]' : ''}
                        ${sopra === k ? '!bg-brand/[.10] outline outline-[1.5px] outline-dashed outline-brand -outline-offset-4 rounded-xl' : ''}`}>
                      {c.chips.map(chip => (
                        <Chip key={chip.id} chip={chip} onTrascina={iniziaDaChip}
                          onPrendi={prendiSessione} preso={preso?.tipo === 'sessione' && preso.id === chip.id}
                          onApri={() => (preso ? mettiPreso(r.id, c.data) : navigate(percorsoSeduta(chip.workoutId, { atletaId: chip.atletaId, awId: chip.id })))} />
                      ))}
                    </div>
                  )
                })}
              </div>
            ))}

            {!caricamento && righe.length > 0 && (<>
              <div className="sticky left-0 z-10 bg-[#141414] px-4 py-3 text-xs font-bold text-gray-400">Sessioni</div>
              {carico.map((g, i) => (
                <div key={i} className="px-2.5 py-3 border-l border-[#1f1f1f] flex flex-col gap-1.5">
                  <div aria-hidden="true" className="h-1.5 rounded-full bg-[#262626] overflow-hidden">
                    <div className="h-1.5 rounded-full bg-green-500" style={{ width: g.sessioni ? `${(g.fatte / g.sessioni) * 100}%` : 0 }} />
                  </div>
                  <span className="text-[11px] text-gray-400">{g.sessioni ? `${g.fatte} di ${g.sessioni} fatte` : '—'}</span>
                </div>
              ))}
            </>)}
          </div>
        </div>

        {/* Stretta, la libreria è un pannello fisso: va su document.body, perché
            il figlio di `.cascata` che la contiene ha un transform (l'entrata)
            e un `fixed` lì dentro si misurerebbe su di lui, non sullo schermo. */}
        {libreriaVisibile && (x => stretto ? createPortal(x, document.body) : x)(
        <aside aria-label="Libreria dei workout"
          className={stretto
            ? 'pannello-destra fixed z-[120] flex flex-col gap-3'
            : 'w-[260px] shrink-0 sticky top-6 flex flex-col gap-3'}>
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-extrabold text-white">Libreria</h2>
            <span className="flex-1 text-xs text-gray-400">{tocco ? 'tocca, poi tocca un giorno' : 'trascina su un giorno'}</span>
            {stretto && (
              <button type="button" aria-label="Chiudi" onClick={() => setLibreriaAperta(false)}
                className="w-9 h-9 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white shrink-0">
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <label className="h-10 px-3 rounded-xl bg-[#111] border border-[#2a2a2a] flex items-center gap-2">
            <Search size={15} className="text-gray-400" aria-hidden="true" />
            <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca un workout"
              aria-label="Cerca un workout nella libreria"
              className="flex-1 min-w-0 bg-transparent outline-none text-sm text-white placeholder:text-gray-500" />
          </label>
          <div className="flex flex-col gap-1.5 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
            {libreriaFiltrata.map(w => {
              const { nome, codice } = separaCodice(w.title || '')
              const cat = categoriaDi(w.sections)
              return (
                <div key={w.id} draggable onDragStart={(e) => iniziaDaLibreria(e, w)}
                  onClick={tocco ? () => prendiDaLibreria(w) : undefined}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#181818] border cursor-grab active:cursor-grabbing hover:border-[#383838]
                    ${preso?.tipo === 'libreria' && preso.id === w.id ? 'border-brand' : 'border-[#262626]'}`}>
                  <GripVertical size={14} className="text-gray-500 shrink-0" aria-hidden="true" />
                  <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${corsia(cat).dot}`} />
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="text-[13px] font-bold text-white truncate">{nome || 'Allenamento'}</span>
                    <span className="text-xs text-gray-400 truncate">{codice || corsia(cat).etichetta}</span>
                  </span>
                </div>
              )
            })}
            {libreriaFiltrata.length === 0 && (
              <p className="px-1 py-4 text-sm text-gray-400 flex items-center gap-2"><CalendarDays size={15} aria-hidden="true" />Nessun workout</p>
            )}
          </div>
          <p className="px-1 text-xs text-gray-500 leading-relaxed">
            {tocco
              ? 'Tocca un workout, poi tocca una cella per assegnarlo. Tieni premuta una sessione per cambiarle giorno.'
              : 'Trascina un workout su una cella per assegnarlo. Trascina una sessione per cambiarle giorno. Doppio clic su una cella per crearne uno nuovo.'}
          </p>
        </aside>
        )}
      </div>

      {avviso && (
        <div role="status"
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[150] px-5 py-3 rounded-2xl border text-sm font-bold shadow-2xl
            ${avviso.errore ? 'bg-red-950 border-red-500/50 text-red-200' : 'bg-[#1e1e1e] border-[#383838] text-white'}`}>
          {avviso.testo}
        </div>
      )}

      {copiaDi && createPortal(
        <FoglioCopia atleta={copiaDi} quante={sedute(copiaDi.id).length}
          altri={eEsempio(copiaDi.id) ? [] : righe.filter(x => x.id !== copiaDi.id)}
          etichettaSettimana={`${format(giorni[0], 'd MMM', { locale: it })} – ${format(giorni[6], 'd MMM', { locale: it })}`}
          etichettaDopo={`${format(addWeeks(giorni[0], 1), 'd MMM', { locale: it })} – ${format(addWeeks(giorni[6], 1), 'd MMM', { locale: it })}`}
          onCopia={(dest) => copia(copiaDi, dest)} onClose={() => setCopiaDi(null)} />,
        document.body,
      )}

      {eventoAperto && createPortal(
        <NuovoEvento athleteId={user.id} dataIniziale={chiave(new Date())}
          onClose={() => setEventoAperto(false)}
          onSaved={() => { setEventoAperto(false); carica() }} />,
        document.body,
      )}
    </div>
  )
}
