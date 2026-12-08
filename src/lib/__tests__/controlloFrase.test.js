import { describe, it, expect } from 'vitest'
import { mancantiNelWorkout } from '../controlloFrase'

const blocchi = (...exercises) => ({
  category: 'Hyrox', intensity: '5',
  blocks: [{ id: 1, type: 'For Time', params: { rounds: '4' }, exercises }],
})
const skiErg = { id: 2, name: 'SkiErg', meters: '1000m', reps: '-' }
const wallBalls = { id: 3, name: 'Wall Balls', reps: '20', kg: '9' }

describe('mancantiNelWorkout', () => {
  it('trova il peso detto e non scritto', () => {
    const f = '4 round di 1000 m SkiErg, 20 wall ball da 6 kg'
    expect(mancantiNelWorkout(f, blocchi(skiErg, wallBalls), '')).toEqual(['6 kg'])
  })

  it('tutto presente: nessun mancante', () => {
    const f = '4 round di 1000 m SkiErg, 20 wall ball da 9 kg'
    expect(mancantiNelWorkout(f, blocchi(skiErg, wallBalls), '')).toEqual([])
  })

  it('«1.000 m» vale 1000m', () => {
    expect(mancantiNelWorkout('1.000 m di SkiErg', blocchi(skiErg), '')).toEqual([])
  })

  it('un esercizio detto e assente è segnalato', () => {
    expect(mancantiNelWorkout('1000 m SkiErg e sled push', blocchi(skiErg), '')).toContain('Sled Push')
  })

  it('i tempi si confrontano in secondi: «2 min» = «2:00»', () => {
    const s = { category: 'Hyrox', blocks: [{ params: { duration: '2:00' }, exercises: [] }] }
    expect(mancantiNelWorkout('2 min di riscaldamento', s, '')).toEqual([])
    expect(mancantiNelWorkout('3 min di riscaldamento', s, '')).toEqual(['3 min'])
  })

  it('i numeri senza unità si ignorano', () => {
    expect(mancantiNelWorkout('20 wall ball', blocchi(skiErg), '')).toEqual(['Wall Balls'])
  })

  it('Custom: cerca nelle note del coach', () => {
    const s = { category: 'Custom', isAutonomous: true, intensity: '5' }
    expect(mancantiNelWorkout('30 sec di plank', s, '4 giri, 30 sec di plank')).toEqual([])
    expect(mancantiNelWorkout('30 sec di plank', s, '4 giri di affondi')).toEqual(['30 s', 'Plank'])
  })

  it('senza frase niente da controllare', () => {
    expect(mancantiNelWorkout('', blocchi(skiErg), '')).toEqual([])
  })
})
