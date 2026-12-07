import { describe, it, expect } from 'vitest'
import { calcolaMedaglie, MEDAGLIE, nuoveMedaglie, fotografia, chiaveViste, testoAncora } from '../medaglie'
import { PREFISSO_RIGA } from '../risultatoGara'

// Le medaglie si calcolano, non si salvano (spec 2026-12-07-medaglie-design):
// se questi conti sbagliano, l'atleta vede premi che non ha preso o non vede
// quelli che ha preso, senza nessun errore a schermo.

const OGGI = new Date('2026-12-07T12:00:00') // lunedì

const SEZ = {
  Hyrox: { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: '150:00' }, exercises: [] }] },
  Running: (km) => ({ category: 'Running', steps: [{ type: 'run', duration: `${km} km` }] }),
  Gym: { category: 'Gym', gym: [] },
  Event: { category: 'Event', isEvent: true, isAutonomous: true },
}

const riga = ({ giorno, stato = 'completed', sez = SEZ.Hyrox, note = '', lezione = null, attivita }) => ({
  status: stato, completed_date: giorno, notes: note, lezione_id: lezione,
  workouts: { sections: sez }, ...(attivita ? { attivita } : {}),
})
const giorni = (da, n) => Array.from({ length: n }, (_, i) => {
  const d = new Date(`${da}T12:00:00`); d.setDate(d.getDate() + i)
  return d.toISOString().slice(0, 10)
})
const di = (medaglie, id) => medaglie.find(m => m.id === id)
const calcola = (workouts, giorniComeStai = []) => calcolaMedaglie({ workouts, giorniComeStai, oggi: OGGI })

describe('MEDAGLIE', () => {
  it('sono 15, con gli id della spec', () => {
    expect(MEDAGLIE.map(m => m.id)).toEqual(['settimanaPiena', 'serie', 'allenamenti', 'km', 'ibrido', 'sincero',
      'checkin', 'gare', 'hyrox', 'runner', 'gym', 'ore', 'doppietta', 'dareTutto', 'lungo'])
  })
})

describe('allenamenti', () => {
  it('9 completati: manca 1 al primo livello', () => {
    const m = di(calcola(giorni('2026-11-01', 9).map(g => riga({ giorno: g }))), 'allenamenti')
    expect(m).toMatchObject({ valore: 9, livello: null, prossimo: 10, mancano: 1 })
  })
  it('10 completati: livello 10, prossimo 50, presaIl = il decimo', () => {
    const date = giorni('2026-11-01', 10)
    const m = di(calcola(date.map(g => riga({ giorno: g }))), 'allenamenti')
    expect(m).toMatchObject({ livello: 10, prossimo: 50, mancano: 40, presaIl: date[9] })
  })
  it('Eventi e pending non contano, le lezioni del centro sì', () => {
    const m = di(calcola([
      riga({ giorno: '2026-11-02', sez: SEZ.Event }),
      riga({ giorno: '2026-11-03', stato: 'pending' }),
      riga({ giorno: '2026-11-04', lezione: 'l1' }),
    ]), 'allenamenti')
    expect(m.valore).toBe(1)
  })
})

describe('km e lungo', () => {
  it('stima dagli step e km dell\'orologio sommati', () => {
    const ms = calcola([
      riga({ giorno: '2026-11-02', sez: SEZ.Running(10) }),
      riga({ giorno: '2026-11-03', sez: SEZ.Running(10) }),
      riga({ giorno: '2026-11-04', sez: SEZ.Running(5), attivita: { distanza_m: 32000 } }),
    ])
    expect(di(ms, 'km')).toMatchObject({ valore: 52, livello: 50 })
    expect(di(ms, 'lungo')).toMatchObject({ valore: 32, livello: 30, prossimo: null })
  })
  it('lungo: 10 e 16 km → 16, livello 15, prossimo 21', () => {
    const m = di(calcola([riga({ giorno: '2026-11-02', sez: SEZ.Running(10) }), riga({ giorno: '2026-11-03', sez: SEZ.Running(16) })]), 'lungo')
    expect(m).toMatchObject({ valore: 16, livello: 15, prossimo: 21, mancano: 5 })
  })
})

describe('settimana piena e serie', () => {
  const settimana = (lunedi, opts = {}) => giorni(lunedi, 3).map(g => riga({ giorno: g, ...opts }))
  it('una settimana finita tutta completata conta 1', () => {
    expect(di(calcola(settimana('2026-11-23')), 'settimanaPiena').valore).toBe(1)
  })
  it('con una pending non conta', () => {
    expect(di(calcola([...settimana('2026-11-23'), riga({ giorno: '2026-11-26', stato: 'pending' })]), 'settimanaPiena').valore).toBe(0)
  })
  it('la settimana in corso non conta', () => {
    expect(di(calcola(settimana('2026-12-07')), 'settimanaPiena').valore).toBe(0)
  })
  it('una lezione del centro pending non la rende incompleta', () => {
    expect(di(calcola([...settimana('2026-11-23'), riga({ giorno: '2026-11-25', stato: 'pending', lezione: 'l1' })]), 'settimanaPiena').valore).toBe(1)
  })
  it('settimana vuota in mezzo non rompe la serie', () => {
    const m = di(calcola([...settimana('2026-11-16'), ...settimana('2026-11-30')]), 'serie')
    expect(m).toMatchObject({ valore: 2, livello: 2 })
  })
  it('settimana non piena in mezzo la rompe', () => {
    const m = di(calcola([...settimana('2026-11-16'), riga({ giorno: '2026-11-24', stato: 'pending' }), ...settimana('2026-11-30')]), 'serie')
    expect(m).toMatchObject({ valore: 1, livello: null, prossimo: 2 })
  })
  it('settimanaPiena è a conteggio: niente prossimo', () => {
    expect(di(calcola(settimana('2026-11-23')), 'settimanaPiena')).toMatchObject({ livello: 1, prossimo: null, mancano: null })
  })
})

describe('categorie, ibrido, ore', () => {
  it('ibrido: un mese con le tre categorie', () => {
    const ms = calcola([
      riga({ giorno: '2026-11-02' }), riga({ giorno: '2026-11-03', sez: SEZ.Running(5) }), riga({ giorno: '2026-11-04', sez: SEZ.Gym }),
      riga({ giorno: '2026-12-01' }), riga({ giorno: '2026-12-02', sez: SEZ.Running(5) }),
    ])
    expect(di(ms, 'ibrido').valore).toBe(1)
  })
  it('10 Gym: gym 10, hyrox niente', () => {
    const ms = calcola(giorni('2026-11-01', 10).map(g => riga({ giorno: g, sez: SEZ.Gym })))
    expect(di(ms, 'gym').livello).toBe(10)
    expect(di(ms, 'hyrox').livello).toBeNull()
  })
  it('ore: 4 da 150 minuti = 10 ore', () => {
    expect(di(calcola(giorni('2026-11-01', 4).map(g => riga({ giorno: g }))), 'ore')).toMatchObject({ valore: 10, livello: 10 })
  })
  it('ore: un allenamento libero senza tempo non inventa ore', () => {
    expect(di(calcola([riga({ giorno: '2026-11-02', sez: { category: 'Custom', isAutonomous: true } })]), 'ore').valore).toBe(0)
  })
})

describe('fatica e note', () => {
  it('sincero: RPE e nota insieme', () => {
    const ms = calcola([
      riga({ giorno: '2026-11-02', note: '[RPE: 7/10]\ngambe dure' }),
      riga({ giorno: '2026-11-03', note: '[RPE: 7/10]' }),
      riga({ giorno: '2026-11-04', note: 'gambe dure' }),
    ])
    expect(di(ms, 'sincero').valore).toBe(1)
  })
  it('dare tutto: 9 sì, 8 no', () => {
    const ms = calcola([riga({ giorno: '2026-11-02', note: '[RPE: 9/10]' }), riga({ giorno: '2026-11-03', note: '[RPE: 8/10]' })])
    expect(di(ms, 'dareTutto').valore).toBe(1)
  })
})

describe('doppietta, check-in, gare', () => {
  it('doppietta: un giorno con due', () => {
    const ms = calcola([riga({ giorno: '2026-12-03' }), riga({ giorno: '2026-12-03' }), riga({ giorno: '2026-12-04' })])
    expect(di(ms, 'doppietta')).toMatchObject({ valore: 1, livello: 1 })
  })
  it('check-in: la serie più lunga', () => {
    expect(di(calcola([], giorni('2026-12-01', 7)), 'checkin')).toMatchObject({ valore: 7, livello: 7 })
    expect(di(calcola([], [...giorni('2026-12-01', 3), ...giorni('2026-12-05', 5)]), 'checkin').valore).toBe(5)
  })
  it('gare: solo eventi passati col tempo', () => {
    const ms = calcola([
      riga({ giorno: '2026-11-30', sez: SEZ.Event, note: `${PREFISSO_RIGA} 1:12:38` }),
      riga({ giorno: '2026-12-10', sez: SEZ.Event, note: `${PREFISSO_RIGA} 1:12:38` }),
      riga({ giorno: '2026-11-20', sez: SEZ.Event }),
    ])
    expect(di(ms, 'gare')).toMatchObject({ valore: 1, livello: 1, prossimo: 3 })
  })
})

describe('dati vuoti o rotti', () => {
  it('atleta nuovo: 15 voci, nessuna presa', () => {
    const ms = calcola([])
    expect(ms).toHaveLength(15)
    expect(ms.every(m => m.livello === null)).toBe(true)
  })
  it('workout eliminato o sezioni vuote: nessun errore, e contano solo come allenamenti', () => {
    const ms = calcola([{ status: 'completed', completed_date: '2026-11-02', notes: null, workouts: null }, riga({ giorno: '2026-11-03', sez: null })])
    expect(di(ms, 'allenamenti').valore).toBe(2)
    expect(di(ms, 'hyrox').valore).toBe(0)
    expect(di(ms, 'km').valore).toBe(0)
  })
})

describe('nuoveMedaglie', () => {
  const ms = [
    { id: 'allenamenti', livello: 50 }, { id: 'settimanaPiena', livello: 4 }, { id: 'gym', livello: null },
  ]
  it('prima volta sul dispositivo (viste null): niente da festeggiare', () => {
    expect(nuoveMedaglie(ms, null)).toEqual([])
  })
  it('un livello più alto di quello visto è nuovo', () => {
    expect(nuoveMedaglie(ms, { allenamenti: 10, settimanaPiena: 4 }).map(m => m.id)).toEqual(['allenamenti'])
  })
  it('stesso livello: niente', () => {
    expect(nuoveMedaglie(ms, { allenamenti: 50, settimanaPiena: 4 })).toEqual([])
  })
  it('una medaglia a conteggio che sale è nuova', () => {
    expect(nuoveMedaglie(ms, { allenamenti: 50, settimanaPiena: 3 }).map(m => m.id)).toEqual(['settimanaPiena'])
  })
  it('fotografia tiene solo le prese', () => {
    expect(fotografia(ms)).toEqual({ allenamenti: 50, settimanaPiena: 4 })
  })
  it('chiaveViste', () => {
    expect(chiaveViste('u1')).toBe('pushfit_medaglie_viste_u1')
  })
})

describe('testoAncora', () => {
  it('singolare e plurale', () => {
    expect(testoAncora({ id: 'allenamenti', mancano: 1 })).toBe('Ancora 1 allenamento')
    expect(testoAncora({ id: 'allenamenti', mancano: 3 })).toBe('Ancora 3 allenamenti')
    expect(testoAncora({ id: 'gare', mancano: 1 })).toBe('Ancora 1 gara')
    expect(testoAncora({ id: 'serie', mancano: null })).toBe('Da conquistare')
  })
})

describe('correzioni della revisione finale', () => {
  const libero = (giorno) => riga({ giorno, sez: { category: 'Custom', isAutonomous: true } })
  it('una settimana con soli allenamenti liberi dell\'atleta non è piena e non allunga la serie', () => {
    const ms = calcola([libero('2026-11-24'), libero('2026-12-01')])
    expect(di(ms, 'settimanaPiena').valore).toBe(0)
    expect(di(ms, 'serie').valore).toBe(0)
    // ma contano come allenamenti
    expect(di(ms, 'allenamenti').valore).toBe(2)
  })
  it('un Custom del coach (con coach_notes) conta per la settimana', () => {
    const r = libero('2026-11-24'); r.workouts.coach_notes = '30 minuti facili'
    expect(di(calcola([r]), 'settimanaPiena').valore).toBe(1)
  })
  it('workout senza category: steps → Runner, blocchi legacy → Hyrox', () => {
    const ms = calcola(giorni('2026-11-01', 10).flatMap(g => [
      riga({ giorno: g, sez: { steps: [{ type: 'run', duration: '5 km' }] } }),
      riga({ giorno: g, sez: { warmup: [], main: [] } }),
    ]))
    expect(di(ms, 'runner').valore).toBe(10)
    expect(di(ms, 'hyrox').valore).toBe(10)
  })
  it('niente livelli arrotondati per eccesso: 20,5 km non è Lungo 21', () => {
    const ms = calcola([riga({ giorno: '2026-11-02', sez: SEZ.Running(5), attivita: { distanza_m: 20500 } })])
    expect(di(ms, 'lungo')).toMatchObject({ valore: 20, livello: 15 })
  })
  it('niente livelli arrotondati per eccesso: 49,6 km in tutto non è Km 50', () => {
    const ms = calcola([riga({ giorno: '2026-11-02', sez: SEZ.Running(5), attivita: { distanza_m: 24800 } }),
      riga({ giorno: '2026-11-03', sez: SEZ.Running(5), attivita: { distanza_m: 24800 } })])
    expect(di(ms, 'km')).toMatchObject({ valore: 49, livello: null })
  })
})
