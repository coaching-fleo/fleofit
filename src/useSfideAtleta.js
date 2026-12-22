// Gli inviti e le sfide aperte dell'atleta (22/12/2026), per la Home e «I miei team».
// ⚠️ `teamDb` si importa qui dentro: sta fuori dall'avvio (CLAUDE.md §2), e con
// l'interruttore spento non si scarica né si legge niente.
import { useEffect, useState } from 'react'
import { useFunzione } from './useFunzione'

const VUOTO = { pronto: false, errore: false, inviti: [], gruppi: [], aperte: [] }
export function useSfideAtleta(userId) {
  const acceso = useFunzione('team') === true
  const [stato, setStato] = useState(VUOTO)
  const [giro, setGiro] = useState(0)
  useEffect(() => {
    if (!acceso || !userId) return undefined
    let vivo = true
    import('./lib/teamDb').then(async ({ leggiTeamAtleta, leggiSfide }) => {
      const { team } = await leggiTeamAtleta(userId)
      const attivi = team.filter(t => !t.chiuso_il)
      const gruppi = attivi.filter(t => t.stato === 'dentro')
      const sfide = await Promise.all(gruppi.map(async g => (await leggiSfide(g.id)).sfide.map(s => ({ ...s, gruppo: g }))))
      if (vivo) setStato({ pronto: true, errore: false, inviti: attivi.filter(t => t.stato === 'invitato'), gruppi, aperte: sfide.flat().filter(s => !s.chiusa_il) })
    }).catch(e => { console.warn('Sfide non caricate:', e); if (vivo) setStato({ ...VUOTO, pronto: true, errore: true }) })
    return () => { vivo = false }
  }, [acceso, userId, giro])
  return { ...stato, riprova: () => setGiro(g => g + 1) }
}
/** La sfida aperta di questo allenamento in quel giorno, o undefined. */
export const sfidaDi = (aperte, workoutId, data) => aperte.find(s => s.workout_id === workoutId && s.data === data)
