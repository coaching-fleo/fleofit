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

describe('mancantiNelWorkout: niente falsi allarmi su frasi vere', () => {
  const corsa = (...steps) => ({ category: 'Running', intensity: '5', steps })

  it('«sabato lungo di 90 minuti»', () => {
    const s = corsa({ type: 'run', duration: '90 min', pace: 'Z2' })
    expect(mancantiNelWorkout('sabato lungo di 90 minuti', s, '')).toEqual([])
  })
  it('«ripetute 8 x 400 m recupero 1 min»', () => {
    const s = corsa({ type: 'repeat', rounds: '8', runDuration: '400m', recDuration: '1 min' })
    expect(mancantiNelWorkout('ripetute 8 x 400 m recupero 1 min', s, '')).toEqual([])
  })
  it('«fartlek 40 minuti»', () => {
    const s = corsa({ type: 'run', duration: '40 min' })
    expect(mancantiNelWorkout('fartlek 40 minuti', s, '')).toEqual([])
  })
  it('«gambe in palestra» (Gym)', () => {
    const s = { category: 'Gym', intensity: '5', gym: [{ fase: 'principale', serie: '4', esercizi: [{ name: 'Squat', reps: '8' }] }] }
    expect(mancantiNelWorkout('gambe in palestra', s, '')).toEqual([])
  })
  it('«lungo lento» e «lungo 20 km»', () => {
    const s = corsa({ type: 'run', duration: '20 km' })
    expect(mancantiNelWorkout('lungo lento', s, '')).toEqual([])
    expect(mancantiNelWorkout('lungo 20 km', s, '')).toEqual([])
  })
})

describe('mancantiNelWorkout: unità per esteso', () => {
  const corsa = (duration) => ({ category: 'Running', intensity: '5', steps: [{ type: 'run', duration }] })
  it('«40 minuti» su un workout di 30 min è mancante, su 40 min no', () => {
    expect(mancantiNelWorkout('corsa facile 40 minuti', corsa('30 min'), '')).toEqual(['40 min'])
    expect(mancantiNelWorkout('corsa facile 40 minuti', corsa('40 min'), '')).toEqual([])
  })
  it('secondi, metri, chilometri, singolare e plurale', () => {
    const s = { category: 'Running', steps: [{ duration: '30 sec' }, { duration: '400m' }, { duration: '10 km' }] }
    expect(mancantiNelWorkout('30 secondi, 400 metri, 10 chilometri', s, '')).toEqual([])
    expect(mancantiNelWorkout('1 minuto', s, '')).toEqual(['1 min'])
    expect(mancantiNelWorkout('1 chilometro', s, '')).toEqual(['1 km'])
  })
  it('«6 chili» e «6 chilogrammi» su kg: 9', () => {
    expect(mancantiNelWorkout('wall ball da 6 chili', blocchi(wallBalls), '')).toEqual(['6 kg'])
    expect(mancantiNelWorkout('wall ball da 6 chilogrammi', blocchi(wallBalls), '')).toEqual(['6 kg'])
    expect(mancantiNelWorkout('wall ball da 9 chili', blocchi(wallBalls), '')).toEqual([])
  })
})
