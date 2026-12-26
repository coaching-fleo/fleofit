import { describe, expect, it } from 'vitest'
import { stazioniDi, eserciziConChili, chiaveNome } from '../forza'
import { STAZIONI_HYROX } from '../../esercizi'

const OGGI = new Date(2026, 11, 24, 12)
const settimane = [
  { da: '2026-12-14', a: '2026-12-20', fino: '2026-12-20', corrente: false, chiave: '2026-12-14' },
  { da: '2026-12-21', a: '2026-12-27', fino: '2026-12-24', corrente: true, chiave: '2026-12-21' },
]
const quadro = { settimane, oggi: OGGI, soglia: 21 }

let n = 0
const seduta = (data, sections, status = 'completed') => ({
  id: `aw-${++n}`, completed_date: data, status, notes: '', workouts: { id: `w-${n}`, title: 'x', sections },
})
const hyrox = (data, exercises, blocco = {}, status) =>
  seduta(data, { category: 'Hyrox', blocks: [{ type: 'Cash In', params: {}, exercises, ...blocco }] }, status)
const gym = (data, gruppi) => seduta(data, { category: 'Gym', gym: gruppi })
const di = (r, nome) => r.stazioni.find(s => s.nome === nome)

describe('chiaveNome', () => {
  it('unisce plurali, maiuscole, trattini e apostrofi', () => {
    expect(new Set(['Burpees Broad Jump', 'Burpees Broad Jumps', 'burpee broad-jumps'].map(chiaveNome)).size).toBe(1)
    expect(chiaveNome("Farmer's Carry")).toBe(chiaveNome('Farmers Carry'))
    expect(chiaveNome('Wallballs')).toBe(chiaveNome('Wall Balls'))
  })
  it('non confonde esercizi diversi', () => {
    expect(chiaveNome('Burpees')).not.toBe(chiaveNome('Burpees Broad Jumps'))
    expect(chiaveNome('Sled Push')).not.toBe(chiaveNome('Sled Pull'))
  })
})

describe('stazioniDi', () => {
  it('dà sempre le otto stazioni in ordine di gara, anche quelle mai fatte', () => {
    const r = stazioniDi([hyrox('2026-12-15', [{ name: 'SkiErg', meters: '500m' }])], quadro)
    expect(r.stazioni.map(s => s.nome)).toEqual(STAZIONI_HYROX)
    expect(di(r, 'Sled Pull')).toMatchObject({ stato: 'assente', sedute: 0, giorniDa: null, metri: null, reps: null, kgUltimo: null })
    expect(di(r, 'SkiErg')).toMatchObject({ stato: 'ok', sedute: 1, metri: 500, giorniDa: 9 })
    expect(r.daRiprendere).toHaveLength(7)
  })

  it('conta le varianti di nome come una stazione sola, una volta per seduta', () => {
    const r = stazioniDi([
      hyrox('2026-12-15', [{ name: 'Burpees Broad Jump', reps: '10' }, { name: 'Burpees Broad Jumps', meters: '80m' }]),
      hyrox('2026-12-17', [{ name: 'burpee broad jump', meters: '40 m' }]),
    ], quadro)
    expect(di(r, 'Burpees Broad Jumps')).toMatchObject({ sedute: 2, metri: 120, reps: 10 })
  })

  it('moltiplica per i giri del blocco', () => {
    const r = stazioniDi([hyrox('2026-12-15', [{ name: 'Wall Balls', reps: '25', kg: '9' }], { type: 'For Time', params: { rounds: '3' } })], quadro)
    expect(di(r, 'Wall Balls')).toMatchObject({ reps: 75, parziale: false, kgUltimo: 9 })
  })

  it('in un EMOM ogni esercizio vale i suoi intervalli, non tutti i round', () => {
    const r = stazioniDi([hyrox('2026-12-15', [
      { name: 'Wall Balls', reps: '20' }, { name: 'Rowing', meters: '500m', intervals: '2' },
    ], { type: 'EMOM', params: { rounds: '12' } })], quadro)
    expect(di(r, 'Wall Balls').reps).toBe(80)
    expect(di(r, 'Rowing').metri).toBe(2000)
  })

  it('«Max», «-», i tempi e gli AMRAP non inventano un numero', () => {
    const r = stazioniDi([
      hyrox('2026-12-15', [{ name: 'Wall Balls', reps: 'Max' }, { name: 'SkiErg', meters: '-', exTime: '1:00' }]),
      hyrox('2026-12-16', [{ name: 'Sled Push', meters: '50m' }], { type: 'AMRAP', params: { duration: '10:00' } }),
    ], quadro)
    expect(di(r, 'Wall Balls')).toMatchObject({ sedute: 1, reps: null, metri: null, parziale: true })
    expect(di(r, 'SkiErg')).toMatchObject({ metri: null, parziale: true })
    expect(di(r, 'Sled Push')).toMatchObject({ metri: 50, parziale: true })
  })

  it('legge le calorie e il secondo esercizio di «nel tempo che resta»', () => {
    const r = stazioniDi([hyrox('2026-12-15', [{ name: 'Rowing', meters: '15 cal', poi: { name: 'Wall Balls', reps: 'Max', kg: '6' } }],
      { type: 'EMOM', params: { rounds: '4' } })], quadro)
    expect(di(r, 'Rowing')).toMatchObject({ cal: 60, metri: null })
    expect(di(r, 'Wall Balls')).toMatchObject({ sedute: 1, kgUltimo: 6, parziale: true })
  })

  it('guarda prima del periodo per i giorni, ma non per il volume', () => {
    const r = stazioniDi([
      hyrox('2026-11-19', [{ name: 'Sled Pull', meters: '50m', kg: '103' }]),
      hyrox('2026-12-22', [{ name: 'SkiErg', meters: '1000m' }]),
    ], quadro)
    expect(di(r, 'Sled Pull')).toMatchObject({ stato: 'assente', sedute: 0, metri: null, giorniDa: 35, kgUltimo: 103, ultima: '2026-11-19' })
  })

  it('segna trascurata una stazione fatta nel periodo ma oltre la soglia', () => {
    const r = stazioniDi([hyrox('2026-12-16', [{ name: 'SkiErg', meters: '1000m' }]), hyrox('2026-12-17', [{ name: 'Rowing', meters: '1000m' }])],
      { ...quadro, soglia: 8 })
    expect(di(r, 'SkiErg').stato).toBe('trascurata')
    expect(di(r, 'Rowing').stato).toBe('ok')
  })

  it('i chili sono quelli della seduta più recente, null se lì non sono scritti', () => {
    const vecchia = hyrox('2026-12-14', [{ name: 'Wall Balls', reps: '10', kg: '6' }])
    const nuova = hyrox('2026-12-18', [{ name: 'Wall Balls', reps: '10', kg: '9' }])
    expect(di(stazioniDi([nuova, vecchia], quadro), 'Wall Balls').kgUltimo).toBe(9)
    expect(di(stazioniDi([vecchia, hyrox('2026-12-18', [{ name: 'Wall Balls', reps: '10' }])], quadro), 'Wall Balls').kgUltimo).toBeNull()
  })

  it('mette per prime le stazioni mai viste, poi quelle ferme da più tempo', () => {
    const tutte = STAZIONI_HYROX.map(name => ({ name, reps: '1' }))
    const r = stazioniDi([
      hyrox('2026-11-10', tutte.filter(e => e.name !== 'Rowing')), hyrox('2026-11-20', [{ name: 'SkiErg', meters: '100m' }]),
      hyrox('2026-12-18', tutte.filter(e => !['Rowing', 'SkiErg', 'Wall Balls'].includes(e.name))),
    ], quadro)
    expect(r.daRiprendere.map(s => s.nome)).toEqual(['Rowing', 'Wall Balls', 'SkiErg'])
  })

  it('non conta sedute non chiuse, future, gare e corsa', () => {
    const ski = [{ name: 'SkiErg', meters: '500m' }]
    const evento = seduta('2026-12-15', { category: 'Hyrox', isEvent: true, blocks: [{ type: 'Cash In', exercises: ski }] })
    const r = stazioniDi([
      hyrox('2026-12-15', ski, {}, 'pending'), hyrox('2026-12-26', ski), evento,
      seduta('2026-12-15', { category: 'Running', steps: [{ type: 'run', duration: '5 km' }] }),
      { id: 'vuota', completed_date: '2026-12-15', status: 'completed', workouts: null },
    ], quadro)
    expect(r.seduteHyrox).toBe(0)
    expect(r.ultimaHyrox).toBeNull()
    expect(r.daRiprendere).toEqual([])
  })

  it('senza Hyrox nel periodo dice quando è stata l’ultima, senza marcare niente', () => {
    const r = stazioniDi([hyrox('2026-11-24', [{ name: 'Run', meters: '400m' }])], quadro)
    expect(r).toMatchObject({ seduteHyrox: 0, ultimaHyrox: { data: '2026-11-24', giorniDa: 30 }, daRiprendere: [] })
  })

  it('su un periodo già finito conta i giorni dalla sua fine', () => {
    const passato = { ...quadro, settimane: [settimane[0]] }
    const r = stazioniDi([hyrox('2026-12-15', [{ name: 'SkiErg', meters: '500m' }]), hyrox('2026-12-22', [{ name: 'SkiErg', meters: '500m' }])], passato)
    expect(r).toMatchObject({ fine: '2026-12-20', finito: true })
    expect(di(r, 'SkiErg')).toMatchObject({ sedute: 1, giorniDa: 5 })
  })
})

describe('eserciziConChili', () => {
  const gruppo = (name, kg, resto = {}) => ({ fase: 'principale', serie: '4', esercizi: [{ name, reps: '8', kg }], ...resto })

  it('mette insieme Hyrox e Gym, solo con chili in almeno due sedute, i più frequenti prima', () => {
    const r = eserciziConChili([
      hyrox('2026-12-14', [{ name: 'Wall Balls', kg: '6' }, { name: 'Sled Push', kg: '125' }]),
      hyrox('2026-12-16', [{ name: 'Wall Ball', kg: '9' }, { name: 'Rowing', kg: '' }]),
      hyrox('2026-12-18', [{ name: 'Wall Balls', kg: '9' }]),
      gym('2026-12-15', [gruppo('Squat con bilanciere', '80 kg'), gruppo('Trazioni alla sbarra', '')]),
      gym('2026-12-22', [gruppo('Squat con bilanciere', '82.5 kg'), gruppo('Trazioni alla sbarra', 'Max')]),
    ], quadro)
    expect(r.map(e => [e.nome, e.categoria, e.punti.map(p => p.kg)])).toEqual([
      ['Wall Balls', 'Hyrox', [6, 9, 9]],
      ['Squat con bilanciere', 'Gym', [80, 82.5]],
    ])
  })

  it('di una seduta tiene il carico più alto, senza le serie di riscaldamento', () => {
    const piramide = (data, kg) => gym(data, [{ fase: 'principale', esercizi: [{ name: 'Stacco', kg: '', dettaglio: [
      { tipo: 'riscaldamento', reps: '5', kg: '200 kg' }, { tipo: 'normale', reps: '5', kg: '90 kg' }, { tipo: 'normale', reps: '3', kg },
    ] }] }])
    const [e] = eserciziConChili([piramide('2026-12-22', '110 kg'), piramide('2026-12-15', '100 kg')], quadro)
    expect(e.punti.map(p => p.kg)).toEqual([100, 110])
  })

  it('non esce dal periodo', () => {
    expect(eserciziConChili([hyrox('2026-12-01', [{ name: 'Wall Balls', kg: '6' }]), hyrox('2026-12-15', [{ name: 'Wall Balls', kg: '9' }])], quadro)).toEqual([])
  })
})

