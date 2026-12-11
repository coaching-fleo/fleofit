import { describe, it, expect } from 'vitest'
import { durataBlocco } from '../stimaWorkout'
import {
  categoriaGarmin, testoEsercizio, hyroxVersoGarmin, workoutVersoGarmin, corsaVersoGarmin,
} from '../../../supabase/functions/_shared/workoutGarmin.ts'

// L'Hyrox mandato all'orologio come «cronometro guidato»
// (docs/superpowers/specs/2026-12-10-garmin-hyrox-design.md §5).

const hyrox = (blocks, title = 'Engine #A1B2') => ({ title, sections: { category: 'Hyrox', blocks } })
const passi = (blocks) => hyroxVersoGarmin(hyrox(blocks))?.steps ?? []

/** I secondi dei passi a tempo, contando le ripetizioni dei gruppi. */
const secondiTempo = (steps) => steps.reduce((t, s) => {
  if (s.type === 'WorkoutRepeatStep') return t + s.repeatValue * secondiTempo(s.steps)
  return t + (s.durationType === 'TIME' ? s.durationValue : 0)
}, 0)

const WB = { name: 'Wall Balls', reps: '15', kg: '9' }
const SKI = { name: 'SkiErg', meters: '500m', ergoPace: '2:00 /500m' }
const BURPEES = { name: 'Burpees', reps: 'Max' }

describe('testoEsercizio', () => {
  it.each([
    [{ reps: '15', name: 'Wall Balls', kg: '9' }, '15 Wall Balls 9 kg'],
    [{ meters: '500m', name: 'SkiErg', ergoPace: '2:00 /500m' }, '500m SkiErg 2:00 /500m'],
    [{ reps: 'Max', name: 'Burpees' }, 'Max Burpees'],
    [{ reps: '-', meters: '-', name: 'Sled Push', kg: '' }, 'Sled Push'],
    [{ name: 'Run', meters: '1000m', speed: '12.0 km/h' }, '1000m Run 12.0 km/h'],
    [{ name: 'Sandbag Lunges', meters: '100m', kg: '20 kg' }, '100m Sandbag Lunges 20 kg'],
    [{ name: 'Rest', meters: '1:00' }, 'Rest 1:00'],
  ])('%o → %s', (ex, atteso) => {
    expect(testoEsercizio(ex)).toBe(atteso)
  })

  it('le note dell\'esercizio vanno nel testo', () => {
    expect(testoEsercizio({ reps: '20', name: 'Wall Balls', kg: '6', notes: 'unbroken' })).toBe('20 Wall Balls 6 kg unbroken')
    expect(testoEsercizio({ reps: '20', name: 'Wall Balls', notes: ' - ' })).toBe('20 Wall Balls')
  })

  it("con l'incremento aggiunge l'aumento come nella scheda", () => {
    expect(testoEsercizio({ reps: '10', name: 'Burpees', aumento: '5' }, true)).toBe('10 Burpees +5 ogni giro')
    expect(testoEsercizio({ reps: '10', name: 'Burpees', aumento: '5' })).toBe('10 Burpees')
  })

  it('non lascia trattini, undefined o spazi doppi', () => {
    for (const ex of [{}, { name: 'X', reps: '-', kg: '-', ergoPace: '-' }, { name: ' Row ', meters: ' ' }]) {
      const t = testoEsercizio(ex)
      expect(t).not.toMatch(/(^|\s)-(\s|$)/)
      expect(t).not.toContain('undefined')
      expect(t).not.toContain('  ')
    }
  })
})

describe('hyroxVersoGarmin — blocco per blocco', () => {
  it('WarmUp: un passo a tempo di riscaldamento col testo degli esercizi', () => {
    expect(passi([{ type: 'WarmUp', params: { duration: '5:00' }, exercises: [WB, BURPEES] }])).toEqual([
      expect.objectContaining({ type: 'WorkoutStep', stepOrder: 1, intensity: 'WARMUP', durationType: 'TIME',
        durationValue: 300, targetType: 'OPEN', description: '15 Wall Balls 9 kg, Max Burpees\n' }),
    ])
  })

  it('WarmUp con sole note (anche il formato vecchio): le note sono il testo', () => {
    expect(passi([{ type: 'WarmUp', params: { duration: '5:00' }, notes: 'mobilità anche' }])[0])
      .toMatchObject({ description: 'mobilità anche\n' })
    const w = { title: 'Vecchio', sections: { warmup: { duration: '5:00', notes: 'corsa leggera' } } }
    expect(hyroxVersoGarmin(w).steps[0]).toMatchObject({ description: 'corsa leggera\n' })
  })

  it('le note del blocco vanno in coda al passo unico (AMRAP, For Time)', () => {
    expect(passi([{ type: 'AMRAP', params: { duration: '10:00' }, notes: 'ritmo gara', exercises: [WB] }])[0])
      .toMatchObject({ description: 'AMRAP · 15 Wall Balls 9 kg · ritmo gara\n' })
  })

  it('Rest: un passo a tempo di recupero', () => {
    expect(passi([{ type: 'Rest', params: { duration: '2:00' } }])[0])
      .toMatchObject({ intensity: 'RECOVERY', durationType: 'TIME', durationValue: 120, targetType: 'OPEN' })
  })

  it('EMOM con giri interi: un gruppo di stazioni a tempo', () => {
    const [g] = passi([{ type: 'EMOM', params: { interval: '1:00', rounds: '6' }, exercises: [WB, SKI, BURPEES] }])
    expect(g).toMatchObject({ type: 'WorkoutRepeatStep', stepOrder: 1, repeatValue: 2, skipLastRestStep: false })
    expect(g.steps.map(s => [s.stepOrder, s.durationValue, s.intensity, s.description])).toEqual([
      [2, 60, 'INTERVAL', '15 Wall Balls 9 kg\n'],
      [3, 60, 'INTERVAL', '500m SkiErg 2:00 /500m\n'],
      [4, 60, 'INTERVAL', 'Max Burpees\n'],
    ])
  })

  it('EMOM con stazione continua e round non multipli: l\'ultima stazione si accorcia', () => {
    // giro = 2 + 1 + 1 = 4 intervalli; 7 round = 1 giro intero + 3 intervalli
    const blocco = { type: 'EMOM', params: { interval: '1:00', rounds: '7' },
      exercises: [{ ...SKI, intervals: '2' }, WB, BURPEES] }
    const s = passi([blocco])
    expect(s.map(p => [p.type, p.durationValue])).toEqual([
      ['WorkoutStep', 120], ['WorkoutStep', 60], ['WorkoutStep', 60], // il giro intero, senza gruppo
      ['WorkoutStep', 120], ['WorkoutStep', 60],                      // i 3 minuti che avanzano
    ])
    expect(secondiTempo(s)).toBe(durataBlocco(blocco))
  })

  it('EMOM che finisce a metà della stazione continua', () => {
    const blocco = { type: 'EMOM', params: { interval: '1:00', rounds: '5' }, exercises: [WB, { ...SKI, intervals: '3' }] }
    // giro = 4; 1 giro + 1 intervallo: WB 60, SKI 180, poi WB 60
    expect(passi([blocco]).map(p => p.durationValue)).toEqual([60, 180, 60])
  })

  it('EMOM senza esercizi: un passo lungo quanto il blocco', () => {
    expect(passi([{ type: 'EMOM', params: { interval: '0:45', rounds: '8' }, exercises: [] }]))
      .toEqual([expect.objectContaining({ durationType: 'TIME', durationValue: 360 })])
  })

  it('ON/OFF: un gruppo con lavoro e pausa per esercizio', () => {
    const [g] = passi([{ type: 'ON/OFF', params: { on: '0:50', off: '0:10', rounds: '4' }, exercises: [WB, BURPEES] }])
    expect(g).toMatchObject({ type: 'WorkoutRepeatStep', repeatValue: 4 })
    expect(g.steps.map(s => [s.intensity, s.durationValue, s.description ?? null])).toEqual([
      ['INTERVAL', 50, '15 Wall Balls 9 kg\n'], ['RECOVERY', 10, null],
      ['INTERVAL', 50, 'Max Burpees\n'], ['RECOVERY', 10, null],
    ])
  })

  it('ON/OFF senza esercizi: un lavoro e una pausa ripetuti', () => {
    const [g] = passi([{ type: 'ON/OFF', params: { on: '1:00', off: '1:00', rounds: '3' }, exercises: [] }])
    expect(g.steps.map(s => s.intensity)).toEqual(['INTERVAL', 'RECOVERY'])
    expect(g.repeatValue).toBe(3)
  })

  it('AMRAP: un passo lungo quanto il tempo, con gli esercizi e l\'incremento', () => {
    const s = passi([{ type: 'AMRAP', params: { duration: '12:00' }, incremento: true,
      exercises: [{ ...WB, aumento: '3' }, BURPEES] }])
    expect(s).toEqual([expect.objectContaining({ intensity: 'ACTIVE', durationType: 'TIME', durationValue: 720,
      description: 'AMRAP · 15 Wall Balls 9 kg +3 ogni giro, Max Burpees\n' })])
  })

  it('For Time a time cap: come l\'AMRAP', () => {
    expect(passi([{ type: 'For Time', params: { timecap: '20:00' }, exercises: [WB] }])[0])
      .toMatchObject({ durationType: 'TIME', durationValue: 1200, description: 'For Time · 15 Wall Balls 9 kg\n' })
  })

  it('For Time vecchio, a round: un passo aperto con i giri', () => {
    expect(passi([{ type: 'For Time', params: { rounds: '3' }, exercises: [WB] }])[0])
      .toMatchObject({ durationType: 'OPEN', description: 'For Time · 3 giri · 15 Wall Balls 9 kg\n' })
  })

  it('Interval: tempo per esercizio, aperto se manca, Rest dai suoi `meters`', () => {
    const [g] = passi([{ type: 'Interval', params: { rounds: '3' },
      exercises: [{ ...WB, exTime: '1:30' }, { ...SKI, exTime: '-' }, { name: 'Rest', meters: '0:30' }] }])
    expect(g).toMatchObject({ type: 'WorkoutRepeatStep', repeatValue: 3 })
    expect(g.steps.map(s => [s.durationType, s.durationValue ?? null, s.intensity])).toEqual([
      ['TIME', 90, 'INTERVAL'], ['OPEN', null, 'INTERVAL'], ['TIME', 30, 'RECOVERY'],
    ])
  })

  it('Interval da un giro: passi singoli', () => {
    expect(passi([{ type: 'Interval', params: { rounds: '1' }, exercises: [{ ...WB, exTime: '1:00' }] }])[0])
      .toMatchObject({ type: 'WorkoutStep', durationValue: 60 })
  })

  it('Cash In a più giri: passi aperti e recupero fra i giri', () => {
    const [g] = passi([{ type: 'Cash In', params: { rounds: '2', rest: '1:00' }, exercises: [SKI, WB] }])
    expect(g).toMatchObject({ type: 'WorkoutRepeatStep', repeatValue: 2, skipLastRestStep: true })
    expect(g.steps.map(s => [s.durationType, s.intensity, s.description ?? null])).toEqual([
      ['OPEN', 'ACTIVE', '500m SkiErg 2:00 /500m\n'], ['OPEN', 'ACTIVE', '15 Wall Balls 9 kg\n'], ['TIME', 'RECOVERY', null],
    ])
  })

  it('Cash Out da un giro: passi aperti singoli, mai a distanza', () => {
    const s = passi([{ type: 'Cash Out', params: {}, exercises: [SKI] }])
    expect(s).toEqual([expect.objectContaining({ type: 'WorkoutStep', durationType: 'OPEN' })])
    expect(JSON.stringify(s)).not.toContain('DISTANCE')
  })

  it('blocchi vuoti o sconosciuti si saltano; i numeri dei passi restano in fila', () => {
    const s = passi([{ type: 'AMRAP', params: { duration: '0' } }, { type: 'Boh' },
      { type: 'Cash In', exercises: [] }, { type: 'Rest', params: { duration: '1:00' } }, { type: 'Rest', params: {} }])
    expect(s.map(p => p.stepOrder)).toEqual([1, 2])
  })

  it('nessun passo → null', () => {
    expect(hyroxVersoGarmin(hyrox([{ type: 'Cash In', exercises: [] }]))).toBeNull()
    expect(hyroxVersoGarmin(hyrox([]))).toBeNull()
  })

  it('testo lungo: 100 caratteri, con «…» e l\'a capo', () => {
    const lungo = { name: 'X'.repeat(140), reps: '10' }
    const d = passi([{ type: 'AMRAP', params: { duration: '5:00' }, exercises: [lungo] }])[0].description
    expect(d).toHaveLength(100)
    expect(d.endsWith('…\n')).toBe(true)
  })

  it('il formato vecchio (warmup/cashIn/main/cashOut) si traduce', () => {
    const w = { title: 'Vecchio', sections: { warmup: { duration: '5:00' }, main: { type: 'AMRAP', params: { duration: '10:00' }, exercises: [WB] } } }
    expect(hyroxVersoGarmin(w).steps.map(s => s.durationValue)).toEqual([300, 600])
  })
})

describe('la durata sull\'orologio è quella della scheda (durataBlocco)', () => {
  const BLOCCHI = [
    { type: 'WarmUp', params: { duration: '7:30' } },
    { type: 'WarmUp', params: {} },
    { type: 'Rest', params: {} },
    { type: 'EMOM', params: { interval: '1:30', rounds: '9' }, exercises: [WB, SKI] },
    { type: 'EMOM', params: {}, exercises: [WB, { ...SKI, intervals: '2' }, BURPEES] },
    { type: 'EMOM', params: { rounds: '7' }, exercises: [{ ...SKI, intervals: '2' }, WB, BURPEES] },
    { type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '5' }, exercises: [WB, SKI, BURPEES] },
    { type: 'ON/OFF', params: {}, exercises: [WB] },
    { type: 'ON/OFF', params: {}, exercises: [] },
    { type: 'AMRAP', params: { duration: '15:00' }, exercises: [WB] },
    { type: 'AMRAP', params: {}, exercises: [WB] },
    { type: 'For Time', params: { timecap: '18:00' }, exercises: [WB] },
    { type: 'Interval', params: { rounds: '4' }, exercises: [{ ...WB, exTime: '0:40' }, { name: 'Rest', meters: '0:20' }] },
    { type: 'Interval', params: {}, exercises: [{ ...SKI, exTime: '2:00' }] },
  ]
  it.each(BLOCCHI)('%o', (b) => {
    expect(secondiTempo(passi([b]))).toBe(durataBlocco(b))
  })
})

describe('categoriaGarmin — la stessa deduzione dell\'app', () => {
  it.each([
    [{ category: 'Hyrox' }, 'Hyrox'], [{ blocks: [] }, 'Hyrox'], [{ warmup: {} }, 'Hyrox'], [{}, 'Hyrox'],
    [{ steps: [] }, 'Running'], [{ category: 'Running' }, 'Running'], [{ main: { type: 'Running' } }, 'Running'],
    [{ category: 'Custom' }, null], [{ isAutonomous: true }, null], [{ category: 'Autonomo' }, null],
    [{ category: 'Event' }, null], [{ isEvent: true }, null], [{ category: 'Gym' }, null],
    [{ blocks: [], isAutonomous: true }, null], [null, 'Hyrox'],
  ])('%o → %s', (s, atteso) => {
    expect(categoriaGarmin(s)).toBe(atteso)
  })
})

describe('workoutVersoGarmin', () => {
  const corsa = { title: 'Lento #C1', sections: { category: 'Running', steps: [{ type: 'run', duration: '10 min', pace: 'Z2', paceMin: 'Z2' }] } }
  const h = hyrox([{ type: 'AMRAP', params: { duration: '10:00' }, exercises: [WB] }])

  it('Hyrox spento: null', () => {
    expect(workoutVersoGarmin(h, { hyrox: false })).toBeNull()
  })
  it('Hyrox acceso: allenamento cardio col titolo intero', () => {
    expect(workoutVersoGarmin(h, { hyrox: true })).toMatchObject({ sport: 'CARDIO_TRAINING', workoutName: 'Engine #A1B2',
      workoutProvider: 'PUSHFIT', workoutSourceId: 'PUSHFIT' })
  })
  it('la Corsa esce identica, Hyrox acceso o spento', () => {
    expect(workoutVersoGarmin(corsa, { hyrox: true })).toEqual(corsaVersoGarmin(corsa))
    expect(workoutVersoGarmin(corsa, { hyrox: false })).toEqual(corsaVersoGarmin(corsa))
  })
  it('Custom, Event, autonomo e Gym: mai', () => {
    for (const sections of [{ category: 'Custom' }, { category: 'Event', isEvent: true }, { isAutonomous: true, blocks: [{ type: 'Rest', params: {} }] }, { category: 'Gym', gym: [] }]) {
      expect(workoutVersoGarmin({ title: 'x', sections }, { hyrox: true })).toBeNull()
    }
  })
})

// I difetti minori della revisione finale (10/12/2026), sistemati l'11/12.
describe('casi limite', () => {
  it('un «Rest» dentro un Cash è un recupero a tempo, come nell\'Interval', () => {
    const [g] = passi([{ type: 'Cash In', params: { rounds: '2' }, exercises: [WB, { name: 'Rest', meters: '0:45' }, BURPEES] }])
    expect(g.steps.map(s => [s.durationType, s.durationValue ?? null, s.intensity])).toEqual([
      ['OPEN', null, 'ACTIVE'], ['TIME', 45, 'RECOVERY'], ['OPEN', null, 'ACTIVE'],
    ])
  })

  it('un «Rest» senza durata leggibile dentro un Cash resta un passo aperto di recupero', () => {
    expect(passi([{ type: 'Cash Out', params: {}, exercises: [{ name: 'Rest', meters: '-' }] }])[0])
      .toMatchObject({ durationType: 'OPEN', intensity: 'RECOVERY' })
  })

  it('blocchi salvati in un formato sbagliato: null, senza eccezioni', () => {
    for (const blocks of [{}, 'boh', 3]) {
      expect(() => hyroxVersoGarmin({ title: 'x', sections: { category: 'Hyrox', blocks } })).not.toThrow()
      expect(hyroxVersoGarmin({ title: 'x', sections: { category: 'Hyrox', blocks } })).toBeNull()
    }
  })

  it('durate illeggibili («1:xx») diventano passi aperti col loro testo, mai NaN', () => {
    const s = passi([
      { type: 'WarmUp', params: { duration: '1:xx' }, exercises: [WB] },
      { type: 'AMRAP', params: { duration: '1:xx' }, exercises: [WB] },
      { type: 'EMOM', params: { interval: 'x:30', rounds: '2' }, exercises: [WB] },
      { type: 'ON/OFF', params: { on: '1:xx', off: '0:10', rounds: '2' }, exercises: [WB] },
    ])
    const piatti = s.flatMap(p => (p.type === 'WorkoutRepeatStep' ? p.steps : [p]))
    expect(piatti.every(p => p.durationType === 'OPEN' || (Number.isFinite(p.durationValue) && p.durationValue > 0))).toBe(true)
    expect(piatti[0]).toMatchObject({ durationType: 'OPEN', intensity: 'WARMUP', description: '15 Wall Balls 9 kg\n' })
    expect(piatti[1]).toMatchObject({ durationType: 'OPEN', description: 'AMRAP · 15 Wall Balls 9 kg\n' })
    expect(JSON.stringify(s)).not.toContain('NaN')
  })

  it('senza nome dell\'esercizio niente numero orfano; 0 kg non si scrive', () => {
    expect(testoEsercizio({ reps: '10' })).toBe('')
    expect(testoEsercizio({ reps: '10', notes: 'veloci' })).toBe('veloci')
    expect(testoEsercizio({ reps: '10', name: 'Burpees', kg: '0' })).toBe('10 Burpees')
    expect(testoEsercizio({ reps: '10', name: 'Burpees', kg: '0 kg' })).toBe('10 Burpees')
  })
})

// Sull'orologio, allo scadere del «successivo», Garmin attacca «Vai» al nostro testo senza
// spazio («BurpeesVai», prova dell'11/12/2026). Il punto non bastava (e non piaceva): ogni
// testo finisce con un a capo, che dovrebbe mandare «Vai» sulla riga sotto.
describe("l'a capo in fondo al testo", () => {
  it('ogni passo con un testo finisce con un a capo, anche dopo la punteggiatura; mai un punto aggiunto', () => {
    const s = passi([
      { type: 'Cash In', params: { rounds: '1' }, exercises: [WB, { name: 'Burpees', reps: '10', notes: 'veloci!' }] },
      { type: 'AMRAP', params: { duration: '5:00' }, exercises: [WB], notes: 'ritmo gara' },
    ])
    expect(s.map(p => p.description)).toEqual(['15 Wall Balls 9 kg\n', '10 Burpees veloci!\n', 'AMRAP · 15 Wall Balls 9 kg · ritmo gara\n'])
  })

  it('un testo tagliato resta entro 100 caratteri e finisce con «…» e l\'a capo', () => {
    const [p] = passi([{ type: 'Cash In', params: {}, exercises: [{ name: 'Burpees', reps: '10', notes: 'x'.repeat(200) }] }])
    expect(p.description).toHaveLength(100)
    expect(p.description.endsWith('…\n')).toBe(true)
  })

  it('un passo senza testo resta senza descrizione', () => {
    const [g] = passi([{ type: 'ON/OFF', params: { on: '0:50', off: '0:10', rounds: '2' }, exercises: [WB] }])
    expect(g.steps[1].description).toBeUndefined()
  })
})
