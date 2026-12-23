import { useEffect, useRef, useState } from 'react'
import { addDays, endOfMonth, format, getDay, isSameDay, startOfMonth, startOfWeek } from 'date-fns'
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

// Atleti di esempio: nessuno esiste davvero.
const ATLETI = [
  { id: 'sara', nome: 'Sara Villa', dati: '29 anni · 168 cm · 61 kg', oggi: { titolo: 'Ibrido forte · EMOM 40', cat: 'hyrox', fatto: true, rpe: 8, nota: 'Ultimi due giri al limite, ma ci sono' }, settimana: [2, 4], aderenza: 92, fatti: [12, 13], carico: [310, 345, 380, 410], come: 'Bene' },
  { id: 'luca', nome: 'Luca Bianchi', dati: '31 anni · 178 cm · 74 kg', oggi: { titolo: 'Ripetute 6 × 800 m', cat: 'corsa', fatto: true, rpe: 8, nota: 'Gambe a pezzi dopo il viaggio di ieri' }, settimana: [3, 5], aderenza: 78, fatti: [11, 14], carico: [280, 300, 290, 495], come: 'Così così' },
  { id: 'giulia', nome: 'Giulia Neri', dati: '27 anni · 171 cm · 63 kg', oggi: { titolo: 'Ibrido medio · sled', cat: 'hyrox', fatto: true, rpe: 7, nota: 'Più dura di quanto sembrava' }, settimana: [2, 4], aderenza: 100, fatti: [14, 14], carico: [330, 350, 340, 365], come: 'Bene' },
  { id: 'marco', nome: 'Marco Rossi', dati: '35 anni · 181 cm · 82 kg', oggi: { titolo: 'Forza · gambe', cat: 'gym', fatto: true, rpe: 4, nota: 'Tutto liscio' }, settimana: [3, 4], aderenza: 93, fatti: [14, 15], carico: [260, 270, 300, 290], come: 'Molto bene' },
  { id: 'elena', nome: 'Elena Moretti', dati: '33 anni · 165 cm · 57 kg', oggi: { titolo: 'Fondo lento 12 km', cat: 'corsa', fatto: false }, settimana: [1, 3], aderenza: 87, fatti: [13, 15], carico: [240, 260, 255, 270], come: 'Bene' },
  { id: 'davide', nome: 'Davide Ricci', dati: '30 anni · 176 cm · 77 kg', oggi: { titolo: 'Ibrido forte · sled', cat: 'hyrox', fatto: false }, settimana: [0, 3], aderenza: 64, fatti: [9, 14], carico: [300, 220, 150, 120], come: 'Stanco', fermo: true },
]
const iniziali = (n) => n.split(' ').map((p) => p[0]).join('')
const coloreRpe = (r) => (r <= 3 ? '#22c55e' : r <= 6 ? '#f1c517' : r <= 8 ? '#f97316' : '#ef4444')
const maiuscola = (s) => s[0].toUpperCase() + s.slice(1)

// I nove blocchi Hyrox, con le didascalie dell'app vera.
const TIPI = Object.keys(BLOCK_HINT)
const SIGLA = { WarmUp: 'WU', 'Cash In': 'CI', 'ON/OFF': 'OO', EMOM: 'EM', AMRAP: 'AM', 'For Time': 'FT', Interval: 'IN', Rest: 'RE', 'Cash Out': 'CO' }
const RPE_TIPO = { WarmUp: 4, 'Cash In': 6, 'ON/OFF': 8, EMOM: 8, AMRAP: 8, 'For Time': 9, Interval: 8, Rest: 1, 'Cash Out': 8 }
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

const INIZIO = () => [
  blocco('WarmUp', 8, []),
  blocco('Cash In', 5, [['SkiErg', '500m'], ['Burpees Broad Jump', '10 reps']]),
  blocco('For Time', 20, [['Wall Balls', '25 reps 9kg'], ['Farmers Carry', '100m 24kg'], ['Rowing', '500m']]),
]
const RICHIESTA_IA = 'Porta il For Time a 24 minuti e aggiungi un EMOM da 12: 15 wall balls, 12 cal row, 10 burpees'
const PROPOSTA_IA = (blocchi) => [
  ...blocchi.map((b) => (b.tipo === 'For Time' ? { ...b, min: 24 } : b)),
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
  const [intensita, setIntensita] = useState(8)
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
    setAvviso({ testo: `Assegnato a ${elenco}` })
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
          {ATLETI.filter((a) => a.oggi.fatto === (lista === 'fatti')).map((a) => (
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
  const [lunedi] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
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
const OGGI = () => (new Date().getDay() + 6) % 7

/* ─────────────── Home del coach ─────────────── */

function Home({ vai, qui, soloNellApp }) {
  const [giorno, setGiorno] = useState(OGGI)
  const fatti = ATLETI.filter((a) => a.oggi.fatto).length
  const gruppi = Object.entries(CAT).map(([id, c]) => ({ ...c, id, n: ATLETI.filter((a) => a.oggi.cat === id).length }))
  return (
    <>
      <header className="lm-testa lm-testa-home">
        <div className="lm-testa-t"><img className="lm-logo" src={logo} alt={NOME_APP} /><span className="lm-coach">Coach</span></div>
        {[['Messaggio a tutti', Megaphone], ['Notifiche', Bell], ['Impostazioni', Settings]].map(([nome, Icona]) => (
          <button key={nome} className="lm-tondo" aria-label={nome} onClick={soloNellApp}><Icona size={19} /></button>
        ))}
      </header>
      <button className="lm-cerca" onClick={() => vai({ ...VUOTO, tab: 'atleti' })}><Search size={18} /> <span>Cerca atleti, workout, note…</span> <Mic size={18} /></button>

      <Settimana giorno={giorno} scegli={setGiorno} quanti={SETTIMANA.map((g) => g.length)}>
        {(d) => (
          <button className="lm-tutto" onClick={() => vai({ ...VUOTO, tab: 'calendario' })}>
            <b>Visualizza tutto</b><span>{format(d, 'EEEE d', { locale: it })}</span><ChevronRight size={18} />
          </button>
        )}
      </Settimana>

      <section className="lm-card lm-oggi-card">
        <div className="lm-oggi-su"><span className="lm-oggi-pill"><CalendarDays size={16} /> Oggi</span><span>{ATLETI.length} in programma</span></div>
        <h4>{fatti} di {ATLETI.length} hanno già finito</h4>
        <p>{Math.round((fatti / ATLETI.length) * 100)}% fatto · tocca una riga per vedere chi</p>
        {[['Da fare', ATLETI.length - fatti, 'dafare'], ['In corso', 0, null], ['Fatti', fatti, 'fatti']].map(([nome, n, foglio], i) => (
          <button key={nome} className={`lm-conta-riga${qui(`riga-${foglio}`)}`} disabled={!foglio} onClick={() => vai({ foglio })}>
            <i>{i + 1}</i><b>{nome}</b><span className={n ? '' : 'zero'}>{n || '—'}</span><ChevronRight size={16} className="lm-freccia" />
          </button>
        ))}
        <div className="lm-mix">{gruppi.map((g) => <i key={g.id} style={{ flexGrow: g.n, background: g.colore }} />)}</div>
        <div className="lm-legenda">{gruppi.map((g) => <span key={g.id}><i style={{ background: g.colore }} />{g.nome} <b>{g.n}</b></span>)}</div>
      </section>

      <div className="lm-due">
        <button className="lm-card lm-numero" onClick={() => vai({ foglio: 'fatti' })}>
          <span>Feedback da leggere<em style={{ color: '#f1c517' }}><MessageCircle size={17} /></em></span><b>{fatti}</b><small>dall'ultima volta</small>
        </button>
        <button className="lm-card lm-numero" onClick={() => vai({ ...VUOTO, tab: 'calendario' })}>
          <span>Da programmare<em style={{ color: '#4fc3ee' }}><CalendarPlus size={17} /></em></span><b>2 <i>atleti</i></b><small>nei prossimi 3 giorni</small>
        </button>
      </div>
    </>
  )
}

/* ─────────────── Builder ─────────────── */

function Builder({ blocchi, aperto, intensita, setIntensita, apri, indietro, foglio, azioni, qui }) {
  const [oggi] = useState(() => new Date())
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
          <h3>Ibrido compromised <Pencil size={14} /></h3>
          <span className="lm-codice">{centrale ? SIGLA[centrale.tipo] : '—'} {durata}′ @{Math.round(rpe)}</span>
        </div>
        <span className="lm-passi" aria-hidden="true"><i /><i /></span>
      </header>
      <div className="lm-pillole">
        <span className="lm-pillola oro"><Dumbbell size={15} /> Hyrox</span>
        <span className="lm-pillola"><CalendarDays size={15} /> {maiuscola(format(oggi, 'EEE d MMM', { locale: it }))}</span>
      </div>

      <section className="lm-card lm-numeri">
        <div className="lm-numeri-g">
          <div><span>Durata</span><b key={durata}>{durata}<small>min</small></b></div>
          <div><span>Blocchi</span><b key={blocchi.length}>{blocchi.length}</b></div>
          <div><span>RPE atteso</span><b key={rpe} className="oro">{virgola(rpe)}</b></div>
          <div><span>Carico</span><b key={carico}>≈{carico}</b></div>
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
                      <span className="lm-int">{RPE_TIPO[b.tipo]}/10</span>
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

function FoglioAssegna({ aperto, chiudi, assegna }) {
  const [scelti, setScelti] = useState(['sara', 'luca', 'giulia'])
  const inverti = (id) => setScelti((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  return (
    <Foglio aperto={aperto} chiudi={chiudi} titolo="Assegna Workout">
      {ATLETI.map((a) => {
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

// Una settimana tipo, da lunedì: [chi, titolo, categoria, etichetta, dettagli].
const SETTIMANA = [
  [['Sara Villa', 'Ibrido forte · EMOM 40', 'hyrox', 'EMOM', '3 blocchi · 52′'], ['Luca Bianchi', 'Ripetute 6 × 800 m', 'corsa', 'Ripetute', '3 fasi · 48′'], ['Marco Rossi', 'Forza · gambe', 'gym', 'Forza', '6 esercizi · 60′']],
  [['Giulia Neri', 'Ibrido medio · sled', 'hyrox', 'For Time', '2 blocchi · 45′'], ['Elena Moretti', 'Fondo lento 12 km', 'corsa', 'Fondo', '1 fase · 66′']],
  [['Davide Ricci', 'Ibrido forte · sled', 'hyrox', 'For Time', '3 blocchi · 50′'], ['Sara Villa', 'Spinta · forza', 'gym', 'Forza', '5 esercizi · 50′']],
  [['Luca Bianchi', 'Progressivo a zone', 'corsa', 'Progressivo', '4 fasi · 55′'], ['Giulia Neri', 'ON/OFF Engine', 'hyrox', 'ON/OFF', '2 blocchi · 36′']],
  [['Marco Rossi', 'Tirata · ipertrofia', 'gym', 'Ipertrofia', '6 esercizi · 58′'], ['Elena Moretti', '3 × (4′ Z3 + 3′ Z2)', 'corsa', 'Ripetute', '3 fasi · 39′']],
  [['Sara Villa', 'Simulazione gara', 'hyrox', 'For Time', '1 blocco · 75′']],
  [],
]
const OGGI_SCHEDA = {
  sara: ['EMOM', '3 blocchi · 52′'], luca: ['Ripetute', '3 fasi · 48′'], giulia: ['For Time', '2 blocchi · 45′'],
  marco: ['Forza', '6 esercizi · 60′'], elena: ['Fondo', '1 fase · 66′'], davide: ['For Time', '3 blocchi · 50′'],
}
const minuti = (s) => Number(s[4].match(/(\d+)′/)[1])

function Calendario({ assegnati, qui, crea }) {
  const [oggi] = useState(() => new Date())
  const [mese, setMese] = useState(() => startOfMonth(oggi))
  const [scelto, setScelto] = useState(oggi)
  const domani = addDays(oggi, 1)
  const giorni = Array.from({ length: endOfMonth(mese).getDate() }, (_, i) => addDays(mese, i))
  // Oggi è lo stesso «Oggi» della Home: una sessione per atleta.
  const di = (d) => [
    ...(isSameDay(d, oggi) ? ATLETI.map((a) => [a.nome, a.oggi.titolo, a.oggi.cat, ...OGGI_SCHEDA[a.id]]) : SETTIMANA[(getDay(d) + 6) % 7]),
    ...(isSameDay(d, domani) ? ATLETI.filter((a) => assegnati.includes(a.id)).map((a) => [a.nome, 'Ibrido compromised', 'hyrox', 'For Time', '3 blocchi · 33′', true]) : []),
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
            const cats = [...new Set(di(d).map((s) => s[2]))]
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
        {lista.map(([nome, titolo, cat, tipo, dettagli, nuovo], i) => (
          <div key={nome + titolo} className="lm-card lm-evento" style={{ '--c': CAT[cat].colore, animationDelay: `${i * 50}ms` }}>
            <span className="lm-riga-t"><em>{nuovo ? 'Appena assegnato' : tipo}</em><b>{titolo}</b><small>{nome} · {dettagli}</small></span>
            <ChevronRight size={17} className="lm-freccia" />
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

function Atleti({ apri, invita, soloNellApp }) {
  const fermi = ATLETI.filter((a) => a.fermo)
  return (
    <>
      <header className="lm-testa">
        <div className="lm-testa-t"><h3 className="lm-grande">Atleti</h3><span className="lm-sopra">{ATLETI.length} attivi</span></div>
        <button className="lm-invita" onClick={invita}><UserPlus size={17} /> Invita</button>
      </header>
      <div className="lm-due">
        <button className="lm-scorciatoia" onClick={soloNellApp}><Layers size={19} /><span><b>Gruppi</b><small>Li vedi solo tu</small></span></button>
        <button className="lm-scorciatoia" onClick={soloNellApp}><Users size={19} /><span><b>Team</b><small>Con invito e sfide</small></span></button>
      </div>
      <button className="lm-richiama" onClick={() => apri(fermi[0].id)}>
        <span><em>Da richiamare</em><b>{fermi[0].nome} è fermo da 5 giorni</b></span><ChevronRight size={17} />
      </button>
      <div className="lm-divisore"><b>Settimana in corso</b><i /><span>Completati / assegnati</span></div>
      {ATLETI.map((a) => (
        <button key={a.id} className="lm-card lm-atleta" onClick={() => apri(a.id)}>
          <span className="lm-avatar grande">{iniziali(a.nome)}</span>
          <span className="lm-riga-t"><b>{a.nome}</b><small>{a.dati}</small></span>
          <Fatti n={a.settimana} />
          <ChevronRight size={17} className="lm-freccia" />
        </button>
      ))}
    </>
  )
}

function Atleta({ a, indietro, qui }) {
  const [oggi] = useState(OGGI)
  const [giorno, setGiorno] = useState(oggi)
  const max = Math.max(...a.carico)
  const [prec, ultima] = a.carico.slice(-2)
  const salto = Math.round(((ultima - prec) / prec) * 100)
  const sforzo = a.oggi.rpe ?? 7
  // Le sedute di questo atleta nella settimana tipo; quella di oggi è la sua.
  const sedute = SETTIMANA.map((g, i) => (i === oggi ? [a.oggi] : g.filter(([n]) => n === a.nome).map(([, titolo, cat]) => ({ titolo, cat, fatto: i < oggi }))))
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
        <div><span>Segue il programma</span><b>{a.aderenza}<small>%</small></b></div>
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
          <strong>{sforzo}<small>RPE</small></strong>
          <span className="lm-metro"><i style={{ width: `${sforzo * 10}%`, background: coloreRpe(sforzo) }} /></span>
          <small>Oggi: {a.come}</small>
        </section>
      </div>
      {a.oggi.nota && <section className="lm-card lm-nota"><div className="lm-et">Nota di oggi</div><p>«{a.oggi.nota}»</p></section>}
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
  ['Ripetute 6 × 800 m', '3 fasi · 48′', 'corsa'],
  ['Forza · gambe', '6 esercizi · 60′', 'gym'],
  null,
  ['Ibrido forte · EMOM 40', '3 blocchi · 52′', 'hyrox'],
  ['Spinta · forza', '5 esercizi · 50′', 'gym'],
  ['Fondo lento 12 km', '1 fase · 66′', 'corsa'],
  null,
]
const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
// Le stesse sedute, cambiate per ogni persona. `gia` = quelle già adattate all'apertura:
// si deve capire a colpo d'occhio che il modello è una base, non una scheda uguale per tutti.
const ADATTA_A = [
  { nome: 'Sara Villa', gia: [0, 3], sedute: { 0: ['Ripetute 4 × 800 m', '3 fasi · 38′'], 1: ['Forza · gambe, 4 serie', '5 esercizi · 45′'], 3: ['Ibrido medio · EMOM 30', '3 blocchi · 42′'], 4: ['Spinta · tecnica', '4 esercizi · 40′'], 5: ['Fondo lento 8 km', '1 fase · 48′'] } },
  { nome: 'Luca Bianchi', gia: [1, 5], sedute: { 0: ['Ripetute 8 × 800 m', '3 fasi · 58′'], 1: ['Forza · gambe, carichi alti', '6 esercizi · 70′'], 3: ['Ibrido forte · EMOM 48', '3 blocchi · 60′'], 4: ['Spinta · volume', '6 esercizi · 60′'], 5: ['Fondo lento 16 km', '1 fase · 84′'] } },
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
