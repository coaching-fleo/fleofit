import { describe, it, expect } from 'vitest'
import { ordinaCarosello, daFare, piuGiorni } from '../homeCentro'

// La Home del centro (spec docs/superpowers/specs/2026-12-09-home-centro-design.md).
// Adesso = mercoledì 9 dicembre 2026, 15:00 in Italia.
const adesso = new Date('2026-12-09T14:00:00Z')
const oggi = '2026-12-09'
const L = (id, data, ora, extra = {}) => ({
  id, data, ora, posti: 12, prenotati: 0, annullata: false, workout: null, ...extra,
})

describe('ordinaCarosello', () => {
  it('prima le lezioni ancora da fare, poi passate e annullate, ognuna per ora', () => {
    const lezioni = [
      L('a', oggi, '07:00:00'),
      L('b', oggi, '19:30:00', { annullata: true }),
      L('c', oggi, '20:00:00'),
      L('d', oggi, '18:30:00'),
    ]
    expect(ordinaCarosello(lezioni, adesso).map(l => l.ora.slice(0, 5))).toEqual(['18:30', '20:00', '07:00', '19:30'])
  })

  // 11/12/2026: la lezione in corso (cominciata e non finita) va in testa: è quella
  // in cui il coach segna le presenze. Adesso sono le 15:00.
  it('la lezione in corso viene prima di tutte', () => {
    const lezioni = [
      L('a', oggi, '07:00:00'),
      L('c', oggi, '18:30:00'),
      L('e', oggi, '14:30:00', { durata_min: 60 }),
    ]
    expect(ordinaCarosello(lezioni, adesso).map(l => l.ora.slice(0, 5))).toEqual(['14:30', '18:30', '07:00'])
  })
})

describe('daFare', () => {
  const lezioni = [
    L('1', oggi, '18:30:00'),
    L('2', '2026-12-15', '07:00:00'),
    L('3', oggi, '07:00:00'),                                   // passata: non conta
    L('4', '2026-12-16', '07:00:00'),                           // oggi+7: fuori
    L('5', '2026-12-10', '07:00:00', { workout: { id: 'w' } }), // ha il workout
  ]
  const atleti = [
    { stato: 'scaduto', scadenza: '2026-12-07' },
    { stato: 'attivo', scadenza: '2026-12-14' },
    { stato: 'attivo', scadenza: '2026-12-30' },
    { stato: 'sospeso', scadenza: '2026-11-30' },
    { stato: 'attivo', scadenza: null },
  ]

  it('conta le lezioni senza workout dei prossimi 7 giorni e gli abbonamenti, per il titolare', () => {
    expect(daFare({ lezioni, atleti, oggi, adesso, titolare: true })).toEqual({ senzaWorkout: 2, abbonamenti: 3 })
  })

  it('al coach non mostra gli abbonamenti', () => {
    expect(daFare({ lezioni, atleti, oggi, adesso, titolare: false })).toEqual({ senzaWorkout: 2, abbonamenti: 0 })
  })
})

describe('piuGiorni', () => {
  it('passa il mese e l\'anno', () => {
    expect(piuGiorni('2026-12-31', 1)).toBe('2027-01-01')
    expect(piuGiorni('2026-12-09', 6)).toBe('2026-12-15')
  })
})
