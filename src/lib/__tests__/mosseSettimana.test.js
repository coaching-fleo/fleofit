import { describe, it, expect } from 'vitest'
import { cambiaNumero, applicaMosse, descriviMossa } from '../mosseSettimana'
import { cambiaEsercizioGym, spostaInFase } from '../gym'
import { cambiaTipoBlocco } from '../cambiaTipoBlocco'
import { campiVecchiRipetuta } from '../ripetute'

// ─── cambiaNumero ──────────────────────────────────────────────────────────

describe('cambiaNumero: il passo', () => {
  it('+10% su 4:30 /km → 4:05 /km: più intenso è più veloce, al secondo', () => {
    expect(cambiaNumero('4:30 /km', 'pace', { percento: 10 })).toEqual({ ok: true, valore: '4:05 /km' })
  })
  it('−10% su 4:30 /km → 5:00 /km: sempre secondi ÷ (1 + percento/100)', () => {
    expect(cambiaNumero('4:30 /km', 'pace', { percento: -10 })).toEqual({ ok: true, valore: '5:00 /km' })
  })
  it('un ritmo che andrebbe sotto 2:00 /km non si scrive', () => {
    const r = cambiaNumero('2:10 /km', 'pace', { percento: 10 })
    expect(r.ok).toBe(false)
    expect(r.motivo).toBeTruthy()
  })
  it('una forbice cambia ai due estremi', () => {
    expect(cambiaNumero('4:30 - 4:40 /km', 'pace', { percento: 10 })).toEqual({ ok: true, valore: '4:05 - 4:15 /km' })
  })
  it('una zona non si cambia in percentuale, ma si sostituisce', () => {
    expect(cambiaNumero('Z3', 'pace', { percento: 10 })).toEqual({ ok: false, motivo: 'una zona non si cambia in percentuale' })
    expect(cambiaNumero('Z3', 'pace', { valore: 'Z4' })).toEqual({ ok: true, valore: 'Z4' })
  })
  it('un ritmo scritto senza unità prende /km; una zona inventata no', () => {
    expect(cambiaNumero('Z3', 'pace', { valore: '4:10' })).toEqual({ ok: true, valore: '4:10 /km' })
    expect(cambiaNumero('Z3', 'pace', { valore: 'Z9' }).ok).toBe(false)
  })
  it('il passo dell\'ergometro tiene /500m', () => {
    expect(cambiaNumero('2:00 /500m', 'ergoPace', { percento: 10 })).toEqual({ ok: true, valore: '1:49 /500m' })
  })
})

describe('cambiaNumero: i numeri', () => {
  it('ripetizioni: arrotondate all\'intero, almeno +1', () => {
    expect(cambiaNumero('15', 'reps', { percento: 10 })).toEqual({ ok: true, valore: '17' })
    expect(cambiaNumero('2', 'reps', { percento: 10 })).toEqual({ ok: true, valore: '3' })
    expect(cambiaNumero('8-12', 'reps', { percento: 10 })).toEqual({ ok: true, valore: '9-13' })
  })
  it('chili: al mezzo chilo, senza «.0», e l\'unità resta com\'era', () => {
    expect(cambiaNumero('9', 'kg', { percento: 10 })).toEqual({ ok: true, valore: '10' })
    expect(cambiaNumero('22.5', 'kg', { percento: 10 })).toEqual({ ok: true, valore: '25' })
    expect(cambiaNumero('60 kg', 'kg', { percento: 10 })).toEqual({ ok: true, valore: '66 kg' })
    expect(cambiaNumero('62.5 kg', 'kg', { percento: -10 })).toEqual({ ok: true, valore: '56.5 kg' })
  })
  it('metri, minuti, chilometri e tempi conservano l\'unità', () => {
    expect(cambiaNumero('500m', 'meters', { percento: 10 })).toEqual({ ok: true, valore: '550m' })
    expect(cambiaNumero('10 min', 'duration', { percento: 10 })).toEqual({ ok: true, valore: '11 min' })
    expect(cambiaNumero('5 km', 'duration', { percento: 10 })).toEqual({ ok: true, valore: '5.5 km' })
    expect(cambiaNumero('1:30', 'exTime', { percento: 10 })).toEqual({ ok: true, valore: '1:39' })
  })
  it('intensità da 1 a 10', () => {
    expect(cambiaNumero('7', 'intensity', { percento: 10 })).toEqual({ ok: true, valore: '8' })
    expect(cambiaNumero('10', 'intensity', { percento: 10 }).ok).toBe(false)
  })
  it('Max, vuoto, testo e niente da fare non si cambiano in percentuale', () => {
    expect(cambiaNumero('Max', 'reps', { percento: 10 }).ok).toBe(false)
    expect(cambiaNumero('', 'kg', { percento: 10 }).ok).toBe(false)
    expect(cambiaNumero('tecnica', 'notes', { percento: 10 }).ok).toBe(false)
    expect(cambiaNumero('15', 'reps', {}).ok).toBe(false)
    expect(cambiaNumero('15', 'reps', { percento: -100 }).ok).toBe(false)
  })
  it('un valore assoluto si scrive com\'è', () => {
    expect(cambiaNumero('15', 'reps', { valore: '20' })).toEqual({ ok: true, valore: '20' })
    expect(cambiaNumero('', 'notes', { valore: 'piano' })).toEqual({ ok: true, valore: 'piano' })
  })
})

// ─── applicaMosse ──────────────────────────────────────────────────────────

const hyrox = () => ({
  giorno: 2, data: '2026-12-02', nome: 'Slitte', coachNotes: '',
  sections: {
    category: 'Hyrox', intensity: '7',
    blocks: [
      { id: 1, type: 'WarmUp', params: { duration: '10:00' }, notes: 'mobilità', exercises: [] },
      { id: 2, type: 'For Time', params: { timecap: '20:00' }, notes: '', exercises: [
        { id: 21, name: 'Sled Push', meters: '50m', reps: '', kg: '100', intensity: '8', notes: 'basso' },
        { id: 22, name: 'Wall Balls', meters: '', reps: '20', kg: '6', intensity: '7', notes: '' },
      ] },
      { id: 3, type: 'EMOM', params: { interval: '1:00', rounds: '10' }, notes: '', exercises: [
        { id: 31, name: 'Burpees', meters: '', reps: '15', kg: '', intensity: '7', notes: '' },
      ] },
    ],
  },
})

const corsa = () => ({
  giorno: 0, data: '2026-11-30', nome: 'Ripetute', coachNotes: '',
  sections: {
    category: 'Running', intensity: '8',
    steps: [
      { id: 1, type: 'warmup', duration: '15 min', pace: 'Z2', paceMin: 'Z2', paceMax: '-', intensity: '4', notes: '' },
      { id: 2, type: 'repeat', rounds: '6', notes: '', intensity: '8',
        runDuration: '400m', runPace: '4:00 /km', runPaceMin: '4:00 /km', runPaceMax: '-', runIntensity: '8',
        recDuration: '1 min', recPace: 'Camminata', recPaceMin: 'Camminata', recPaceMax: '-', recIntensity: '3' },
      { id: 3, type: 'run', duration: '5 km', pace: '4:30 - 4:40 /km', paceMin: '4:30 /km', paceMax: '4:40 /km', intensity: '6', notes: '' },
    ],
  },
})

const gym = () => ({
  giorno: 4, data: '2026-12-04', nome: 'Push', coachNotes: '',
  sections: {
    category: 'Gym', intensity: '7',
    gym: [
      { id: 10, fase: 'principale', serie: '4', recupero: '1:30', note: '', esercizi: [
        { id: 11, name: 'Panca piana con bilanciere', reps: '10', kg: '60 kg', rir: '2', notes: '' },
      ] },
      { id: 20, fase: 'principale', serie: '3', recupero: '1:00', note: '', esercizi: [
        { id: 21, name: 'Squat con bilanciere', reps: '8', kg: '80 kg', notes: '' },
      ] },
    ],
  },
})

const custom = () => ({
  giorno: 5, data: '2026-12-05', nome: 'Libero', coachNotes: 'quello che vuoi',
  sections: { category: 'Custom', isAutonomous: true },
})

const settimana = () => [corsa(), hyrox(), gym(), custom()]

describe('applicaMosse: Hyrox', () => {
  it('Sled Push → Burpees: da metri a ripetizioni, intensità e note restano', () => {
    const { bozza, fatte, scartate } = applicaMosse(settimana(),
      [{ tipo: 'esercizio', giorno: 2, blocco: 1, esercizio: 0, nome: 'Burpees' }])
    expect(scartate).toEqual([])
    expect(fatte).toHaveLength(1)
    const ex = bozza[1].sections.blocks[1].exercises[0]
    expect(ex.name).toBe('Burpees')
    expect(ex.id).toBe(21)
    expect(ex.meters).toBe('')
    // Senza un numero, quello da cui parte il picker.
    expect(ex.reps).toBe('-')
    expect(ex.intensity).toBe('8')
    expect(ex.notes).toBe('basso')
  })
  it('il nome si scrive come nel picker anche se l\'IA sbaglia le maiuscole', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'esercizio', giorno: 2, blocco: 2, esercizio: 0, nome: 'wall balls' }])
    expect(bozza[1].sections.blocks[2].exercises[0].name).toBe('Wall Balls')
    expect(bozza[1].sections.blocks[2].exercises[0].reps).toBe('15')
  })
  it('un esercizio che non c\'è nel picker è scartato', () => {
    const mossa = { tipo: 'esercizio', giorno: 2, blocco: 1, esercizio: 0, nome: 'Salto della quaglia' }
    const { scartate, fatte } = applicaMosse(settimana(), [mossa])
    expect(fatte).toEqual([])
    expect(scartate).toEqual([{ mossa, motivo: 'esercizio non nel picker' }])
  })
  it('il tipo di blocco passa da cambiaTipoBlocco; un tipo non ammesso è scartato', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'tipo', giorno: 2, blocco: 1, nuovo: 'AMRAP' },
      { tipo: 'tipo', giorno: 2, blocco: 2, nuovo: 'Tabata' },
    ])
    expect(bozza[1].sections.blocks[1]).toEqual(cambiaTipoBlocco(hyrox().sections.blocks[1], 'AMRAP'))
    expect(scartate).toHaveLength(1)
    expect(scartate[0].mossa.nuovo).toBe('Tabata')
  })
  it('un valore su un esercizio e su un parametro del blocco', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'valore', giorno: 2, blocco: 1, esercizio: 1, campo: 'kg', percento: 10 },
      { tipo: 'valore', giorno: 2, blocco: 2, campo: 'rounds', valore: '12' },
      { tipo: 'valore', giorno: 2, blocco: 1, esercizio: 0, campo: 'meters', percento: 20 },
    ])
    expect(scartate).toEqual([])
    expect(bozza[1].sections.blocks[1].exercises[1].kg).toBe('6.5')
    expect(bozza[1].sections.blocks[2].params.rounds).toBe('12')
    expect(bozza[1].sections.blocks[1].exercises[0].meters).toBe('60m')
  })
  it('un campo che l\'esercizio non usa è scartato (i Burpees non hanno metri)', () => {
    const { scartate } = applicaMosse(settimana(), [{ tipo: 'valore', giorno: 2, blocco: 2, esercizio: 0, campo: 'meters', valore: '100m' }])
    expect(scartate).toHaveLength(1)
  })
  it('aggiungi un blocco: passa da preparaBlocchiIA, dopo un blocco o in fondo', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 2, dopo: 0, elemento: { type: 'AMRAP', params: { duration: '8:00' }, exercises: [{ name: 'Burpees', reps: '10' }] } },
      { tipo: 'aggiungi', giorno: 2, elemento: { type: 'Rest', params: { duration: '3:00' }, exercises: [] } },
    ])
    expect(scartate).toEqual([])
    const blocchi = bozza[1].sections.blocks
    expect(blocchi.map(b => b.type)).toEqual(['WarmUp', 'AMRAP', 'For Time', 'EMOM', 'Rest'])
    expect(typeof blocchi[1].id).toBe('number')
    expect(blocchi[1].exercises[0]).toMatchObject({ name: 'Burpees', reps: '10', intensity: '5' })
  })
  it('aggiungi un esercizio a un blocco', () => {
    const { bozza } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 2, blocco: 2, elemento: { name: 'Wall Balls', reps: '20', kg: '6' } },
      { tipo: 'aggiungi', giorno: 2, blocco: 1, dopo: 0, elemento: { name: 'SkiErg', meters: '250m' } },
    ])
    expect(bozza[1].sections.blocks[2].exercises.map(e => e.name)).toEqual(['Burpees', 'Wall Balls'])
    expect(bozza[1].sections.blocks[1].exercises.map(e => e.name)).toEqual(['Sled Push', 'SkiErg', 'Wall Balls'])
  })
  it('aggiungi scartato: tipo di blocco inventato, esercizio non nel picker, elemento che la preparazione svuota', () => {
    const { scartate, fatte } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 2, elemento: { type: 'Tabata', exercises: [] } },
      { tipo: 'aggiungi', giorno: 2, elemento: { type: 'AMRAP', exercises: [{ name: 'Salto della quaglia', reps: '10' }] } },
      { tipo: 'aggiungi', giorno: 2, elemento: 'un blocco di burpees' },
      { tipo: 'aggiungi', giorno: 2, blocco: 0, elemento: { name: 'Burpees', reps: '10' } },
    ])
    expect(fatte).toEqual([])
    expect(scartate).toHaveLength(4)
  })
  it('togli un esercizio e un blocco', () => {
    const { bozza } = applicaMosse(settimana(), [
      { tipo: 'togli', giorno: 2, blocco: 1, esercizio: 0 },
      { tipo: 'togli', giorno: 2, blocco: 0 },
    ])
    const blocchi = bozza[1].sections.blocks
    expect(blocchi.map(b => b.type)).toEqual(['For Time', 'EMOM'])
    expect(blocchi[0].exercises.map(e => e.name)).toEqual(['Wall Balls'])
  })
})

describe('applicaMosse: Corsa', () => {
  it('il passo di una fase cambia ai due estremi, e `pace` si ricompone', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'valore', giorno: 0, blocco: 2, campo: 'pace', percento: 10 }])
    expect(bozza[0].sections.steps[2]).toMatchObject({ pace: '4:05 - 4:15 /km', paceMin: '4:05 /km', paceMax: '4:15 /km' })
  })
  it('una zona sostituita su una fase', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'valore', giorno: 0, blocco: 0, campo: 'pace', valore: 'Z1' }])
    expect(bozza[0].sections.steps[0]).toMatchObject({ pace: 'Z1', paceMin: 'Z1', paceMax: '-' })
  })
  it('una ripetuta si tocca per tratti (partiRipetuta), e si riscrivono anche run*/rec*', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'valore', giorno: 0, blocco: 1, esercizio: 0, campo: 'pace', percento: 10 },
      { tipo: 'valore', giorno: 0, blocco: 1, campo: 'rounds', valore: '8' },
    ])
    expect(scartate).toEqual([])
    const step = bozza[0].sections.steps[1]
    expect(step.rounds).toBe('8')
    expect(step.parti.map(p => p.pace)).toEqual(['3:38 /km', 'Camminata'])
    expect(step).toMatchObject(campiVecchiRipetuta(step.parti))
    expect(step.runPace).toBe('3:38 /km')
  })
  it('la durata di una ripetuta senza dire il tratto è scartata', () => {
    const { scartate } = applicaMosse(settimana(), [{ tipo: 'valore', giorno: 0, blocco: 1, campo: 'duration', percento: 10 }])
    expect(scartate).toHaveLength(1)
  })
  it('una zona in percentuale è scartata col motivo', () => {
    const mossa = { tipo: 'valore', giorno: 0, blocco: 0, campo: 'pace', percento: 10 }
    expect(applicaMosse(settimana(), [mossa]).scartate).toEqual([{ mossa, motivo: 'una zona non si cambia in percentuale' }])
  })
  it('il tipo di fase: da corsa a ripetute il tratto singolo diventa il primo tratto', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'tipo', giorno: 0, blocco: 2, nuovo: 'repeat' }])
    const step = bozza[0].sections.steps[2]
    expect(step.type).toBe('repeat')
    expect(step.parti[0]).toMatchObject({ tipo: 'run', duration: '5 km', paceMin: '4:30 /km', paceMax: '4:40 /km' })
    expect(step.runDuration).toBe('5 km')
  })
  it('aggiungi una fase passa da preparaFasiIA; un elemento vuoto è scartato', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 0, elemento: { type: 'cooldown', duration: '10 min', pace: 'Z1' } },
      { tipo: 'aggiungi', giorno: 0, elemento: 42 },
    ])
    expect(bozza[0].sections.steps.map(s => s.type)).toEqual(['warmup', 'repeat', 'run', 'cooldown'])
    expect(bozza[0].sections.steps[3]).toMatchObject({ duration: '10 min', pace: 'Z1' })
    expect(scartate).toHaveLength(1)
  })
  it('un esercizio su una corsa è scartato', () => {
    const { scartate } = applicaMosse(settimana(), [{ tipo: 'esercizio', giorno: 0, blocco: 0, esercizio: 0, nome: 'Burpees' }])
    expect(scartate).toHaveLength(1)
  })
})

describe('applicaMosse: Gym', () => {
  it('«esercizio» usa cambiaEsercizioGym', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'esercizio', giorno: 4, blocco: 0, esercizio: 0, nome: 'Plank' }])
    const atteso = cambiaEsercizioGym(gym().sections.gym[0].esercizi[0], 'Plank', 'principale')
    expect(bozza[2].sections.gym[0].esercizi[0]).toEqual(atteso)
  })
  it('un nome fuori libreria è scartato', () => {
    const { scartate } = applicaMosse(settimana(), [{ tipo: 'esercizio', giorno: 4, blocco: 0, esercizio: 0, nome: 'Panca volante' }])
    expect(scartate[0].motivo).toBe('esercizio non nel picker')
  })
  it('«tipo» su un gruppo usa spostaInFase', () => {
    const { bozza } = applicaMosse(settimana(), [{ tipo: 'tipo', giorno: 4, blocco: 0, nuovo: 'riscaldamento' }])
    const g = gym().sections.gym
    expect(bozza[2].sections.gym).toEqual(spostaInFase(g, 10, 'riscaldamento'))
  })
  it('i valori del gruppo e dell\'esercizio, nel formato del builder', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'valore', giorno: 4, blocco: 0, esercizio: 0, campo: 'kg', percento: 10 },
      { tipo: 'valore', giorno: 4, blocco: 1, campo: 'serie', valore: '5' },
      { tipo: 'valore', giorno: 4, blocco: 1, esercizio: 0, campo: 'kg', valore: '85' },
    ])
    expect(scartate).toEqual([])
    expect(bozza[2].sections.gym[0].esercizi[0].kg).toBe('66 kg')
    expect(bozza[2].sections.gym[1].serie).toBe('5')
    expect(bozza[2].sections.gym[1].esercizi[0].kg).toBe('85 kg')
  })
  it('aggiungi un gruppo passa da preparaGymIA; un gruppo senza esercizi è scartato', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 4, elemento: { fase: 'defaticamento', esercizi: [{ name: 'Plank', durata: '0:45' }] } },
      { tipo: 'aggiungi', giorno: 4, elemento: { fase: 'principale', esercizi: [] } },
    ])
    expect(bozza[2].sections.gym).toHaveLength(3)
    expect(bozza[2].sections.gym[2]).toMatchObject({ fase: 'defaticamento', esercizi: [{ name: 'Plank', durata: '0:45' }] })
    expect(scartate).toHaveLength(1)
  })
})

describe('applicaMosse: le mosse che non si possono fare', () => {
  it('fuori range, giorno senza voce, Custom, tipo sconosciuto: scartate col motivo, le altre applicate', () => {
    const mosse = [
      { tipo: 'valore', giorno: 2, blocco: 7, campo: 'rounds', valore: '5' },
      { tipo: 'valore', giorno: 2, blocco: 1, esercizio: 9, campo: 'reps', valore: '5' },
      { tipo: 'valore', giorno: 3, blocco: 0, campo: 'rounds', valore: '5' },
      { tipo: 'valore', giorno: 5, blocco: 0, campo: 'rounds', valore: '5' },
      { tipo: 'sposta', giorno: 2, blocco: 0 },
      null,
      { tipo: 'valore', giorno: 2, blocco: 2, campo: 'rounds', valore: '12' },
    ]
    const { bozza, fatte, scartate } = applicaMosse(settimana(), mosse)
    expect(fatte).toEqual([mosse[6]])
    expect(scartate.map(s => s.mossa)).toEqual(mosse.slice(0, 6))
    for (const s of scartate) expect(typeof s.motivo).toBe('string')
    expect(bozza[1].sections.blocks[2].params.rounds).toBe('12')
    // Il Custom resta identico.
    expect(bozza[3]).toEqual(custom())
  })

  it('Review Focus 2: «togli» il blocco 0 e «valore» sul blocco 2 → il valore va sul blocco che ERA il 2', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'togli', giorno: 2, blocco: 0 },
      { tipo: 'valore', giorno: 2, blocco: 2, esercizio: 0, campo: 'reps', percento: 10 },
      { tipo: 'aggiungi', giorno: 2, dopo: 1, elemento: { type: 'Rest', params: { duration: '2:00' } } },
    ])
    expect(scartate).toEqual([])
    const blocchi = bozza[1].sections.blocks
    expect(blocchi.map(b => b.type)).toEqual(['For Time', 'Rest', 'EMOM'])
    // EMOM (era il blocco 2): 15 → 17. Il For Time non si tocca.
    expect(blocchi[2].exercises[0].reps).toBe('17')
    expect(blocchi[0].exercises.map(e => e.reps)).toEqual(['', '20'])
  })

  it('non muta la bozza ricevuta', () => {
    const prima = settimana()
    const copia = structuredClone(prima)
    applicaMosse(prima, [
      { tipo: 'togli', giorno: 2, blocco: 0 },
      { tipo: 'valore', giorno: 2, blocco: 1, esercizio: 1, campo: 'kg', percento: 10 },
      { tipo: 'esercizio', giorno: 4, blocco: 0, esercizio: 0, nome: 'Plank' },
      { tipo: 'tipo', giorno: 4, blocco: 0, nuovo: 'defaticamento' },
      { tipo: 'valore', giorno: 0, blocco: 1, esercizio: 0, campo: 'pace', percento: 5 },
      { tipo: 'aggiungi', giorno: 0, elemento: { type: 'cooldown', duration: '5 min' } },
    ])
    expect(prima).toEqual(copia)
  })

  it('senza mosse la bozza resta uguale', () => {
    const { bozza, fatte, scartate } = applicaMosse(settimana(), [])
    expect(bozza).toEqual(settimana())
    expect(fatte).toEqual([])
    expect(scartate).toEqual([])
  })
})

describe('descriviMossa', () => {
  it('«Mer · Blocco 2: Sled Push → Burpees»', () => {
    expect(descriviMossa({ tipo: 'esercizio', giorno: 2, blocco: 1, esercizio: 0, nome: 'Burpees' }, settimana()))
      .toBe('Mer · Blocco 2: Sled Push → Burpees')
  })
  it('un valore dice da quanto a quanto', () => {
    expect(descriviMossa({ tipo: 'valore', giorno: 0, blocco: 2, campo: 'pace', percento: 10 }, settimana()))
      .toBe('Lun · Fase 3: passo 4:30 - 4:40 /km → 4:05 - 4:15 /km')
  })
  it('aggiungi, togli e tipo', () => {
    expect(descriviMossa({ tipo: 'togli', giorno: 2, blocco: 1, esercizio: 0 }, settimana())).toBe('Mer · Blocco 2: tolto Sled Push')
    expect(descriviMossa({ tipo: 'togli', giorno: 2, blocco: 0 }, settimana())).toBe('Mer: tolto Blocco 1 (WarmUp)')
    expect(descriviMossa({ tipo: 'tipo', giorno: 2, blocco: 1, nuovo: 'AMRAP' }, settimana())).toBe('Mer · Blocco 2: For Time → AMRAP')
    expect(descriviMossa({ tipo: 'aggiungi', giorno: 2, elemento: { type: 'AMRAP' } }, settimana())).toBe('Mer: aggiunto un blocco AMRAP')
    expect(descriviMossa({ tipo: 'aggiungi', giorno: 4, blocco: 0, elemento: { name: 'Plank' } }, settimana())).toBe('Ven · Gruppo 1: aggiunto Plank')
  })
})

// ─── Correzioni della revisione (06/12/2026) ───────────────────────────────

describe('aggiungi: il tipo di fase e la fase Gym non cambiano in silenzio', () => {
  it('una fase «Defaticamento» (nome italiano) è un cooldown, come dice la descrizione', () => {
    const mossa = { tipo: 'aggiungi', giorno: 0, elemento: { type: 'Defaticamento', duration: '10 min', pace: 'Z1' } }
    const { bozza, scartate } = applicaMosse(settimana(), [mossa])
    expect(scartate).toEqual([])
    expect(bozza[0].sections.steps[3].type).toBe('cooldown')
    expect(descriviMossa(mossa, settimana())).toBe('Lun: aggiunta una fase Defaticamento')
  })
  it('un tipo di fase sconosciuto (o mancante) è scartato col motivo', () => {
    const { scartate, fatte } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 0, elemento: { type: 'Tempo run', duration: '20 min' } },
      { tipo: 'aggiungi', giorno: 0, elemento: { duration: '20 min' } },
      { tipo: 'aggiungi', giorno: 0, blocco: 1, elemento: { tipo: 'sprint', duration: '30 sec' } },
    ])
    expect(fatte).toEqual([])
    expect(scartate.map(s => s.motivo)).toEqual([
      'tipo di fase non ammesso: Tempo run', 'tipo di fase non ammesso: —', 'tipo di tratto non ammesso: sprint',
    ])
  })
  it('un tratto «Recupero» aggiunto a una ripetuta resta un recupero', () => {
    const { bozza } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 0, blocco: 1, elemento: { tipo: 'Recupero', duration: '2 min', pace: 'Camminata' } },
    ])
    expect(bozza[0].sections.steps[1].parti.map(p => p.tipo)).toEqual(['run', 'recover', 'recover'])
  })
  it('Gym: una fase sconosciuta è scartata; warmup vale riscaldamento; senza fase è la principale', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'aggiungi', giorno: 4, elemento: { fase: 'mobilità articolare', esercizi: [{ name: 'Plank', durata: '0:30' }] } },
      { tipo: 'aggiungi', giorno: 4, elemento: { fase: 'warmup', esercizi: [{ name: 'Plank', durata: '0:30' }] } },
      { tipo: 'aggiungi', giorno: 4, elemento: { esercizi: [{ name: 'Squat con bilanciere', reps: '5' }] } },
    ])
    expect(scartate.map(s => s.motivo)).toEqual(['fase non ammessa: mobilità articolare'])
    expect(bozza[2].sections.gym.slice(2).map(g => g.fase)).toEqual(['riscaldamento', 'principale'])
  })
})

describe('il passo di un esercizio Hyrox: l\'unità viene dall\'esercizio', () => {
  const conRun = () => [{
    giorno: 1, data: '2026-12-01', nome: 'Corsa e ski', coachNotes: '',
    sections: { category: 'Hyrox', blocks: [{ id: 1, type: 'For Time', params: { timecap: '20:00' }, exercises: [
      { id: 11, name: 'Run', meters: '1000m', reps: '', ergoPace: '4:30 /km', kg: '', intensity: '7', notes: '' },
      { id: 12, name: 'SkiErg', meters: '500m', reps: '', ergoPace: '1:35 /500m', kg: '', intensity: '7', notes: '' },
    ] }] },
  }]
  const passo = (esercizio, m) => applicaMosse(conRun(), [{ tipo: 'valore', giorno: 1, blocco: 0, esercizio, campo: 'ergoPace', ...m }])

  it('il Run va in /km, come il righello del picker', () => {
    expect(passo(0, { valore: '4:10' }).bozza[0].sections.blocks[0].exercises[0].ergoPace).toBe('4:10 /km')
    expect(passo(0, { percento: 10 }).bozza[0].sections.blocks[0].exercises[0].ergoPace).toBe('4:05 /km')
  })
  it('l\'ergometro va in /500m', () => {
    expect(passo(1, { valore: '1:50' }).bozza[0].sections.blocks[0].exercises[1].ergoPace).toBe('1:50 /500m')
  })
  it('un\'unità sbagliata è scartata', () => {
    expect(passo(0, { valore: '4:10 /500m' }).scartate).toHaveLength(1)
    expect(passo(1, { valore: '1:50 /km' }).scartate).toHaveLength(1)
  })
  it('i limiti del righello: Run 2:00–10:00 /km, ergometro 1:30–6:30 /500m', () => {
    expect(passo(0, { valore: '1:30 /km' }).scartate).toHaveLength(1)
    expect(passo(1, { percento: 10 }).scartate).toHaveLength(1) // 1:35 → 1:26, sotto 1:30
    expect(passo(1, { valore: '7:00' }).scartate).toHaveLength(1)
    expect(cambiaNumero('2:00 /500m', 'ergoPace', { valore: '7:00 /500m' }).ok).toBe(false)
  })
})

describe('i null del JSON valgono «assente»', () => {
  it('esercizio, blocco, dopo e seduta a null non scartano la mossa', () => {
    const mosse = [
      { tipo: 'valore', giorno: 2, blocco: 2, esercizio: null, campo: 'rounds', valore: '12', percento: null, seduta: null },
      { tipo: 'aggiungi', giorno: 2, blocco: null, dopo: null, elemento: { type: 'Rest', params: { duration: '2:00' } } },
      { tipo: 'togli', giorno: 2, blocco: 0, esercizio: null },
    ]
    const { bozza, scartate, fatte } = applicaMosse(settimana(), mosse)
    expect(scartate).toEqual([])
    expect(fatte).toEqual(mosse)
    expect(bozza[1].sections.blocks.map(b => b.type)).toEqual(['For Time', 'EMOM', 'Rest'])
    expect(bozza[1].sections.blocks[1].params.rounds).toBe('12')
  })
})

// ─── Revisione finale (06/12/2026) ─────────────────────────────────────────

describe('«tipo» prima di «valore» ed «esercizio»: il valore si controlla sul tipo nuovo', () => {
  it('Hyrox: «l\'EMOM diventa AMRAP da 20\'» → la durata va sull\'AMRAP, non si scarta', () => {
    const mosse = [
      { tipo: 'valore', giorno: 2, blocco: 2, campo: 'duration', valore: '20:00' },
      { tipo: 'tipo', giorno: 2, blocco: 2, nuovo: 'AMRAP' },
    ]
    const { bozza, scartate, fatte } = applicaMosse(settimana(), mosse)
    expect(scartate).toEqual([])
    expect(fatte).toEqual(mosse)
    const b = bozza[1].sections.blocks[2]
    expect(b.type).toBe('AMRAP')
    expect(b.params.duration).toBe('20:00')
  })
  it('Corsa: «la fase 3 diventa ripetute 6×400» → i round e il tratto vanno sulla ripetuta', () => {
    const mosse = [
      { tipo: 'valore', giorno: 0, blocco: 2, campo: 'rounds', valore: '6' },
      { tipo: 'valore', giorno: 0, blocco: 2, esercizio: 0, campo: 'duration', valore: '400m' },
      { tipo: 'tipo', giorno: 0, blocco: 2, nuovo: 'repeat' },
    ]
    const { bozza, scartate } = applicaMosse(settimana(), mosse)
    expect(scartate).toEqual([])
    const step = bozza[0].sections.steps[2]
    expect(step.type).toBe('repeat')
    expect(step.rounds).toBe('6')
    expect(step.parti[0].duration).toBe('400m')
    expect(step.runDuration).toBe('400m')
  })
  it('Gym: il gruppo cambia fase (va in fondo) e i valori sugli indici d\'origine vanno ai gruppi giusti', () => {
    const { bozza, scartate } = applicaMosse(settimana(), [
      { tipo: 'valore', giorno: 4, blocco: 0, campo: 'serie', valore: '5' },
      { tipo: 'valore', giorno: 4, blocco: 1, esercizio: 0, campo: 'kg', valore: '90' },
      { tipo: 'tipo', giorno: 4, blocco: 0, nuovo: 'defaticamento' },
      { tipo: 'esercizio', giorno: 4, blocco: 0, esercizio: 0, nome: 'Plank' },
    ])
    expect(scartate).toEqual([])
    const g = bozza[2].sections.gym
    // Il gruppo 0 (era la Panca) è andato in fondo, in defaticamento, con le serie e l'esercizio nuovi.
    expect(g.map(x => x.id)).toEqual([20, 10])
    expect(g[1]).toMatchObject({ fase: 'defaticamento', serie: '5' })
    expect(g[1].esercizi[0].name).toBe('Plank')
    expect(g[0].esercizi[0].kg).toBe('90 kg')
  })
})

describe('applicaMosse: il riscaldamento in bici o pre-run (07/12/2026)', () => {
  const conBici = () => {
    const w = settimana()
    w[0].sections.steps[0] = { id: 1, type: 'warmup', modo: 'bike', duration: '10 min', pace: 'Z2', paceMin: 'Z2', paceMax: '-', intensity: '3', notes: '' }
    return w
  }
  it('una distanza su un riscaldamento in bici è scartata, non salvata di nascosto', () => {
    const { bozza, scartate } = applicaMosse(conBici(), [{ tipo: 'valore', giorno: 0, blocco: 0, campo: 'duration', valore: '3 km' }])
    expect(scartate).toHaveLength(1)
    expect(bozza[0].sections.steps[0].duration).toBe('10 min')
  })
  it('un ritmo al km sulla bici è scartato, una zona passa', () => {
    expect(applicaMosse(conBici(), [{ tipo: 'valore', giorno: 0, blocco: 0, campo: 'pace', valore: '5:00' }]).scartate).toHaveLength(1)
    const { bozza, scartate } = applicaMosse(conBici(), [{ tipo: 'valore', giorno: 0, blocco: 0, campo: 'pace', valore: 'Z1' }])
    expect(scartate).toEqual([])
    expect(bozza[0].sections.steps[0]).toMatchObject({ modo: 'bike', pace: 'Z1' })
  })
  it('cambiando tipo il modo sparisce', () => {
    const { bozza } = applicaMosse(conBici(), [{ tipo: 'tipo', giorno: 0, blocco: 0, nuovo: 'run' }])
    expect(bozza[0].sections.steps[0].type).toBe('run')
    expect('modo' in bozza[0].sections.steps[0]).toBe(false)
  })
})
