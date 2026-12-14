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
import { annoDaMostrare, resocontoAnno, compieOggiLocale, chiaveAnnoVisto } from '../lib/annoAtleta'
import { CardAnno, CardCompleanno } from './FestaAtletaUI'

const ResocontoAnno = lazy(() => import('./ResocontoAnno'))

// Il compleanno chiuso con la X resta chiuso per tutta la sessione (fino alla
// chiusura dell'app), non solo finché Home resta montata.
const chiaveAuguriChiusi = (uid) => `pushfit_auguri_chiusi_${uid}`

export default function FestaAtleta({ userId }) {
  const [params, setParams] = useSearchParams()
  const [compleanno, setCompleanno] = useState(null) // il nome da festeggiare ('' senza nome), o null
  const [resoconto, setResoconto] = useState(null)
  const [aperto, setAperto] = useState(false)
  const annoChiesto = Number(params.get('anno')) || null
  // L'anno da mostrare adesso: dalla push, o nella finestra se non è stato chiuso.
  // Si ricava a ogni render: il resoconto letto vale solo se è di quest'anno.
  const [chiuso, setChiuso] = useState(() => (userId ? leggiJson(chiaveAnnoVisto(userId), null) : null))
  const annoFinestra = annoDaMostrare(new Date())
  const annoAttivo = annoChiesto ?? (annoFinestra !== chiuso ? annoFinestra : null)
  const visibile = resoconto && resoconto.anno === annoAttivo ? resoconto : null

  useEffect(() => {
    if (!userId) return
    let vivo = true
    ;(async () => {
      try {
        if (sessionStorage.getItem(chiaveAuguriChiusi(userId)) === new Date().toDateString()) return
        // Il nome dalla scheda, non quello di ripiego della Home (che può essere
        // il pezzo dell'email): senza nome, solo «Buon compleanno!».
        const { data } = await supabase.from('athletes').select('birth_date, name').eq('id', userId).maybeSingle()
        if (vivo && compieOggiLocale(data?.birth_date, new Date())) setCompleanno((data?.name || '').trim())
      } catch { /* nessuna card */ }
    })()
    return () => { vivo = false }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    const anno = annoAttivo
    if (!anno) return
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
  }, [userId, annoAttivo, annoChiesto])

  const chiudiFoglio = () => {
    setAperto(false)
    if (annoChiesto) setParams(p => { const n = new URLSearchParams(p); n.delete('anno'); return n }, { replace: true })
  }

  const chiudiAnno = () => {
    scriviJson(chiaveAnnoVisto(userId), resoconto.anno)
    setChiuso(resoconto.anno)
  }

  const chiudiAuguri = () => {
    try { sessionStorage.setItem(chiaveAuguriChiusi(userId), new Date().toDateString()) } catch { /* resta chiusa finché Home è montata */ }
    setCompleanno(null)
  }

  if (compleanno == null && !visibile) return null
  return (
    <>
      {compleanno != null && <CardCompleanno nome={compleanno} onChiudi={chiudiAuguri} />}
      {visibile && <CardAnno resoconto={visibile} onApri={() => setAperto(true)} onChiudi={chiudiAnno} />}
      {aperto && visibile && (
        <Suspense fallback={null}>
          <ResocontoAnno resoconto={visibile} onChiudi={chiudiFoglio} />
        </Suspense>
      )}
    </>
  )
}
