import { describe, it, expect } from 'vitest'
import {
  PERIODI_REPORT, leggiPeriodo, leggiIntervallo, intervalloLibero, intervalloConfronto, percorsoReport, percorsoDaAnalisi,
  settimaneIntervallo, testoIntervallo,
} from '../periodoReport'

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

describe('percorsoReport con date libere e confronto', () => {
  it('con da e a non scrive il periodo', () => {
    expect(percorsoReport({ atletaId: 'x', periodo: 8, categoria: 'Running', da: '2026-09-01', a: '2026-10-15' }))
      .toBe('/report/x?da=2026-09-01&a=2026-10-15&categoria=Running')
    expect(percorsoReport({ da: '2026-09-01', a: '2026-10-15' })).toBe('/report?da=2026-09-01&a=2026-10-15')
  })

  it('una data sola o impossibile non conta: resta il periodo', () => {
    expect(percorsoReport({ periodo: 8, da: '2026-09-01' })).toBe('/report?periodo=8')
    expect(percorsoReport({ periodo: 8, da: '2026-02-30', a: '2026-10-15' })).toBe('/report?periodo=8')
    expect(percorsoReport({ da: '2026-09-01', a: 'ieri' })).toBe('/report')
  })

  it('con si aggiunge al periodo o alle date, solo nel report di un atleta', () => {
    expect(percorsoReport({ atletaId: 'x', periodo: 8, categoria: 'Running', con: 'y' }))
      .toBe('/report/x?periodo=8&categoria=Running&con=y')
    expect(percorsoReport({ atletaId: 'x', da: '2026-09-01', a: '2026-10-15', con: 'y' }))
      .toBe('/report/x?da=2026-09-01&a=2026-10-15&con=y')
    expect(percorsoReport({ periodo: 8, con: 'y' })).toBe('/report?periodo=8')
    expect(percorsoReport({ atletaId: 'x', con: 'y' })).toBe('/report/x')
  })
})

describe('leggiIntervallo', () => {
  const oggi = new Date(2026, 11, 22, 0, 30)

  it('legge le date e conta le settimane, anche quella cominciata', () => {
    expect(leggiIntervallo(p('?da=2026-09-01&a=2026-09-28'), oggi)).toEqual({ da: '2026-09-01', a: '2026-09-28', settimane: 4 })
    expect(leggiIntervallo(p('?da=2026-09-01&a=2026-09-29'), oggi).settimane).toBe(5)
    expect(leggiIntervallo(p('?da=2026-09-01&a=2026-09-01'), oggi).settimane).toBe(1)
  })

  it('le date invertite si scambiano', () => {
    expect(leggiIntervallo(p('?da=2026-09-28&a=2026-09-01'), oggi)).toEqual({ da: '2026-09-01', a: '2026-09-28', settimane: 4 })
  })

  it('oltre oggi si taglia a oggi, nel giorno del telefono e non in quello UTC', () => {
    expect(leggiIntervallo(p('?da=2026-12-01&a=2027-02-01'), oggi)).toEqual({ da: '2026-12-01', a: '2026-12-22', settimane: 4 })
    expect(leggiIntervallo(p('?da=2027-01-10&a=2026-12-01'), oggi)).toMatchObject({ da: '2026-12-01', a: '2026-12-22' })
    expect(leggiIntervallo(p('?da=2027-01-10&a=2027-02-01'), oggi)).toEqual({ da: '2026-12-22', a: '2026-12-22', settimane: 1 })
  })

  it('date che mancano, scritte male o impossibili: null', () => {
    for (const q of ['', '?da=2026-09-01', '?a=2026-09-01', '?da=1/9/2026&a=2026-10-01', '?da=2026-02-30&a=2026-10-01',
      '?da=2026-09-01&a=2026-9-30', '?da=2026-09-01T10:00&a=2026-10-01']) {
      expect(leggiIntervallo(p(q), oggi)).toBeNull()
    }
  })
})

describe('al massimo 52 settimane', () => {
  const oggi = new Date(2026, 11, 22, 0, 30)

  it('364 giorni restano, il 365esimo sposta l\'inizio di un giorno', () => {
    expect(leggiIntervallo(p('?da=2025-12-02&a=2026-11-30'), oggi)).toEqual({ da: '2025-12-02', a: '2026-11-30', settimane: 52 })
    expect(leggiIntervallo(p('?da=2025-12-01&a=2026-11-30'), oggi)).toEqual({ da: '2025-12-02', a: '2026-11-30', settimane: 52 })
  })

  it('un inizio lontanissimo: le ultime 52 settimane, contate dopo lo scambio e il taglio a oggi', () => {
    const ultime = { da: '2025-12-24', a: '2026-12-22', settimane: 52 }
    expect(leggiIntervallo(p('?da=1900-01-01&a=2026-12-22'), oggi)).toEqual(ultime)
    expect(leggiIntervallo(p('?da=2027-06-01&a=1900-01-01'), oggi)).toEqual(ultime)
  })

  it('la stessa regola con le date in mano, per il foglio', () => {
    expect(intervalloLibero('1900-01-01', '2026-11-30', oggi)).toEqual({ da: '2025-12-02', a: '2026-11-30', settimane: 52 })
    expect(intervalloLibero('', '2026-11-30', oggi)).toBeNull()
  })
})

describe('intervalloConfronto', () => {
  it('prima: la stessa lunghezza, finita il giorno prima, anche col cambio dell\'ora', () => {
    expect(intervalloConfronto({ da: '2026-09-29', a: '2026-10-26' }, 'prima')).toEqual({ da: '2026-09-01', a: '2026-09-28' })
    expect(intervalloConfronto({ da: '2026-03-01', a: '2026-03-31' }, 'prima')).toEqual({ da: '2026-01-29', a: '2026-02-28' })
    expect(intervalloConfronto({ da: '2026-01-01', a: '2026-01-01' }, 'prima')).toEqual({ da: '2025-12-31', a: '2025-12-31' })
  })

  it('anno: gli stessi giorni un anno prima, e il 29 febbraio diventa 28', () => {
    expect(intervalloConfronto({ da: '2026-09-01', a: '2026-10-15' }, 'anno')).toEqual({ da: '2025-09-01', a: '2025-10-15' })
    expect(intervalloConfronto({ da: '2028-02-29', a: '2028-02-29' }, 'anno')).toEqual({ da: '2027-02-28', a: '2027-02-28' })
  })

  it('senza un intervallo valido o con un altro confronto: null', () => {
    expect(intervalloConfronto(null, 'prima')).toBeNull()
    expect(intervalloConfronto({ da: '2026-02-30', a: '2026-03-10' }, 'anno')).toBeNull()
    expect(intervalloConfronto({ da: '2026-09-01', a: '2026-10-15' }, 'atleta')).toBeNull()
  })
})

describe('le settimane di un periodo libero', () => {
  // Mercoledì 14 ottobre 2026.
  const OGGI = new Date('2026-10-14T10:00:00')

  it('da lunedì a domenica, ma la prima e l\'ultima tagliate alle date scelte', () => {
    const s = settimaneIntervallo({ da: '2026-09-09', a: '2026-09-22' }, OGGI)
    expect(s.map(x => [x.chiave, x.da, x.a])).toEqual([
      ['2026-09-07', '2026-09-09', '2026-09-13'],
      ['2026-09-14', '2026-09-14', '2026-09-20'],
      ['2026-09-21', '2026-09-21', '2026-09-22'],
    ])
    // «fino» è la parte già passata: qui tutta, ma mai oltre la data di fine.
    expect(s.map(x => x.fino)).toEqual(['2026-09-13', '2026-09-20', '2026-09-22'])
  })

  it('finisce oggi: la settimana in corso si ferma a oggi e resta «in corso»', () => {
    const s = settimaneIntervallo({ da: '2026-10-05', a: '2026-10-14' }, OGGI)
    expect(s.at(-1)).toMatchObject({ da: '2026-10-12', a: '2026-10-14', fino: '2026-10-14', corrente: true, oggi: '2026-10-14' })
  })

  it('364 giorni che non partono di lunedì toccano 53 settimane, e non se ne perde nessuna', () => {
    const { da, a } = intervalloLibero('2025-01-01', '2026-10-14', OGGI)
    const s = settimaneIntervallo({ da, a }, OGGI)
    expect(s).toHaveLength(53)
    expect(s[0].da).toBe(da)
    expect(s.at(-1).a).toBe(a)
  })

  it('il testo del periodo: l\'anno solo se serve', () => {
    expect(testoIntervallo({ da: '2026-09-01', a: '2026-10-15' }, OGGI)).toBe('1 set – 15 ott')
    expect(testoIntervallo({ da: '2025-09-01', a: '2025-10-15' }, OGGI)).toBe('1 set – 15 ott 2025')
    expect(testoIntervallo({ da: '2025-12-01', a: '2026-01-15' }, OGGI)).toBe('1 dic 2025 – 15 gen 2026')
  })
})
