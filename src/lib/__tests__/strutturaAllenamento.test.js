import { describe, it, expect } from 'vitest'
import { strutturaAllenamento, strutturaSettimana, oreMinuti, strutturaSezione, strutturaWorkout, MAX_TRATTI } from '../strutturaAllenamento'

// La card della lista Allenamenti (18/12/2026) disegna una barra divisa nei
// pezzi, lunghi quanto durano. Se i minuti o l'ordine sbagliano, la barra
// racconta un allenamento diverso da quello salvato.

const tipo = (categoria, pezzi) => ({ categoria, nome: 'x', contenuto: { tipo: 'allenamento', pezzi } })

describe('strutturaAllenamento', () => {
  it('Hyrox: un pezzo per blocco, con i suoi minuti; il totale è la somma', () => {
    const s = strutturaAllenamento(tipo('Hyrox', [
      { type: 'WarmUp', params: { duration: '8:00' }, exercises: [] },
      { type: 'AMRAP', params: { duration: '10:00' }, exercises: [{ name: 'Burpees', reps: '10' }] },
    ]))
    expect(s.pezzi.map(p => p.nome)).toEqual(['Riscaldamento', 'AMRAP'])
    expect(s.pezzi.map(p => p.minuti)).toEqual([8, 10])
    expect(s.pezzi.map(p => p.leggero)).toEqual([true, false])
    expect(s.minuti).toBe(18)
  })

  it('Corsa: le ripetute si chiamano «giri × distanza»', () => {
    const s = strutturaAllenamento(tipo('Running', [
      { type: 'warmup', duration: '15 min', pace: 'Z2' },
      { type: 'repeat', rounds: '8', runDuration: '400m', runPace: '4:00 /km', recDuration: '1 min', recPace: 'Libero' },
    ]))
    expect(s.pezzi.map(p => p.nome)).toEqual(['Riscaldamento', '8 × 400m'])
    expect(s.pezzi[0].minuti).toBe(15)
    expect(s.pezzi[0].leggero).toBe(true)
  })

  it('Gym: i gruppi nell\'ordine delle fasi, il nome dal primo esercizio', () => {
    const s = strutturaAllenamento(tipo('Gym', [
      { fase: 'principale', serie: '4', recupero: '1:30', esercizi: [{ name: 'Squat', reps: '8' }, { name: 'Affondi', reps: '10' }] },
      { fase: 'riscaldamento', serie: '1', recupero: '0:30', esercizi: [{ name: 'Mobilità anche', durata: '5:00' }] },
    ]))
    expect(s.pezzi.map(p => p.nome)).toEqual(['Mobilità anche', 'Squat +1'])
    expect(s.pezzi.map(p => p.leggero)).toEqual([true, false])
  })

  it('un pezzo senza tempi non inventa minuti, ma nella barra resta visibile', () => {
    const s = strutturaAllenamento(tipo('Running', [{ type: 'run', duration: '', pace: 'Libero' }]))
    expect(s.pezzi[0].minuti).toBeNull()
    expect(s.pezzi[0].peso).toBe(1)
  })

  it('un Blocco (non un allenamento) → null', () => {
    expect(strutturaAllenamento({ categoria: 'Hyrox', contenuto: { type: 'EMOM' } })).toBeNull()
  })
})

describe('strutturaSettimana', () => {
  const corsa = (min) => ({ nome: 'c', sections: { category: 'Running', steps: [{ type: 'run', duration: `${min} min`, pace: 'Z2' }] } })
  const libero = { nome: 'l', sections: { category: 'Custom', isAutonomous: true } }

  it('sempre sette giorni; le sedute col loro colore e i minuti; il totale è la somma', () => {
    const giorni = [{ sedute: [corsa(40)] }, { sedute: [] }, { sedute: [corsa(30), libero] }]
    const s = strutturaSettimana(giorni)
    expect(s.giorni).toHaveLength(7)
    expect(s.giorni[0].sedute).toEqual([{ categoria: 'Running', minuti: 40, peso: 40 }])
    expect(s.giorni[1].sedute).toEqual([])
    expect(s.giorni[2].sedute.map(x => x.categoria)).toEqual(['Running', 'Custom'])
    expect(s.giorni[2].sedute[1].minuti).toBeNull()
    expect(s.minuti).toBe(70)
  })

  it('solo sedute senza durata: nessun totale inventato', () => {
    expect(strutturaSettimana([{ sedute: [libero] }]).minuti).toBeNull()
  })

  it('oreMinuti: minuti, ore tonde, ore e minuti', () => {
    expect(oreMinuti(45)).toEqual({ valore: '45', unita: 'min' })
    expect(oreMinuti(120)).toEqual({ valore: '2', unita: 'h' })
    expect(oreMinuti(290)).toEqual({ valore: '4 h 50', unita: '' })
    expect(oreMinuti(null)).toBeNull()
  })
})

describe('strutturaSezione', () => {
  const sez = (categoria, contenuto) => ({ categoria, nome: 's', contenuto })

  it('Hyrox: un tratto per esercizio, e i minuti del blocco', () => {
    const s = strutturaSezione(sez('Hyrox', { type: 'AMRAP', params: { duration: '12:00' },
      exercises: [{ name: 'Wall Balls', reps: '20' }, { name: 'Burpees', reps: '10' }] }))
    expect(s.tratti).toHaveLength(2)
    expect(s.tratti.every(t => !t.leggero)).toBe(true)
    expect(s.minuti).toBe(12)
    expect(s.riga).toMatch(/AMRAP/)
  })

  it('Corsa: le ripetute alternano corsa e recupero, il recupero attenuato', () => {
    const s = strutturaSezione(sez('Running', { type: 'repeat', rounds: '3', runDuration: '400m', runPace: '4:00 /km', recDuration: '1 min', recPace: 'Libero' }))
    expect(s.tratti.map(t => t.leggero)).toEqual([false, true, false, true, false, true])
  })

  it('Gym: un tratto per serie; mai più di MAX_TRATTI', () => {
    expect(strutturaSezione(sez('Gym', { serie: '4', recupero: '1:30', esercizi: [{ name: 'Squat', reps: '8' }] })).tratti).toHaveLength(4)
    expect(strutturaSezione(sez('Gym', { serie: '30', recupero: '0:30', esercizi: [{ name: 'Plank', durata: '0:30' }] })).tratti).toHaveLength(MAX_TRATTI)
  })

  it('un allenamento non è una sezione → null', () => {
    expect(strutturaSezione({ categoria: 'Hyrox', contenuto: { tipo: 'allenamento', pezzi: [{ type: 'EMOM' }] } })).toBeNull()
  })
})

describe('strutturaWorkout', () => {
  it('un workout Hyrox: i blocchi in ordine e il totale della scheda', () => {
    const s = strutturaWorkout({ sections: { category: 'Hyrox', blocks: [
      { type: 'WarmUp', params: { duration: '5:00' }, exercises: [] },
      { type: 'AMRAP', params: { duration: '15:00' }, exercises: [{ name: 'Burpees', reps: '10' }] },
    ] } })
    expect(s.pezzi.map(p => p.nome)).toEqual(['Riscaldamento', 'AMRAP'])
    expect(s.minuti).toBe(20)
  })
  it('il formato vecchio di Hyrox ha anche lui i suoi blocchi', () => {
    const s = strutturaWorkout({ sections: { warmup: { duration: '5:00' }, main: [{ type: 'AMRAP', params: { duration: '10:00' }, exercises: [] }] } })
    expect(s?.pezzi.length).toBeGreaterThan(0)
  })
  it('Custom e gare: null', () => {
    expect(strutturaWorkout({ sections: { category: 'Custom', isAutonomous: true } })).toBeNull()
    expect(strutturaWorkout({ sections: { category: 'Event', isEvent: true, isAutonomous: true } })).toBeNull()
  })
})
