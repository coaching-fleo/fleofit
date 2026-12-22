// DatiAtleta — i dati dell'atleta nella sua Home (02/12/2026).
// Spec: docs/superpowers/specs/2026-12-02-home-atleta-ordine-design.md
//
// Con il Garmin collegato e dei dati: la carta Trio del recupero (05/12/2026;
// prima era CardRecupero, che resta nella scheda atleta del coach). Senza dati, o se
// la lettura fallisce: `altrimenti`, il riquadro della settimana che passa Home.
// Finché la lettura è in corso c'è la sagoma della carta (AttesaTrio): mostrare la
// settimana e poi sostituirla col Garmin farebbe saltare la pagina. Ma al massimo `attesaMs`:
// supabase-js non ha un tempo limite, e con la rete debole della palestra la
// settimana (già in cache) non comparirebbe mai. Scaduto il tempo, la settimana.
// Dati «fermi» (nessuna notte da ieri: orologio scollegato o non portato) →
// la settimana, non «Dati fermi» in Home per sei settimane (revisione 02/12/2026).
//
// 🔴 PIGRO in Home.jsx: porta recuperoGarmin, riepilogoRecupero e CardRecupero,
// che in testa a Home finirebbero in `index` (CLAUDE.md §2, HomeChunk.test.jsx).

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { leggiGiornate, oggiItalia } from '../lib/recuperoGarmin'
import { riepilogoRecupero, GIORNI_LETTURA } from '../lib/riepilogoRecupero'
import { leggiComeStai } from '../lib/comeStai'
// Diretto, non pigro: è già pigro questo file intero (un solo chunk da scaricare).
import CardTrio from './CardTrio'
import AttesaTrio from './AttesaTrio'
import { trioGarmin, trioSettimana, trioVuoto } from '../lib/trioDati'


// Dal 05/12/2026 entrambi i rami sono la carta «Trio» (CardTrio): con `settimana`
// (gli argomenti di `trioSettimana`) il ramo senza orologio è la Trio della
// settimana; `altrimenti` resta per chi passa un nodo suo.
export default function DatiAtleta({ athleteId, settimana = null, altrimenti = null, attesaMs = 2500, onApri = null }) {
  // undefined = in lettura · [] = niente o errore · righe
  const [giornate, setGiornate] = useState(undefined)
  const [comeStai, setComeStai] = useState(null)

  useEffect(() => {
    setGiornate(undefined)
    setComeStai(null)
    if (!athleteId) { setGiornate([]); return undefined }
    let vivo = true
    let deciso = false // chi arriva prima fra lettura e tempo massimo decide; l'altro non cambia più niente
    const decidi = (r) => { if (vivo && !deciso) { deciso = true; setGiornate(r) } }
    const scaduto = setTimeout(() => decidi([]), attesaMs)
    const a = oggiItalia()
    // La stessa finestra della scheda atleta (AthleteDetail): 28 giorni di media
    // prima della fila di notti storte, che può arrivare a 14.
    const da = new Date(Date.parse(`${a}T00:00:00Z`) - (GIORNI_LETTURA - 1) * 86400000).toISOString().slice(0, 10)
    Promise.resolve().then(() => leggiGiornate(supabase, athleteId, da, a))
      .then(r => decidi(r || []))
      .catch(() => decidi([]))
    leggiComeStai(athleteId, a).then(r => { if (vivo) setComeStai(r || null) }).catch(() => {})
    return () => { vivo = false; clearTimeout(scaduto) }
  }, [athleteId, attesaMs])

  const riepilogo = useMemo(
    () => (giornate?.length ? riepilogoRecupero(giornate, { comeStai, proprio: true }) : null),
    [giornate, comeStai])

  // In lettura: la sagoma della carta, non il vuoto (20/12/2026, AttesaTrio).
  // Solo se poi una carta arriverà: senza settimana né `altrimenti`, niente.
  if (giornate === undefined) return (settimana || altrimenti) ? <AttesaTrio /> : null
  const garmin = riepilogo && riepilogo.stato !== 'fermo' ? trioGarmin(riepilogo) : null
  // Un orologio senza nessuno dei tre numeri (Apple Watch: niente Body Battery,
  // stress né punteggio del sonno) → la settimana, non tre trattini.
  if (!garmin || trioVuoto(garmin)) {
    return settimana ? <CardTrio trio={trioSettimana(settimana)} onApri={onApri} /> : altrimenti
  }
  return <CardTrio trio={garmin} onApri={onApri} />
}
