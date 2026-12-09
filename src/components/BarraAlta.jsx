import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useAuth } from '../App'
import { useExtra } from '../useExtra'
import { useMieiCentri } from '../useMieiCentri'
import Logo from './Logo'

// La barra della versione desktop, IN ALTO (02/12/2026, richiesta del
// committente): prima era una colonna a sinistra (BarraLaterale, fase 2 di
// docs/piano-web-desktop.md). L'impostazione è quella di una dashboard: logo a
// sinistra, le voci in una capsula di pillole al centro, a destra ricerca,
// «Crea workout» e l'avatar che porta alle Impostazioni.
// Si carica pigra da App.jsx: chi apre l'app dal telefono non la scarica mai.
// Non è `sticky`: le pagine desktop hanno già i loro pannelli fermi in alto
// (filtri dell'Archivio, colonna del builder), che le finirebbero sotto.
//
// ⚠️ La ricerca vive QUI, non solo nella Home: sul desktop ⌘K deve aprirla da
// qualunque pagina. Il foglio è lo stesso `RicercaCoach` del telefono.

const RicercaCoach = lazy(() => import('./RicercaCoach'))

const VOCI = [
  { a: '/', etichetta: 'Home', esatta: true },
  { a: '/calendar', etichetta: 'Calendario' },
  { a: '/athletes', etichetta: 'Atleti' },
  { a: '/modelli', etichetta: 'Modelli' },
  { a: '/report', etichetta: 'Report' },
  { a: '/analisi', etichetta: 'Analisi' },
  { a: '/archive', etichetta: 'Archivio' },
  { a: '/messaggi', etichetta: 'Messaggi' },
]

const pillola = ({ isActive }) =>
  `shrink-0 h-10 px-3 xl:px-4 rounded-full inline-flex items-center text-[13px] xl:text-[13.5px] whitespace-nowrap transition-colors ${
    isActive ? 'bg-white text-black font-extrabold' : 'text-gray-300 font-semibold hover:text-white hover:bg-white/[.06]'}`

const TONDO = 'w-11 h-11 shrink-0 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center transition'

function Voce({ a, etichetta, esatta }) {
  // `replace` come nella tab bar: le voci sono destinazioni di pari grado,
  // non passi di un cammino (Navbar.jsx). `daBarra` lo legge il builder.
  return <NavLink to={a} end={esatta} replace state={{ daBarra: true }} className={pillola}>{etichetta}</NavLink>
}

export default function BarraAlta() {
  const { nome } = useAuth()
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

  const iniziali = (nome || 'Coach').trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase()

  return (
    <>
      <header className="print:hidden px-6 xl:px-8 pt-6 flex justify-center">
        <div className="w-full max-w-[1320px] desktop-largo flex items-center gap-3 xl:gap-4">
          <NavLink to="/" replace state={{ daBarra: true }} aria-label="Home"
            className="shrink-0 h-14 pr-2 flex items-center">
            <Logo altezza={17} />
          </NavLink>

          <nav aria-label="Navigazione principale"
            className="flex-1 min-w-0 flex justify-center">
            <div className="max-w-full p-1.5 rounded-full bg-[#141414] border border-[#2a2a2a] flex items-center gap-0.5 overflow-x-auto hide-scrollbar">
              {VOCI.map(v => <Voce key={v.a} {...v} />)}
              {extra?.length > 0 && <Voce a="/extra" etichetta="Extra" />}
              {centri?.length === 1 && <Voce a={`/centro/${centri[0].id}`} etichetta={centri[0].nome} />}
              {centri?.length > 1 && <Voce a="/centro" etichetta="Centri" />}
            </div>
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <button type="button" onClick={() => setRicercaAperta(true)} aria-label="Cerca (⌘K)" title="Cerca · ⌘K"
              className={`${TONDO} text-ia hover:border-ia/45`}>
              <Search size={18} aria-hidden="true" />
            </button>
            <NavLink to="/create" replace state={{ daBarra: true }} aria-label="Crea workout" title="Crea workout"
              className="h-11 shrink-0 rounded-full bg-brand text-black font-extrabold text-sm inline-flex items-center justify-center gap-1.5 w-11 xl:w-auto xl:px-4 transition hover:brightness-110">
              <Plus size={18} strokeWidth={2.6} aria-hidden="true" /><span className="hidden xl:inline">Crea workout</span>
            </NavLink>
            <NavLink to="/settings" replace state={{ daBarra: true }} aria-label="Impostazioni" title={`${nome || 'Coach'} · Impostazioni`}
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
