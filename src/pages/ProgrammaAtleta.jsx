// La programmazione completa di un atleta (18/12/2026): tutte le settimane, dalla
// riga «Programmazione completa» della scheda atleta. Solo per chi programma.
// docs/memoria/scheda-atleta.md, «9-modalita-programmazione».
import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../App'
import ProgrammaMese from '../components/ProgrammaMese'
import { useDesktopDaPagina } from '../useDesktop'

export default function ProgrammaAtleta() {
  const { id } = useParams()
  const { role } = useAuth() || {}
  const desktop = useDesktopDaPagina()
  if (role === 'athlete') return <Navigate to="/" replace />
  return <ProgrammaMese id={id} desktop={desktop} />
}
