import { describe, it, expect } from 'vitest'
import { categoriaPerStatistiche } from '../categoriaStatistiche'
import { EVENTI } from '../statisticheUso'

describe('categoriaPerStatistiche', () => {
  it.each(['Hyrox', 'Running', 'Gym', 'Custom', 'Event'])('%s resta com\'è', (c) => {
    expect(categoriaPerStatistiche({ category: c })).toBe(c)
  })
  it('un workout vecchio senza categoria è Hyrox (formato legacy)', () => {
    expect(categoriaPerStatistiche({ warmup: [] })).toBe('Hyrox')
    expect(categoriaPerStatistiche(null)).toBe('Hyrox')
    expect(categoriaPerStatistiche(undefined)).toBe('Hyrox')
  })
  it('un valore strano (o un titolo) non esce mai: ripiega su Hyrox', () => {
    expect(categoriaPerStatistiche({ category: 'Il mio workout segreto' })).toBe('Hyrox')
  })
  it('le categorie ammesse coincidono con quelle dell\'elenco chiuso degli eventi', () => {
    for (const c of ['Hyrox', 'Running', 'Gym', 'Custom', 'Event']) {
      expect(EVENTI.timer_avviato.proprieta.categoria).toContain(c)
    }
  })
})
