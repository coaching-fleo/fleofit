import { describe, it, expect } from 'vitest'
import { aggiungiPersona, personePerEsercizio, eserciziMassimi, bloccoAScaglioni, MAX_PERSONE } from '../personeTV'

const nomi = (righe) => righe.map(r => r.map(p => p.nome).join(''))

describe('personePerEsercizio', () => {
  const persone = [
    { nome: 'A', partenza: 1 },
    { nome: 'B', partenza: 2 },
    { nome: 'C', partenza: 4 },
  ]

  it('al primo esercizio ognuno sta su quello da cui parte', () => {
    expect(nomi(personePerEsercizio(0, 4, persone))).toEqual(['A', 'B', '', 'C'])
  })

  it('avanzano tutti insieme e il giro ricomincia dal primo', () => {
    expect(nomi(personePerEsercizio(1, 4, persone))).toEqual(['C', 'A', 'B', ''])
    expect(nomi(personePerEsercizio(3, 4, persone))).toEqual(['B', '', 'C', 'A'])
  })

  it('due persone sulla stessa partenza stanno sullo stesso esercizio', () => {
    expect(nomi(personePerEsercizio(0, 3, [{ nome: 'A', partenza: 2 }, { nome: 'B', partenza: 2 }]))).toEqual(['', 'AB', ''])
  })

  it('una partenza oltre gli esercizi del blocco fa il giro', () => {
    expect(nomi(personePerEsercizio(0, 3, [{ nome: 'A', partenza: 5 }]))).toEqual(['', 'A', ''])
  })

  it('nessun esercizio acceso: nessuno è da nessuna parte', () => {
    expect(nomi(personePerEsercizio(null, 3, persone))).toEqual(['', '', ''])
  })
})

describe('aggiungiPersona', () => {
  it('dà A, B… colori diversi e parte dall\'esercizio dopo', () => {
    let p = aggiungiPersona([], 3)
    p = aggiungiPersona(p, 3)
    p = aggiungiPersona(p, 3)
    p = aggiungiPersona(p, 3)
    expect(p.map(x => x.nome)).toEqual(['A', 'B', 'C', 'D'])
    expect(p.map(x => x.partenza)).toEqual([1, 2, 3, 1])
    expect(new Set(p.map(x => x.colore)).size).toBe(4)
  })

  it('dà la lettera del posto, saltando quelle già usate', () => {
    expect(aggiungiPersona([{ nome: 'Marco', colore: '#38bdf8' }], 4)[1].nome).toBe('B')
    expect(aggiungiPersona([{ nome: 'Marco' }, { nome: 'B' }], 4)[2].nome).toBe('C')
    expect(aggiungiPersona([{ nome: 'C' }, { nome: 'B' }], 4)[2].nome).toBe('D')
  })

  it('non va oltre il numero di colori', () => {
    let p = []
    for (let i = 0; i < MAX_PERSONE + 3; i++) p = aggiungiPersona(p, 4)
    expect(p).toHaveLength(MAX_PERSONE)
  })
})

describe('eserciziMassimi', () => {
  it('conta solo EMOM e ON/OFF con più di un esercizio', () => {
    const ex = (n) => Array.from({ length: n }, (_, i) => ({ name: `E${i}` }))
    const blocchi = [
      { type: 'For Time', exercises: ex(6) },
      { type: 'EMOM', exercises: ex(3) },
      { type: 'ON/OFF', exercises: ex(4) },
      { type: 'EMOM', exercises: ex(1) },
    ]
    expect(eserciziMassimi(blocchi)).toBe(4)
    expect(bloccoAScaglioni(blocchi[3])).toBe(false)
    expect(eserciziMassimi([{ type: 'AMRAP', exercises: ex(5) }])).toBe(0)
  })
})

describe('memoria delle persone', () => {
  it('ricorda per workout finché l\'app è aperta, e dimentica una lista vuota', async () => {
    const { personeRicordate, ricordaPersone } = await import('../personeTV')
    ricordaPersone('w1', [{ nome: 'A' }])
    expect(personeRicordate('w1')).toEqual([{ nome: 'A' }])
    expect(personeRicordate('w2')).toEqual([])
    ricordaPersone('w1', [])
    expect(personeRicordate('w1')).toEqual([])
  })
})

describe('bloccoPerPersone', () => {
  it('sceglie l\'EMOM o l\'ON/OFF con più esercizi', async () => {
    const { bloccoPerPersone } = await import('../personeTV')
    const a = { type: 'EMOM', exercises: [{}, {}] }
    const b = { type: 'ON/OFF', exercises: [{}, {}, {}] }
    expect(bloccoPerPersone([{ type: 'AMRAP', exercises: [{}, {}, {}, {}] }, a, b])).toBe(b)
    expect(bloccoPerPersone([{ type: 'AMRAP', exercises: [{}, {}] }])).toBe(null)
  })
})

describe('turni di blocco (16/12/2026)', () => {
  const am = (d) => ({ type: 'AMRAP', params: { duration: d }, exercises: [{ name: 'Burpees' }] })

  it('a turni: AMRAP, EMOM, ON/OFF, e Interval/For Time solo col tempo fisso', async () => {
    const { blocchiATurni } = await import('../personeTV')
    const blocchi = [
      { type: 'WarmUp', params: { duration: '5:00' } },
      am('12:00'),
      { type: 'Rest', params: { duration: '2:00' } },
      am('12:00'),
      { type: 'For Time', params: { rounds: '3' }, exercises: [{}] },
      { type: 'Interval', params: { rounds: '2', timecap: '1:00' }, exercises: [{}] },
      { type: 'Cash Out', params: { rounds: '1' }, exercises: [{}] },
    ]
    expect(blocchiATurni(blocchi)).toEqual([1, 3, 5])
  })

  it('chi parte dal 2° fa il 2° nel primo turno e il 1° nel secondo; un blocco oltre fa il giro', async () => {
    const { bloccoDiTurno } = await import('../personeTV')
    expect(bloccoDiTurno({ blocco: 2 }, 0, 2)).toBe(1)
    expect(bloccoDiTurno({ blocco: 2 }, 1, 2)).toBe(0)
    expect(bloccoDiTurno({ blocco: 3 }, 1, 3)).toBe(0)
    expect(bloccoDiTurno({ blocco: 5 }, 0, 2)).toBe(0)
    expect(bloccoDiTurno({}, 1, 2)).toBe(1)
  })

  it('ci sono turni solo con due blocchi a turni e qualcuno fuori dal primo', async () => {
    const { conTurni } = await import('../personeTV')
    const due = [am('12:00'), am('12:00')]
    expect(conTurni([{ blocco: 1 }, {}], due)).toBe(false)
    expect(conTurni([{ blocco: 2 }], [am('12:00')])).toBe(false)
    expect(conTurni([{ blocco: 1 }, { blocco: 2 }], due)).toBe(true)
    expect(conTurni([{ blocco: 3 }], due)).toBe(false)
    expect(conTurni(null, due)).toBe(false)
  })

  it('una persona nuova prende il blocco dell\'ultima e il primo esercizio libero del suo blocco', async () => {
    const { nuovaPersona } = await import('../personeTV')
    const prima = nuovaPersona([], { esercizi: 3, blocchi: 2 })
    expect(prima).toMatchObject({ nome: 'A', blocco: 1, partenza: 1 })
    const persone = [
      { id: 1, nome: 'A', colore: '#38bdf8', blocco: 1, partenza: 1 },
      { id: 2, nome: 'B', colore: '#f472b6', blocco: 2, partenza: 1 },
    ]
    expect(nuovaPersona(persone, { esercizi: 3, blocchi: 2 })).toMatchObject({ nome: 'C', blocco: 2, partenza: 2 })
    // Senza blocchi a turni il blocco resta 1.
    expect(nuovaPersona([{ id: 1, nome: 'A', partenza: 1 }], { esercizi: 3 })).toMatchObject({ blocco: 1, partenza: 2 })
  })
})

describe('i beep di chi fa un altro blocco nel turno (16/12/2026)', () => {
  const amrap = (d) => ({ type: 'AMRAP', params: { duration: d }, exercises: [{ name: 'Burpees', reps: '10' }] })
  const emom = (giri) => ({ type: 'EMOM', params: { interval: '1:00', rounds: String(giri) }, exercises: [{ name: 'E1', reps: '10' }, { name: 'E2', reps: '10' }] })
  const prova = async (blocks, persone, stepId, restante) => {
    const { beepDegliAltri } = await import('../personeTV')
    const { buildTimerSequence } = await import('../timerSequence')
    const sequenza = buildTimerSequence({ sections: { category: 'Hyrox', blocks } })
    return beepDegliAltri({ blocks, sequenza, persone, stepId, restante })
  }
  const A = { nome: 'A', blocco: 1 }
  const B = { nome: 'B', blocco: 2 }

  it('nel turno dell\'AMRAP suona il minuto dell\'EMOM: corto prima, lungo sul cambio', async () => {
    const w = [amrap('4:00'), emom(4)]
    expect(await prova(w, [A, B], 'blk-0', 180)).toBe('lungo')
    expect(await prova(w, [A, B], 'blk-0', 182)).toBe('corto')
    expect(await prova(w, [A, B], 'blk-0', 200)).toBe(null)
    // La fine del turno la suona già il timer: niente doppio.
    expect(await prova(w, [A, B], 'blk-0', 0)).toBe(null)
    expect(await prova(w, [A, B], 'blk-0', 2)).toBe(null)
  })

  it('nel turno dell\'EMOM l\'AMRAP non aggiunge niente', async () => {
    expect(await prova([amrap('4:00'), emom(4)], [A, B], 'blk-1-2', 30)).toBe(null)
  })

  it('un blocco più corto suona anche la sua fine', async () => {
    expect(await prova([amrap('4:00'), emom(2)], [A, B], 'blk-0', 120)).toBe('lungo')
  })

  it('senza turni, o su un blocco dove non c\'è nessuno, silenzio', async () => {
    const w = [amrap('4:00'), emom(4)]
    expect(await prova(w, [A, { ...B, blocco: 1 }], 'blk-0', 180)).toBe(null)
    // Tutti sull'altro blocco: l'EMOM lo fanno loro, e suona.
    expect(await prova(w, [B, { ...B, nome: 'C' }], 'blk-0', 180)).toBe('lungo')
    expect(await prova(w, [A, B], 'prep', 5)).toBe(null)
  })
})
