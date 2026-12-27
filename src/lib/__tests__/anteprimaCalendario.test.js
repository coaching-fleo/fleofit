import { describe, it, expect } from 'vitest'
import { sedutaInAnteprima } from '../anteprimaCalendario'

const OGGI = '2026-12-21'
const riga = (sections, extra = {}) => ({
  id: 1, completed_date: '2026-12-22', status: 'pending',
  workouts: { id: 'w1', title: 'Soglia · EM 24′ @8', sections }, ...extra,
})

describe('sedutaInAnteprima', () => {
  it('una corsa a tempo da fare: categoria, stato, durata stimata e fasi, titolo senza codice', () => {
    const s = sedutaInAnteprima(riga({ category: 'Running', steps: [
      { type: 'warmup', duration: '10 min' }, { type: 'run', duration: '30 min' },
    ] }), OGGI)
    expect(s).toMatchObject({ titolo: 'Soglia', etichetta: 'Running', stato: 'Da fare', dettagli: '≈ 40 min · 2 fasi', rpe: null, nota: null })
  })

  it('fatta: RPE e nota dell\'atleta, senza marcatori', () => {
    const s = sedutaInAnteprima(riga({ category: 'Custom', isAutonomous: true, durataMin: 70 },
      { status: 'completed', notes: '[RPE: 7/10] Tutto bene' }), OGGI)
    expect(s).toMatchObject({ stato: 'Fatto', rpe: 7, nota: 'Tutto bene', dettagli: '1 h 10 min' })
  })

  it('passata e non fatta è saltata; una gara non ha stato né durata', () => {
    expect(sedutaInAnteprima(riga({ category: 'Hyrox', blocks: [] }, { completed_date: '2026-12-20' }), OGGI).stato).toBe('Saltato')
    const gara = sedutaInAnteprima(riga({ category: 'Event', isEvent: true }, { completed_date: '2026-12-20' }), OGGI)
    expect(gara).toMatchObject({ stato: null, dettagli: null, etichetta: 'Gara' })
  })

  it('senza una durata stimabile non la inventa', () => {
    expect(sedutaInAnteprima(riga({ category: 'Running', steps: [{ type: 'run', duration: '10 km' }] }), OGGI).dettagli).toBe('1 fase')
  })
})
