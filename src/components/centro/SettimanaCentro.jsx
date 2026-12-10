// SettimanaCentro.jsx — la scheda Settimana del centro: letture, selezione e
// le quattro assegnazioni (piano 2, Task 5; spec §6.2). La presentazione sta
// in SettimanaUI.jsx; i fogli e le scritture in FogliLezione.jsx (dal
// 09/12/2026, condivisi con la Home del centro): dopo ogni scrittura si
// rilegge la settimana.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { leggiLezioni } from '../../lib/centroDb'
import { giorniSettimana, perGiorno as raggruppa } from '../../lib/centroSettimana'
import { oggiRoma } from '../../lib/centro'
import { mostraErrore } from '../../lib/alert'
import { vibraScelta } from '../../lib/aptica'
import SettimanaUI from './SettimanaUI'
import FogliLezione from './FogliLezione'

const SETTE = 7 * 86400000
const sposta = (g, verso) => new Date(Date.parse(`${g}T12:00:00Z`) + verso * SETTE).toISOString().slice(0, 10)

export default function SettimanaCentro({ centro, classi, giorno: giornoIniziale, laterale = false, onGiorno }) {
  const oggi = oggiRoma()
  const [giorno, setGiorno] = useState(giornoIniziale || oggi)
  const giorni = useMemo(() => giorniSettimana(giorno), [giorno])
  const [lezioni, setLezioni] = useState(null)
  const [selezione, setSelezione] = useState(null)
  const [aperta, setAperta] = useState(null)
  // { ids, data } delle lezioni per cui si sceglie il workout.
  const [scelta, setScelta] = useState(null)

  const leggi = useCallback(() => {
    leggiLezioni(centro.id, giorni[0], giorni[6])
      .then(r => setLezioni(r.lezioni))
      .catch(e => { console.warn('Lezioni non lette:', e); setLezioni([]); mostraErrore('Non riesco a leggere le lezioni.') })
  }, [centro.id, giorni])
  useEffect(() => { leggi() }, [leggi])

  const cambiaGiorno = (g) => { vibraScelta(); setGiorno(g); setSelezione(null); onGiorno?.(g) }
  const nomi = useMemo(() => new Map((classi || []).map(c => [c.id, c.nome])), [classi])
  const nomeClasse = (id) => nomi.get(id) || 'Lezione'
  const perGiorno = useMemo(() => raggruppa(lezioni || []), [lezioni])

  const dataDi = (ids) => (lezioni || []).find(l => l.id === ids[0])?.data || giorno
  const sceglie = (ids) => setScelta({ ids, data: dataDi(ids) })

  if (lezioni === null) {
    return [0, 1, 2].map(i => <div key={i} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-20 animate-pulse" />)
  }

  return (
    <>
      <SettimanaUI giorni={giorni} perGiorno={perGiorno} nomeClasse={nomeClasse} oggi={oggi} adesso={new Date()}
        selezione={selezione}
        onPrima={() => cambiaGiorno(sposta(giorno, -1))}
        onDopo={() => cambiaGiorno(sposta(giorno, 1))}
        onOggi={() => cambiaGiorno(oggi)}
        onSeleziona={() => { vibraScelta(); setSelezione(s => (s ? null : new Set())) }}
        onSpunta={(id) => setSelezione(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })}
        onApri={(l) => { vibraScelta(); setAperta(l) }}
        onGiorno={(g, ids) => { vibraScelta(); sceglie(ids) }}
        onAssegnaSelezione={() => sceglie([...selezione])} />

      <FogliLezione centro={centro} nomeClasse={nomeClasse} laterale={laterale}
        aperta={aperta} scelta={scelta} onAperta={setAperta} onScelta={setScelta}
        onCambiato={leggi} onFatto={() => setSelezione(null)} />
    </>
  )
}
