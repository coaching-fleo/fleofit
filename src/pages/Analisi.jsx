// Dal 17/12/2026 Analisi sta dentro il Report: il periodo lungo è
// `/report?periodo=8` (squadra) o `/report/:id?periodo=8` (atleta), disegnato
// da `components/AnalisiPeriodo.jsx`. Questa rotta resta perché i link vecchi
// (segnalibri, l'app già sugli Store) continuino a portare nel posto giusto.
// Spec: docs/superpowers/specs/2026-12-17-report-e-analisi-insieme-design.md
import { Navigate, useLocation } from 'react-router-dom'
import { percorsoDaAnalisi } from '../lib/periodoReport'

export default function Analisi() {
  const { search } = useLocation()
  return <Navigate to={percorsoDaAnalisi(search)} replace />
}
