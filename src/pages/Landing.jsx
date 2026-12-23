import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogIn, Tv, Check, ArrowRight, Plus, Pointer, List, ChevronDown, Repeat, Timer as IconaTimer } from 'lucide-react'
import { COLORI, TIPI_BLOCCO, PROFILO_CORSA, STAZIONI } from './landingDati'
import AppFinta from './LandingApp'
import Telefono from './LandingTelefono'
import Computer from './LandingComputer'
import SezioneOrologio from './LandingOrologio'
import { ridotto, useInVista } from './useInVista'
import { COLORI_ZONE } from '../components/corsa/analisi/formato'
import { illumina } from './landingLuce'
import './Landing.css'
import './LandingComputer.css'
import './LandingOrologio.css' // dopo Landing.css
import { NOME_APP } from '../lib/marchio'
import logo from '../assets/marchio/pushfit-logo.webp'
import { ETICHETTA_ENTRA } from '../components/onboarding/testiBenvenuto'
import { BLOCK_HINT } from '../lib/blockHints'
import { useFunzione } from '../useFunzione'
import { urlAppStore } from '../lib/linkInvito'

/* ─────────────────────────────────────────────────────────────────────────
   Landing pubblica /benvenuto (solo web), rivolta ai COACH.
   Nel telefono gira un'app FINTA che si tocca (LandingApp.jsx): nessun dato
   vero, nessuna chiamata. Lo scroll la muove e la porta di capitolo in
   capitolo; in mezzo la persona la usa come vuole. docs/memoria/landing.md.
   ───────────────────────────────────────────────────────────────────────── */

// La pagina principale del sito (dal 18/11/2026): «/» e «/benvenuto» sono la
// stessa pagina, e il canonical dice ai motori di ricerca di contare la radice.
const URL_PAGINA = 'https://pushfit.it/'
// ⚠️ DUE VERSIONI dei testi (10/12/2026): finché `registrazione_aperta` non è
// `tutti` (in produzione è spenta fino all'approvazione della 1.2.8) la pagina
// resta per i coach e su invito; accesa, si rivolge anche a chi si allena da solo e porta
// a /registrati col bottone «Entra in PUSHFIT» (`ETICHETTA_ENTRA`).
// Docs: docs/memoria/landing.md, «Registrazione aperta».
// Dal 23/12/2026 il messaggio è uno solo nelle due versioni: il coach decide, PUSHFIT
// sbriga il lavoro intorno. Cambiano l'invito e la riga per chi si allena da solo.
const TITOLO_SEO = `App per coach: programma e segui i tuoi atleti | ${NOME_APP}`
const DESCRIZIONE_SEO_INVITO = 'Parti dai tuoi modelli e adatta ogni seduta al singolo atleta. PUSHFIT aggiorna i calendari, avvisa, raccoglie com\'è andata e ti mostra chi ha bisogno di te. Corsa, palestra e ibrido, in italiano.'
const DESCRIZIONE_SEO_APERTA = `${DESCRIZIONE_SEO_INVITO} Anche per chi si allena da solo.`
const seo = (aperta) => ({ titolo: TITOLO_SEO, descrizione: aperta ? DESCRIZIONE_SEO_APERTA : DESCRIZIONE_SEO_INVITO })

const attesa = (ms) => new Promise((r) => setTimeout(r, ridotto() ? 0 : ms))

/* ═══════════════════════════ SEO ═══════════════════════════ */

const FAQ_BASE = [
  {
    d: `Cos'è ${NOME_APP}?`,
    r: 'È l\'app che sbriga il lavoro intorno agli allenamenti di un coach. Tu scrivi la programmazione; lei la mette nei calendari, avvisa gli atleti, raccoglie fatica percepita (RPE) e note, e ti mostra aderenza, carico e andamento di tutta la squadra.',
  },
  {
    d: 'Scrive gli allenamenti al posto mio?',
    r: 'No: il metodo resta il tuo, e anche i modelli li scrivi tu. L\'intelligenza artificiale serve a fare prima: descrivi la seduta o la modifica a parole, anche dettandola. Lei compila, tu controlli, e ogni modifica si può annullare.',
  },
  {
    d: 'Per quali allenamenti va bene?',
    r: 'Corsa, palestra e allenamento ibrido, Hyrox compreso, nello stesso calendario. Per la corsa scrivi fasi e ripetute con il ritmo al chilometro o le zone; per la palestra serie, ripetizioni, carichi e superserie; per l\'ibrido blocchi a tempo come EMOM, AMRAP e For Time. Per tutto il resto c\'è la scheda libera.',
  },
  {
    d: 'I modelli sono schede uguali per tutti?',
    r: 'No. Un modello è la tua base di partenza: ti evita di riscrivere ogni volta la struttura della settimana. Poi cambi ritmi, carichi, esercizi e giorni per ogni atleta, e la modifica vale solo per quella persona. Nessuno riceve niente finché non premi Assegna.',
  },
  {
    d: 'Come mi aiuta a seguire più atleti?',
    r: 'Ti toglie il lavoro ripetitivo. Non riparti da un foglio bianco, non copi le sedute nei calendari e non scrivi a ognuno per sapere com\'è andata. Il tempo che risparmi lo usi per adattare gli allenamenti e parlare con le persone.',
  },
  {
    d: 'Come ricevono gli allenamenti i miei atleti?',
    r: 'Dall\'app per iPhone o dal browser del telefono, con una notifica quando assegni la seduta. Durante l\'allenamento possono seguire il timer guidato; alla fine segnano la fatica e lasciano una nota, anche vocale.',
  },
  {
    d: 'Posso mostrare l\'allenamento sulla TV della palestra?',
    r: 'Sì. Apri la schermata TV sul televisore e collegala dal telefono con il codice di quattro cifre o inquadrando il QR: tempo, esercizio e persone in allenamento si leggono da lontano.',
  },
  {
    d: 'Posso lavorare insieme ad altri coach?',
    r: 'Sì. Più coach possono lavorare nello stesso spazio, ognuno con i propri atleti, i propri workout e i propri codici invito.',
  },
]
const FAQ_ACCESSO_INVITO = {
  d: 'Come si accede?',
  r: 'L\'accesso è su invito. Se hai già un account coach entri dal bottone Accedi; i tuoi atleti si registrano con il codice invito che gli mandi tu.',
}
const FAQ_ACCESSO_APERTA = {
  d: 'Come si accede?',
  r: `Dal bottone «${ETICHETTA_ENTRA}»: crei l'account con Apple, Google o l'email, oppure accedi se ce l'hai già. Il codice di un coach o di un centro lo inserisci quando vuoi.`,
}
const faq = (aperta) => [...FAQ_BASE, aperta ? FAQ_ACCESSO_APERTA : FAQ_ACCESSO_INVITO]

const datiStrutturati = ({ titolo, descrizione }, domande) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': `${URL_PAGINA}#pagina`,
      url: URL_PAGINA,
      name: titolo,
      description: descrizione,
      inLanguage: 'it-IT',
    },
    {
      '@type': 'SoftwareApplication',
      name: NOME_APP,
      applicationCategory: 'HealthApplication',
      operatingSystem: 'iOS, Web',
      inLanguage: 'it-IT',
      description: descrizione,
      url: URL_PAGINA,
      featureList: [
        'Modelli di settimane, allenamenti e blocchi da adattare a ogni atleta',
        'Allenamenti di corsa, palestra e ibridi in un solo calendario',
        'Compilazione dei workout con l\'IA, a voce o a parole',
        'Aderenza, carico, RPE e note di ogni atleta',
        'Report della squadra e ricerca a parole',
        'Collegamento con Garmin e Apple Watch',
        'Schermata TV per la palestra',
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: domande.map((f) => ({
        '@type': 'Question',
        name: f.d,
        acceptedAnswer: { '@type': 'Answer', text: f.r },
      })),
    },
  ],
})

// Titolo, meta e dati strutturati della pagina; tolti all'uscita, così le
// pagine dell'app non se li portano dietro.
function useTestaPagina(aperta) {
  useEffect(() => {
    const { titolo, descrizione } = seo(aperta)
    const prima = document.title
    document.title = titolo
    const aggiunti = []
    const meta = (attr, chiave, valore) => {
      let el = document.head.querySelector(`meta[${attr}="${chiave}"]`)
      const vecchio = el?.getAttribute('content')
      if (!el) { el = document.createElement('meta'); el.setAttribute(attr, chiave); document.head.appendChild(el); aggiunti.push(() => el.remove()) }
      else aggiunti.push(() => el.setAttribute('content', vecchio))
      el.setAttribute('content', valore)
    }
    meta('name', 'description', descrizione)
    meta('name', 'robots', 'index, follow')
    meta('property', 'og:type', 'website')
    meta('property', 'og:locale', 'it_IT')
    meta('property', 'og:title', titolo)
    meta('property', 'og:description', descrizione)
    meta('property', 'og:url', URL_PAGINA)
    meta('property', 'og:image', 'https://pushfit.it/anteprima.jpg')
    meta('name', 'twitter:card', 'summary_large_image')
    const link = document.createElement('link')
    link.rel = 'canonical'; link.href = URL_PAGINA
    document.head.appendChild(link)
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'; ld.textContent = JSON.stringify(datiStrutturati(seo(aperta), faq(aperta)))
    document.head.appendChild(ld)
    return () => {
      document.title = prima
      link.remove(); ld.remove()
      aggiunti.forEach((f) => f())
    }
  }, [aperta])
}

/* ═══════════════════════════ Il telefono ═══════════════════════════ */

// I capitoli dello scroll: ognuno porta l'app finta del telefono a una scena (`scena`), mette
// una schermata sul portatile (`pc`) e suggerisce cosa toccare.
const CAPITOLI = [
  {
    titolo: 'Apri l\'app e sai già tutto.',
    testo: 'Chi ha finito, chi deve iniziare, chi è senza programma. Dal computer vedi in una schermata sola anche i prossimi quattordici giorni di ogni atleta.',
    breve: 'La giornata', scena: 'home', pc: 'home', prova: 'Prova: tocca «Fatti».',
  },
  {
    titolo: 'Un calendario per tutta la squadra.',
    testo: 'Dal computer ogni atleta è una riga e trascini i workout sul giorno giusto. Dal telefono controlli la giornata mentre sei in sala.',
    breve: 'Il calendario', scena: 'calendario', pc: 'calendario', prova: 'Prova: tocca un altro giorno.',
  },
  {
    titolo: 'Parti da un modello. Adattalo a chi alleni.',
    testo: 'Prepari lo scheletro della settimana con le tue sedute e lo usi come base. Poi cambi ritmi, carichi e giorni per ogni atleta: niente fogli bianchi, niente schede uguali per tutti.',
    breve: 'I tuoi modelli', scena: 'settimana', pc: 'atleta', prova: 'Prova: adatta la domenica di Giulia.',
  },
  {
    titolo: 'Ogni seduta, scritta a modo tuo.',
    testo: 'Dati, durata, carico e blocchi in un\'unica schermata: cambi un esercizio e vedi subito quanto pesa. Corsa, palestra, ibrido o testo libero.',
    breve: 'Il builder', scena: 'builder', pc: 'builder', prova: 'Prova: apri un blocco.',
  },
  {
    titolo: 'Dillo a voce. Compila lui.',
    testo: 'Detta la modifica o scrivila. L\'IA mette in ordine quello che hai deciso tu; se non ti convince, annulli.',
    breve: 'A voce, con l\'IA', scena: 'ia', pc: 'builder', prova: 'Prova: premi «Modifica workout».',
  },
  {
    titolo: 'Di ogni atleta, il quadro completo.',
    testo: 'Aderenza, carico, fatica e commenti, uno accanto all\'altro. Ti accorgi di chi sta esagerando e di chi si è fermato.',
    breve: 'Ogni atleta', scena: 'atleta', pc: 'report', prova: 'Prova: apri un altro atleta.',
  },
]

/* ═══════════════════════════ L'indice ═══════════════════════════ */

// Le voci dell'indice a sinistra: l'apertura, i sei capitoli, le sezioni sotto.
const VOCI = [
  { id: 'inizio', nome: 'Inizio' },
  ...CAPITOLI.map((c, i) => ({ id: `lp-cap-${i + 1}`, nome: c.breve })),
  { id: 'lp-lavoro', nome: 'Chi fa cosa' },
  { id: 'lp-blocchi', nome: 'I blocchi' },
  { id: 'lp-orologio', nome: 'L\'orologio' },
  { id: 'lp-tv', nome: 'La TV in sala' },
  { id: 'lp-tutto', nome: 'Tutte le funzioni' },
  { id: 'lp-domande', nome: 'Domande' },
]
// Dove sta una voce nella pagina. I capitoli sono tratti di scroll: si salta al loro inizio.
const posizione = (id) => {
  if (id === 'inizio') return 0
  const el = document.getElementById(id)
  if (!el) return 0
  const y = el.getBoundingClientRect().top + window.scrollY
  return id.startsWith('lp-cap-') ? y + 2 : y - 72
}
const vaiA = (id) => window.scrollTo({ top: posizione(id), behavior: ridotto() ? 'auto' : 'smooth' })

function Indice() {
  const [aperto, setAperto] = useState(false)
  const [qui, setQui] = useState('inizio')
  // Solo su schermi stretti (Landing.css): in basso, sparisce mentre si scende e torna quando si risale.
  const [nascosto, setNascosto] = useState(true)
  useEffect(() => {
    let raf = 0, prima = window.scrollY
    const guarda = () => {
      raf = 0
      const y = window.scrollY + window.innerHeight * 0.35
      let ultima = 'inizio'
      for (const v of VOCI) if (posizione(v.id) <= y) ultima = v.id
      setQui(ultima)
      const passo = window.scrollY - prima
      if (window.scrollY < window.innerHeight * 0.5) setNascosto(true)
      else if (Math.abs(passo) > 6) setNascosto(passo > 0)
      if (Math.abs(passo) > 6) prima = window.scrollY
    }
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(guarda) }
    guarda()
    window.addEventListener('scroll', chiedi, { passive: true })
    const esc = (e) => { if (e.key === 'Escape') setAperto(false) }
    window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('scroll', chiedi); window.removeEventListener('keydown', esc); cancelAnimationFrame(raf) }
  }, [])
  const n = VOCI.findIndex((v) => v.id === qui)
  return (
    <>
      {aperto && <div className="lp-indice-velo" onClick={() => setAperto(false)} aria-hidden="true" />}
      <nav className={`lp-indice ${aperto ? 'aperto' : nascosto ? 'nascosto' : ''}`} aria-label="Indice della pagina">
        <button className="lp-indice-tasto" onClick={() => setAperto((a) => !a)} aria-expanded={aperto} aria-controls="lp-indice-lista">
          <List size={18} aria-hidden="true" />
          <span className="lp-indice-num">{String(n + 1).padStart(2, '0')}<i>/{String(VOCI.length).padStart(2, '0')}</i></span>
          <span className="lp-indice-barra" aria-hidden="true"><i style={{ '--letto': `${((n + 1) / VOCI.length) * 100}%` }} /></span>
        </button>
        <ol id="lp-indice-lista" className="lp-indice-lista" hidden={!aperto}>
          {VOCI.map((v, i) => (
            <li key={v.id}>
              <button className={v.id === qui ? 'qui' : ''} aria-current={v.id === qui ? 'location' : undefined}
                onClick={() => { setAperto(false); vaiA(v.id) }}>
                <span>{String(i + 1).padStart(2, '0')}</span>{v.nome}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </>
  )
}

/* ═══════════════════ Telefono e portatile, mossi dallo scroll ═══════════════════
   Due oggetti veri (LandingTelefono.jsx, LandingComputer.jsx): il telefono sta sempre
   davanti, alto quasi quanto la pagina; il portatile, dietro, gli fa da sfondo. */

// Le pose: una per l'apertura e una per capitolo. x in vw dal centro, y in vh, rotazioni in
// gradi, s = scala. `arco`: quanto oscilla in più mentre arriva a quella posa.
// Il telefono passa a sinistra in «I tuoi modelli» e «A voce»: altrove a sinistra del
// portatile ci sono i nomi degli atleti, da non coprire.
const alterna = (a, b, inizio) => [inizio, a, a, b, a, b, a]
const POSE = {
  largo: {
    tel: alterna({ x: 36, y: 4, rx: 4, ry: -22, rz: 2, s: 0.92, arco: 0 }, { x: 0, y: 4, rx: 4, ry: 20, rz: -2, s: 0.92, arco: -40 }, { x: 25, y: 0, rx: 4, ry: -20, rz: 3, s: 0.86, arco: 0 }),
    pc: alterna({ x: 17.5, y: -5, rx: -10, ry: 9, s: 0.92 }, { x: 22.5, y: -5, rx: -10, ry: -10, s: 0.94 }, { x: -5, y: 0, rx: -9, ry: 5, s: 1.02 }),
  },
  stretto: {
    tel: alterna({ x: 20, y: -4, rx: 4, ry: -18, rz: 2, s: 0.84, arco: 0 }, { x: -9, y: -4, rx: 4, ry: 18, rz: -2, s: 0.84, arco: -30 }, { x: 22, y: 0, rx: 4, ry: -18, rz: 3, s: 0.8, arco: 0 }),
    pc: alterna({ x: 0, y: -23, rx: -11, ry: 7, s: 1 }, { x: 6, y: -23, rx: -11, ry: -7, s: 1 }, { x: 0, y: 0, rx: -9, ry: 0, s: 1 }),
  },
}
// La parte di capitolo in cui un testo compare, e quella in cui svanisce.
const SFUMA = 0.13
const liscio = (t) => t * t * (3 - 2 * t)
const mescola = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]))

// Le molle: [secondi di risposta, smorzamento]. Lo spostamento si ferma senza rimbalzo,
// le rotazioni superano di poco e tornano: è quello che dà il peso all'oggetto.
const MOLLA_SPOSTA = [0.42, 1]
const MOLLA_GIRA = [0.6, 0.72]
const MOLLE = { rx: MOLLA_GIRA, ry: MOLLA_GIRA, rz: MOLLA_GIRA }
const PASSO = 1 / 120
// Quanto manca al giro intero più vicino: -30, 330 e 690 sono la stessa posa.
const scarto = (g) => g - Math.round(g / 360) * 360

// Porta la posa disegnata verso quella voluta, una molla per misura.
const insegui = (ora, vel, q, dt) => {
  for (let resto = dt; resto > 0; resto -= PASSO) {
    const h = Math.min(PASSO, resto)
    for (const x of Object.keys(ora)) {
      const [risposta, smorza] = MOLLE[x] ?? MOLLA_SPOSTA
      const w = (2 * Math.PI) / risposta
      vel[x] = (vel[x] ?? 0) + (w * w * (q[x] - ora[x]) - 2 * smorza * w * (vel[x] ?? 0)) * h
      ora[x] += vel[x] * h
    }
  }
}

// Titolo, riga e bottoni in testa alla pagina.
function Apertura({ aperta, nota }) {
  return (
    <>
      <h1 id="lp-titolo" className="lp-h1">Tu alleni.<br /><span className="lp-giallo">Al resto pensa {NOME_APP}.</span></h1>
      <p className="lp-sotto">
        Parti dai tuoi modelli e adatti ogni seduta al singolo atleta. {NOME_APP} aggiorna i calendari,
        avvisa e ti mostra chi ha bisogno di te.
        {aperta && ' Ti alleni da solo? Registri le tue sedute e segui il timer.'}
      </p>
      <div className="lp-cta">{aperta ? <Entra /> : <AzioniInvito />}<BadgeAppStore /></div>
      <p className="lp-nota">{aperta ? '' : 'L\'accesso per i coach è su invito. '}{nota}</p>
    </>
  )
}

function Scena({ aperta }) {
  const computer = useRef(null)
  const sezione = useRef(null)
  const oggetto = useRef(null)
  const alone = useRef(null)
  const vista = useRef(null)
  const testi = useRef(null)
  const scorri = useRef(null)
  // 0 = l'apertura (nessun testo di capitolo), poi 1…6.
  const [attivo, setAttivo] = useState(0)

  useEffect(() => {
    const el = sezione.current, ogg = oggetto.current
    if (!el || !ogg) return
    let raf = 0, visibile = true, ultimoTempo = 0, scPrima = null, spinta = 0, pTesto = null, fascia = 0
    // La posa disegnata insegue quella voluta con una molla per ogni misura: lo scroll la
    // sposta, la sua velocità la fa inclinare, il puntatore la fa guardare.
    let ora = null, oraPc = null
    const vel = {}, velPc = {}, memo = {}
    const mano = { dentro: false, px: 0, py: 0, vx: 0, vy: 0 }
    const giro = (tempo) => {
      raf = visibile ? requestAnimationFrame(giro) : 0
      const dt = Math.min(0.05, Math.max(0.001, (tempo - ultimoTempo) / 1000))
      ultimoTempo = tempo
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight
      const stretto = window.innerWidth < 860
      // Il tratto di scroll: prima l'apertura (alta A), poi un capitolo ogni C.
      // p = 0…1 nell'apertura, poi c + f nel capitolo c (f = 0…1).
      const apertura = el.querySelector('.lp-apertura'), primo = el.querySelector('.lp-capitolo')
      const A = apertura.offsetHeight, C = primo.offsetHeight
      const sc = Math.max(0, -r.top)
      const p = Math.min(6.999, sc < A ? sc / A : 1 + (sc - A) / C)
      const c = Math.floor(p), f = p - c
      const ultimo = CAPITOLI.length
      const tavola = POSE[stretto ? 'stretto' : 'largo']
      const pose = tavola.tel.map((x) => ({ ...x, dy: 0, z: 0 }))
      // All'inizio il telefono sta SOTTO i testi dell'apertura, qualunque sia la loro altezza.
      const fondo = scorri.current?.getBoundingClientRect().bottom ?? vh * 0.8
      // La vista comincia sotto la barra in alto finché non si scorre: il suo centro è più giù.
      const centro = Math.max(0, r.top) + vh / 2
      pose[0].y = ((fondo + 84 + ogg.offsetHeight * pose[0].s * 0.5) - centro) / vh * 100
      // Da telefono si vede SEMPRE intero: sta fra la barra in alto e il testo del suo capitolo,
      // appoggiato poco sopra, e si rimpicciolisce solo se lo schermo è troppo basso.
      if (stretto && testi.current && vista.current) {
        const alta = vista.current.offsetHeight, barra = document.querySelector('.lp-nav')?.offsetHeight ?? 0
        const sotto = parseFloat(getComputedStyle(testi.current).paddingBottom)
        testi.current.querySelectorAll('.lp-capitolo-testo').forEach((blocco, i) => {
          const base = alta - sotto - blocco.offsetHeight - 46
          const x = pose[i + 1]
          // 1.07: quanto cresce sullo schermo fra inclinazione, prospettiva e oscillazione.
          x.s = Math.min(x.s, (base - barra - 18) / (ogg.offsetHeight * 1.07))
          x.y = (base - (ogg.offsetHeight * x.s * 1.07) / 2 - alta / 2) / alta * 100
        })
      }
      // Su schermi molto larghi e bassi le distanze si stringono: i due restano vicini.
      const largoUtile = !stretto ? Math.min(1, (vh * 1.7) / window.innerWidth) : 1
      // Ogni posa resta ferma per più di metà capitolo, poi passa alla successiva.
      const t = liscio(Math.min(1, Math.max(0, (f - 0.58) / 0.42)))
      const fermo = ridotto()
      const arriva = pose[Math.min(ultimo, c + 1)]
      const q = fermo ? { ...pose[Math.min(ultimo, Math.round(p))], rx: 0, ry: 0, rz: 0 } : mescola(pose[Math.min(ultimo, c)], arriva, t)
      if (!fermo && c < ultimo) {
        // A metà del passaggio si allontana e oscilla: gira nello spazio, non sul posto.
        const onda = Math.sin(Math.PI * t)
        q.z -= onda * 90
        q.ry += onda * arriva.arco
        q.rx -= onda * 9
        q.rz += onda * (arriva.arco ? 7 : -7)
      }
      const raddrizza = (k) => { q.rx *= k; q.rz *= k; q.ry += scarto(q.ry) * (k - 1) }
      if (!fermo) {
        // Lo scroll veloce lo fa inclinare in avanti, come un oggetto che ha un peso.
        const v = scPrima === null ? 0 : (sc - scPrima) / dt / vh
        spinta += (Math.max(-1, Math.min(1, v / 3)) - spinta) * Math.min(1, dt * 7)
        q.rx += spinta * 13
        if (mano.dentro && t < 0.05) {
          // In mano: quasi dritto, si piega verso il puntatore e si avvicina un poco.
          raddrizza(0.35)
          q.rx -= mano.py * 10
          q.ry += mano.px * 15
          q.z += 40
        } else {
          q.rx += Math.cos(tempo / 1900) * 2.4 - mano.vy * 5
          q.ry += Math.sin(tempo / 1500) * 5 + mano.vx * 9
          q.dy += Math.sin(tempo / 1700) * 7
        }
      }
      q.x *= largoUtile
      scPrima = sc
      if (!ora || fermo) ora = { ...q }
      else insegui(ora, vel, q, dt)
      ogg.style.transform =
        `translate3d(${ora.x}vw, ${ora.y}vh, ${ora.z}px) translateY(${ora.dy}px) rotateX(${ora.rx}deg) rotateY(${ora.ry}deg) rotateZ(${ora.rz}deg) scale3d(${ora.s}, ${ora.s}, ${ora.s})`
      ogg.style.setProperty('--luce', (scarto(ora.ry) - ora.rx).toFixed(1))
      illumina(ogg, ora, memo)
      const pc = computer.current
      if (pc) {
        const pose = tavola.pc.map((x) => ({ ...x }))
        pose[0].y = ((fondo + 26 + pc.offsetHeight / 2) - centro) / vh * 100
        const k = fermo ? { ...pose[Math.min(ultimo, Math.round(p))] } : mescola(pose[Math.min(ultimo, c)], pose[Math.min(ultimo, c + 1)], t)
        k.apri = 13
        k.x *= largoUtile
        if (!fermo) {
          k.ry += mano.vx * 4 + Math.sin(tempo / 2300) * 1.2
          k.rx += Math.cos(tempo / 2700) * 0.8 - mano.vy * 2
        }
        // Al caricamento il coperchio si apre.
        if (!oraPc) oraPc = { ...k, apri: fermo ? 13 : -80 }
        if (fermo) oraPc = { ...k }
        else insegui(oraPc, velPc, k, dt)
        pc.style.transform = `translate3d(${oraPc.x}vw, ${oraPc.y}vh, 0) rotateX(${oraPc.rx}deg) rotateY(${oraPc.ry}deg) scale3d(${oraPc.s}, ${oraPc.s}, ${oraPc.s})`
        pc.style.setProperty('--apri', `${oraPc.apri.toFixed(2)}deg`)
      }
      // L'alone sta lontano, dietro: si muove meno del telefono, e si sente la distanza.
      if (alone.current) alone.current.style.transform = `translate3d(${ora.x * 0.75}vw, ${ora.y * 0.75}vh, 0)`
      // Il testo di un capitolo arriva verso la fine del precedente e sale appena con lo scroll
      // (--g da 0 a 1). Prima svanisce uno, poi compare l'altro (--o): mai due insieme, e
      // tornando indietro è lo stesso al contrario. `pTesto` ammorbidisce gli scatti della rotella.
      if (pTesto === null || fermo || Math.abs(p - pTesto) > 1) pTesto = p
      else pTesto += (p - pTesto) * Math.min(1, dt * 14)
      const n = pTesto < 0.8 ? 0 : Math.min(ultimo, Math.floor(pTesto + 0.2))
      setAttivo(n)
      if (testi.current) {
        const g = n ? pTesto - (n - 0.2) : 0
        const esce = n === ultimo ? 1 : (1 - g) / SFUMA
        testi.current.style.setProperty('--g', fermo ? 0.5 : g.toFixed(4))
        testi.current.style.setProperty('--o', fermo ? 1 : liscio(Math.max(0, Math.min(1, g / SFUMA, esce))).toFixed(3))
      }
      // Su telefono il telefono sfuma prima della fascia del testo, anche quando si avvicina.
      const scritto = testi.current?.querySelector('.attivo')
      // Dal fondo della vista, non dello schermo: in coda la vista sale, e il telefono spariva.
      const alta = scritto && vista.current ? vista.current.getBoundingClientRect().bottom - scritto.getBoundingClientRect().top + 8 : 0
      fascia += (alta - fascia) * (fermo || !fascia ? 1 : Math.min(1, dt * 8))
      if (vista.current) vista.current.style.setProperty('--fascia', `${fascia.toFixed(1)}px`)
    }
    raf = requestAnimationFrame(giro)
    // Fuori dallo schermo il giro si ferma.
    const io = new IntersectionObserver(([e]) => {
      visibile = e.isIntersecting
      if (visibile && !raf) raf = requestAnimationFrame(giro)
    })
    io.observe(el)
    const limita = (n) => Math.max(-1, Math.min(1, n))
    const muovi = (e) => {
      const b = ogg.getBoundingClientRect()
      mano.px = limita(((e.clientX - b.left) / b.width - 0.5) * 2)
      mano.py = limita(((e.clientY - b.top) / b.height - 0.5) * 2)
    }
    // Anche da lontano il telefono segue il puntatore, di poco.
    const guarda = (e) => {
      mano.vx = limita((e.clientX / window.innerWidth - 0.5) * 2)
      mano.vy = limita((e.clientY / window.innerHeight - 0.5) * 2)
    }
    const entra = () => { mano.dentro = true }
    const esce = () => { mano.dentro = false }
    const puoPassare = window.matchMedia?.('(hover: hover)').matches
    if (puoPassare) {
      ogg.addEventListener('pointerenter', entra)
      ogg.addEventListener('pointerleave', esce)
      ogg.addEventListener('pointermove', muovi)
      window.addEventListener('pointermove', guarda, { passive: true })
    }
    return () => {
      cancelAnimationFrame(raf); io.disconnect()
      ogg.removeEventListener('pointerenter', entra); ogg.removeEventListener('pointerleave', esce); ogg.removeEventListener('pointermove', muovi)
      window.removeEventListener('pointermove', guarda)
    }
  }, [])

  return (
    <section className="lp-scena" ref={sezione} aria-labelledby="lp-titolo">
      <div className="lp-scena-palco">
        <div className={`lp-scena-vista ${attivo ? 'con-testo' : ''}`} ref={vista}>
          <div className="lp-alone" ref={alone} aria-hidden="true" />
          <div className="lp-tel-palco">
            <Computer oggetto={computer} schermo={CAPITOLI[Math.max(1, attivo) - 1].pc} pronti={CAPITOLI.slice(0, attivo + 1).map((c) => c.pc)} />
            <Telefono oggetto={oggetto} etichetta={attivo > 0}>
              <AppFinta scena={CAPITOLI[Math.max(1, attivo) - 1].scena} suggerisci={attivo > 0} />
            </Telefono>
          </div>
          <div className="lp-testi" ref={testi}>
            {CAPITOLI.map((c, i) => (
              <div key={c.titolo} className={`lp-capitolo-testo ${attivo === i + 1 ? 'attivo' : ''}`} aria-hidden={attivo !== i + 1}>
                <h2 className="lp-h2">{c.titolo}</h2>
                <p className="lp-sotto">{c.testo}</p>
                <p className="lp-prova"><Pointer size={15} aria-hidden="true" /> {c.prova}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="lp-apertura">
        <Apertura aperta={aperta} nota="Il telefono qui sotto è una demo: provalo." />
        <button className="lp-scorri" ref={scorri} onClick={() => vaiA('lp-cap-1')}>Scorri <ChevronDown size={18} aria-hidden="true" /></button>
      </div>

      {/* I capitoli sono solo spazio da scorrere: i loro testi stanno fermi
          nella vista, impilati, e si danno il cambio (come su aster.video). */}
      {CAPITOLI.map((c, i) => <div key={c.titolo} id={`lp-cap-${i + 1}`} className="lp-capitolo" aria-hidden="true" />)}
      {/* Un po' di coda: l'ultimo capitolo ha il tempo di avvicinarsi e tornare. */}
      <div className="lp-capitolo-coda" aria-hidden="true" />
    </section>
  )
}

/* ═══════════════════════════ Chi fa cosa ═══════════════════════════ */

// A sinistra il gesto del coach, a destra il lavoro che non deve più fare a mano.
const CHI_FA_COSA = [
  ['Parti da un tuo modello', 'Prepara il calendario con le tue sedute, pronte da cambiare.'],
  ['Lo adatti a ogni atleta', 'Ricalcola durata e carico mentre scrivi. La modifica vale per quella persona, il modello resta com\'è.'],
  ['Premi Assegna', 'Mette ogni seduta nel calendario giusto e avvisa gli atleti.'],
  ['Alleni', 'Raccoglie fatica, note e vocali di chi ha finito, con i dati di Garmin e Apple Watch.'],
  ['Guardi il report', 'Ha già messo in fila aderenza, carico e sforzo, con in testa chi va seguito.'],
  ['Chiedi «chi non si allena da 5 giorni?»', 'Cerca fra atleti, allenamenti e note, e ti apre la scheda giusta.'],
  ['Hai qualcosa da dire a tutti', 'Manda il messaggio alla squadra e lo tiene in bacheca.'],
]

function SezioneLavoro() {
  return (
    <section className="lp-sezione" id="lp-lavoro" aria-labelledby="lp-lavoro-t">
      <div className="lp-sezione-testa">
        <h2 id="lp-lavoro-t" className="lp-h2">Le decisioni sono tue. Il lavoro intorno, no.</h2>
        <p className="lp-sotto">Il metodo resta il tuo: {NOME_APP} non decide gli allenamenti. Toglie di mezzo tutto quello che fai a mano prima e dopo.</p>
      </div>
      <dl className="lp-patto">
        <div className="lp-patto-testa" aria-hidden="true"><span>Tu</span><img src={logo} alt="" /></div>
        {CHI_FA_COSA.map(([tu, lui]) => <div key={tu}><dt>{tu}</dt><dd>{lui}</dd></div>)}
      </dl>
    </section>
  )
}

/* ═══════════════════════════ Tutte le funzioni ═══════════════════════════ */

// ⚠️ Solo funzioni accese per tutti (`funzioni_app`): niente centri, challenge né scarpe.
const FUNZIONI = [
  ['Programmare', [
    'Modelli di settimane, allenamenti e blocchi',
    'Ogni seduta si adatta al singolo atleta',
    'Corsa con ritmi e zone, ripetute libere',
    'Palestra con serie, carichi, RIR e superserie',
    'Ibrido con EMOM, AMRAP, For Time e ON/OFF',
    'IA a voce o a parole',
  ]],
  ['Assegnare', [
    'A una persona, a un gruppo o a un team',
    'Su più date in un colpo solo',
    'Notifica sul telefono di ogni atleta',
    'Sedute sugli orologi Garmin',
    'Scheda in PDF con il tuo nome e le tue note',
    'Messaggi a tutta la squadra',
  ]],
  ['Seguire', [
    'Fatica, note e vocali a fine seduta',
    'Attività e recupero da Garmin e Apple Watch',
    'Aderenza, carico e sforzo di ogni atleta',
    'Report della settimana e dei mesi',
    'Ricerca a parole fra atleti e allenamenti',
    'Sfide fra gli atleti di un team',
  ]],
  ['Per chi si allena', [
    'Timer guidato, blocco dopo blocco',
    'Allenamento anche senza rete',
    'Sedute da spostare quando serve',
    'Gare Hyrox e di corsa nel calendario',
    'Record personali e medaglie',
    '«Come stai oggi?» prima di iniziare',
  ]],
]

// Da telefono i quattro gruppi stanno chiusi e si aprono con un tocco; più larghi, sono sempre aperti.
const STRETTO = '(max-width: 640px)'
function useStretto() {
  const [stretto, setStretto] = useState(() => !!window.matchMedia?.(STRETTO)?.matches)
  useEffect(() => {
    const m = window.matchMedia?.(STRETTO)
    if (!m?.addEventListener) return
    const su = () => setStretto(m.matches)
    m.addEventListener('change', su)
    return () => m.removeEventListener('change', su)
  }, [])
  return stretto
}

function GruppoFunzioni({ nome, voci, stretto }) {
  const [aperto, setAperto] = useState(false)
  const id = useId()
  return (
    <div>
      <h3 className="lp-h3">
        {stretto
          ? <button className="lp-gruppo-tasto" aria-expanded={aperto} aria-controls={id} onClick={() => setAperto((a) => !a)}>
              {nome}<span>{voci.length} funzioni</span><Plus size={20} aria-hidden="true" />
            </button>
          : nome}
      </h3>
      <ul id={id} hidden={stretto && !aperto}>{voci.map((v) => <li key={v}>{v}</li>)}</ul>
    </div>
  )
}

function SezioneTutto() {
  const stretto = useStretto()
  return (
    <section className="lp-sezione" id="lp-tutto" aria-labelledby="lp-tutto-t">
      <div className="lp-sezione-testa">
        <h2 id="lp-tutto-t" className="lp-h2">Tutto quello che c'è dentro.</h2>
        <p className="lp-sotto">Dalla prima seduta scritta al resoconto dell'atleta, senza passare da fogli di calcolo e chat.</p>
      </div>
      <div className="lp-funzioni">
        {FUNZIONI.map(([nome, voci]) => (
          <GruppoFunzioni key={nome} nome={nome} voci={voci} stretto={stretto} />
        ))}
      </div>
    </section>
  )
}

/* ═══════════════════════════ I blocchi ═══════════════════════════ */

function SezioneBlocchi() {
  const [scelto, setScelto] = useState(2)
  const pannello = useRef(null)
  const visto = useInVista(pannello, { soglia: 0.3, unaVolta: true })
  const t = TIPI_BLOCCO[scelto]

  return (
    <section className="lp-sezione" id="lp-blocchi" aria-labelledby="lp-blocchi-t">
      <div className="lp-sezione-testa">
        <h2 id="lp-blocchi-t" className="lp-h2 lp-h2-medio">Parla già la tua lingua.</h2>
        <p className="lp-sotto">EMOM, AMRAP, ripetute, superserie: non devi spiegarli in una nota. Scegli un blocco e guarda com'è fatto.</p>
      </div>
      <div className={`lp-tipi ${visto ? 'visto' : ''}`} ref={pannello}>
        <div className="lp-tipi-elenco" role="radiogroup" aria-label="Tipo di blocco">
          {TIPI_BLOCCO.map((b, i) => (
            <button key={b.tipo} role="radio" aria-checked={i === scelto} onClick={(e) => { setScelto(i); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: ridotto() ? 'auto' : 'smooth' }) }}
              className={i === scelto ? 'attivo' : ''}>{b.tipo}</button>
          ))}
        </div>
        <div className="lp-tipo-vista">
          <BloccoApp key={t.tipo} t={t} />
        </div>
      </div>

      <div className="lp-coppia lp-coppia-una">
        <ProfiloCorsa />
        <SchedaPalestra />
      </div>
    </section>
  )
}

// Un blocco come nella scheda dell'app (`BloccoScheda`): spina, didascalia, durata, esercizi.
// Sotto, la sua forma nel tempo, disegnata come le colonne del Report (VolumeZone).
function BloccoApp({ t }) {
  const calmo = t.tipo === 'WarmUp' || t.tipo === 'Rest'
  return (
    <>
      <div className={`lp-carta lp-blocco ${calmo ? 'calmo' : ''}`}>
        <div className="lp-blocco-testa">
          <span><b>{t.tipo}</b><small>{[BLOCK_HINT[t.tipo], t.param].filter(Boolean).join(' · ')}</small></span>
          <strong>{t.durata}</strong>
        </div>
        {t.esercizi.map(([nome, misura, intensita], i) => (
          <div key={nome} className="lp-riga">
            <span className="lp-tondino">{i + 1}</span>
            <span><b>{nome}</b><small>{misura}</small></span>
            <em>{intensita}/10</em>
          </div>
        ))}
        <p className="lp-blocco-spiega">{t.spiega}</p>
      </div>
      <div className="lp-riquadro" aria-hidden="true">
        <div className="lp-riquadro-testa"><b>Nel tempo</b>
          {!calmo && <span className="lp-legenda"><i />Lavoro{t.forma.some(([, k]) => k === 'riposo') && <><i className="riposo" />Recupero</>}{t.forma.some(([, k]) => k === 'cap') && <><i className="cap" />Margine</>}</span>}
        </div>
        <div className="lp-colonne">{t.forma.map(([d, k], i) => <i key={i} className={k} style={{ flexGrow: d, '--i': i }} />)}</div>
        <div className="lp-asse"><span>0:00</span><span>{t.durata}</span></div>
      </div>
    </>
  )
}

const FASI_CORSA = [['Riscaldamento', '12 min', 'Z2'], ['Corsa', '4 min', 'Z3'], ['Corsa', '3 min', 'Z2'], ['Defaticamento', '6 min', 'Z1']]
const FaseCorsa = ({ fase: [nome, quanto, zona] }) => (
  <div className="lp-riga"><span><b>{nome}</b><small>{quanto}</small></span><em>{zona}</em></div>
)

function ProfiloCorsa() {
  const ref = useRef(null)
  const visto = useInVista(ref, { soglia: 0.25, unaVolta: true })
  const tot = PROFILO_CORSA.reduce((a, [m]) => a + m, 0)
  // I minuti in Z1, Z2 e Z3, come l'«Intensità del periodo» del Report.
  const minuti = [1, 2, 3].map((z) => PROFILO_CORSA.reduce((a, [m, y]) => a + (y === z ? m : 0), 0))
  return (
    <div ref={ref} className={`lp-corsa ${visto ? 'visto' : ''}`}>
      <div className="lp-corsa-sx">
        <h3 className="lp-h3">La corsa, con le ripetute come le pensi.</h3>
        <p className="lp-testo">Sequenze libere, ritmo al chilometro o zone. Le ripetute si combinano come vuoi, anche con più ritmi nello stesso giro.</p>
        <div className="lp-fasi">
          <FaseCorsa fase={FASI_CORSA[0]} />
          <div className="lp-ripeti">
            <span className="lp-linguetta"><Repeat size={14} strokeWidth={3} aria-hidden="true" />3x</span>
            <div className="lp-carta"><FaseCorsa fase={FASI_CORSA[1]} /><FaseCorsa fase={FASI_CORSA[2]} /></div>
          </div>
          <FaseCorsa fase={FASI_CORSA[3]} />
        </div>
      </div>
      <div className="lp-riquadro">
        <div className="lp-riquadro-testa"><b>Zone della seduta</b><span>{tot} min</span></div>
        <div className="lp-colonne lp-colonne-alte" role="img" aria-label="Profilo: riscaldamento in Z2, tre ripetute 4 minuti Z3 e 3 minuti Z2, defaticamento in Z1">
          {PROFILO_CORSA.map(([m, z], i) => <i key={i} style={{ flexGrow: m, '--i': i, height: `${[0, 34, 60, 92][z]}%`, background: COLORI_ZONE[z - 1] }} />)}
        </div>
        <div className="lp-asse"><span>0′</span><span>{tot}′</span></div>
        <div className="lp-quote" aria-hidden="true">{minuti.map((m, i) => <i key={i} style={{ flexGrow: m, background: COLORI_ZONE[i] }} />)}</div>
        <p className="lp-legenda">{minuti.map((m, i) => <span key={i}><i style={{ background: COLORI_ZONE[i] }} />Z{i + 1} <b>{Math.round(m / tot * 100)}%</b></span>)}</p>
      </div>
    </div>
  )
}

// Due gruppi di esempio, con gli stessi campi della scheda Gym dell'app (`SchedaGymUI`).
const PALESTRA = [
  { id: 'a', titolo: 'Superserie', sotto: '3 giri · rec 1:30 · senza pausa fra gli esercizi', serie: ['Giro 1', 'Giro 2', 'Giro 3'], recupero: 90,
    esercizi: [['A1', 'Panca piana con bilanciere', '8–12 reps · 60 kg · RIR 2'], ['A2', 'Rematore con manubrio', '10 reps · 24 kg · RIR 2']] },
  { id: 'b', serie: ['1', '2', '3', '4', '5'], recupero: 120,
    esercizi: [['B', 'Squat con bilanciere', '5 × 5 · 100 kg · RIR 1 · rec 2:00']] },
]

function SchedaPalestra() {
  const ref = useRef(null)
  const inVista = useInVista(ref, { soglia: 0.25 })
  // Le serie si spuntano davvero, e il recupero parte come nell'app: mai dopo l'ultima.
  const [fatte, setFatte] = useState(['a0', 'a1'])
  const [rec, setRec] = useState({ resta: 72, totale: 90 })
  const corre = inVista && !!rec && rec.resta > 0
  useEffect(() => {
    if (!corre) return
    const t = setInterval(() => setRec((r) => r && { ...r, resta: r.resta - 1 }), 1000)
    return () => clearInterval(t)
  }, [corre])
  const spunta = (g, i) => {
    const k = g.id + i, gia = fatte.includes(k)
    setFatte((f) => (gia ? f.filter((x) => x !== k) : [...f, k]))
    if (!gia) setRec(i < g.serie.length - 1 ? { resta: g.recupero, totale: g.recupero } : null)
  }
  return (
    <div className="lp-corsa lp-palestra" ref={ref}>
      <div className="lp-corsa-sx">
        <h3 className="lp-h3">La palestra, serie per serie.</h3>
        <p className="lp-testo">Carichi, recuperi, RIR, superserie e circuiti. L'atleta spunta la serie e il recupero parte da solo.</p>
        <div className={`lp-recupero ${rec ? '' : 'fermo'}`}>
          <IconaTimer size={20} aria-hidden="true" />
          <span><small>{!rec ? 'Gruppo finito' : rec.resta > 0 ? 'Recupero' : 'Si riparte'}</small><b>{mmss(rec?.resta ?? 0)}</b></span>
          <i style={{ transform: `scaleX(${rec ? rec.resta / rec.totale : 0})` }} />
        </div>
      </div>
      <div className="lp-gruppi">
        {PALESTRA.map((g) => (
          <div key={g.id} className="lp-carta lp-gruppo-gym">
            {g.titolo && <p className="lp-gruppo-titolo">{g.titolo}<small>{g.sotto}</small></p>}
            {g.esercizi.map(([n, nome, misura]) => (
              <div key={n} className="lp-esercizio"><span className="lp-tondino">{n}</span><span><b>{nome}</b><small>{misura}</small></span></div>
            ))}
            <div className="lp-serie" role="group" aria-label={`Serie di ${g.esercizi.map((e) => e[1]).join(' e ')}`}>
              {g.serie.map((nome, i) => {
                const si = fatte.includes(g.id + i)
                return (
                  <button key={nome} aria-pressed={si} aria-label={g.titolo ? nome : `Serie ${nome}`} onClick={() => spunta(g, i)}>
                    {si && <Check size={14} strokeWidth={3} aria-hidden="true" />}{nome}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══════════════════════════ La TV ═══════════════════════════ */

// Il timer guidato di un blocco ON/OFF: 40 s di lavoro, 20 di pausa, otto round.
const SEQUENZA = Array.from({ length: 16 }, (_, i) => {
  const round = Math.floor(i / 2) + 1
  const [compito] = STAZIONI[(round - 1) % STAZIONI.length]
  return i % 2
    ? { tipo: 'riposo', etichetta: 'OFF', compito: 'Recupera', round, dur: 20 }
    : { tipo: 'lavoro', etichetta: 'ON', compito, round, dur: 40 }
})

function useTimer(attivo, parteDa = 2) {
  const [stato, setStato] = useState({ idx: parteDa, left: 31 })
  useEffect(() => {
    if (!attivo) return
    const t = setInterval(() => {
      setStato(({ idx, left }) => (left > 1
        ? { idx, left: left - 1 }
        : { idx: (idx + 1) % SEQUENZA.length, left: SEQUENZA[(idx + 1) % SEQUENZA.length].dur }))
    }, 1000)
    return () => clearInterval(t)
  }, [attivo])
  const passo = SEQUENZA[stato.idx]
  return { passo, prossimo: SEQUENZA[(stato.idx + 1) % SEQUENZA.length], left: stato.left, frazione: stato.left / passo.dur }
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// Cifre che rotolano: ogni cifra cambiata rientra dall'alto.
function Cifre({ testo, className = '' }) {
  return (
    <span className={`lp-cifre ${className}`} aria-label={testo}>
      {testo.split('').map((c, i) => (
        <span key={`${i}-${c}`} className={c === ':' ? 'lp-due-punti' : 'lp-cifra'} aria-hidden="true">{c}</span>
      ))}
    </span>
  )
}

const CODICE = '4821'

function SezioneTV() {
  const ref = useRef(null)
  const visto = useInVista(ref, { soglia: 0.35, unaVolta: true })
  const inVista = useInVista(ref, { soglia: 0.2 })
  const [cifre, setCifre] = useState(0)
  const acceso = cifre >= 4
  const t = useTimer(acceso && inVista)

  useEffect(() => {
    if (!visto) return
    let vivo = true
    ;(async () => {
      await attesa(700)
      for (let i = 1; i <= 4 && vivo; i++) { setCifre(i); await attesa(420) }
    })()
    return () => { vivo = false }
  }, [visto])

  const riposo = t.passo.tipo === 'riposo'
  const colore = riposo ? COLORI.riposo : COLORI.hyrox
  // La riga accesa: la stazione in corso, o quella che viene durante la pausa.
  const stazione = (t.passo.round - (riposo ? 0 : 1)) % STAZIONI.length
  return (
    <section className="lp-sezione lp-sezione-tv" id="lp-tv" ref={ref} aria-labelledby="lp-tv-t">
      <div className="lp-sezione-testa">
        <h2 id="lp-tv-t" className="lp-h2">In sala, il cronometro lo tiene la TV.</h2>
        <p className="lp-sotto">
          Apri la schermata TV sul televisore della palestra e collegala dal telefono con quattro cifre o con il QR.
          Tempo, esercizio e chi si sta allenando si leggono da lontano: tu guardi le persone.
        </p>
      </div>

      <div className="lp-tv-riga">
        <div className="lp-tv">
          <div className={`lp-tv-schermo ${acceso ? 'acceso' : ''}`}>
            <div className="lp-tv-attesa" aria-hidden={acceso}>
              <div className="lp-tv-logo"><img src={logo} alt={NOME_APP} /> <span>TV</span></div>
              <div className="lp-tv-attesa-nota"><b>Trasmetti sulla TV</b>Apri l'allenamento sul telefono, tocca l'icona della TV e inserisci questo codice.</div>
              <div className="lp-tv-codice">
                {CODICE.split('').map((c, i) => <span key={i} className={i < cifre ? 'preso' : ''}>{c}</span>)}
              </div>
            </div>
            <div className="lp-tv-live" aria-hidden={!acceso} style={{ '--tinta': colore }}>
              <div className="lp-tv-testa"><img src={logo} alt="" /><span>ON/OFF Engine</span><em>TV {CODICE}</em></div>
              <div className="lp-tv-timer">
                <div>
                  <div className="lp-tv-et"><i />{t.passo.etichetta} · Round {t.passo.round} di 8</div>
                  <div className="lp-tv-compito">{t.passo.compito}</div>
                  <div className="lp-tv-poi"><b>Poi</b>{t.passo.tipo === 'lavoro' ? 'Recupera' : t.prossimo.compito}</div>
                </div>
                <Cifre testo={mmss(t.left)} className="lp-tv-tempo" />
              </div>
              <div className="lp-tv-linea"><i style={{ width: `${(1 - t.frazione) * 100}%` }} /></div>
              <div className="lp-tv-carosello">
                <div className="lp-tv-carta"><div className="lp-tv-carta-t"><em>1</em><span>8:00</span></div><h4>WarmUp</h4><small>Riscaldamento</small></div>
                <div className={`lp-tv-carta ora ${riposo ? 'riposo' : ''}`}>
                  <div className="lp-tv-carta-t"><em>2</em>{riposo && <strong>Riposo</strong>}<span>8:00</span></div>
                  <h4>ON/OFF</h4><small>Lavoro e recupero</small>
                  <ul>
                    {STAZIONI.map(([nome, dati], i) => (
                      <li key={nome} className={i !== stazione ? '' : riposo ? 'poi' : 'adesso'}>
                        <i>{i + 1}</i>{riposo && i === stazione && <em>Poi</em>}<b>{nome}</b><span>{dati}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lp-tv-carta"><div className="lp-tv-carta-t"><em>3</em><span>5:00</span></div><h4>Cash Out</h4><small>Blocco di chiusura</small></div>
              </div>
            </div>
          </div>
          <div className="lp-tv-piede" aria-hidden="true" />
        </div>

        <div className="lp-tv-lato">
          <div className="lp-collega">
            <div className="lp-collega-t">Collega TV</div>
            <div className="lp-collega-caselle" aria-label={`Codice ${CODICE.slice(0, cifre)}`}>
              {CODICE.split('').map((c, i) => (
                <span key={i} className={i < cifre ? 'piena' : i === cifre ? 'cursore' : ''}>{i < cifre ? c : ''}</span>
              ))}
            </div>
            <div className={`lp-collega-ok ${acceso ? 'dentro' : ''}`}><Check size={15} aria-hidden="true" /> TV collegata</div>
          </div>
          <Link to="/tv" className="lp-btn lp-btn-secondario lp-btn-largo"><Tv size={18} aria-hidden="true" /> Apri la schermata TV <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════ Domande ═══════════════════════════ */

function SezioneDomande({ aperta }) {
  return (
    <section className="lp-sezione" id="lp-domande" aria-labelledby="lp-faq-t">
      <div className="lp-sezione-testa">
        <h2 id="lp-faq-t" className="lp-h2">Domande dei coach.</h2>
      </div>
      <div className="lp-faq">
        {faq(aperta).map((f) => (
          <details key={f.d} className="lp-domanda">
            <summary><h3>{f.d}</h3><Plus size={20} aria-hidden="true" /></summary>
            <p>{f.r}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

/* ═══════════════════════════ Entra ═══════════════════════════ */

// Con la registrazione aperta, l'unico invito della pagina: un bottone grande
// che porta alla registrazione guidata (/registrati), e sotto la riga che dice
// cosa c'è dietro. Lì il passo dell'account fa sia creare un account sia
// accedere: «Accedi» non serve a parte.
function Entra() {
  return (
    <div className="lp-entra">
      <Link to="/registrati" className="lp-btn lp-btn-primario lp-btn-grande">{ETICHETTA_ENTRA} <ArrowRight size={20} aria-hidden="true" /></Link>
      <span className="lp-entra-sotto">Registrati o accedi</span>
    </div>
  )
}

// Su invito (registrazione chiusa): i due bottoni di sempre.
function AzioniInvito() {
  return (
    <div className="lp-azioni lp-azioni-centro">
      <Link to="/login" className="lp-btn lp-btn-primario"><LogIn size={18} aria-hidden="true" /> Accedi</Link>
      <Link to="/tv" className="lp-btn lp-btn-secondario"><Tv size={18} aria-hidden="true" /> Schermata TV</Link>
    </div>
  )
}

// Il badge UFFICIALE di Apple, in italiano, senza modifiche (le regole di
// Apple chiedono di non ridisegnarlo): public/apple/scarica-su-app-store.svg,
// scaricato da toolbox.marketingtools.apple.com il 14/12/2026. Niente Google
// Play finché l'app non è pubblicata lì (vedi «A chi parla» in landing.md).
function BadgeAppStore({ piccolo = false }) {
  const url = urlAppStore()
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`lp-badge ${piccolo ? 'lp-badge-piccolo' : ''}`}>
      <img src="/apple/scarica-su-app-store.svg" alt="Scarica su App Store" />
    </a>
  )
}

/* ═══════════════════════════ Pagina ═══════════════════════════ */

export default function Landing() {
  // `true` solo a stato `tutti`; finché non si sa (null) e da spenta, la pagina di sempre.
  const aperta = useFunzione('registrazione_aperta') === true
  useTestaPagina(aperta)
  const [scorso, setScorso] = useState(false)
  useEffect(() => {
    const su = () => setScorso(window.scrollY > 8)
    su()
    window.addEventListener('scroll', su, { passive: true })
    return () => window.removeEventListener('scroll', su)
  }, [])

  return (
    <div className="lp">
      <header className={`lp-nav ${scorso ? 'scorso' : ''}`}>
        <Link to="/" className="lp-logo" aria-label={NOME_APP}><img src={logo} alt="" /></Link>
        <nav className="lp-nav-azioni" aria-label="Accesso">
          <Link to="/tv" className="lp-btn lp-btn-piccolo lp-btn-secondario"><Tv size={16} aria-hidden="true" /><span>Schermata TV</span></Link>
          {aperta
            ? <Link to="/registrati" className="lp-btn lp-btn-piccolo lp-btn-primario" aria-label={ETICHETTA_ENTRA}><span>Entra<span className="lp-solo-largo"> in {NOME_APP}</span></span></Link>
            : <Link to="/login" className="lp-btn lp-btn-piccolo lp-btn-primario"><LogIn size={16} aria-hidden="true" /><span>Accedi</span></Link>}
        </nav>
      </header>

      <Indice />
      <main>
        <Scena aperta={aperta} />
        <SezioneLavoro />
        <SezioneBlocchi />
        <SezioneOrologio />
        <SezioneTV />
        <SezioneTutto />
        <SezioneDomande aperta={aperta} />

        <section className="lp-chiusura" aria-labelledby="lp-chiudi-t">
          <h2 id="lp-chiudi-t" className="lp-h1 lp-h1-chiusura">Meno tempo sui fogli.<br /><span className="lp-giallo">Più tempo con gli atleti.</span></h2>
          <div className="lp-cta">{aperta ? <Entra /> : <AzioniInvito />}<BadgeAppStore /></div>
        </section>
      </main>

      <footer className="lp-piede">
        <span className="lp-logo lp-logo-piccolo"><img src={logo} alt={NOME_APP} /></span>
        <span>Corsa, palestra e ibrido: tu alleni, al resto pensa {NOME_APP}</span>
        <BadgeAppStore piccolo />
        <span className="lp-piede-legale">
          <a href="/termini">Termini e condizioni</a>
          <a href="/privacy">Privacy</a>
        </span>
      </footer>
    </div>
  )
}
