import { describe, it, expect } from 'vitest'
import { gruppiPerGiorno, oraNotifica, giornoDi } from '../giorniNotifiche'

const adesso = new Date(2026, 11, 21, 15, 0)
const alle = (g, h, m = 0, s = 0) => new Date(2026, 11, g, h, m, s).toISOString()

describe('giorniNotifiche', () => {
  it('oggi, ieri e prima, nell\'ordine di arrivo; niente gruppi vuoti', () => {
    const n = [
      { id: 1, created_at: alle(21, 14) }, { id: 2, created_at: alle(21, 0, 5) },
      { id: 3, created_at: alle(20, 23, 59) }, { id: 4, created_at: alle(12, 9) },
    ]
    expect(gruppiPerGiorno(n, adesso).map(g => [g.etichetta, g.voci.map(v => v.id)]))
      .toEqual([['Oggi', [1, 2]], ['Ieri', [3]], ['Prima', [4]]])
    expect(gruppiPerGiorno([{ id: 4, created_at: alle(12, 9) }], adesso).map(g => g.etichetta)).toEqual(['Prima'])
    expect(gruppiPerGiorno([], adesso)).toEqual([])
  })

  it('l\'ora: relativa oggi, solo l\'ora ieri, la data prima', () => {
    expect(oraNotifica(alle(21, 14, 59, 40), adesso)).toBe('adesso')
    expect(oraNotifica(alle(21, 14, 55), adesso)).toBe('5 min fa')
    expect(oraNotifica(alle(21, 13, 30), adesso)).toBe('1 ora fa')
    expect(oraNotifica(alle(21, 9), adesso)).toBe('6 ore fa')
    expect(oraNotifica(alle(20, 18, 30), adesso)).toBe('18:30')
    expect(oraNotifica(alle(4, 18, 30), adesso)).toBe('4 dic 18:30')
  })

  it('una data che non si legge: in «Prima», senza ora', () => {
    expect(giornoDi('boh', adesso)).toBe('prima')
    expect(oraNotifica(null, adesso)).toBe('')
  })
})
