import { useEffect, useState } from 'react'
import { PenLine } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { leggiAutore, testoAutore } from '../lib/autoreWorkout'

// «Creato da …»: chi ha creato il workout. La monta solo la scheda, e solo
// per un admin (src/lib/autoreWorkout.js). Stesso aspetto di «Sull'orologio».
export default function RigaAutore({ creatoDa, utente }) {
  const [autore, setAutore] = useState(null)

  useEffect(() => {
    if (!creatoDa || creatoDa === utente) return
    let vivo = true
    leggiAutore(supabase, creatoDa).then(a => { if (vivo) setAutore({ ...a, per: creatoDa }) })
    return () => { vivo = false }
  }, [creatoDa, utente])

  const letto = autore?.per === creatoDa ? autore : null
  const testo = testoAutore({ creatoDa, utente, nome: letto?.nome, email: letto?.email })
  if (!testo) return null
  return (
    <div className="flex items-center gap-2 px-1 text-gray-400 text-xs" data-riga-autore>
      <PenLine size={14} aria-hidden="true" />
      <span className="truncate">{testo}</span>
    </div>
  )
}
