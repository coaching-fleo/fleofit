import { useEffect, useRef, useState } from 'react'
import { addDays, differenceInCalendarDays, endOfMonth, format, getDay, isSameDay, startOfMonth, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import {
  Home as IconaHome, Calendar as IconaCalendario, CalendarDays, CalendarPlus, Users, Library, Bell, Search, Megaphone, Settings,
  ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Wand2, Plus, Repeat2, Check, X, Undo2, Mic, Pencil, Dumbbell, Copy,
  BookmarkPlus, Trash2, Save, ArrowRight, BicepsFlexed, MessageCircle, MessageSquareText, UserPlus, Layers, Ellipsis, Sparkles,
  Archive, ChartColumn, LayoutTemplate, Circle, CircleCheck,
} from 'lucide-react'
import './LandingApp.css'
import logo from '../assets/marchio/pushfit-logo.webp'
import { NOME_APP } from '../lib/marchio'
import { BLOCK_HINT } from '../lib/blockHints'

/* ─────────────────────────────────────────────────────────────────────────
   L'app FINTA dentro il telefono della landing: si tocca come quella vera,
   ma non parla con nessuno. Niente Supabase, niente rete: stato in memoria,
   dati di esempio inventati, e tutto torna com'era ricaricando la pagina.
   Disegnata in pixel a 402×874 (un iPhone) e poi scalata sullo schermo.
   Riallineata alle schermate vere il 23/12/2026 (docs/memoria/landing.md).
   ───────────────────────────────────────────────────────────────────────── */

const LARGO = 402

const CAT = {
  hyrox: { nome: 'Hyrox', colore: '#f1c517' },
  corsa: { nome: 'Running', colore: '#0094C6' },
  gym: { nome: 'Gym', colore: '#14B8A6' },
}

// 🔴 Telefono e portatile raccontano la STESSA squadra: il portatile sono schermate vere della demo
// (src/assets/landing/pc-*.webp), prese il 22 dicembre 2026. Quindi qui «oggi» è quel giorno, e chi
// fa cosa esce dalla stessa regola di tools/video-promo/lib.mjs. Schermate nuove = data nuova qui.
const OGGI = new Date(2026, 11, 22)
const GIORNO_OGGI = (getDay(OGGI) + 6) % 7

// [titolo, categoria, etichetta, dettagli]
const WORKOUT = {
  medio: ['Ibrido medio · soglia', 'hyrox', 'EMOM', '2 blocchi · 36′'],
  forte: ['Ibrido forte · EMOM 40', 'hyrox', 'EMOM', '2 blocchi · 46′'],
  lungo: ['Ibrido lungo · endurance', 'hyrox', 'EMOM', '2 blocchi · 56′'],
  leggero: ['Ibrido leggero · richiamo', 'hyrox', 'EMOM', '2 blocchi · 26′'],
  completo: ['Ibrido completo · simulazione gara', 'hyrox', 'For Time', '3 blocchi · 63′'],
  ripetute: ['Ripetute 6 × 800 m', 'corsa', 'Ripetute', '3 fasi · 49′'],
  fondo: ['Fondo lento 12 km', 'corsa', 'Fondo', '1 fase · 66′'],
  gym: ['Forza · gambe e spinta', 'gym', 'Forza', '3 esercizi · 45′'],
}
const GIRO = ['medio', 'ripetute', 'gym', 'forte', 'fondo', 'gym', 'completo']
// Le sedute di lunedì 21 con un commento: sono quelle del Report sul portatile.
const LUNEDI = {
  marco: [['leggero', 4, 'Tutto liscio']],
  luca: [['forte', 8, 'Gambe a pezzi dopo il viaggio di ieri'], ['completo', 8, 'Sled pesantissimo']],
  giulia: [['medio', 8, 'Più dura di quanto sembrava']],
  andrea: [['medio', 7]],
  sara: [['forte', 8], ['ripetute', 7]],
  elena: [['lungo', 8, 'Wall balls in 0:50! Burpees broad jump ridotti a 8 per il fiato']],
}

// Atleti di esempio: nessuno esiste davvero. L'ordine conta (decide il giro delle sedute).
// [id, nome, dati, fatti negli ultimi 30 giorni, carico delle ultime 4 settimane, come sta]
const ATLETI = [
  ['marco', 'Marco Rossi', '35 anni · 181 cm · 82 kg', [14, 15], [260, 270, 300, 290], 'Molto bene'],
  ['luca', 'Luca Bianchi', '33 anni · 180 cm · 77 kg', [13, 14], [280, 300, 290, 345], 'Così così'],
  ['giulia', 'Giulia Neri', '31 anni · 178 cm · 74 kg', [14, 14], [330, 350, 340, 365], 'Bene'],
  ['andrea', 'Andrea Conti', '28 anni · 183 cm · 85 kg', [12, 14], [270, 290, 310, 300], 'Bene'],
  ['sara', 'Sara Villa', '29 anni · 168 cm · 61 kg', [12, 13], [310, 345, 380, 410], 'Bene'],
  ['paolo', 'Paolo Ferri', '41 anni · 176 cm · 78 kg', [9, 10], [180, 210, 230, 250], 'Bene'],
  ['chiara', 'Chiara Fabbri', '30 anni · 170 cm · 60 kg', [4, 4], [240, 220, 210, 120], 'In pausa', true],
  ['elena', 'Elena Moretti', '33 anni · 165 cm · 57 kg', [13, 15], [240, 260, 255, 270], 'Molto bene'],
  ['davide', 'Davide Ricci', '30 anni · 176 cm · 77 kg', [10, 12], [220, 205, 230, 245], 'Bene'],
  ['sofia', 'Sofia Greco', '26 anni · 167 cm · 58 kg', [6, 6], [120, 150, 170, 190], 'Molto bene'],
  ['alessio', 'Alessio Galli', '34 anni · 179 cm · 76 kg', [11, 12], [250, 260, 240, 230], 'Bene'],
  ['beatrice', 'Beatrice Santoro', '27 anni · 169 cm · 59 kg', [12, 12], [230, 250, 245, 260], 'Molto bene'],
  ['carlo', 'Carlo Vitale', '38 anni · 182 cm · 84 kg', [10, 11], [260, 240, 270, 280], 'Bene'],
  ['denise', 'Denise Bellini', '32 anni · 172 cm · 64 kg', [11, 13], [240, 270, 265, 285], 'Bene'],
  ['emanuele', 'Emanuele Costa', '36 anni · 177 cm · 79 kg', [9, 10], [210, 220, 240, 235], 'Bene'],
  ['federica', 'Federica Mancini', '25 anni · 166 cm · 56 kg', [12, 13], [250, 240, 260, 275], 'Bene'],
  ['gabriele', 'Gabriele Martini', '40 anni · 180 cm · 83 kg', [10, 12], [230, 250, 220, 240], 'Così così'],
  ['ilaria', 'Ilaria Bianco', '29 anni · 171 cm · 62 kg', [11, 11], [220, 235, 250, 255], 'Bene'],
  ['jacopo', 'Jacopo Barbieri', '31 anni · 184 cm · 80 kg', [13, 14], [280, 270, 290, 310], 'Molto bene'],
  ['laura', 'Laura Serra', '37 anni · 164 cm · 55 kg', [10, 11], [200, 215, 210, 225], 'Bene'],
  ['matteo', 'Matteo Gentile', '28 anni · 185 cm · 86 kg', [12, 14], [290, 300, 310, 320], 'Bene'],
  ['noemi', 'Noemi Marino', '30 anni · 170 cm · 61 kg', [11, 12], [230, 245, 240, 260], 'Bene'],
].map(([id, nome, dati, fatti, carico, come, pausa], posto) => ({ id, nome, dati, fatti, carico, come, pausa, posto }))

const resto = (n, m) => ((n % m) + m) % m
const seduta = (w, fatto, rpe, nota) => ({ titolo: WORKOUT[w][0], cat: WORKOUT[w][1], tipo: WORKOUT[w][2], dettagli: WORKOUT[w][3], fatto, rpe, nota })
// Le sedute di un atleta a `scarto` giorni da oggi.
const seduteDi = (a, scarto) => {
  if (a.pausa) return []
  if (scarto === -1 && LUNEDI[a.id]) return LUNEDI[a.id].map(([w, rpe, nota]) => seduta(w, true, rpe, nota))
  const n = a.posto + scarto
  if (resto(n, 3) === 2) return []
  const fatto = scarto < 0 || (scarto === 0 && a.posto % 3 === 0)
  return [seduta(a.id === 'sara' && scarto === 0 ? 'medio' : GIRO[resto(n, 7)], fatto, fatto ? 6 + resto(n, 3) : undefined)]
}
const settimanaDi = (a) => Array.from({ length: 7 }, (_, i) => seduteDi(a, i - GIORNO_OGGI))
const DI_OGGI = ATLETI.flatMap((a) => seduteDi(a, 0).map((oggi) => ({ ...a, oggi })))
  .sort((a, b) => a.nome.localeCompare(b.nome))
const RUBRICA = [...ATLETI].sort((a, b) => a.nome.localeCompare(b.nome))

const iniziali = (n) => n.split(' ').map((p) => p[0]).join('')
const coloreRpe = (r) => (r <= 3 ? '#22c55e' : r <= 6 ? '#f1c517' : r <= 8 ? '#f97316' : '#ef4444')
const maiuscola = (s) => s[0].toUpperCase() + s.slice(1)

// I nove blocchi Hyrox, con le didascalie dell'app vera.
const TIPI = Object.keys(BLOCK_HINT)
const SIGLA = { WarmUp: 'WU', 'Cash In': 'CI', 'ON/OFF': 'OO', EMOM: 'EM', AMRAP: 'AM', 'For Time': 'FT', Interval: 'IN', Rest: 'RE', 'Cash Out': 'CO' }
const RPE_TIPO = { WarmUp: 8, 'Cash In': 8.5, 'ON/OFF': 8, EMOM: 8, AMRAP: 8, 'For Time': 9, Interval: 8, Rest: 1, 'Cash Out': 8 }
const SENZA_ESERCIZI = ['WarmUp', 'Rest']
const ESERCIZI_NUOVI = [['SkiErg', '250m'], ['Wall Balls', '20 reps 9kg'], ['Burpees Broad Jump', '10 reps']]

// I riquadri dei numeri di un blocco aperto. Il For Time è solo a time cap.
const parametri = (b) => ({
  'ON/OFF': [['On', '0:40'], ['Off', '0:20'], ['Round', b.min]],
  EMOM: [['Ogni', '1:00'], ['Round', b.min]],
  'For Time': [['Time cap', `${b.min}:00`]],
  Interval: [['Round', 3], ['Durata', `${b.min}:00`]],
  'Cash In': [['Round', 1]],
  'Cash Out': [['Round', 1]],
})[b.tipo] ?? [['Durata', `${b.min}:00`]]

let prossimoId = 100
const blocco = (tipo, min, esercizi) => ({ id: prossimoId++, tipo, min, esercizi })

// Lo stesso workout aperto sul portatile (pc-builder.webp).
const NOME_WORKOUT = WORKOUT.completo[0]
const INIZIO = () => [
  blocco('WarmUp', 8, []),
  blocco('Cash In', 10, [['SkiErg', '1000m'], ['Sled Push', '50m 125kg']]),
  blocco('For Time', 45, [['Wall Balls', '25 reps 9kg'], ['Farmers Carry', '100m 24kg'], ['Rowing', '500m']]),
]
const RICHIESTA_IA = 'Porta il For Time a 40 minuti e aggiungi un EMOM da 12: 15 wall balls, 12 cal row, 10 burpees'
const PROPOSTA_IA = (blocchi) => [
  ...blocchi.map((b) => (b.tipo === 'For Time' ? { ...b, min: 40 } : b)),
  blocco('EMOM', 12, [['Wall Balls', '15 reps 9kg'], ['Rowing', '12 cal'], ['Burpees', '10 reps']]),
]

const sottotitolo = (b) => [
  BLOCK_HINT[b.tipo],
  b.esercizi.length ? `${b.esercizi.length} ${b.esercizi.length === 1 ? 'esercizio' : 'esercizi'}` : null,
  b.tipo === 'EMOM' ? `Ogni 1:00 x ${b.min} rounds` : null,
].filter(Boolean).join(' · ')
const virgola = (n) => n.toFixed(1).replace('.', ',').replace(',0', '')

// Le scene che lo scroll della landing chiede al telefono.
const VUOTO = { atleta: null, foglio: null, aperto: null, sett: null }
const SCENE = {
  home: { ...VUOTO, tab: 'home' },
  builder: { ...VUOTO, tab: 'workout' },
  settimana: { ...VUOTO, tab: 'libreria', sett: 'adatta' },
  ia: { ...VUOTO, tab: 'workout', foglio: 'ia' },
  atleta: { ...VUOTO, tab: 'atleti', atleta: 'luca' },
  calendario: { ...VUOTO, tab: 'calendario' },
}
// Dove pulsa il cerchio «tocca qui» in ogni scena, finché la persona non tocca.
const QUI = { home: 'riga-fatti', builder: 'blocco-For Time', settimana: 'adatta-seduta', ia: 'ia-applica', atleta: 'indietro', calendario: 'giorno-dopo' }

export default function AppFinta({ scena = 'home', suggerisci = false }) {
  const scala = useRef(null)
  const app = useRef(null)

  // Lo schermo del telefono cambia misura con la finestra: l'app resta a 402 px e si scala.
  useEffect(() => {
    const fuori = scala.current, dentro = app.current
    if (!fuori || !dentro || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { dentro.style.transform = `scale(${fuori.clientWidth / LARGO})` })
    ro.observe(fuori)
    return () => ro.disconnect()
  }, [])

  const [blocchi, setBlocchi] = useState(INIZIO)
  const [prima, setPrima] = useState(null) // per «Annulla» dopo l'IA
  const [intensita, setIntensita] = useState(9)
  const [stato, setStato] = useState(() => ({ ...SCENE[scena], aperto: null }))
  const [scenaVista, setScenaVista] = useState(scena)
  const [avviso, setAvviso] = useState(null)
  const [assegnati, setAssegnati] = useState([])

  // Lo scroll ha cambiato capitolo: il telefono va alla scena giusta (lo stato dei blocchi resta).
  const [toccato, setToccato] = useState(false)
  if (scena !== scenaVista) {
    setScenaVista(scena)
    setToccato(false)
    const s = SCENE[scena]
    const aperto = s.aperto ? blocchi.find((b) => b.tipo === s.aperto)?.id ?? blocchi[blocchi.length - 1]?.id : null
    setStato({ ...s, aperto })
  }

  useEffect(() => {
    if (!avviso) return
    const t = setTimeout(() => setAvviso(null), avviso.annulla ? 5000 : 2800)
    return () => clearTimeout(t)
  }, [avviso])

  const vai = (cambi) => setStato((s) => ({ ...s, ...cambi }))
  const chiudiFoglio = () => vai({ foglio: null })
  const apriAtleta = (id) => vai({ tab: 'atleti', atleta: id, foglio: null })
  const soloNellApp = () => setAvviso({ testo: 'Questa parte la trovi nell\'app' })

  const cambiaTipo = (tipo) => {
    setBlocchi((bs) => bs.map((b) => (b.id === stato.aperto ? { ...b, tipo } : b)))
    chiudiFoglio()
  }
  const aggiungi = (tipo) => {
    const nuovo = blocco(tipo, tipo === 'Rest' ? 2 : 8, SENZA_ESERCIZI.includes(tipo) ? [] : ESERCIZI_NUOVI.slice(0, 2))
    setBlocchi((bs) => [...bs, nuovo])
    vai({ foglio: null, aperto: nuovo.id })
  }
  const azioni = {
    duplica: (id) => setBlocchi((bs) => bs.flatMap((b) => (b.id === id ? [b, { ...b, id: prossimoId++ }] : [b]))),
    salva: () => setAvviso({ testo: 'Blocco salvato nei modelli' }),
    sposta: (i, verso) => setBlocchi((bs) => { const c = [...bs]; [c[i], c[i + verso]] = [c[i + verso], c[i]]; return c }),
    togli: (id) => setBlocchi((bs) => bs.filter((b) => b.id !== id)),
    esercizio: (id) => setBlocchi((bs) => bs.map((b) => (b.id === id ? { ...b, esercizi: [...b.esercizi, ESERCIZI_NUOVI[b.esercizi.length % 3]] } : b))),
  }
  const applicaIA = () => {
    setPrima(blocchi)
    setBlocchi(PROPOSTA_IA(blocchi))
    vai({ foglio: null, aperto: null })
    setAvviso({ testo: 'Blocchi modificati con l\'IA', annulla: true })
  }
  const annullaIA = () => { if (prima) setBlocchi(prima); setPrima(null); setAvviso(null) }
  const assegna = (ids) => {
    setAssegnati(ids)
    chiudiFoglio()
    const nomi = ATLETI.filter((a) => ids.includes(a.id)).map((a) => a.nome.split(' ')[0])
    const elenco = nomi.length > 3
      ? `${nomi.slice(0, 2).join(', ')} e altri ${nomi.length - 2}`
      : nomi.length > 1 ? `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}` : nomi[0]
    setAvviso({ testo: `Assegnato per domani a ${elenco}` })
  }

  const assegnaSettimana = (nome) => {
    vai({ ...VUOTO, tab: 'libreria', sett: 'vedi' })
    setAvviso({ testo: `Assegnata a ${nome}` })
  }

  const atleta = ATLETI.find((a) => a.id === stato.atleta)
  const qui = (id) => (suggerisci && !toccato && QUI[scena] === id ? ' lm-qui' : '')
  const lista = stato.foglio === 'dafare' || stato.foglio === 'fatti' ? stato.foglio : null

  return (
    <div className="lm-scala" ref={scala}>
      <div className="lm-app" ref={app} onPointerDown={() => setToccato(true)}>
        <BarraStato />
        <div className={`lm-corpo ${stato.tab === 'home' || atleta ? 'lm-alone' : ''}`} key={`${stato.tab}-${stato.atleta ?? ''}-${stato.sett ? 'sett' : ''}`}>
          {stato.tab === 'home' && <Home qui={qui} vai={vai} soloNellApp={soloNellApp} />}
          {stato.tab === 'workout' && (
            <Builder qui={qui} blocchi={blocchi} aperto={stato.aperto} intensita={intensita} setIntensita={setIntensita}
              apri={(id) => vai({ aperto: stato.aperto === id ? null : id })} indietro={() => vai({ ...VUOTO, tab: 'home' })}
              foglio={(f) => vai({ foglio: f })} azioni={azioni} />
          )}
          {stato.tab === 'calendario' && <Calendario qui={qui} assegnati={assegnati} crea={() => vai({ ...VUOTO, tab: 'workout' })} />}
          {stato.tab === 'libreria' && (stato.sett
            ? <SettimanaTipo qui={qui} passo={stato.sett} vai={(sett) => vai({ sett })} assegna={assegnaSettimana} />
            : <Libreria tocca={soloNellApp} modelli={() => vai({ sett: 'vedi' })} />)}
          {stato.tab === 'atleti' && (atleta
            ? <Atleta qui={qui} a={atleta} indietro={() => vai({ atleta: null })} />
            : <Atleti apri={apriAtleta} invita={() => setAvviso({ testo: 'Link d\'invito pronto da mandare' })} soloNellApp={soloNellApp} />)}
        </div>

        {atleta && stato.tab === 'atleti' && (
          <div className="lm-barra-azioni">
            <button className="lm-cta" onClick={() => vai({ ...VUOTO, tab: 'workout' })}><Dumbbell size={18} /> Assegna</button>
            <button className="lm-quadro-ia" aria-label="Chiedi all'IA" onClick={() => vai({ ...VUOTO, tab: 'workout', foglio: 'ia' })}><Sparkles size={20} /></button>
          </div>
        )}

        <nav className="lm-tab" aria-label="Sezioni dell'app di prova">
          {[['home', 'Home', IconaHome], ['calendario', 'Calendario', IconaCalendario], ['workout'], ['atleti', 'Atleti', Users], ['libreria', 'Libreria', Library]].map(([id, nome, Icona]) => (
            Icona ? (
              <button key={id} className={stato.tab === id ? 'attivo' : ''} onClick={() => vai({ ...VUOTO, tab: id })}>
                <Icona size={21} />{nome}
              </button>
            ) : (
              <button key={id} className="lm-crea" aria-label="Crea workout" onClick={() => vai({ ...VUOTO, tab: id })}><Plus size={26} strokeWidth={2.6} /></button>
            )
          ))}
        </nav>

        <Modale aperto={stato.foglio === 'tipo'} chiudi={chiudiFoglio} titolo="Cambia tipo di blocco">
          <GrigliaTipi qui={qui} attuale={blocchi.find((b) => b.id === stato.aperto)?.tipo} scegli={cambiaTipo} />
          <p className="lm-modale-nota">Esercizi e note restano, e i numeri del blocco dove il tipo nuovo li usa.</p>
        </Modale>
        <Modale aperto={stato.foglio === 'aggiungi'} chiudi={chiudiFoglio} titolo="Aggiungi Blocco">
          <GrigliaTipi scegli={aggiungi} />
        </Modale>
        <Foglio aperto={!!lista} chiudi={chiudiFoglio} titolo={lista === 'dafare' ? 'Da fare' : 'Fatti'}>
          {DI_OGGI.filter((a) => a.oggi.fatto === (lista === 'fatti')).map((a) => (
            <button key={a.id} className="lm-persona" onClick={() => apriAtleta(a.id)}>
              <span className="lm-avatar">{iniziali(a.nome)}</span>
              <span className="lm-riga-t"><b>{a.nome}</b><small><i style={{ color: CAT[a.oggi.cat].colore }}>{CAT[a.oggi.cat].nome}</i> · {a.oggi.titolo}</small></span>
              {a.oggi.fatto && <span className="lm-rpe" style={{ '--c': coloreRpe(a.oggi.rpe) }}>RPE {a.oggi.rpe}</span>}
              <ChevronRight size={16} className="lm-freccia" />
            </button>
          ))}
        </Foglio>
        <FoglioIA qui={qui} aperto={stato.foglio === 'ia'} chiudi={chiudiFoglio} applica={applicaIA} />
        <FoglioAssegna aperto={stato.foglio === 'assegna'} chiudi={chiudiFoglio} assegna={assegna} />

        <div className={`lm-avviso ${avviso ? 'dentro' : ''}`} role="status">
          {avviso && <><Check size={16} />{avviso.testo}{avviso.annulla && <button onClick={annullaIA}><Undo2 size={14} /> Annulla</button>}</>}
        </div>
      </div>
    </div>
  )
}

function BarraStato() {
  const [ora, setOra] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setOra(new Date()), 15000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="lm-stato" aria-hidden="true">
      <span>{format(ora, 'H:mm')}</span>
      <span className="lm-stato-icone"><i /><i /><i /><i /><b /></span>
    </div>
  )
}

// La card «Questa settimana», uguale in Home e nella scheda dell'atleta: il giorno
// scelto è la tessera gialla, i trattini dicono quante sedute ci sono.
function Settimana({ giorno, scegli, quanti, children }) {
  const lunedi = startOfWeek(OGGI, { weekStartsOn: 1 })
  return (
    <section className="lm-card lm-sett">
      <div className="lm-et">Questa settimana</div>
      <div className="lm-sett-t">
        <b>{maiuscola(format(lunedi, 'MMMM yyyy', { locale: it }))}</b>
        <span>{format(lunedi, 'd MMM', { locale: it })} – {format(addDays(lunedi, 6), 'd MMM', { locale: it })}</span>
      </div>
      <div className="lm-giorni">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(lunedi, i)
          return (
            <button key={i} className={`${i === giorno ? 'scelto' : ''} ${quanti[i] ? '' : 'vuoto'}`} onClick={() => scegli(i)}>
              <span>{format(d, 'EEE', { locale: it })}</span><b>{format(d, 'd')}</b>
              <em>{Array.from({ length: Math.min(3, quanti[i]) }, (_, k) => <i key={k} />)}</em>
            </button>
          )
        })}
      </div>
      {children(addDays(lunedi, giorno))}
    </section>
  )
}

/* ─────────────── Home del coach ─────────────── */

function Home({ vai, qui, soloNellApp }) {
  const [giorno, setGiorno] = useState(GIORNO_OGGI)
  const fatti = DI_OGGI.filter((a) => a.oggi.fatto).length
  const gruppi = Object.entries(CAT).map(([id, c]) => ({ ...c, id, n: DI_OGGI.filter((a) => a.oggi.cat === id).length }))
  return (
    <>
      <header className="lm-testa lm-testa-home">
        <div className="lm-testa-t"><img className="lm-logo" src={logo} alt={NOME_APP} /><span className="lm-coach">Coach</span></div>
        {[['Messaggio a tutti', Megaphone], ['Notifiche', Bell], ['Impostazioni', Settings]].map(([nome, Icona]) => (
          <button key={nome} className="lm-tondo" aria-label={nome} onClick={soloNellApp}><Icona size={19} /></button>
        ))}
      </header>
      <button className="lm-cerca" onClick={() => vai({ ...VUOTO, tab: 'atleti' })}><Search size={18} /> <span>Cerca atleti, workout, note…</span> <Mic size={18} /></button>

      <Settimana giorno={giorno} scegli={setGiorno} quanti={Array.from({ length: 7 }, (_, i) => ATLETI.flatMap((a) => seduteDi(a, i - GIORNO_OGGI)).length)}>
        {(d) => (
          <button className="lm-tutto" onClick={() => vai({ ...VUOTO, tab: 'calendario' })}>
            <b>Visualizza tutto</b><span>{format(d, 'EEEE d', { locale: it })}</span><ChevronRight size={18} />
          </button>
        )}
      </Settimana>

      <section className="lm-card lm-oggi-card">
        <div className="lm-oggi-su"><span className="lm-oggi-pill"><CalendarDays size={16} /> Oggi</span><span>{DI_OGGI.length} in programma</span></div>
        <h4>{fatti} di {DI_OGGI.length} hanno già finito</h4>
        <p>{Math.round((fatti / DI_OGGI.length) * 100)}% fatto · tocca una riga per vedere chi</p>
        {[['Da fare', DI_OGGI.length - fatti, 'dafare'], ['In corso', 0, null], ['Fatti', fatti, 'fatti']].map(([nome, n, foglio], i) => (
          <button key={nome} className={`lm-conta-riga${qui(`riga-${foglio}`)}`} disabled={!foglio} onClick={() => vai({ foglio })}>
            <i>{i + 1}</i><b>{nome}</b><span className={n ? '' : 'zero'}>{n || '—'}</span><ChevronRight size={16} className="lm-freccia" />
          </button>
        ))}
        <div className="lm-mix">{gruppi.map((g) => <i key={g.id} style={{ flexGrow: g.n, background: g.colore }} />)}</div>
        <div className="lm-legenda">{gruppi.map((g) => <span key={g.id}><i style={{ background: g.colore }} />{g.nome} <b>{g.n}</b></span>)}</div>
      </section>

      <div className="lm-due">
        <button className="lm-card lm-numero" onClick={() => vai({ foglio: 'fatti' })}>
          <span>Feedback da leggere<em style={{ color: '#f1c517' }}><MessageCircle size={17} /></em></span><b>56</b><small>dall'ultima volta</small>
        </button>
        <button className="lm-card lm-numero" onClick={() => vai({ ...VUOTO, tab: 'calendario' })}>
          <span>Da programmare<em style={{ color: '#4fc3ee' }}><CalendarPlus size={17} /></em></span><b>21 <i>atleti</i></b><small>nei prossimi 3 giorni</small>
        </button>
      </div>
    </>
  )
}

/* ─────────────── Builder ─────────────── */

function Builder({ blocchi, aperto, intensita, setIntensita, apri, indietro, foglio, azioni, qui }) {
  const durata = blocchi.reduce((s, b) => s + b.min, 0)
  const carico = blocchi.reduce((s, b) => s + b.min * RPE_TIPO[b.tipo], 0)
  const rpe = durata ? carico / durata : 0
  const centrale = blocchi.reduce((m, b) => (!m || b.min > m.min ? b : m), null)
  const media = 303
  return (
    <>
      <header className="lm-testa">
        <button className="lm-tondo" onClick={indietro} aria-label="Indietro"><ChevronLeft size={20} /></button>
        <div className="lm-testa-t">
          <h3><span>{NOME_WORKOUT}</span> <Pencil size={14} /></h3>
          <span className="lm-codice">{centrale ? SIGLA[centrale.tipo] : '—'} {Math.round(durata / 5) * 5}′ @{Math.round(rpe)}</span>
        </div>
        <span className="lm-passi" aria-hidden="true"><i /><i /></span>
      </header>
      <div className="lm-pillole">
        <span className="lm-pillola oro"><Dumbbell size={15} /> Hyrox</span>
        <span className="lm-pillola"><CalendarDays size={15} /> Mer 16 dic</span>
      </div>

      <section className="lm-card lm-numeri">
        <div className="lm-numeri-g">
          <div><span>Durata</span><b key={durata}>{durata}<small>min</small></b></div>
          <div><span>Blocchi</span><b key={blocchi.length}>{blocchi.length}</b></div>
          <div><span>RPE atteso</span><b key={rpe} className="oro">{virgola(rpe)}</b></div>
          <div><span>Carico</span><b key={carico}>≈{Math.round(carico)}</b></div>
        </div>
        <p>{carico >= media ? 'Sopra' : 'Sotto'} la media delle tue sedute Hyrox (≈{media})</p>
        <div className="lm-striscia">{blocchi.map((b) => <i key={b.id} style={{ flexGrow: b.min, background: coloreBlocco(b.tipo) }} />)}</div>
      </section>

      <section className="lm-card lm-intensita">
        <div><span className="lm-et">Intensità dichiarata</span><b>{intensita}/10 <BicepsFlexed size={18} /></b></div>
        <div className="lm-tacche">
          {Array.from({ length: 10 }, (_, i) => (
            <button key={i} className={i < intensita ? 'su' : ''} aria-label={`Intensità ${i + 1} su 10`} onClick={() => setIntensita(i + 1)} />
          ))}
        </div>
      </section>

      <button className="lm-ia" onClick={() => foglio('ia')}>
        <span className="lm-ia-icona"><Wand2 size={21} /></span>
        <span className="lm-riga-t"><b>Genera con IA</b><small>Chiedi una modifica ai blocchi che hai</small></span>
        <ChevronRight size={18} />
      </button>

      <ul className="lm-blocchi">
        {blocchi.map((b, i) => {
          const su = b.id === aperto
          return (
            <li key={b.id} className={`lm-blocco ${su ? 'aperto' : ''}`} style={{ '--b': coloreBlocco(b.tipo) }}>
              <div className="lm-blocco-testa">
                <button className={`lm-blocco-nome${qui(`blocco-${b.tipo}`)}`} onClick={() => apri(b.id)} aria-expanded={su}>
                  <b key={b.tipo} className="lm-cambio">{b.tipo}</b><span>{b.min}:00</span>
                  <small>{sottotitolo(b)}</small>
                </button>
                <span className="lm-blocco-icone">
                  <button aria-label="Duplica il blocco" onClick={() => azioni.duplica(b.id)}><Copy size={16} /></button>
                  <button aria-label="Salva blocco" onClick={azioni.salva}><BookmarkPlus size={16} /></button>
                  <button aria-label="Sposta su" disabled={i === 0} onClick={() => azioni.sposta(i, -1)}><ChevronUp size={16} /></button>
                  <button aria-label="Sposta giù" disabled={i === blocchi.length - 1} onClick={() => azioni.sposta(i, 1)}><ChevronDown size={16} /></button>
                  <button aria-label="Elimina il blocco" onClick={() => azioni.togli(b.id)}><Trash2 size={16} /></button>
                </span>
              </div>
              {su && (
                <div className="lm-blocco-dentro">
                  <button className="lm-cambia" onClick={() => foglio('tipo')}>
                    <Repeat2 size={18} /><b>Cambia tipo di blocco</b><span>{b.tipo}</span>
                  </button>
                  <div className="lm-celle">{parametri(b).map(([n, v]) => <div key={n}><span>{n}</span><b>{v}</b></div>)}</div>
                  {b.esercizi.map(([n, d], k) => (
                    <div key={n + k} className="lm-esercizio">
                      <span className="lm-num">{k + 1}</span>
                      <span className="lm-riga-t"><b>{n}</b><small>{d}</small></span>
                      <span className="lm-int">{Math.round(RPE_TIPO[b.tipo])}/10</span>
                    </div>
                  ))}
                  {!SENZA_ESERCIZI.includes(b.tipo) && <button className="lm-piu-esercizio" onClick={() => azioni.esercizio(b.id)}><Plus size={16} /> Esercizio</button>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <button className="lm-aggiungi" onClick={() => foglio('aggiungi')}><Plus size={18} /> Aggiungi blocco</button>
      <div className="lm-salva">
        <button className="lm-quadro" aria-label="Salva allenamento nei modelli" onClick={azioni.salva}><BookmarkPlus size={20} /></button>
        <button className="lm-cta" disabled={!blocchi.length} onClick={() => foglio('assegna')}><Save size={18} /> Salva workout</button>
      </div>
    </>
  )
}

// Riscaldamento e pause in grigio, l'apertura più chiara, il lavoro in giallo.
const coloreBlocco = (tipo) => ({ WarmUp: '#4b4b4f', Rest: '#4b4b4f', 'Cash In': '#8a8a8f', 'Cash Out': '#8a8a8f' })[tipo] ?? '#f1c517'

function GrigliaTipi({ attuale, scegli, qui = () => '' }) {
  return (
    <div className="lm-tipi">
      {TIPI.map((t) => (
        <button key={t} className={(t === attuale ? 'attuale' : '') + qui(`tipo-${t}`)} onClick={() => scegli(t)}>{t}<small>{BLOCK_HINT[t]}</small></button>
      ))}
    </div>
  )
}

// Al centro, come i modali dell'app; `Foglio` sale invece dal basso.
function Modale({ aperto, chiudi, titolo, children }) {
  return (
    <>
      <div className={`lm-velo ${aperto ? 'dentro' : ''}`} onClick={chiudi} aria-hidden="true" />
      <div className={`lm-modale ${aperto ? 'dentro' : ''}`} role="dialog" aria-label={titolo} aria-hidden={!aperto} inert={!aperto}>
        <div className="lm-modale-t">{titolo}<button onClick={chiudi} aria-label="Chiudi"><X size={20} /></button></div>
        {children}
      </div>
    </>
  )
}

function Foglio({ aperto, chiudi, titolo, viola, children }) {
  return (
    <>
      <div className={`lm-velo ${aperto ? 'dentro' : ''}`} onClick={chiudi} aria-hidden="true" />
      <div className={`lm-foglio ${aperto ? 'dentro' : ''} ${viola ? 'viola' : ''}`} role="dialog" aria-label={titolo} aria-hidden={!aperto} inert={!aperto}>
        <button className="lm-maniglia" onClick={chiudi} aria-label="Chiudi"><i /></button>
        {!viola && <div className="lm-foglio-t">{titolo}</div>}
        {children}
      </div>
    </>
  )
}

function FoglioIA({ aperto, chiudi, applica, qui }) {
  const [n, setN] = useState(0)
  const [pensa, setPensa] = useState(false)
  const [eraAperto, setEraAperto] = useState(aperto)
  if (aperto !== eraAperto) { setEraAperto(aperto); if (aperto) { setN(0); setPensa(false) } }
  useEffect(() => {
    if (!aperto || n >= RICHIESTA_IA.length) return
    const t = setTimeout(() => setN((x) => x + 2), 22)
    return () => clearTimeout(t)
  }, [aperto, n])
  // Chi chiude il foglio mentre l'IA «pensa» non deve ritrovarsi i blocchi cambiati.
  const fine = useRef(applica)
  useEffect(() => { fine.current = applica })
  useEffect(() => {
    if (!aperto || !pensa) return
    const t = setTimeout(() => fine.current(), 1700)
    return () => clearTimeout(t)
  }, [aperto, pensa])
  const scritto = n >= RICHIESTA_IA.length
  return (
    <Foglio aperto={aperto} chiudi={chiudi} titolo="Genera con IA" viola>
      <div className="lm-ia-testa">
        <span className="lm-ia-icona"><Wand2 size={21} /></span>
        <span className="lm-riga-t"><b>Genera con IA</b><small>Chiedi una modifica, riscrivo i blocchi</small></span>
      </div>
      {pensa ? (
        <div className="lm-card lm-ia-attesa"><i aria-hidden="true" /><b>Sto modificando l'allenamento</b><span>Leggo la descrizione e scrivo i blocchi.</span></div>
      ) : (
        <>
          <div className="lm-card lm-ia-carta">
            <p>{RICHIESTA_IA.slice(0, n)}{!scritto && <i />}</p>
            <span><Mic size={18} /> Detta l'allenamento</span>
          </div>
          <p className="lm-ia-nota">Lavoro sui blocchi che hai già: cambio solo quello che chiedi, e puoi annullare.</p>
          <button className={`lm-ia-cta${scritto ? qui('ia-applica') : ''}`} disabled={!scritto} onClick={() => setPensa(true)}>Modifica workout <ArrowRight size={19} /></button>
        </>
      )}
    </Foglio>
  )
}

// Chi domani non ha ancora niente: solo loro, così nessuno si ritrova due sedute.
const LIBERI_DOMANI = RUBRICA.filter((a) => !a.pausa && !seduteDi(a, 1).length)

function FoglioAssegna({ aperto, chiudi, assegna }) {
  const [scelti, setScelti] = useState(['sara', 'luca', 'elena'])
  const inverti = (id) => setScelti((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  return (
    <Foglio aperto={aperto} chiudi={chiudi} titolo="Assegna Workout">
      {LIBERI_DOMANI.map((a) => {
        const si = scelti.includes(a.id)
        return (
          <button key={a.id} className={`lm-persona ${si ? 'scelta' : ''}`} onClick={() => inverti(a.id)} aria-pressed={si}>
            <span className="lm-avatar">{iniziali(a.nome)}</span>
            <span className="lm-riga-t"><b>{a.nome}</b></span>
            <span className="lm-spunta">{si && <Check size={15} strokeWidth={3} />}</span>
          </button>
        )
      })}
      <button className="lm-cta" disabled={!scelti.length} onClick={() => assegna(scelti)}>Assegna a {scelti.length}</button>
    </Foglio>
  )
}

/* ─────────────── Calendario ─────────────── */

const minuti = (s) => Number(s.dettagli.match(/(\d+)′/)[1])

function Calendario({ assegnati, qui, crea }) {
  const oggi = OGGI
  const [mese, setMese] = useState(() => startOfMonth(oggi))
  const [scelto, setScelto] = useState(oggi)
  const domani = addDays(oggi, 1)
  const giorni = Array.from({ length: endOfMonth(mese).getDate() }, (_, i) => addDays(mese, i))
  const di = (d) => [
    ...(isSameDay(d, domani) ? ATLETI.filter((a) => assegnati.includes(a.id)).map((a) => ({ ...seduta('completo'), nome: a.nome, nuovo: true })) : []),
    ...RUBRICA.flatMap((a) => seduteDi(a, differenceInCalendarDays(d, oggi)).map((s) => ({ ...s, nome: a.nome }))),
  ]
  const tutte = giorni.flatMap(di)
  const sposta = (verso) => {
    const m = startOfMonth(addDays(mese, verso > 0 ? 32 : -1))
    setMese(m); setScelto(m.getMonth() === oggi.getMonth() ? oggi : m)
  }
  const lista = di(scelto)
  return (
    <>
      <header className="lm-testa">
        <div className="lm-testa-t"><span className="lm-sopra">Calendario · {format(mese, 'yyyy')}</span><h3 className="lm-grande">{maiuscola(format(mese, 'MMMM', { locale: it }))}</h3></div>
        <button className="lm-tondo oro" onClick={crea} aria-label="Crea un workout"><Plus size={20} /></button>
      </header>
      <section className="lm-card lm-mese">
        <div className="lm-mese-frecce">
          <button onClick={() => sposta(-1)} aria-label="Mese precedente"><ChevronLeft size={17} /></button>
          <button onClick={() => sposta(1)} aria-label="Mese successivo"><ChevronRight size={17} /></button>
          <div className="lm-mese-legenda">{Object.values(CAT).map((c) => <span key={c.nome}><i style={{ background: c.colore }} />{c.nome}</span>)}</div>
        </div>
        <div className="lm-griglia">
          {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((g, i) => <span key={i}>{g}</span>)}
          {giorni.map((d, i) => {
            const cats = [...new Set(di(d).map((s) => s.cat))]
            return (
              <button key={i} style={i ? undefined : { gridColumnStart: ((getDay(d) + 6) % 7) + 1 }}
                className={`${cats.length ? 'pieno' : ''} ${isSameDay(d, scelto) ? 'scelto' : ''} ${isSameDay(d, oggi) ? 'oggi' : ''}${isSameDay(d, domani) ? qui('giorno-dopo') : ''}`} onClick={() => setScelto(d)}>
                <b>{i + 1}</b><em>{cats.map((c) => <i key={c} style={{ background: CAT[c].colore }} />)}</em>
              </button>
            )
          })}
        </div>
        <div className="lm-mese-numeri">
          <div><span>Programmati</span><b>{tutte.length}</b></div>
          <div><span>Volume</span><b>≈{Math.round(tutte.reduce((s, x) => s + minuti(x), 0) / 60)}<small>h</small></b></div>
          <div><span>Atleti</span><b className="oro">{ATLETI.length}</b></div>
        </div>
      </section>
      <div className="lm-giorno-t"><b>{maiuscola(format(scelto, 'EEEE d MMMM', { locale: it }))}</b><span>{lista.length ? `${lista.length} ${lista.length === 1 ? 'sessione' : 'sessioni'}` : 'Riposo'}</span></div>
      <div className="lm-lista" key={scelto.toDateString()}>
        {lista.map(({ nome, titolo, cat, tipo, dettagli, nuovo, fatto }, i) => (
          <div key={nome + titolo} className="lm-card lm-evento" style={{ '--c': CAT[cat].colore, animationDelay: `${Math.min(i, 8) * 50}ms` }}>
            <span className="lm-riga-t"><em>{nuovo ? 'Appena assegnato' : tipo}</em><b>{titolo}</b><small>{nome} · {dettagli}</small></span>
            {fatto ? <CircleCheck size={18} color="#22c55e" /> : <ChevronRight size={17} className="lm-freccia" />}
          </div>
        ))}
        <button className="lm-vuoto" onClick={crea}><Plus size={17} /> Aggiungi al {format(scelto, 'd MMMM', { locale: it })}</button>
      </div>
    </>
  )
}

/* ─────────────── Atleti ─────────────── */

function Fatti({ n: [n, tot] }) {
  return (
    <span className={`lm-fatti ${n ? '' : 'zero'}`}>
      <span><b>{n}</b>/{tot}</span>
      <em>{Array.from({ length: tot }, (_, i) => <i key={i} className={i < n ? 'su' : ''} />)}</em>
    </span>
  )
}

const conta = (a) => { const s = settimanaDi(a).flat(); return [s.filter((x) => x.fatto).length, s.length] }

function Atleti({ apri, invita, soloNellApp }) {
  const inPausa = RUBRICA.find((a) => a.pausa)
  return (
    <>
      <header className="lm-testa">
        <div className="lm-testa-t"><h3 className="lm-grande">Atleti</h3><span className="lm-sopra">{ATLETI.length} atleti · 1 in pausa</span></div>
        <button className="lm-invita" onClick={invita}><UserPlus size={17} /> Invita</button>
      </header>
      <div className="lm-due">
        <button className="lm-scorciatoia" onClick={soloNellApp}><Layers size={19} /><span><b>Gruppi</b><small>Li vedi solo tu</small></span></button>
        <button className="lm-scorciatoia" onClick={soloNellApp}><Users size={19} /><span><b>Team</b><small>Con invito e sfide</small></span></button>
      </div>
      <button className="lm-richiama" onClick={() => apri(inPausa.id)}>
        <span><em>In pausa</em><b>{inPausa.nome}, da due settimane</b></span><ChevronRight size={17} />
      </button>
      <div className="lm-divisore"><b>Settimana in corso</b><i /><span>Completati / assegnati</span></div>
      {RUBRICA.map((a) => (
        <button key={a.id} className="lm-card lm-atleta" onClick={() => apri(a.id)}>
          <span className="lm-avatar grande">{iniziali(a.nome)}</span>
          <span className="lm-riga-t"><b>{a.nome}</b><small>{a.dati}</small></span>
          {a.pausa ? <span className="lm-sopra">In pausa</span> : <Fatti n={conta(a)} />}
          <ChevronRight size={17} className="lm-freccia" />
        </button>
      ))}
    </>
  )
}

function Atleta({ a, indietro, qui }) {
  const [giorno, setGiorno] = useState(GIORNO_OGGI)
  const max = Math.max(...a.carico)
  const [prec, ultima] = a.carico.slice(-2)
  const salto = Math.round(((ultima - prec) / prec) * 100)
  const sedute = settimanaDi(a)
  // L'ultima seduta fatta: da lì vengono lo sforzo e il commento.
  const giornoUltima = sedute.findLastIndex((g) => g.some((s) => s.fatto))
  const fatta = sedute[giornoUltima]?.find((s) => s.fatto)
  const sforzo = fatta?.rpe
  return (
    <>
      <header className="lm-testa lm-testa-atleta">
        <button className={`lm-tondo${qui('indietro')}`} onClick={indietro} aria-label="Indietro"><ChevronLeft size={20} /></button>
        <span className="lm-avatar ritratto">{iniziali(a.nome)}</span>
        <div className="lm-testa-t"><h3>{a.nome}</h3><span className="lm-sopra">{a.dati}</span></div>
        <span className="lm-tondo" aria-hidden="true"><Ellipsis size={19} /></span>
      </header>

      <Settimana giorno={giorno} scegli={setGiorno} quanti={sedute.map((s) => s.length)}>
        {() => (sedute[giorno].length ? sedute[giorno].map((s) => (
          <div key={s.titolo} className="lm-seduta">
            <span className="lm-riga-t">
              <small><i style={{ background: CAT[s.cat].colore }} />{CAT[s.cat].nome}<em className={s.fatto ? 'fatto' : ''}>{s.fatto ? 'Fatto' : 'Da fare'}</em></small>
              <b>{s.titolo}</b>
            </span>
            {s.fatto ? <CircleCheck size={20} color="#22c55e" /> : <Circle size={20} />}
            <MessageSquareText size={18} />
          </div>
        )) : <div className="lm-seduta lm-riposo">Giorno di riposo</div>)}
      </Settimana>

      <div className="lm-sezione-t"><b>Come sta andando</b><span>30 giorni</span></div>
      <section className="lm-card lm-segue">
        <div><span>Segue il programma</span><b>{Math.round((a.fatti[0] / a.fatti[1]) * 100)}<small>%</small></b></div>
        <div className="lm-segue-dx"><b>{a.fatti[0]} su {a.fatti[1]} fatti</b><span>ultimi 30 giorni</span></div>
        <em>{Array.from({ length: a.fatti[1] }, (_, i) => <i key={i} className={i < a.fatti[0] ? 'su' : ''} style={{ animationDelay: `${i * 35}ms` }} />)}</em>
      </section>
      <div className="lm-due">
        <section className="lm-card lm-riquadro">
          <div className="lm-et">Carico<b className={Math.abs(salto) > 25 ? 'allarme' : ''}>{salto > 0 ? '+' : ''}{salto}%</b></div>
          <div className="lm-barre">{a.carico.map((c, i) => <i key={i} className={i === 3 ? 'ultima' : ''} style={{ height: `${(c / max) * 100}%`, animationDelay: `${i * 80}ms` }} />)}</div>
          <small>{ultima} contro {prec}</small>
        </section>
        <section className="lm-card lm-riquadro">
          <div className="lm-et">Sforzo</div>
          <strong>{sforzo ?? '—'}{sforzo && <small>RPE</small>}</strong>
          <span className="lm-metro">{sforzo && <i style={{ width: `${sforzo * 10}%`, background: coloreRpe(sforzo) }} />}</span>
          <small>{a.pausa ? 'In pausa' : `Oggi: ${a.come}`}</small>
        </section>
      </div>
      {fatta?.nota && <section className="lm-card lm-nota"><div className="lm-et">Nota di {format(addDays(OGGI, giornoUltima - GIORNO_OGGI), 'EEEE d', { locale: it })}</div><p>«{fatta.nota}»</p></section>}
    </>
  )
}

/* ─────────────── Libreria ─────────────── */

function Libreria({ tocca, modelli }) {
  return (
    <>
      <header className="lm-testa"><div className="lm-testa-t"><h3 className="lm-grande">Libreria</h3></div></header>
      {[['Archivio', 'Tutti i workout che hai scritto', Archive], ['Modelli', 'Sezioni, allenamenti e settimane', LayoutTemplate], ['Report', 'La settimana della squadra', ChartColumn]].map(([nome, testo, Icona]) => (
        <button key={nome} className="lm-card lm-atleta" onClick={nome === 'Modelli' ? modelli : tocca}>
          <span className="lm-icona-voce"><Icona size={20} /></span>
          <span className="lm-riga-t"><b>{nome}</b><small>{testo}</small></span>
          <ChevronRight size={17} className="lm-freccia" />
        </button>
      ))}
    </>
  )
}

/* ─────────────── La settimana, da adattare ─────────────── */

// Il modello del coach, da lunedì: [titolo, sostanza, categoria], o niente (riposo).
const SETTIMANA_TIPO = [
  ['Ibrido leggero · richiamo', 'EMOM ogni 1:00 × 20', 'hyrox'],
  null,
  ['Ibrido medio · EMOM 30', 'EMOM ogni 1:00 × 30', 'hyrox'],
  ['Fondo lento 10 km', '1 fase · 55′', 'corsa'],
  null,
  ['Ibrido completo · sled e carry', 'Cash In 8′ + For Time 30′', 'hyrox'],
  ['Ibrido medio · soglia', 'EMOM ogni 1:00 × 24', 'hyrox'],
]
const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
// Le stesse sedute, cambiate per ogni persona. `gia` = quelle già adattate all'apertura:
// si deve capire a colpo d'occhio che il modello è una base, non una scheda uguale per tutti.
// Giulia è quella aperta sul portatile (pc-atleta.webp): stessi giorni, stesse sedute. Le resta da
// ritoccare la domenica, che con un tocco diventa quella del portatile.
const ADATTA_A = [
  { nome: 'Giulia Neri', gia: [0, 2, 3, 5], sedute: { 0: ['Ibrido medio · soglia', 'EMOM ogni 1:00 × 30'], 2: ['Ibrido forte · EMOM 40', 'EMOM ogni 1:00 × 40'], 3: ['Fondo lento 12 km', '1 fase · 66′'], 5: ['Ibrido completo · simulazione gara', 'Cash In 10′ + For Time 45′'], 6: ['Ibrido medio · soglia', 'EMOM ogni 1:00 × 30'] } },
  { nome: 'Sofia Greco', gia: [2, 5], sedute: { 0: ['Ibrido leggero · tecnica', 'EMOM ogni 1:00 × 12'], 2: ['Ibrido leggero · EMOM 20', 'EMOM ogni 1:00 × 20'], 3: ['Fondo lento 6 km', '1 fase · 38′'], 5: ['Ibrido medio · carry leggeri', 'Cash In 5′ + For Time 20′'], 6: ['Mobilità e respiro', '1 blocco · 25′'] } },
]

// Due passi: il modello, poi la settimana da ritoccare per una persona prima di «Assegna».
function SettimanaTipo({ passo, vai, assegna, qui }) {
  const [chi, setChi] = useState(0)
  const [adattate, setAdattate] = useState(() => ADATTA_A.map((p) => p.gia))
  const adatta = passo === 'adatta'
  const persona = ADATTA_A[chi]
  const cambia = (i) => setAdattate((tutte) => tutte.map((a, k) => (k !== chi ? a : a.includes(i) ? a.filter((x) => x !== i) : [...a, i])))
  // La prima seduta ancora uguale al modello: è quella da provare a toccare.
  const prossima = SETTIMANA_TIPO.findIndex((s, i) => s && !adattate[chi].includes(i))
  return (
    <>
      <header className="lm-testa">
        <button className="lm-tondo" onClick={() => vai(adatta ? 'vedi' : null)} aria-label="Indietro"><ChevronLeft size={20} /></button>
        <div className="lm-testa-t">
          <h3>{adatta ? `Per ${persona.nome}` : 'Settimana ibrida'}</h3>
          <span className="lm-sopra">{adatta ? 'Dal tuo modello «Settimana ibrida»' : 'Il tuo modello · 5 sedute'}</span>
        </div>
      </header>

      {adatta && (
        <div className="lm-adatta-chi">
          {ADATTA_A.map((p, i) => (
            <button key={p.nome} className={i === chi ? 'scelta' : ''} onClick={() => setChi(i)} aria-pressed={i === chi}>
              <span className="lm-avatar">{iniziali(p.nome)}</span>{p.nome.split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      <ul className="lm-card lm-tipo-sett">
        {SETTIMANA_TIPO.map((s, i) => {
          const sua = adatta && s && adattate[chi].includes(i)
          const [titolo, sostanza] = sua ? persona.sedute[i] : s ?? []
          const riga = s && <><i style={{ background: CAT[s[2]].colore }} /><span className="lm-riga-t"><b>{titolo}</b><small>{sostanza}</small></span></>
          return (
            <li key={i}>
              <span>{GIORNI[i]}</span>
              {!s ? <em>Riposo</em> : !adatta ? riga : (
                <button className={`lm-adatta${i === prossima ? qui('adatta-seduta') : ''}`} onClick={() => cambia(i)} aria-pressed={sua}>
                  {riga}{sua ? <span className="lm-adattata">Adattata</span> : <Pencil size={16} aria-hidden="true" />}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {adatta
        ? <button className="lm-cta" onClick={() => assegna(persona.nome)}><Check size={18} /> Assegna a {persona.nome.split(' ')[0]}</button>
        : <button className="lm-cta" onClick={() => vai('adatta')}><Pencil size={18} /> Adatta a un atleta</button>}
    </>
  )
}
