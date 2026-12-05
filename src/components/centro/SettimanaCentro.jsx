// SettimanaCentro.jsx — la scheda Settimana del centro: letture, selezione e
// le quattro assegnazioni (piano 2, Task 5; spec §6.2). La presentazione sta
// in SettimanaUI.jsx, i fogli in FoglioLezione e FoglioSceltaWorkout.
//
// `assegnaA` è l'unico punto che scrive il workout delle lezioni: dopo ogni
// scrittura si rilegge la settimana (posti, workout e copie le decide il
// database, non si indovinano qui).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { leggiLezioni, assegna, aggiornaLezione } from '../../lib/centroDb'
import { giorniSettimana, perGiorno as raggruppa } from '../../lib/centroSettimana'
import { oggiRoma } from '../../lib/centro'
import { mostraErrore } from '../../lib/alert'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'
import SettimanaUI from './SettimanaUI'
import FoglioLezione from './FoglioLezione'
import FoglioSceltaWorkout from './FoglioSceltaWorkout'

const SETTE = 7 * 86400000
const sposta = (g, verso) => new Date(Date.parse(`${g}T12:00:00Z`) + verso * SETTE).toISOString().slice(0, 10)

/** I messaggi del database (centro_assegna) in italiano. */
function testoErrore(e) {
  const m = String(e?.message || '')
  if (m.includes('lezione passata')) return 'Questa lezione è già passata: aggiorna la settimana.'
  if (m.includes('non autorizzato')) return 'Non sei più coach di questo centro.'
  if (m.includes('workout non trovato')) return 'Questo workout non è più disponibile.'
  return 'Non sono riuscito ad assegnare il workout. Controlla la connessione e riprova.'
}

export default function SettimanaCentro({ centro, classi, giorno: giornoIniziale, laterale = false, onGiorno }) {
  const navigate = useNavigate()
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

  const assegnaA = async (ids, workoutId) => {
    try {
      await assegna(ids, workoutId)
      vibraSuccesso()
    } catch (e) {
      console.warn('Assegnazione non riuscita:', e)
      mostraErrore(testoErrore(e))
    }
    leggi()
  }

  const dataDi = (ids) => (lezioni || []).find(l => l.id === ids[0])?.data || giorno
  const sceglie = (ids) => setScelta({ ids, data: dataDi(ids) })

  const scelto = async (w) => {
    const { ids } = scelta
    setScelta(null); setAperta(null); setSelezione(null)
    await assegnaA(ids, w.id)
  }
  const crea = () => {
    const { ids, data } = scelta
    navigate(`/create?centro=${centro.id}&lezioni=${ids.join(',')}&date=${data}`)
  }

  const aggiorna = async (campi) => {
    try {
      await aggiornaLezione(aperta.id, campi)
      vibraSuccesso()
      setAperta(null)
    } catch (e) {
      console.warn('Lezione non aggiornata:', e)
      mostraErrore('Non sono riuscito a cambiare la lezione.')
    }
    leggi()
  }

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

      {aperta && (
        <FoglioLezione lezione={aperta} nomeClasse={nomeClasse(aperta.classe_id)} laterale={laterale}
          onScegli={() => sceglie([aperta.id])}
          onTogli={async () => { setAperta(null); await assegnaA([aperta.id], null) }}
          onAggiorna={aggiorna}
          onApriWorkout={(id) => navigate(`/workout/${id}`)}
          onChiudi={() => setAperta(null)} />
      )}
      {scelta && (
        <FoglioSceltaWorkout centroId={centro.id} quante={scelta.ids.length} laterale={laterale}
          onScegli={scelto} onCrea={crea} onChiudi={() => setScelta(null)} />
      )}
    </>
  )
}
