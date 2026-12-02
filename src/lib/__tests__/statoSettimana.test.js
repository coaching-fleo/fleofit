import { describe, it, expect } from 'vitest'
import { statoInSettimana } from '../statoSettimana'

// «Saltato» non esiste nel database (status è solo completed/pending): si
// ricava. Oggi non è mai saltato, c'è ancora tempo.
describe('statoInSettimana', () => {
  const oggi = '2026-12-02'
  it('completato è fatto, anche se nel futuro', () => {
    expect(statoInSettimana({ status: 'completed', completed_date: '2026-12-01' }, oggi)).toBe('Fatto')
    expect(statoInSettimana({ status: 'completed', completed_date: '2026-12-05' }, oggi)).toBe('Fatto')
  })
  it('da fare con data passata è saltato', () => {
    expect(statoInSettimana({ status: 'pending', completed_date: '2026-12-01' }, oggi)).toBe('Saltato')
  })
  it('oggi e i giorni dopo restano da fare', () => {
    expect(statoInSettimana({ status: 'pending', completed_date: '2026-12-02' }, oggi)).toBe('Da fare')
    expect(statoInSettimana({ status: 'pending', completed_date: '2026-12-05' }, oggi)).toBe('Da fare')
  })
})
