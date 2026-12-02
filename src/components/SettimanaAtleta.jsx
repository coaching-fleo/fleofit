// SettimanaAtleta — la settimana in cima alla Home atleta (02/12/2026).
//
// La stessa «rotaia» della Home coach (SettimanaInVista), ma sotto i giorni c'è
// l'elenco delle sedute del giorno scelto, come nella scheda atleta — ma non per
// oggi, che ha già la card grande subito sotto (`senzaElencoOggi`). Pigra in
// Home.jsx: porta `codiceWorkout`, che in testa finirebbe in `index` (HomeChunk.test.jsx).

import { useMemo } from 'react'
import SettimanaInVista from './SettimanaInVista'
import { separaCodice } from '../lib/codiceWorkout'
import { categoriaDi } from '../lib/categorie'

export default function SettimanaAtleta({ storico = [], onApri }) {
  const voci = useMemo(() => storico.filter(w => w?.completed_date && w.workouts).map(w => ({
    id: w.id, data: w.completed_date,
    titolo: separaCodice(w.workouts.title || '').nome || 'Allenamento',
    categoria: categoriaDi(w.workouts.sections),
    stato: w.status === 'completed' ? 'Fatto' : null,
    onTocca: () => onApri(w),
  })), [storico, onApri])
  return <SettimanaInVista vuoto="Riposo" voci={voci} senzaElencoOggi />
}
