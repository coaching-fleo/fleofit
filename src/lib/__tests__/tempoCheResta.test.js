import { describe, it, expect } from 'vitest'
import { TIPI_CON_POI, poiValido, poiDi, quantitaBreve, nomeRiga, specificheRiga, senzaPoi } from '../tempoCheResta'
import { specificheEsercizio } from '../rigaBlocco'

const burpees = (poi) => ({ name: 'Burpees', reps: '20', poi })

describe('nel tempo che resta', () => {
  it('vale solo in EMOM e ON/OFF', () => {
    expect(TIPI_CON_POI).toEqual(['EMOM', 'ON/OFF'])
  })

  it('la riga dice «20 Burpees + Max Wall Balls»', () => {
    expect(nomeRiga(burpees({ name: 'Wall Balls', reps: 'Max' }), 'EMOM')).toBe('20 Burpees + Max Wall Balls')
    expect(nomeRiga(burpees({ name: 'Wall Balls', reps: 'Max' }), 'ON/OFF')).toBe('20 Burpees + Max Wall Balls')
  })

  it('fuori da EMOM e ON/OFF il secondo esercizio non si vede', () => {
    const ex = burpees({ name: 'Wall Balls', reps: 'Max' })
    expect(nomeRiga(ex, 'AMRAP')).toBe('Burpees')
    expect(poiDi(ex, 'For Time')).toBeNull()
  })

  it('il secondo esercizio può essere a distanza', () => {
    expect(nomeRiga(burpees({ name: 'Rowing', meters: '200m' }), 'EMOM')).toBe('20 Burpees + 200m Rowing')
  })

  it('un secondo esercizio senza nome non lascia un «+» vuoto', () => {
    const ex = burpees({ name: '  ' })
    expect(nomeRiga(ex, 'EMOM')).toBe('Burpees')
    expect(poiDi(ex, 'EMOM')).toBeNull()
  })

  it('senza quantità parte da Max', () => {
    expect(poiValido({ name: 'Wall Balls' })).toEqual({ name: 'Wall Balls', reps: 'Max' })
    expect(poiValido({ name: ' Wall Balls ', reps: '-', kg: '', intensity: '8' })).toEqual({ name: 'Wall Balls', reps: 'Max' })
    expect(poiValido(null)).toBeNull()
  })

  it('quantità breve: tempo, poi metri, poi ripetizioni', () => {
    expect(quantitaBreve({ reps: '20' })).toBe('20')
    expect(quantitaBreve({ reps: '20', meters: '200m' })).toBe('200m')
    expect(quantitaBreve({ exTime: '0:30', meters: '200m' })).toBe('0:30')
    expect(quantitaBreve({ reps: '-' })).toBe('')
  })

  it('le specifiche senza la misura, con il peso del secondo', () => {
    const ex = { name: 'Burpees', reps: '20', kg: '', poi: { name: 'Wall Balls', reps: 'Max', kg: '9' } }
    expect(specificheRiga(ex, 'ON/OFF', () => false)).toBe('Wall Balls 9 kg')
    expect(specificheRiga({ ...ex, kg: '20' }, 'ON/OFF', () => false)).toBe('20 kg · Wall Balls 9 kg')
  })

  it('senza secondo esercizio le specifiche sono quelle di sempre', () => {
    const ex = { name: 'Burpees', reps: '20', kg: '9' }
    expect(specificheRiga(ex, 'EMOM', () => false)).toBe(specificheEsercizio(ex, () => false))
    const conPoi = { ...ex, poi: { name: 'Row', meters: '200m' } }
    expect(specificheRiga(conPoi, 'AMRAP', () => false)).toBe(specificheEsercizio(conPoi, () => false))
  })

  it('senzaPoi toglie la chiave', () => {
    expect(senzaPoi({ name: 'A', poi: { name: 'B' } })).toEqual({ name: 'A' })
  })
})

describe('nel tempo che resta: i casi della revisione', () => {
  it('un Rest non ha un tempo che resta, e non lo è', () => {
    expect(poiDi({ name: 'Rest', meters: '1:00', poi: { name: 'Wall Balls' } }, 'EMOM')).toBeNull()
    expect(poiValido({ name: 'Rest' })).toBeNull()
  })

  it('l altezza della box del secondo esercizio si tiene e si vede', () => {
    const ex = { name: 'Burpees', reps: '20', poi: { name: 'Burpees Box Jump', reps: 'Max', box: '60' } }
    expect(poiDi(ex, 'EMOM').box).toBe('60')
    expect(specificheRiga(ex, 'EMOM', () => false)).toContain('60')
  })
})
