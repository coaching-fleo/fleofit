// CardCentro.jsx — il centro nella Home dell'atleta centro + personal (piano 3,
// Task 4; scelta del committente del 05/12/2026: una card in cima alla Home,
// la barra resta quella di oggi). Si legge da sé e si mostra SOLO con
// `tipo === 'entrambi'`: al solo centro la Home è già il centro.
//
// centroDb si carica pigro: questa card sta nella Home, che è nel chunk d'ingresso.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Building2, ChevronRight } from 'lucide-react'
import { useCentroAtleta } from '../../useCentroAtleta'
import { CARD } from '../../lib/stiliCard'
import { oggiRoma } from '../../lib/centro'
import { prossimaLezione, testoSospeso } from '../../lib/centroAtleta'
import ScheletroCardCentro from './ScheletroCardCentro'

const sposta = (g, n) => new Date(Date.parse(`${g}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

export default function CardCentro() {
  const info = useCentroAtleta()
  const centri = info?.tipo === 'entrambi' ? info.centri : null
  // { centro, lezione } — la prima prossima lezione fra i suoi centri.
  const [scelta, setScelta] = useState(null)

  useEffect(() => {
    if (!centri?.length) return undefined
    let vivo = true
    const oggi = oggiRoma()
    import('../../lib/centroDb').then(async (db) => {
      const letture = await Promise.all(centri.map(c => db.leggiLezioni(c.id, oggi, sposta(oggi, 6))
        .then(r => ({ centro: c, lezione: prossimaLezione(r.lezioni) }))
        .catch(() => ({ centro: c, lezione: null }))))
      if (vivo) setScelta(letture.find(x => x.lezione) || letture[0])
    })
    return () => { vivo = false }
  }, [centri])

  if (!centri?.length) return null
  const centro = scelta?.centro || centri[0]
  const l = scelta?.lezione
  // Finché la prossima lezione non è letta, la cornice con le righe della
  // card vera: prima compariva «Prenota una lezione» su una riga, poi due.
  if (!scelta && centro.stato !== 'sospeso') return <ScheletroCardCentro nome={centro.nome} />

  return (
    <Link to={`/mio-centro?centro=${centro.id}`}
      className={`${CARD} relative overflow-hidden mt-3 p-4 flex items-center gap-3`}>
      <Building2 size={64} aria-hidden="true" className="absolute top-0 right-0 opacity-10 -rotate-12" />
      <span className="flex-1 min-w-0">
        <span className="block text-[12px] font-bold uppercase tracking-wider text-brand truncate">{centro.nome}</span>
        {centro.stato === 'sospeso' ? (
          <span className="mt-1 block text-[13.5px] font-semibold text-orange-300">{testoSospeso(centro.nome)}</span>
        ) : l ? (
          <>
            <span className="mt-1 block text-[15px] font-black text-white">
              Prossima lezione: <span className="inline-block first-letter:uppercase">{format(parseISO(l.data), 'EEE d MMM', { locale: it })}</span>, {String(l.ora).slice(0, 5)}
            </span>
            <span className="block text-[13px] text-gray-400 truncate">{l.workout ? l.workout.title : 'Il workout arriva presto'}</span>
          </>
        ) : (
          <>
            <span className="mt-1 block text-[15px] font-black text-white">Prenota una lezione</span>
            {/* Due righe come quando c'è una lezione: la Home non cambia altezza. */}
            <span className="block text-[13px] text-gray-400 truncate">Guarda l'orario e scegli quando venire</span>
          </>
        )}
      </span>
      <ChevronRight size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
    </Link>
  )
}
