import { describe, it, expect } from 'vitest'
import { PERIODI_REPORT, leggiPeriodo, percorsoReport, percorsoDaAnalisi } from '../periodoReport'

const p = (s) => new URLSearchParams(s)

describe('periodoReport', () => {
  it('i periodi: la settimana e quelli di Analisi', () => {
    expect(PERIODI_REPORT).toEqual(['settimana', 4, 8, 12, 26])
  })

  it('legge il periodo dall\'URL, e uno sbagliato apre la settimana', () => {
    expect(leggiPeriodo(p('?periodo=12'))).toBe(12)
    expect(leggiPeriodo(p('?periodo=7'))).toBe('settimana')
    expect(leggiPeriodo(p('?periodo=abc'))).toBe('settimana')
    expect(leggiPeriodo(p(''))).toBe('settimana')
  })

  it('il percorso del report: la settimana non scrive il periodo', () => {
    expect(percorsoReport({ atletaId: 'x', periodo: 8 })).toBe('/report/x?periodo=8')
    expect(percorsoReport({ periodo: 'settimana' })).toBe('/report')
    expect(percorsoReport({ periodo: 12, categoria: 'Running' })).toBe('/report?periodo=12&categoria=Running')
  })

  it('/analisi rimanda al report con lo stesso atleta, periodo e categoria', () => {
    expect(percorsoDaAnalisi('?atleta=X&periodo=12&categoria=Running')).toBe('/report/X?periodo=12&categoria=Running')
    expect(percorsoDaAnalisi('')).toBe('/report?periodo=8')
    expect(percorsoDaAnalisi('?periodo=3')).toBe('/report?periodo=8')
  })
})
