// Il periodo del Report (17/12/2026, «zoom nel tempo»): la settimana, o le
// ultime 4–26 settimane con i grafici che erano di Analisi. Vive nell'URL
// (`?periodo=8`), così il browser torna indietro e il link si manda.
// Spec: docs/superpowers/specs/2026-12-17-report-e-analisi-insieme-design.md
import { PERIODI } from './analisi'

export const SETTIMANA = 'settimana'
export const PERIODI_REPORT = [SETTIMANA, ...PERIODI]
/** Il periodo con cui `/analisi` e il bottone della Home aprono il report. */
export const PERIODO_ANALISI = 8

/** Il periodo scritto nell'URL; uno che non esiste apre la settimana. */
export function leggiPeriodo(params) {
  const n = Number(params.get('periodo'))
  return PERIODI.includes(n) ? n : SETTIMANA
}

/** `/report` o `/report/:id`, col periodo e la categoria se servono. */
export function percorsoReport({ atletaId = null, periodo = SETTIMANA, categoria = null } = {}) {
  const base = atletaId ? `/report/${atletaId}` : '/report'
  if (periodo === SETTIMANA || !PERIODI.includes(Number(periodo))) return base
  const q = new URLSearchParams({ periodo: String(periodo) })
  if (categoria) q.set('categoria', categoria)
  return `${base}?${q}`
}

/** Dove porta un vecchio link `/analisi?...`: stesso atleta, periodo, categoria. */
export function percorsoDaAnalisi(search = '') {
  const q = new URLSearchParams(search)
  const n = Number(q.get('periodo'))
  return percorsoReport({
    atletaId: q.get('atleta'),
    periodo: PERIODI.includes(n) ? n : PERIODO_ANALISI,
    categoria: q.get('categoria'),
  })
}
