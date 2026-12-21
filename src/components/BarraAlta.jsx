import { Fragment, lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, Plus, Search } from 'lucide-react'
import { useAuth } from '../App'
import { useExtra } from '../useExtra'
import { useMieiCentri } from '../useMieiCentri'
import Logo from './Logo'
import { leggiJson } from '../lib/offlineQueue'
import { chiaveVisuale } from '../lib/visualeHome'

// La barra della versione desktop, IN ALTO (02/12/2026, richiesta del
// committente): prima era una colonna a sinistra (BarraLaterale, fase 2 di
// docs/piano-web-desktop.md). L'impostazione è quella di una dashboard: logo a
// sinistra, le voci in una capsula di pillole al centro, a destra ricerca,
// «Crea workout» e l'avatar che porta alle Impostazioni.
// Si carica pigra da App.jsx: chi apre l'app dal telefono non la scarica mai.
// Non è `sticky`: le pagine desktop hanno già i loro pannelli fermi in alto
// (filtri dell'Archivio, colonna del builder), che le finirebbero sotto.
//
// Sotto i 1024px (l'iPhone Duo aperto: 951pt meno gli 84 della fotocamera, dal
// 10/12/2026) tutto si stringe con `max-lg:` — pillole e bottoni (il logo no) — e le
// voci meno usate (Messaggi, Extra; Analisi dal 17/12/2026 sta dentro il Report) vanno nel menu «Altro» (il box no: sta dopo Home):
// tutte in fila non ci stavano, e le ultime finivano fuori senza che si vedesse.
// Sul web sotto i 1024 la barra non c'è, quindi questo vale solo per l'app.
//
// ⚠️ La ricerca vive QUI, non solo nella Home: sul desktop ⌘K deve aprirla da
// qualunque pagina. Il foglio è lo stesso `RicercaCoach` del telefono.

const RicercaCoach = lazy(() => import('./RicercaCoach'))

// `guida`: il nome che il tutorial del coach cerca (capitolo1.js): gli stessi
// della tab bar del telefono. La Libreria qui non c'è: si accende Modelli (`nav-modelli`).
const VOCI = [
  { a: '/', etichetta: 'Home', esatta: true, guida: 'nav-home' },
  { a: '/calendar', etichetta: 'Calendario', guida: 'nav-calendario' },
  { a: '/athletes', etichetta: 'Atleti', guida: 'nav-atleti' },
  { a: '/modelli', etichetta: 'Modelli', guida: 'nav-modelli' },
  { a: '/report', etichetta: 'Report' },
  { a: '/archive', etichetta: 'Archivio' },
  { a: '/messaggi', etichetta: 'Messaggi', altro: true },
]

const STRETTO = '(max-width: 1023px)'
function useStretto() {
  const [stretto, setStretto] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(STRETTO).matches)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(STRETTO)
    const cambia = () => setStretto(mq.matches)
    cambia()
    mq.addEventListener?.('change', cambia)
    return () => mq.removeEventListener?.('change', cambia)
  }, [])
  return stretto
}

const pillola = ({ isActive }) =>
  `shrink-0 h-10 px-3 xl:px-4 max-lg:h-9 max-lg:px-2.5 max-lg:text-[12.5px] rounded-full inline-flex items-center text-[13px] xl:text-[13.5px] whitespace-nowrap transition-colors ${
    isActive ? 'bg-white text-black font-extrabold' : 'text-gray-300 font-semibold hover:text-white hover:bg-white/[.06]'}`

const TONDO = 'w-11 h-11 max-lg:w-10 max-lg:h-10 shrink-0 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center transition'

/** «Altro»: le voci che sotto i 1024px non stanno in fila. Il menu esce in un
 *  portale, perché la capsula delle voci scorre (`overflow-x-auto`) e lo taglierebbe. */
function Altro({ voci }) {
  // Il rettangolo del bottone, preso al tocco: dice dove aprire il menu (null = chiuso).
  const [r, setR] = useState(null)
  const aperto = !!r
  const chiudi = () => setR(null)
  const { pathname } = useLocation()
  const attivo = voci.some(v => pathname === v.a || pathname.startsWith(`${v.a}/`))
  return (
    <>
      <button type="button" onClick={(e) => { const box = e.currentTarget.getBoundingClientRect(); setR(x => (x ? null : box)) }} aria-expanded={aperto} aria-haspopup="menu"
        className={pillola({ isActive: attivo }) + ' gap-1'}>
        Altro<ChevronDown size={14} aria-hidden="true" />
      </button>
      {aperto && createPortal(
        <div className="fixed inset-0 z-[90]" onClick={chiudi}>
          <div role="menu" onClick={(e) => e.stopPropagation()}
            style={{ top: r.bottom + 8, left: Math.max(8, r.right - 200) }}
            className="modal-transition absolute w-[200px] p-1.5 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] shadow-2xl flex flex-col gap-0.5">
            {voci.map(v => (
              <NavLink key={v.a} to={v.a} replace state={{ daBarra: true }} role="menuitem" onClick={chiudi}
                className={({ isActive }) => `h-10 px-3 rounded-xl flex items-center text-[13px] truncate ${
                  isActive ? 'bg-white text-black font-extrabold' : 'text-gray-200 font-semibold hover:bg-white/[.06]'}`}>
                {v.etichetta}
              </NavLink>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

/** Una parte del box (`/centro/:id?scheda=…`): accesa solo se coincidono pagina E scheda,
 *  perché NavLink guarda solo il percorso e le accenderebbe tutte e tre. */
function VoceBox({ a, etichetta }) {
  const { pathname, search } = useLocation()
  const [percorso, query] = a.split('?')
  const isActive = pathname === percorso && new URLSearchParams(search).get('scheda') === new URLSearchParams(query).get('scheda')
  return <NavLink to={a} replace state={{ daBarra: true }} aria-current={isActive ? 'page' : undefined} className={() => pillola({ isActive })}>{etichetta}</NavLink>
}

function Voce({ a, etichetta, esatta, guida }) {
  // `replace` come nella tab bar: le voci sono destinazioni di pari grado,
  // non passi di un cammino (Navbar.jsx). `daBarra` lo legge il builder.
  return <NavLink to={a} end={esatta} replace state={{ daBarra: true }} className={pillola} data-guida={guida}>{etichetta}</NavLink>
}

export default function BarraAlta() {
  const { nome, user } = useAuth()
  const [ricercaAperta, setRicercaAperta] = useState(false)
  // Gli Extra (spec 2026-11-12 §1): una voce sola per tutti gli extra accesi.
  const extra = useExtra()
  // Il Centro (piano 2): sul desktop la Libreria non c'è, la voce sta qui.
  // Un centro solo = il suo nome; più = «Centri», alla scelta.
  const centri = useMieiCentri()

  useEffect(() => {
    const suTasto = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setRicercaAperta(true)
      }
    }
    window.addEventListener('keydown', suTasto)
    return () => window.removeEventListener('keydown', suTasto)
  }, [])

  const stretto = useStretto()
  // Il box sta SUBITO DOPO «Home» e non va mai in «Altro» (10/12/2026, richiesta
  // del committente: per chi ci lavora è la cosa principale, non l'ultima voce
  // dopo Messaggi). Su computer sostituisce anche il selettore [Centro | Coach].
  // Il TITOLARE ha il box come Home: dopo «Home» vengono le altre parti del box,
  // Classi · Iscritti · Coach (Iscritti, non Atleti: «Atleti» sono i suoi da personal).
  // Il box è quello aperto in Home (`pushfit_visuale_<uid>`), se no il primo di cui è titolare.
  const salvato = user?.id ? leggiJson(chiaveVisuale(user.id), null)?.centroId : null
  const titolare = (centri || []).find(c => c.ruolo === 'titolare' && c.id === salvato)
    || (centri || []).find(c => c.ruolo === 'titolare')
  const box = titolare
    ? [
        { a: `/centro/${titolare.id}?scheda=classi`, etichetta: 'Classi', box: true },
        { a: `/centro/${titolare.id}?scheda=atleti`, etichetta: 'Iscritti', box: true },
        { a: `/centro/${titolare.id}?scheda=coach`, etichetta: 'Coach', box: true },
      ]
    : centri?.length === 1 ? [{ a: `/centro/${centri[0].id}`, etichetta: centri[0].nome }]
    : centri?.length > 1 ? [{ a: '/centro', etichetta: 'Centri' }]
    : []
  const tutte = [
    VOCI[0],
    ...box,
    // Le settimane (erano gli Scheletri, voce a sé fino al 18/12/2026) stanno dentro Modelli.
    ...VOCI.slice(1),
    ...(extra?.length > 0 ? [{ a: '/extra', etichetta: 'Extra', altro: true }] : []),
  ]
  // Con le tre parti del box in più la fila non ci sta: le voci meno usate vanno in «Altro» anche a schermo largo.
  const stringi = stretto || !!titolare
  const inFila = stringi ? tutte.filter(v => !v.altro) : tutte
  const inAltro = stringi ? tutte.filter(v => v.altro) : []

  const iniziali = (nome || 'Coach').trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase()

  return (
    <>
      <header className="print:hidden px-6 xl:px-8 pt-6 max-lg:px-4 flex justify-center">
        <div className="w-full max-w-[1320px] desktop-largo flex items-center gap-3 xl:gap-4 max-lg:gap-2">
          <NavLink to="/" replace state={{ daBarra: true }} aria-label="Home"
            className="shrink-0 h-14 pr-2 flex items-center">
            <Logo altezza={17} />
          </NavLink>

          <nav aria-label="Navigazione principale"
            className="flex-1 min-w-0 flex justify-center">
            <div className="max-w-full p-1.5 rounded-full bg-[#141414] border border-[#2a2a2a] flex items-center gap-0.5 overflow-x-auto hide-scrollbar">
              {inFila.map((v, i) => (
                <Fragment key={v.a}>
                  {/* Una lineetta separa le parti del box dalle voci da personal. */}
                  {!v.box && inFila[i - 1]?.box && <span aria-hidden="true" className="shrink-0 w-px h-5 mx-1.5 bg-white/15" />}
                  {v.box ? <VoceBox {...v} /> : <Voce {...v} />}
                </Fragment>
              ))}
              {inAltro.length > 0 && <Altro voci={inAltro} />}
            </div>
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <button type="button" onClick={() => setRicercaAperta(true)} aria-label="Cerca (⌘K)" title="Cerca · ⌘K"
              className={`${TONDO} text-ia hover:border-ia/45`}>
              <Search size={18} aria-hidden="true" />
            </button>
            <NavLink to="/create" replace state={{ daBarra: true }} aria-label="Crea workout" title="Crea workout" data-guida="nav-crea"
              className="h-11 max-lg:h-10 max-lg:w-10 shrink-0 rounded-full bg-brand text-black font-extrabold text-sm inline-flex items-center justify-center gap-1.5 w-11 xl:w-auto xl:px-4 transition hover:brightness-110">
              <Plus size={18} strokeWidth={2.6} aria-hidden="true" /><span className="hidden xl:inline">Crea workout</span>
            </NavLink>
            <NavLink to="/settings" replace state={{ daBarra: true }} aria-label="Impostazioni" title={`${nome || 'Coach'} · Impostazioni`} data-guida="nav-impostazioni"
              className={({ isActive }) => `${TONDO} text-[13px] font-black ${isActive ? 'bg-brand text-black border-brand' : 'text-white hover:border-[#444]'}`}>
              {iniziali}
            </NavLink>
          </div>
        </div>
      </header>

      {ricercaAperta && (
        <Suspense fallback={null}>
          <RicercaCoach onChiudi={() => setRicercaAperta(false)} />
        </Suspense>
      )}
    </>
  )
}
