import { describe, it, expect, beforeEach } from 'vitest'
import {
  meseDaScheletro, chiaveVoce, primoLunediPossibile, lunediValido, nuovaBozza, bozzaScaduta,
  DEPOSITO_RIPROPOSTA, avvisiOccupati, contoAssegna, segno,
} from '../riproposta'
import { giorniVuoti } from '../scheletri'

const seduta = (nome) => ({ nome, sections: { category: 'Hyrox', blocks: [{ type: 'WarmUp', params: {}, exercises: [] }] }, coachNotes: '' })
const sette = () => { const g = giorniVuoti(); g.forEach((x, i) => x.sedute.push(seduta(`S${i}`))); return g }
const scheletro = (giorni = sette()) => ({ id: 'sk1', nome: 'Base', giorni })

describe('meseDaScheletro', () => {
  it('4 settimane x 7 sedute = 28 voci con le date dal lunedì', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-21', 4)
    expect(v).toHaveLength(28)
    expect(v[0]).toMatchObject({ data: '2026-12-21', settimana: 0, giorno: 0, seduta: 0, nome: 'S0' })
    expect(v[6].data).toBe('2026-12-27')
    expect(v[7].data).toBe('2026-12-28')
  })
  it('due sedute nello stesso giorno hanno seduta 0 e 1 nella stessa data', () => {
    const g = sette(); g[2].sedute.push(seduta('Bis'))
    const v = meseDaScheletro(scheletro(g), '2026-12-21', 1).filter(x => x.giorno === 2)
    expect(v.map(x => x.seduta)).toEqual([0, 1])
    expect(v[0].data).toBe(v[1].data)
  })
  it('fine anno', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-28', 2)
    expect(v.at(-1).data).toBe('2027-01-10')
  })
  it('cambio d\'ora', () => {
    const v = meseDaScheletro(scheletro(), '2027-03-22', 2)
    expect(v.at(-1).data).toBe('2027-04-04')
    expect(v.map(x => x.data)).toContain('2027-03-29')
  })
  it('id diversi fra settimane', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-21', 2)
    expect(v[0].sections.blocks[0].id).not.toBe(v[7].sections.blocks[0].id)
  })
  it('chiaveVoce', () => {
    expect(chiaveVoce({ data: '2026-12-21', seduta: 1 })).toBe('2026-12-21|1')
  })
})

describe('lunedì', () => {
  const oggi = new Date(2026, 11, 16) // mercoledì
  it('primo lunedì possibile = lunedì della settimana in corso', () => {
    expect(primoLunediPossibile(oggi)).toBe('2026-12-14')
  })
  it('rifiuta la settimana scorsa, la 13ª e i non lunedì', () => {
    expect(lunediValido('2026-12-07', oggi)).toBe(false)
    expect(lunediValido('2026-12-14', oggi)).toBe(true)
    expect(lunediValido('2027-03-01', oggi)).toBe(true) // 12ª
    expect(lunediValido('2027-03-08', oggi)).toBe(false) // 13ª
    expect(lunediValido('2026-12-15', oggi)).toBe(false)
  })
})

describe('bozza', () => {
  const perChi = { tipo: 'gruppo', id: 'g1', nome: 'Team' }
  it('nuovaBozza e bozzaScaduta', () => {
    const b = nuovaBozza({ scheletro: scheletro(), perChi, lunedi: '2026-12-21', settimane: 2, oggi: new Date(2026, 11, 16) })
    expect(b).toMatchObject({ scheletroId: 'sk1', nomeScheletro: 'Base', perChi, lunedi: '2026-12-21', settimane: 2, fatte: [] })
    expect(b.voci).toHaveLength(14)
    expect(typeof b.creata).toBe('string')
    expect(bozzaScaduta(b, new Date(2026, 11, 27))).toBe(false)
    expect(bozzaScaduta(b, new Date(2026, 11, 28))).toBe(true)
  })
  beforeEach(() => globalThis.localStorage.clear())
  it('deposito', () => {
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toBeNull()
    DEPOSITO_RIPROPOSTA.salva('sk1', { a: 1 })
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toEqual({ a: 1 })
    expect(globalThis.localStorage.getItem('pushfit_bozza_scheletro_sk1')).toBeTruthy()
    DEPOSITO_RIPROPOSTA.cancella('sk1')
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toBeNull()
  })
})

describe('testi', () => {
  it('avvisiOccupati', () => {
    const voci = [{ data: '2026-12-21' }, { data: '2026-12-21' }, { data: '2026-12-22' }]
    const nomi = new Map([['a', 'Marco'], ['b', 'Sara']])
    const ass = [{ athlete_id: 'a', completed_date: '2026-12-21' }, { athlete_id: 'b', completed_date: '2026-12-30' }]
    expect(avvisiOccupati(voci, ass, nomi)).toEqual(['Lun 21 dic: Marco ha già un workout, si aggiunge.'])
  })
  it('contoAssegna', () => {
    const v = Array.from({ length: 24 }, () => ({}))
    expect(contoAssegna(v, Array.from({ length: 10 }, () => ({ nome: 'x' })))).toBe('24 workout a 10 persone')
    expect(contoAssegna(v.slice(0, 6), [{ nome: 'Marco' }])).toBe('6 workout a Marco')
  })
  it('segno', () => {
    expect(segno({ invio: 'i', data: 'd', seduta: 1, gruppo: 'g' })).toEqual({ invio: 'i', giorno: 'd', seduta: 1, gruppo: 'g' })
  })
})
