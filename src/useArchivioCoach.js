// I workout dell'archivio del coach da cui sceglierne uno (`leggiArchivioCoach`: le
// regole dell'archivio, dal più recente, a pagine), con la ricerca nel titolo sul
// server e «Mostra altri». Lo usano «Aggiungi seduta» delle settimane e la scelta
// del workout di gruppi e team (22/12/2026).
import { useEffect, useRef, useState } from 'react'
import { leggiArchivioCoach } from './lib/sceltaArchivio'

const ATTESA_RICERCA_MS = 250

export function useArchivioCoach() {
  const [testo, setTesto] = useState('')
  const [stato, setStato] = useState({ caricato: false, workouts: [], pagina: 0, altri: false, errore: false })
  const [altriInCorso, setAltriInCorso] = useState(false)
  // Solo l'ultima lettura chiesta scrive: una risposta lenta di una ricerca
  // vecchia non deve coprire quella nuova.
  const ultima = useRef(0)

  useEffect(() => {
    const n = ++ultima.current
    const leggi = () => leggiArchivioCoach({ testo, pagina: 0 })
      .then(({ workouts, altri }) => { if (ultima.current === n) setStato({ caricato: true, workouts, pagina: 0, altri, errore: false }) })
      .catch(e => {
        console.warn('Archivio non caricato:', e)
        if (ultima.current === n) setStato({ caricato: true, workouts: [], pagina: 0, altri: false, errore: true })
      })
    if (!testo.trim()) { leggi(); return undefined }
    const t = setTimeout(leggi, ATTESA_RICERCA_MS)
    return () => clearTimeout(t)
  }, [testo])

  const mostraAltri = () => {
    if (altriInCorso) return
    const n = ultima.current
    const pagina = stato.pagina + 1
    setAltriInCorso(true)
    leggiArchivioCoach({ testo, pagina })
      .then(({ workouts, altri }) => {
        if (ultima.current !== n) return
        setStato(prima => {
          const visti = new Set(prima.workouts.map(w => w.id))
          return { ...prima, workouts: [...prima.workouts, ...workouts.filter(w => !visti.has(w.id))], pagina, altri }
        })
      })
      .catch(e => {
        console.warn('Archivio non caricato:', e)
        if (ultima.current === n) setStato(prima => ({ ...prima, errore: true }))
      })
      .finally(() => setAltriInCorso(false))
  }

  return { testo, setTesto, stato, altriInCorso, mostraAltri }
}
