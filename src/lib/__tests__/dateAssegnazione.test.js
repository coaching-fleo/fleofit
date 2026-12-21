import { describe, it, expect } from 'vitest'
import { aggiungiData, togliData, righeAssegnazione, righePerAtleta, daNotificare } from '../dateAssegnazione'

describe('date del foglio «Assegna Workout»', () => {
  it('aggiunge in ordine e senza doppioni', () => {
    expect(aggiungiData(['2026-12-18'], '2026-12-15')).toEqual(['2026-12-15', '2026-12-18'])
    expect(aggiungiData(['2026-12-15', '2026-12-18'], '2026-12-15')).toEqual(['2026-12-15', '2026-12-18'])
    expect(aggiungiData(['2026-12-15'], '')).toEqual(['2026-12-15'])
  })

  it("non toglie mai l'ultima data", () => {
    expect(togliData(['2026-12-15'], '2026-12-15')).toEqual(['2026-12-15'])
    expect(togliData(['2026-12-15', '2026-12-18'], '2026-12-15')).toEqual(['2026-12-18'])
  })

  it('una riga per atleta e per data', () => {
    const righe = righeAssegnazione(['a', 'b'], 'w1', ['2026-12-15', '2026-12-16', '2026-12-18'])
    expect(righe).toHaveLength(6)
    expect(righe[0]).toEqual({ athlete_id: 'a', workout_id: 'w1', completed_date: '2026-12-15', status: 'pending' })
  })

  it('una notifica per atleta, sulla sua prima data', () => {
    const righe = [
      { id: '1', athlete_id: 'a', completed_date: '2026-12-18' },
      { id: '2', athlete_id: 'a', completed_date: '2026-12-15' },
      { id: '3', athlete_id: 'b', completed_date: '2026-12-16' },
      { id: '4', athlete_id: 'b', completed_date: '2026-12-15' },
      { id: '5', athlete_id: 'a', completed_date: '2026-12-16' },
    ]
    expect(daNotificare(righe).sort()).toEqual(['2', '4'])
    expect(daNotificare(null)).toEqual([])
  })
})

describe('dalla scheda atleta: più workout per una persona', () => {
  it('una riga per workout e per data', () => {
    const righe = righePerAtleta('a', ['w1', 'w2'], ['2026-12-15', '2026-12-18'])
    expect(righe).toHaveLength(4)
    expect(righe).toContainEqual({ athlete_id: 'a', workout_id: 'w2', completed_date: '2026-12-18', status: 'pending' })
  })

  it('una notifica per workout, sulla sua prima data (come prima: un workout, una notifica)', () => {
    const righe = [
      { id: '1', athlete_id: 'a', workout_id: 'w1', completed_date: '2026-12-18' },
      { id: '2', athlete_id: 'a', workout_id: 'w1', completed_date: '2026-12-15' },
      { id: '3', athlete_id: 'a', workout_id: 'w2', completed_date: '2026-12-18' },
      { id: '4', athlete_id: 'a', workout_id: 'w2', completed_date: '2026-12-15' },
    ]
    expect(daNotificare(righe).sort()).toEqual(['2', '4'])
  })
})

describe('primaPerAtleta', () => {
  it('una riga per atleta, la data più vecchia', async () => {
    const { primaPerAtleta } = await import('../dateAssegnazione')
    expect(primaPerAtleta([
      { id: 'x1', athlete_id: 'a', completed_date: '2026-12-20' },
      { id: 'x2', athlete_id: 'a', completed_date: '2026-12-14' },
      { id: 'x3', athlete_id: 'b', completed_date: '2026-12-15' },
    ])).toEqual(['x2', 'x3'])
    expect(primaPerAtleta([])).toEqual([])
  })
})

describe('notifichePerAtleta (21/12/2026): una notifica per atleta, con tutte le sue righe', () => {
  it('raggruppa per atleta, la prima data davanti', async () => {
    const { notifichePerAtleta } = await import('../dateAssegnazione')
    const righe = [
      { id: 'b', athlete_id: 'u1', completed_date: '2026-12-16' },
      { id: 'a', athlete_id: 'u1', completed_date: '2026-12-14' },
      { id: 'c', athlete_id: 'u2', completed_date: '2026-12-15' },
    ]
    expect(notifichePerAtleta(righe)).toEqual([
      { mode: 'immediate', record_id: 'a', record_ids: ['a', 'b'] },
      { mode: 'immediate', record_id: 'c' },
    ])
  })
  it('niente righe, niente notifiche', async () => {
    const { notifichePerAtleta } = await import('../dateAssegnazione')
    expect(notifichePerAtleta(null)).toEqual([])
  })
})
