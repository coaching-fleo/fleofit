// FestaAtleta — compleanno e «Il tuo <anno>» in Home atleta (14/12/2026).
// Pigro (Home.jsx): fuori dal chunk d'ingresso. Fa le sue due letture solo
// quando servono: la data di nascita sempre (una riga), lo storico dell'anno
// solo dal 28/12 al 07/01. Ogni errore = nessuna card, mai un crash.
// `?anno=<anno>` (la push del 31/12) apre subito il foglio.
// Spec: docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md
import { useEffect, useState, lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { leggiJson, scriviJson } from '../lib/offlineQueue'
import { annoDaMostrare, resocontoAnno, compieOggiLocale } from '../lib/annoAtleta'
import { CardAnno, CardCompleanno, chiaveAnnoVisto } from './FestaAtletaUI'

const ResocontoAnno = lazy(() => import('./ResocontoAnno'))

export default function FestaAtleta({ userId, nome }) {
  const [params, setParams] = useSearchParams()
  const [compleanno, setCompleanno] = useState(false)
  const [resoconto, setResoconto] = useState(null)
  const [aperto, setAperto] = useState(false)
  const annoChiesto = Number(params.get('anno')) || null

  useEffect(() => {
    if (!userId) return
    let vivo = true
    ;(async () => {
      try {
        const { data } = await supabase.from('athletes').select('birth_date').eq('id', userId).maybeSingle()
        if (vivo && compieOggiLocale(data?.birth_date, new Date())) setCompleanno(true)
      } catch { /* nessuna card */ }
    })()
    return () => { vivo = false }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    const anno = annoChiesto ?? annoDaMostrare(new Date())
    if (!anno) return
    // Chiusa con la X: torna solo se la si chiede dalla push.
    if (!annoChiesto && leggiJson(chiaveAnnoVisto(userId), null) === anno) return
    let vivo = true
    ;(async () => {
      try {
        const { data, error } = await supabase.from('athlete_workouts')
          .select('status, completed_date, notes, workouts (sections)')
          .eq('athlete_id', userId).eq('status', 'completed').is('lezione_id', null)
          .gte('completed_date', `${anno}-01-01`).lte('completed_date', `${anno}-12-31`)
          .limit(2000)
        if (!vivo || error) return
        const r = resocontoAnno(data || [], anno)
        setResoconto(r)
        if (r && annoChiesto) setAperto(true)
      } catch { /* nessuna card */ }
    })()
    return () => { vivo = false }
  }, [userId, annoChiesto])

  const chiudiFoglio = () => {
    setAperto(false)
    if (annoChiesto) setParams(p => { const n = new URLSearchParams(p); n.delete('anno'); return n }, { replace: true })
  }

  const chiudiAnno = () => {
    scriviJson(chiaveAnnoVisto(userId), resoconto.anno)
    setResoconto(null)
  }

  if (!compleanno && !resoconto) return null
  return (
    <>
      {compleanno && <CardCompleanno nome={nome} onChiudi={() => setCompleanno(false)} />}
      {resoconto && <CardAnno resoconto={resoconto} onApri={() => setAperto(true)} onChiudi={chiudiAnno} />}
      {aperto && resoconto && (
        <Suspense fallback={null}>
          <ResocontoAnno resoconto={resoconto} onChiudi={chiudiFoglio} />
        </Suspense>
      )}
    </>
  )
}
