import { describe, it, expect } from 'vitest'
import { preparaBlocchiIA, blocchiPerIA, intensitaValida, INTENSITA_PREDEFINITA, preparaFasiIA } from '../blocchiIA'

describe('intensitaValida', () => {
  it('legge i formati che un modello può restituire', () => {
    expect(intensitaValida(7)).toBe('7')
    expect(intensitaValida('7')).toBe('7')
    expect(intensitaValida('7/10')).toBe('7')
    expect(intensitaValida('8.5')).toBe('9')
    expect(intensitaValida('6,4')).toBe('6')
  })

  it('tiene la scala fra 1 e 10', () => {
    expect(intensitaValida(14)).toBe('10')
    expect(intensitaValida(0)).toBeNull()
  })

  it('torna null quando non c’è un numero', () => {
    expect(intensitaValida(undefined)).toBeNull()
    expect(intensitaValida(null)).toBeNull()
    expect(intensitaValida('')).toBeNull()
    expect(intensitaValida('alta')).toBeNull()
  })
})

describe('preparaBlocchiIA', () => {
  it('dà un’intensità a ogni esercizio che non l’ha dettata', () => {
    const [b] = preparaBlocchiIA([{ type: 'EMOM', params: {}, exercises: [{ name: 'Burpees', reps: '15' }] }])
    expect(b.exercises[0].intensity).toBe(INTENSITA_PREDEFINITA)
  })

  it('tiene quella scritta da Gemini, normalizzata', () => {
    const [b] = preparaBlocchiIA([{ type: 'AMRAP', exercises: [{ name: 'Wall Balls', reps: '20', intensity: 8 }] }])
    expect(b.exercises[0].intensity).toBe('8')
  })

  it('non mette intensità su Rest, come il picker', () => {
    const [b] = preparaBlocchiIA([{ type: 'Interval', exercises: [{ name: 'Rest', exTime: '1:00', intensity: '3' }] }])
    expect(b.exercises[0]).not.toHaveProperty('intensity')
  })

  it('aggiunge gli id e lascia il resto com’è', () => {
    const [b] = preparaBlocchiIA([{ type: 'Rest', params: { duration: '2:00' } }])
    expect(typeof b.id).toBe('number')
    expect(b.params).toEqual({ duration: '2:00' })
    expect(b.exercises).toEqual([])
  })

  it('regge una risposta che non è un array', () => {
    expect(preparaBlocchiIA(null)).toEqual([])
    expect(preparaBlocchiIA({ blocks: [] })).toEqual([])
    expect(preparaBlocchiIA([null, 3])).toEqual([])
  })
})

describe('preparaBlocchiIA — le stazioni EMOM su più minuti', () => {
  // Segnalato dal committente: «minuti 2-3 sled push» dettato all'IA usciva
  // come due esercizi separati. Il prompt ora chiede `intervals`; qui si
  // controlla che arrivi nella forma che scrive il picker.
  it('in un EMOM tiene la durata della stazione, come stringa', () => {
    const [b] = preparaBlocchiIA([{ type: 'EMOM', exercises: [{ name: 'Sled Push', meters: '50m', intervals: 2 }] }])
    expect(b.exercises[0].intervals).toBe('2')
  })

  it('fuori da un EMOM, o se vale 1, il campo sparisce', () => {
    const [amrap, emom] = preparaBlocchiIA([
      { type: 'AMRAP', exercises: [{ name: 'Sled Push', intervals: '2' }] },
      { type: 'EMOM', exercises: [{ name: 'Burpees', intervals: '1' }, { name: 'Row', intervals: 'due' }] },
    ])
    expect(amrap.exercises[0]).not.toHaveProperty('intervals')
    expect(emom.exercises[0]).not.toHaveProperty('intervals')
    expect(emom.exercises[1]).not.toHaveProperty('intervals')
  })
})

describe('preparaBlocchiIA — i nomi degli esercizi', () => {
  const nomi = (exercises) => preparaBlocchiIA([{ type: 'For Time', params: {}, exercises }])[0].exercises.map(e => e.name)

  it('riporta gli ergometri al nome del picker, così il builder li riconosce', () => {
    expect(nomi([{ name: 'Ski Erg' }, { name: 'skierg' }, { name: 'Row Erg' }, { name: 'Air Bike' }]))
      .toEqual(['SkiErg', 'SkiErg', 'Rowing', 'Assault Bike'])
  })

  it('riporta al nome canonico anche gli esercizi della lista', () => {
    expect(nomi([{ name: 'wall balls' }, { name: 'Sled push' }])).toEqual(['Wall Balls', 'Sled Push'])
  })

  it('lascia com’è un nome che non conosce, e Rest', () => {
    expect(nomi([{ name: 'Mountain Climber Cross' }, { name: 'Rest' }])).toEqual(['Mountain Climber Cross', 'Rest'])
  })
})

describe('l altezza della box dall IA (11/11/2026)', () => {
  const esercizi = (exercises) => preparaBlocchiIA([{ type: 'AMRAP', params: {}, exercises }])[0].exercises

  it('tiene la box in cm senza unità sui due esercizi con la box', () => {
    const [a, b] = esercizi([
      { name: 'Burpees Box Jump', reps: '10', box: '60 cm' },
      { name: 'box jump', reps: '15', box: 75 },
    ])
    expect(a.box).toBe('60')
    expect(b.name).toBe('Box Jump')
    expect(b.box).toBe('75')
  })

  it('la toglie da un altro esercizio, o se non è un numero', () => {
    const [a, b] = esercizi([
      { name: 'Wall Balls', reps: '20', box: '60' },
      { name: 'Burpees Box Jump', reps: '10', box: 'alta' },
    ])
    expect(a).not.toHaveProperty('box')
    expect(b).not.toHaveProperty('box')
  })

  it('riconosce «burpee box jump» come Burpees Box Jump', () => {
    expect(esercizi([{ name: 'burpee box jump' }])[0].name).toBe('Burpees Box Jump')
  })
})

describe('blocchiPerIA', () => {
  it('toglie gli id client-side e tiene tutto il resto', () => {
    const [b] = blocchiPerIA([{ id: 0.1, type: 'EMOM', params: { rounds: '12' }, notes: 'n',
      exercises: [{ id: 0.2, name: 'Burpees', reps: '15', kg: '9', notes: 'piano' }] }])
    expect(b).toEqual({ type: 'EMOM', params: { rounds: '12' }, notes: 'n',
      exercises: [{ name: 'Burpees', reps: '15', kg: '9', notes: 'piano' }] })
  })
  it('regge input storti', () => {
    expect(blocchiPerIA(null)).toEqual([])
    expect(blocchiPerIA([null, { type: 'Rest' }])).toEqual([{ type: 'Rest', exercises: [] }])
  })
})

describe('i giri del For Time dall IA (28/10/2026)', () => {
  it('«4 giri for time»: i giri restano accanto al time cap', () => {
    const [b] = preparaBlocchiIA([{ type: 'For Time', params: { timecap: '20:00', rounds: 4 }, exercises: [{ name: 'Burpees', reps: '10' }] }])
    expect(b.params).toEqual({ timecap: '20:00', rounds: '4' })
  })

  it('un giro solo non si scrive', () => {
    const [b] = preparaBlocchiIA([{ type: 'For Time', params: { timecap: '20:00', rounds: '1' }, exercises: [] }])
    expect(b.params).toEqual({ timecap: '20:00' })
  })
})

describe('l incremento a ogni giro dall IA (src/lib/incremento.js)', () => {
  it('tiene il primo giro con gli aumenti, e il For Time diventa a tempo', () => {
    const [b] = preparaBlocchiIA([{
      type: 'For Time', incremento: true, params: { rounds: '3', timecap: '15:00' },
      exercises: [{ name: 'Ski Erg', meters: '200m', aumento: 100 }, { name: 'Sled Push', meters: '50m' }],
    }])
    expect(b.incremento).toBe(true)
    expect(b.params).toEqual({ timecap: '15:00' })
    expect(b.exercises).toHaveLength(2)
    expect(b.exercises[0]).toMatchObject({ name: 'SkiErg', meters: '200m', aumento: '100' })
    expect(b.exercises[1]).not.toHaveProperty('aumento')
  })

  it('senza time cap prende quello predefinito', () => {
    const [b] = preparaBlocchiIA([{ type: 'For Time', incremento: true, exercises: [{ name: 'Burpees', reps: '10', aumento: '5' }] }])
    expect(b.params.timecap).toBe('20:00')
  })

  it('fuori da For Time e AMRAP spia e aumenti si scartano', () => {
    const [b] = preparaBlocchiIA([{ type: 'EMOM', incremento: true, exercises: [{ name: 'Burpees', reps: '10', aumento: '5' }] }])
    expect(b).not.toHaveProperty('incremento')
    expect(b.exercises[0]).not.toHaveProperty('aumento')
  })
})

describe('nel tempo che resta (src/lib/tempoCheResta.js)', () => {
  const con = (type, poi) => preparaBlocchiIA([{ type, exercises: [{ name: 'Burpees', reps: '20', poi }] }])[0].exercises[0]

  it('in un EMOM il secondo esercizio si tiene, ripulito e con il nome del picker', () => {
    expect(con('EMOM', { name: 'wall balls', intensity: '8' }).poi).toEqual({ name: 'Wall Balls', reps: 'Max' })
    expect(con('ON/OFF', { name: 'Rowing', meters: '200m' }).poi).toEqual({ name: 'Rowing', meters: '200m' })
  })

  it('fuori da EMOM e ON/OFF, o senza nome, si toglie', () => {
    expect('poi' in con('For Time', { name: 'Wall Balls' })).toBe(false)
    expect('poi' in con('EMOM', { name: '' })).toBe(false)
  })
})

describe('ON/OFF: senza un numero si lavora a Max', () => {
  // Richiesta del committente (04/12/2026): nell'ON/OFF si lavora per tutto
  // l'ON, quindi un esercizio senza quantità detta è «Max», come nel builder.
  const onOff = (ex, type = 'ON/OFF') => preparaBlocchiIA([{ type, params: { on: '0:40', off: '0:20', rounds: '3' }, exercises: [ex] }])[0].exercises[0]

  it('le ripetizioni mancanti diventano Max', () => {
    expect(onOff({ name: 'Burpees' }).reps).toBe('Max')
    expect(onOff({ name: 'Wall Balls', reps: '-', kg: '6' }).reps).toBe('Max')
  })

  it('su un ergometro o una distanza è Max di metri', () => {
    const row = onOff({ name: 'Rowing' })
    expect(row.meters).toBe('Max')
    expect(row.reps).toBeUndefined()
  })

  it('un numero detto resta il suo', () => {
    expect(onOff({ name: 'Burpees', reps: '12' }).reps).toBe('12')
    expect(onOff({ name: 'Rowing', meters: '200m' }).meters).toBe('200m')
  })

  it('un esercizio a tempo e il Rest non si toccano', () => {
    expect(onOff({ name: 'Rest' }).reps).toBeUndefined()
  })

  it('fuori dall ON/OFF non cambia niente', () => {
    expect(onOff({ name: 'Burpees' }, 'AMRAP').reps).toBeUndefined()
  })
})

describe('gli allunghi dall IA (14/12/2026)', () => {
  const parti = [{ tipo: 'run', duration: '80m', pace: 'Z5', intensity: '8' }, { tipo: 'recover', duration: '1 min', pace: 'Camminata', intensity: '2' }]

  it('una ripetuta con "allunghi": true resta allunghi', () => {
    const [f] = preparaFasiIA([{ type: 'repeat', allunghi: true, rounds: '6', parti }])
    expect(f).toMatchObject({ type: 'repeat', allunghi: true, rounds: '6', runDuration: '80m' })
  })

  it('anche col formato vecchio, senza parti', () => {
    const [f] = preparaFasiIA([{ type: 'repeat', allunghi: true, rounds: '4', runDuration: '100m', runPace: 'Z5' }])
    expect(f).toMatchObject({ type: 'repeat', allunghi: true, rounds: '4' })
  })

  it('"type": "allunghi" scritto per sbaglio diventa una ripetuta con il segno', () => {
    const [f] = preparaFasiIA([{ type: 'allunghi', rounds: '6', parti }])
    expect(f).toMatchObject({ type: 'repeat', allunghi: true })
  })

  it('il segno non va sulle altre fasi, né sulle ripetute normali', () => {
    const [corsa, rip] = preparaFasiIA([
      { type: 'run', allunghi: true, duration: '5 km' },
      { type: 'repeat', rounds: '8', parti },
    ])
    expect(corsa.allunghi).toBeUndefined()
    expect(rip.allunghi).toBeUndefined()
  })
})

describe('il riscaldamento in bici o pre-run dall IA (07/12/2026)', () => {
  it('la bici resta bici, a tempo e a zona', () => {
    const [f] = preparaFasiIA([{ type: 'warmup', modo: 'bike', duration: '10 minuti', pace: 'Z2' }])
    expect(f).toMatchObject({ type: 'warmup', modo: 'bike', duration: '10 min', pace: 'Z2', paceMax: '-' })
  })
  it('una bici scritta con un ritmo al km prende una zona', () => {
    const [f] = preparaFasiIA([{ type: 'warmup', modo: 'bike', duration: '2 km', pace: '5:30 /km' }])
    expect(f).toMatchObject({ modo: 'bike', duration: '10 min', pace: 'Libero' })
  })
  it('il pre-run non ha passo', () => {
    const [f] = preparaFasiIA([{ type: 'warmup', modo: 'prerun', duration: '8 min', pace: 'Z1' }])
    expect(f).toMatchObject({ modo: 'prerun', duration: '8 min', pace: '' })
  })
  it('un modo su una fase che non è il riscaldamento sparisce', () => {
    const [f] = preparaFasiIA([{ type: 'run', modo: 'bike', duration: '5 min', pace: 'Z3' }])
    expect('modo' in f).toBe(false)
  })
})

describe('le calorie degli ergometri dall IA (14/12/2026)', () => {
  it('si riportano a «N cal» in meters, i metri non si toccano', () => {
    const [b] = preparaBlocchiIA([{ type: 'For Time', incremento: true, params: { timecap: '20:00' }, exercises: [
      { name: 'Assault Bike', meters: '20kcal', aumento: '5' },
      { name: 'Rowing', meters: '15 Calorie' },
      { name: 'SkiErg', meters: '500m' },
    ] }])
    expect(b.exercises.map(e => e.meters)).toEqual(['20 cal', '15 cal', '500m'])
    expect(b.exercises[0].aumento).toBe('5')
  })
})
