// Il Centro per titolare e coach (piano docs/superpowers/plans/2026-12-05-centro-2-coach.md).
//
// /centro       → con un centro solo ci va dritto; con più si sceglie; con nessuno, Libreria.
// /centro/:id   → tre schede: Settimana · Classi · Coach (solo titolare).
//                 ?giorno=yyyy-MM-dd (la settimana da mostrare) e ?scheda=…
//
// Chi può entrare lo decide il database (staff_centro): qui si evita solo di
// mostrare una pagina vuota a chi arriva da un link di un centro non suo.
// L'admin entra in ogni centro e lo vede da titolare, come `staff_centro`.

import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Building2 } from 'lucide-react'
import { useAuth } from '../App'
import { useMieiCentri } from '../useMieiCentri'
import { eAdmin } from '../lib/ruoli'
import { VETRO, CARD } from '../lib/stiliCard'
import { vibraScelta } from '../lib/aptica'
import { leggiCentro } from '../lib/centroDb'

export default function Centro() {
  const { id } = useParams()
  const { role } = useAuth() || {}
  const centri = useMieiCentri()
  if (centri === null) return null
  if (!id) return <SceltaCentro centri={centri} />
  const mio = centri.find(c => c.id === id)
  if (!mio && !eAdmin(role)) return <Navigate to="/libreria" replace />
  return <PaginaCentro id={id} ruolo={mio?.ruolo ?? 'titolare'} />
}

function SceltaCentro({ centri }) {
  const navigate = useNavigate()
  if (centri.length === 0) return <Navigate to="/libreria" replace />
  if (centri.length === 1) return <Navigate to={`/centro/${centri[0].id}`} replace />
  return (
    <Pagina titolo="Centri" onIndietro={() => navigate('/libreria')}>
      {centri.map(c => (
        <button key={c.id} type="button" onClick={() => { vibraScelta(); navigate(`/centro/${c.id}`) }}
          className={`${CARD} p-4 flex items-center gap-3 text-left active:scale-[.99] transition`}>
          <span className="w-11 h-11 rounded-full bg-[#2a2a2a] flex items-center justify-center shrink-0">
            <Building2 size={20} aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[16px] font-bold text-white truncate">{c.nome}</span>
            <span className="block text-[13px] text-gray-400">{c.ruolo === 'titolare' ? 'Titolare' : 'Coach'}</span>
          </span>
          <ChevronRight size={18} className="text-gray-500" aria-hidden="true" />
        </button>
      ))}
    </Pagina>
  )
}

function PaginaCentro({ id, ruolo }) {
  const navigate = useNavigate()
  // undefined = in lettura; null = non c'è (o non visibile).
  const [centro, setCentro] = useState(undefined)

  useEffect(() => {
    let vivo = true
    leggiCentro(id)
      .then(r => { if (vivo) setCentro(r.centro) })
      .catch(e => { console.warn('Centro non letto:', e); if (vivo) setCentro(null) })
    return () => { vivo = false }
  }, [id])

  if (centro === undefined) return null
  if (centro === null) return <Navigate to="/libreria" replace />

  return (
    <Pagina titolo={centro.nome} onIndietro={() => navigate('/libreria')}>
      <ContenutoCentro centro={centro} ruolo={ruolo} />
    </Pagina>
  )
}

// Le schede (Settimana, Classi, Coach) arrivano con i task 4, 5 e 7.
function ContenutoCentro() {
  return null
}

export function Pagina({ titolo, onIndietro, testata = null, children }) {
  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <button type="button" aria-label="Torna indietro" onClick={onIndietro}
            className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
            <ChevronLeft size={19} />
          </button>
          <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">{titolo}</h1>
        </div>
        {testata && <div className="max-w-3xl mx-auto mt-3">{testata}</div>}
      </div>
      <div className="cascata max-w-3xl mx-auto flex flex-col gap-2.5 mt-2">{children}</div>
    </div>
  )
}
