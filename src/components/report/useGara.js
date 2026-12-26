// La prossima gara dell'atleta, fino a un anno avanti.
import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { supabase } from '../../supabaseClient'
import { eEsempio } from '../../lib/atletaEsempio/riconosci'
import { fineRicercaGara, garaProssima } from '../../lib/riquadri/consiglio'

export function useGara(atletaId, oggi) {
  const [gara, setGara] = useState({ di: null, valore: null })
  useEffect(() => {
    if (eEsempio(atletaId)) return
    let vivo = true
    supabase.from('athlete_workouts').select('id, completed_date, status, workouts(id, title, sections)')
      .eq('athlete_id', atletaId).gte('completed_date', format(oggi, 'yyyy-MM-dd')).lte('completed_date', fineRicercaGara(oggi))
      .then(({ data, error }) => {
        if (error) console.error('Gara in arrivo non letta:', error)
        if (vivo) setGara({ di: atletaId, valore: garaProssima(data || [], oggi) })
      })
    return () => { vivo = false }
  }, [atletaId, oggi])
  return gara.di === atletaId ? gara.valore : null
}
