import { describe, it, expect } from 'vitest'

import { buildTimerSequence, getNormalizedBlocks, parseDuration, haTimerGuidato } from '../timerSequence'

// Perché questi test esistono
// ────────────────────────────
// BACKLOG #19. `buildTimerSequence` è il cuore del timer guidato: linearizza un
// workout in una sequenza di step espandendo round e ripetute. Se sbaglia,
// l'atleta si allena con i tempi sbagliati e non c'è modo di accorgersene
// guardando il codice.
// `getNormalizedBlocks` è la migrazione RUNTIME dei workout in formato legacy:
// CLAUDE.md §5 dice esplicitamente di non rimuoverla, perché quei workout
// esistono ancora nel database — che è condiviso con la web app in produzione.

const hyrox = (blocks) => ({ title: 'T', sections: { category: 'Hyrox', blocks } })

describe('parseDuration — le durate le scrive il coach a mano', () => {
  const casi = [
    ['3:00', 180],
    ['0:45', 45],
    ['1:30:00', 5400],
    ['30 sec', 30],
    ['10 min', 600],   // senza ':' il numero è in MINUTI
    ['5', 300],
    ['2.5', 150],      // mezzo minuto
    ['', 0],
    [null, 0],
    [undefined, 0],
    ['-', 0],
  ]
  it.each(casi)('%s → %i secondi', (dato, atteso) => {
    expect(parseDuration(dato)).toBe(atteso)
  })
})

describe('la sequenza ha sempre una testa e una coda', () => {
  it('comincia con la preparazione da 10 secondi', () => {
    const seq = buildTimerSequence(hyrox([]))
    expect(seq[0]).toMatchObject({ id: 'prep', type: 'prep', duration: 10 })
  })

  it('finisce con il passo di chiusura', () => {
    const seq = buildTimerSequence(hyrox([]))
    expect(seq.at(-1)).toMatchObject({ id: 'done', type: 'done' })
  })

  it('ogni passo annuncia il compito del successivo', () => {
    // nextTask è ciò che la TV e il timer mostrano come "poi:". Se si sfasa,
    // l'atleta legge l'esercizio sbagliato mentre sta ancora facendo l altro.
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'WarmUp', params: { duration: '5:00' } },
      { id: 2, type: 'AMRAP', params: { duration: '10:00' }, exercises: [{ name: 'Burpees' }] },
    ]))
    for (let i = 0; i < seq.length - 1; i++) {
      expect(seq[i].nextTask).toBe(seq[i + 1].task)
    }
    expect(seq.at(-1).nextTask).toBeUndefined()
  })
})

describe('espansione dei round', () => {
  it('ON/OFF genera due passi per round, lavoro e riposo', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '3' }, exercises: [{ name: 'Wall Balls', reps: '15' }] },
    ]))
    const lavoro = seq.filter(s => s.title === 'WORK (ON)')
    const riposo = seq.filter(s => s.title === 'REST (OFF)')
    expect(lavoro).toHaveLength(3)
    expect(riposo).toHaveLength(3)
    expect(lavoro[0].duration).toBe(40)
    expect(riposo[0].duration).toBe(20)
    expect(lavoro[2].subtitle).toBe('Round 3/3')
  })

  it('ON/OFF seguito da un Rest: niente ultimo OFF, si passa dritti al Rest', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '2' }, exercises: [{ name: 'Wall Balls', reps: '15' }, { name: 'Burpees', reps: '10' }] },
      { id: 2, type: 'Rest', params: { duration: '2:00' } },
    ]))
    expect(seq.filter(s => s.title === 'WORK (ON)')).toHaveLength(4)
    expect(seq.filter(s => s.title === 'REST (OFF)')).toHaveLength(3)
    const ultimoOn = seq.findLastIndex(s => s.title === 'WORK (ON)')
    expect(seq[ultimoOn + 1].title).toBe('Rest')
    expect(seq[ultimoOn].nextTask).toBe('Riposo')
  })

  it('ON/OFF seguito da un altro blocco: l ultimo OFF resta', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '2' }, exercises: [{ name: 'Wall Balls', reps: '15' }] },
      { id: 2, type: 'AMRAP', params: { duration: '5:00' }, exercises: [{ name: 'Burpees', reps: '10' }] },
    ]))
    expect(seq.filter(s => s.title === 'REST (OFF)')).toHaveLength(2)
  })

  it('ON/OFF: ogni round passa TUTTI gli esercizi, nell ordine', () => {
    // Il caso del 13/10/2026: con 4 round e 7 esercizi il timer faceva 4
    // intervalli e gli ultimi tre esercizi non comparivano mai.
    const esercizi = Array.from({ length: 7 }, (_, i) => ({ name: `Es${i + 1}`, reps: '10' }))
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:50', off: '0:10', rounds: '4' }, exercises: esercizi },
    ]))
    const lavoro = seq.filter(s => s.title === 'WORK (ON)')
    expect(lavoro).toHaveLength(28)
    expect(lavoro[6].task).toContain('Es7')
    expect(lavoro[7].task).toContain('Es1')
    expect(lavoro[7].subtitle).toBe('Round 2/4 · 1/7')
    expect(seq.filter(s => s.title === 'REST (OFF)')).toHaveLength(28)
  })

  it('EMOM genera un passo per round, della durata dell intervallo', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:30', rounds: '4' }, exercises: [{ name: 'Row', meters: '250m' }] },
    ]))
    const passi = seq.filter(s => s.title === 'EMOM')
    expect(passi).toHaveLength(4)
    expect(passi.every(p => p.duration === 90)).toBe(true)
  })

  it('senza round espliciti EMOM e ON/OFF ne fanno 10', () => {
    // È il default del builder: cambiarlo silenziosamente allungherebbe o
    // accorcerebbe l'allenamento di chiunque non abbia compilato il campo.
    expect(buildTimerSequence(hyrox([{ id: 1, type: 'EMOM', params: {} }]))
      .filter(s => s.title === 'EMOM')).toHaveLength(10)
    expect(buildTimerSequence(hyrox([{ id: 1, type: 'ON/OFF', params: {} }]))
      .filter(s => s.title === 'WORK (ON)')).toHaveLength(10)
  })

  it('gli esercizi ruotano round dopo round', () => {
    // Con 2 esercizi e 4 round, il terzo round torna al primo esercizio.
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '4' },
        exercises: [{ name: 'Burpees', reps: '10' }, { name: 'Row', meters: '200m' }] },
    ]))
    const compiti = seq.filter(s => s.title === 'EMOM').map(s => s.task)
    expect(compiti[0]).toContain('Burpees')
    expect(compiti[1]).toContain('Row')
    expect(compiti[2]).toContain('Burpees')
    expect(compiti[3]).toContain('Row')
  })

  it('una stazione su due minuti è UNA fase da due minuti, non due da uno', () => {
    // Il caso segnalato: «minuto 1 burpees, minuti 2 e 3 vogatore, minuto 4
    // wall balls». Due fasi da un minuto farebbero ripartire il timer a metà
    // di un lavoro continuo.
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '8' },
        exercises: [
          { name: 'Burpees', reps: '10' },
          { name: 'Row', meters: '500m', intervals: '2' },
          { name: 'Wall Balls', reps: '15' },
        ] },
    ]))
    const passi = seq.filter(s => s.title === 'EMOM')
    expect(passi.map(p => p.duration)).toEqual([60, 120, 60, 60, 120, 60])
    expect(passi[1].task).toContain('Row')
    expect(passi[1].subtitle).toBe('Round 2–3/8')
    expect(passi[3].task).toContain('Burpees')
    // La durata totale resta interval × rounds, come dice la scheda.
    expect(passi.reduce((t, p) => t + p.duration, 0)).toBe(8 * 60)
  })

  it('se i round finiscono a metà stazione, l ultima fase si accorcia', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '2' },
        exercises: [{ name: 'Burpees', reps: '10' }, { name: 'Row', meters: '500m', intervals: '3' }] },
    ]))
    expect(seq.filter(s => s.title === 'EMOM').map(p => p.duration)).toEqual([60, 60])
  })

  it('il campo intervals conta solo nell EMOM', () => {
    // Su un ON/OFF ogni esercizio resta un round, qualunque cosa ci sia scritto.
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '3' },
        exercises: [{ name: 'Row', meters: '200m', intervals: '2' }] },
    ]))
    expect(seq.filter(s => s.title === 'WORK (ON)')).toHaveLength(3)
  })
})

describe('blocchi senza durata diventano cronometro', () => {
  it('For Time senza timecap è a cronometro, non a tempo zero', () => {
    // Un blocco "a tempo" con duration 0 partirebbe e finirebbe subito.
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'For Time', params: { rounds: '2' }, exercises: [{ name: 'Run' }] },
    ]))
    const passi = seq.filter(s => s.title === 'FOR TIME')
    expect(passi).toHaveLength(2)
    expect(passi.every(p => p.type === 'stopwatch')).toBe(true)
  })

  it('un workout Custom è un solo cronometro libero', () => {
    const seq = buildTimerSequence({ title: 'Libero', sections: { category: 'Custom', isAutonomous: true } })
    expect(seq.filter(s => s.type === 'stopwatch')).toHaveLength(1)
    expect(seq).toHaveLength(3)   // prep + cronometro + done
  })
})

describe('gli allenamenti di corsa NON hanno il timer', () => {
  // Decisione del committente, 26/08/2026: le fasi di corsa si seguono con
  // l'orologio o a sensazione, non con un conto alla rovescia sul telefono.
  //
  // La scelta ha anche chiuso il difetto delle distanze (era BACKLOG #29):
  // parseDuration legge "400m" come 400 MINUTI — toglie le lettere e interpreta
  // il numero rimasto come tempo — quindi una sessione di 6×400m produceva
  // ripetute da 6 ore e 40, e il timer non avanzava mai.
  const corsa = { title: 'Ripetute', sections: { category: 'Running', steps: [
    { id: 1, type: 'repeat', rounds: '6', runDuration: '400m', recDuration: '90 sec' },
  ] } }

  it('haTimerGuidato dice di no', () => {
    expect(haTimerGuidato(corsa)).toBe(false)
  })

  it('e la sequenza è VUOTA, non una sequenza sbagliata', () => {
    // ⚠️ È la parte che conta. Senza la guardia dentro buildTimerSequence, un
    // workout di corsa cadrebbe nel ramo Hyrox e produrrebbe passi senza senso
    // invece di niente.
    expect(buildTimerSequence(corsa)).toEqual([])
  })

  it('vale anche per un Running riconosciuto dalla forma, non dalla categoria', () => {
    // I workout vecchi non hanno sections.category: si riconoscono perché hanno
    // `steps` o un main di tipo Running (CLAUDE.md §5, formato legacy).
    expect(haTimerGuidato({ sections: { steps: [{ id: 1, type: 'run' }] } })).toBe(false)
    expect(haTimerGuidato({ sections: { main: { type: 'Running', steps: [] } } })).toBe(false)
  })

  it('gli Eventi non hanno il timer: non sono allenamenti da eseguire', () => {
    expect(haTimerGuidato({ sections: { category: 'Event', isEvent: true } })).toBe(false)
    expect(buildTimerSequence({ sections: { category: 'Event' } })).toEqual([])
  })

  it('ma Hyrox e Custom continuano ad averlo', () => {
    // Il contraltare: senza, la guardia potrebbe spegnere il timer per tutti e
    // i test qui sopra passerebbero lo stesso.
    expect(haTimerGuidato(hyrox([{ id: 1, type: 'AMRAP', params: {} }]))).toBe(true)
    expect(haTimerGuidato({ sections: { category: 'Custom', isAutonomous: true } })).toBe(true)
    expect(buildTimerSequence(hyrox([{ id: 1, type: 'AMRAP', params: {} }])).length).toBeGreaterThan(2)
  })

  it('parseDuration resta un lettore di TEMPI: le distanze non ci arrivano più', () => {
    // Documenta il limite invece di nasconderlo: chi un giorno volesse
    // reintrodurre un timer per la corsa deve sistemare questo prima.
    expect(parseDuration('400m')).toBe(24000)   // 400 minuti, non 400 metri
    expect(parseDuration('5 km')).toBe(300)     // 5 minuti, non 5 chilometri
  })
})

describe('getNormalizedBlocks — i workout vecchi devono ancora aprirsi', () => {
  // ⚠️ CLAUDE.md §5: esistono workout salvati con sections.warmup/cashIn/main/
  // cashOut invece di blocks. Il database è CONDIVISO con la web app in
  // produzione, quindi quei dati non spariranno. Questa logica non si rimuove.
  it('il formato nuovo passa invariato', () => {
    const blocks = [{ id: 1, type: 'AMRAP' }]
    expect(getNormalizedBlocks({ sections: { blocks } })).toBe(blocks)
  })

  it('il formato legacy diventa blocchi, nell ordine giusto', () => {
    const blocchi = getNormalizedBlocks({ sections: {
      warmup: { duration: '5:00', notes: 'sciolto' },
      cashIn: [{ name: 'Row', meters: '500m' }],
      main: { type: 'AMRAP', params: { duration: '12:00' }, exercises: [{ name: 'Burpees' }] },
      cashOut: [{ name: 'Ski', meters: '250m' }],
    } })
    expect(blocchi.map(b => b.type)).toEqual(['WarmUp', 'Cash In', 'AMRAP', 'Cash Out'])
    expect(blocchi[0].params.duration).toBe('5:00')
    expect(blocchi[1].exercises).toHaveLength(1)
  })

  it('un EMOM legacy con parametro "on" era in realtà un ON/OFF', () => {
    // Conversione storica: prima della separazione dei tipi, un EMOM con `on`
    // significava lavoro/recupero. Perderla trasformerebbe l'allenamento.
    const blocchi = getNormalizedBlocks({ sections: {
      main: { type: 'EMOM', params: { on: '0:40', off: '0:20' } },
    } })
    expect(blocchi[0].type).toBe('ON/OFF')
  })

  it('un main di tipo Running non diventa un blocco', () => {
    const blocchi = getNormalizedBlocks({ sections: { main: { type: 'Running', steps: [] } } })
    expect(blocchi).toEqual([])
  })

  it('le sezioni vuote non producono blocchi fantasma', () => {
    expect(getNormalizedBlocks({ sections: { cashIn: [], cashOut: [] } })).toEqual([])
    expect(getNormalizedBlocks({})).toEqual([])
  })

  it('un workout legacy arriva fino al timer', () => {
    // La prova che le due funzioni si parlano: senza normalizzazione il timer
    // di un workout vecchio conterrebbe solo prep e done.
    const seq = buildTimerSequence({ title: 'Vecchio', sections: {
      warmup: { duration: '5:00' },
      main: { type: 'EMOM', params: { interval: '1:00', rounds: '3' }, exercises: [{ name: 'Row' }] },
    } })
    expect(seq.filter(s => s.title === 'EMOM')).toHaveLength(3)
    expect(seq.length).toBeGreaterThan(2)
  })
})

describe('l incremento a ogni giro nel timer (src/lib/incremento.js)', () => {
  const exercises = [{ id: 1, name: 'Burpees', reps: '20', aumento: '10' }, { id: 2, name: 'Sled Push', meters: '50m' }]

  it('For Time: una fase sola lunga il time cap, con gli aumenti', () => {
    const seq = buildTimerSequence(hyrox([{ id: 1, type: 'For Time', incremento: true, params: { rounds: '1', timecap: '15:00' }, exercises }]))
    const fasi = seq.filter(s => s.title === 'FOR TIME')
    expect(fasi).toHaveLength(1)
    expect(fasi[0].duration).toBe(900)
    expect(fasi[0].type).toBe('work')
    expect(fasi[0].task).toBe('Burpees · 20 reps +10 ogni giro • Sled Push · 50m')
  })

  it('AMRAP: il primo giro con gli aumenti', () => {
    const seq = buildTimerSequence(hyrox([{ id: 1, type: 'AMRAP', incremento: true, params: { duration: '12:00' }, exercises }]))
    expect(seq.find(s => s.title === 'AMRAP').task).toBe('Burpees · 20 reps +10 ogni giro • Sled Push · 50m')
  })
})

describe('For Time con i giri (28/10/2026)', () => {
  it('una fase sola lunga il time cap, e il sottotitolo dice i giri', () => {
    const seq = buildTimerSequence(hyrox([{ type: 'For Time', params: { timecap: '20:00', rounds: '4' }, exercises: [{ name: 'Burpees', reps: '10' }] }]))
    const ft = seq.filter(s => s.title === 'FOR TIME')
    expect(ft).toHaveLength(1)
    expect(ft[0].duration).toBe(1200)
    expect(ft[0].subtitle).toBe('4 giri · Time cap')
  })
})

describe('nel tempo che resta (src/lib/tempoCheResta.js)', () => {
  const conPoi = { name: 'Burpees', reps: '20', poi: { name: 'Wall Balls', reps: 'Max' } }

  it('la fase dell EMOM dice «20 Burpees + Max Wall Balls»', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '2' }, exercises: [conPoi] },
    ]))
    const fasi = seq.filter(s => s.title === 'EMOM')
    expect(fasi).toHaveLength(2)
    fasi.forEach(f => expect(f.task.startsWith('20 Burpees + Max Wall Balls')).toBe(true))
  })

  it('la fase ON dell ON/OFF dice «20 Burpees + Max Wall Balls»', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'ON/OFF', params: { on: '0:40', off: '0:20', rounds: '1' }, exercises: [conPoi] },
    ]))
    expect(seq.find(s => s.title === 'WORK (ON)').task.startsWith('20 Burpees + Max Wall Balls')).toBe(true)
  })

  it('una stazione su due minuti resta una fase sola da 2:00', () => {
    const seq = buildTimerSequence(hyrox([
      { id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '2' }, exercises: [{ ...conPoi, intervals: '2' }] },
    ]))
    const fasi = seq.filter(s => s.title === 'EMOM')
    expect(fasi).toHaveLength(1)
    expect(fasi[0].duration).toBe(120)
    expect(fasi[0].subtitle).toBe('Round 1–2/2')
  })
})
