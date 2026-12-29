// La cornice dei due report (`/report` e `/report/:id`): la lista di tutti gli atleti a
// sinistra sul computer, dietro un tasto dove lo spazio non basta (telefono, iPhone Duo).
// È una route di LAYOUT: passando da un atleta all'altro la lista resta ferma, con la
// sua ricerca, il suo scorrimento e la settimana che si sta guardando.
import { Fragment, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { ChevronDown, Search, Users } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { useAuth } from '../../App'
import { useSchermoLargo, eDesktop } from '../../useDesktop'
import { escludiDallaRubrica } from '../../lib/constants'
import { inPausa } from '../../lib/pausa'
import { nomeAtleta } from '../../lib/rigaAtleta'
import { leggiIntervallo, leggiPeriodo, percorsoReport } from '../../lib/periodoReport'
import { vibraScelta } from '../../lib/aptica'
import CorniceFoglio from '../CorniceFoglio'
import { CARTA } from './Pezzi'
import { Volto } from './Grafici'
import { SENZA_RICERCA, cercaAtleti } from './listaAtleti'

/** Sotto, la lista di fianco stringerebbe troppo le tre colonne. */
const MEDIA_LISTA = '(min-width: 1200px)'

function usePostoPerLista() {
  const [c, setC] = useState(() => !!window.matchMedia?.(MEDIA_LISTA).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(MEDIA_LISTA)
    if (!mq) return
    const cambia = () => setC(mq.matches)
    mq.addEventListener?.('change', cambia)
    return () => mq.removeEventListener?.('change', cambia)
  }, [])
  return c
}

function useAtleti(attivo) {
  const [letto, setLetto] = useState({ stato: 'carico', atleti: [] })
  const [tentativo, setTentativo] = useState(0)
  useEffect(() => {
    if (!attivo) return
    let vivo = true
    supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null).then(({ data, error }) => {
      if (!vivo) return
      if (error) console.error('Atleti del report non letti:', error)
      const atleti = error ? [] : escludiDallaRubrica(data).filter(a => a.id)
        .map(a => ({ id: a.id, nome: nomeAtleta(a), foto: a.photo_url || null, pausa: inPausa(a) }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
      setLetto({ stato: error ? 'errore' : 'pronto', atleti })
    })
    return () => { vivo = false }
  }, [attivo, tentativo])
  return { ...letto, riprova: useCallback(() => setTentativo(t => t + 1), []) }
}

function Voce({ scelta, onClick, volto, nome, sotto }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-current={scelta ? 'page' : undefined}
        className={`w-full min-h-12 px-2 py-1.5 rounded-xl flex items-center gap-2.5 text-left transition-colors ${scelta ? 'bg-white/[.12]' : 'hover:bg-white/[.06]'}`}>
        {volto}
        <span className="flex-1 min-w-0">
          <span className={`block text-[14px] font-bold leading-snug break-words ${scelta ? 'text-white' : 'text-gray-200'}`}>{nome}</span>
          {sotto && <span className="block text-[13px] font-medium text-gray-400">{sotto}</span>}
        </span>
      </button>
    </li>
  )
}

function Lista({ dati, scelto, onScegli, classeElenco = '', classeCerca = '' }) {
  const [testo, setTesto] = useState('')
  const elenco = useRef(null)
  const trovati = useMemo(() => cercaAtleti(dati.atleti, testo), [dati.atleti, testo])
  // L'atleta aperto si vede subito. Si muove solo l'elenco: `scrollIntoView` porterebbe con sé la pagina.
  useLayoutEffect(() => {
    const ul = elenco.current
    const voce = ul?.querySelector('[aria-current]')
    if (!voce) return
    const [u, v] = [ul.getBoundingClientRect(), voce.getBoundingClientRect()]
    if (v.top < u.top || v.bottom > u.bottom) ul.scrollTop += v.top - u.top - (u.height - v.height) / 2
  }, [scelto, dati.stato])

  if (dati.stato === 'carico') return <div aria-busy="true" aria-label="Sto leggendo gli atleti" className="h-64 rounded-xl bg-white/[.05] animate-pulse" />
  if (dati.stato === 'errore') return (
    <div role="alert" className="text-[13px] font-medium leading-snug text-gray-400">
      Non sono riuscito a leggere gli atleti.
      <button type="button" onClick={dati.riprova} className="mt-3 w-full min-h-11 rounded-xl bg-white/[.09] text-[14px] font-bold text-white hover:bg-white/[.13]">Riprova</button>
    </div>
  )
  return (
    <>
      {dati.atleti.length > SENZA_RICERCA && (
        <div className={`shrink-0 pb-2 ${classeCerca}`}><label className="h-11 px-3 rounded-xl bg-[#0f0f10] border border-white/[.09] flex items-center gap-2 focus-within:border-brand transition-colors">
          <Search size={16} className="text-gray-400 shrink-0" aria-hidden="true" />
          <input type="search" value={testo} onChange={(e) => { setTesto(e.target.value); if (elenco.current) elenco.current.scrollTop = 0 }}
            placeholder="Cerca atleta" aria-label="Cerca atleta"
            className="flex-1 min-w-0 bg-transparent text-[16px] md:text-[14px] text-white placeholder:text-gray-400 outline-none" />
        </label></div>
      )}
      <ul ref={elenco} aria-label="Scegli il report" className={classeElenco}>
        {!testo.trim() && (
          <Voce scelta={!scelto} onClick={() => onScegli(null)} nome="Tutta la squadra"
            volto={<span className="w-9 h-9 shrink-0 rounded-full bg-white/[.09] flex items-center justify-center text-gray-300"><Users size={17} aria-hidden="true" /></span>} />
        )}
        {trovati.map(a => <Voce key={a.id} scelta={a.id === scelto} onClick={() => onScegli(a.id)} nome={a.nome} sotto={a.pausa ? 'In pausa' : null} volto={<Volto foto={a.foto} />} />)}
        {!trovati.length && <li className="px-2 py-6 text-center text-[13px] font-medium text-gray-400">Nessun atleta con questo nome.</li>}
      </ul>
    </>
  )
}

/** Nel foglio scorre tutto il corpo: la ricerca resta ferma in cima. Si chiude e solo dopo si cambia pagina: chiudendosi rimette lo scorrimento di prima. */
function FoglioAtleti({ dati, scelto, onScegli, onChiudi }) {
  const scelta = useRef(undefined)
  const finito = () => { onChiudi(); if (scelta.current !== undefined) onScegli(scelta.current) }
  return (
    <CorniceFoglio titolo="Atleti" onChiudi={finito}>
      {(chiudi) => <Lista classeCerca="sticky top-0 z-10 bg-[#18181a]" dati={dati} scelto={scelto} onScegli={(id) => { scelta.current = id; chiudi() }} />}
    </CorniceFoglio>
  )
}

/** Il tasto che apre la lista dove di fianco non c'è posto. Fuori dalla cornice non disegna niente. */
export function TastoAtleti() {
  const apri = useOutletContext()?.apriAtleti
  if (!apri) return null
  return (
    <button type="button" onClick={apri} aria-haspopup="dialog"
      className={`${CARTA} print:hidden mt-3 w-full min-h-12 px-4 flex items-center gap-3 text-[14px] font-bold text-white`}>
      <Users size={18} aria-hidden="true" className="shrink-0 text-gray-400" />
      <span className="flex-1">Scegli un atleta</span>
      <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-gray-400" />
    </button>
  )
}

/** Lo stesso periodo sull'altro report. Delle categorie resta solo la corsa, che è una pagina sua. */
function percorsoStessoPeriodo(id, search) {
  const q = new URLSearchParams(search)
  const libero = leggiIntervallo(q)
  return percorsoReport({
    atletaId: id, categoria: q.get('categoria') === 'Running' ? 'Running' : null,
    ...(libero ? { da: libero.da, a: libero.a } : { periodo: leggiPeriodo(q) }),
  })
}

export default function AtletiReport() {
  const { role } = useAuth()
  const { id = null } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const coach = !!role && role !== 'athlete'
  const dati = useAtleti(coach)
  const scarto = useState(0)
  const [foglio, setFoglio] = useState(false)
  const posto = usePostoPerLista()
  const desktop = eDesktop(useSchermoLargo(), role)
  // Senza atleti lo dice già la pagina: niente lista vuota accanto.
  const serve = coach && !(dati.stato === 'pronto' && !dati.atleti.length)
  const affianco = desktop && posto && serve

  const scegli = (nuovo) => {
    if (nuovo === id) return
    vibraScelta()
    // Fra un atleta e l'altro non si allunga la storia: «indietro» torna alla squadra.
    navigate(percorsoStessoPeriodo(nuovo, search), { replace: !!id && !!nuovo })
  }
  const contesto = { scarto, apriAtleti: serve && !affianco ? () => { vibraScelta(); setFoglio(true) } : null }
  const pagina = <Suspense fallback={<div className="col-start-2 row-start-2 min-h-[60vh]" />}><Outlet context={contesto} /></Suspense>

  // Gli stessi bordi della barra in alto (`BarraAlta`). Le pagine sul computer sono `contents`:
  // la testata prende tutta la prima riga, lista e riquadri partono insieme dalla seconda.
  // Lo stesso albero in ogni forma: allargando la finestra la pagina non riparte da capo.
  return (
    <div className={desktop ? 'px-6 xl:px-8 max-lg:px-4 pb-[var(--fondo-pagina)]' : ''}>
      <div className={desktop ? `max-w-[1320px] desktop-largo mx-auto ${affianco ? 'grid grid-cols-[252px_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-3 print:block' : ''}` : ''}>
        {affianco && (
          <aside aria-label="Atleti" className="col-start-1 row-start-2 mt-3 print:hidden">
            <div className={`${CARTA} sticky top-6 max-h-[calc(100dvh-17rem)] px-3 pt-5 pb-3 flex flex-col`}>
              <h2 className="shrink-0 px-2 pb-3 text-[20px] font-black leading-tight tracking-[-.02em] text-white">Atleti{dati.atleti.length > 0 && <span className="ml-2 text-[14px] font-bold text-gray-400">{dati.atleti.length}</span>}</h2>
              <Lista dati={dati} scelto={id} onScegli={scegli} classeElenco="flex-1 min-h-0 overflow-y-auto overscroll-contain" />
            </div>
          </aside>
        )}
        <Fragment key="pagina">{pagina}</Fragment>
      </div>
      {foglio && <FoglioAtleti dati={dati} scelto={id} onScegli={scegli} onChiudi={() => setFoglio(false)} />}
    </div>
  )
}
