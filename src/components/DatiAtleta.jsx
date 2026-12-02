// DatiAtleta — i dati dell'atleta nella sua Home (02/12/2026).
// Spec: docs/superpowers/specs/2026-12-02-home-atleta-ordine-design.md
//
// Con il Garmin collegato e dei dati: la sezione «Recupero» (CardRecupero, la
// stessa della scheda atleta del coach, in modalità `proprio`). Senza dati, o se
// la lettura fallisce: `altrimenti`, il riquadro della settimana che passa Home.
// Finché la lettura è in corso non si mostra niente: mostrare la settimana e poi
// sostituirla col Garmin farebbe saltare la pagina.
//
// 🔴 PIGRO in Home.jsx: porta recuperoGarmin, riepilogoRecupero e CardRecupero,
// che in testa a Home finirebbero in `index` (CLAUDE.md §2, HomeChunk.test.jsx).

import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { leggiGiornate, oggiItalia } from '../lib/recuperoGarmin'
import { riepilogoRecupero, GIORNI_LETTURA } from '../lib/riepilogoRecupero'
import { leggiComeStai } from '../lib/comeStai'

const CardRecupero = lazy(() => import('./CardRecupero'))

export default function DatiAtleta({ athleteId, altrimenti = null }) {
  // undefined = in lettura · [] = niente o errore · righe
  const [giornate, setGiornate] = useState(undefined)
  const [comeStai, setComeStai] = useState(null)

  useEffect(() => {
    setGiornate(undefined)
    setComeStai(null)
    if (!athleteId) { setGiornate([]); return undefined }
    let vivo = true
    const a = oggiItalia()
    // La stessa finestra della scheda atleta (AthleteDetail): 28 giorni di media
    // prima della fila di notti storte, che può arrivare a 14.
    const da = new Date(Date.parse(`${a}T00:00:00Z`) - (GIORNI_LETTURA - 1) * 86400000).toISOString().slice(0, 10)
    Promise.resolve().then(() => leggiGiornate(supabase, athleteId, da, a))
      .then(r => { if (vivo) setGiornate(r || []) })
      .catch(() => { if (vivo) setGiornate([]) })
    leggiComeStai(athleteId, a).then(r => { if (vivo) setComeStai(r || null) }).catch(() => {})
    return () => { vivo = false }
  }, [athleteId])

  const riepilogo = useMemo(
    () => (giornate?.length ? riepilogoRecupero(giornate, { comeStai, proprio: true }) : null),
    [giornate, comeStai])

  if (giornate === undefined) return null
  if (!riepilogo) return altrimenti
  return (
    <Suspense fallback={null}>
      <CardRecupero riepilogo={riepilogo} proprio />
    </Suspense>
  )
}
