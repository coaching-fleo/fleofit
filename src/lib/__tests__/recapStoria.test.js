import { describe, it, expect } from 'vitest'
import { righeAllenamento, celleStoria, recapStoria, datiOrologio, datiChallenge } from '../recapStoria'
import { parametriBlocco } from '../rigaBlocco'

// Perché questo test esiste
// ─────────────────────────
// Questa grafica ESCE dall'app: finisce in una storia, sotto gli occhi di
// gente che non ha modo di verificarne un solo numero. È l'ultimo posto in cui
// un ripiego travestito da misura può passare inosservato — e il progetto ne
// ha già trovati tre (l'RPE che vale 5 quando non c'è, la media aritmetica
// dell'RPE atteso, «400m» letto come 400 minuti). I casi qui sotto sono
// scritti per cadere su quelli, non per contare le proprietà.

const blocco = (tipo, params, esercizi) => ({ id: tipo, type: tipo, params, exercises: esercizi })
const ex = (nome, campi) => ({ id: nome, name: nome, ...campi })

const HYROX = {
  title: 'Hyrox Strength #4',
  date: '2026-08-28',
  sections: {
    category: 'Hyrox',
    intensity: '7',
    blocks: [
      blocco('WarmUp', { duration: '8:00' }, []),
      blocco('Cash In', { rounds: '1' }, [ex('Ski Erg', { meters: '500m', intensity: '4' })]),
      blocco('EMOM', { interval: '1:00', rounds: '24' }, [ex('Wall Balls', { reps: '20', kg: '9', intensity: '9' })]),
      blocco('Rest', { duration: '2:00' }, []),
    ],
  },
}

const CORSA = (steps) => ({ title: 'Lungo', date: '2026-08-28', sections: { category: 'Running', steps } })

describe('righeAllenamento — che cosa si è fatto', () => {
  it('elenca i blocchi con dentro i loro esercizi', () => {
    const righe = righeAllenamento(HYROX)
    expect(righe.map(r => r.genere)).toEqual([
      'blocco', 'blocco', 'esercizio', 'blocco', 'esercizio', 'blocco',
    ])
    expect(righe[0]).toMatchObject({ titolo: 'WarmUp', dettaglio: '8:00' })
    expect(righe[2]).toMatchObject({ nome: 'Ski Erg', specifiche: '500m' })
    expect(righe[4]).toMatchObject({ nome: 'Wall Balls' })
    expect(righe[4].specifiche).toContain('20 reps')
    expect(righe[4].specifiche).toContain('9 kg')
  })

  it('il dettaglio del blocco viene da parametriBlocco, non da una formula qui', () => {
    // 🔴 Un EMOM senza `rounds` vale 10 giri per `durataBlocco`, che è la
    // durata scritta nella cella accanto. Un secondo elenco di ripieghi
    // darebbe un'intestazione che contraddice quel numero, senza alcun errore.
    const b = blocco('EMOM', { interval: '1:00' }, [ex('Wall Balls', { reps: '20' })])
    const righe = righeAllenamento({ sections: { category: 'Hyrox', blocks: [b] } })
    expect(righe[0].dettaglio).toBe(parametriBlocco(b))
    expect(righe[0].dettaglio).toContain('10')
  })

  it('non elenca niente su una gara', () => {
    // ⚠️ Array vuoto, non una riga vuota: il chiamante deve poter togliere
    // l'intero blocco invece di disegnare una cornice attorno al nulla.
    expect(righeAllenamento({ sections: { category: 'Event', isEvent: true } })).toEqual([])
  })

  it('su un allenamento libero legge le note del COACH, mai quelle dell’atleta', () => {
    // 🔴 `coach_notes` è il contenuto dell'allenamento; `athlete_workouts.notes`
    // è il riscontro che l'atleta ha lasciato al coach, e può contenere
    // qualunque cosa. Pubblicarlo su una storia — magari esportata dal coach,
    // dalla scheda di qualcun altro — non è una decisione di questa funzione.
    const libero = {
      sections: { category: 'Custom', isAutonomous: true },
      coach_notes: '3 giri di:\n10 trazioni\n20 piegamenti',
      notes: '[RPE: 9/10] mi girava la testa',
    }
    const righe = righeAllenamento(libero)
    expect(righe.map(r => r.testo)).toEqual(['3 giri di:', '10 trazioni', '20 piegamenti'])
    expect(righe.every(r => r.genere === 'testo')).toBe(true)
    expect(JSON.stringify(righe)).not.toContain('girava la testa')
  })

  it('una corsa: le fasi semplici sono righe, le ripetute un gruppo', () => {
    const righe = righeAllenamento(CORSA([
      { id: 'a', type: 'warmup', duration: '12 min', pace: 'Z2' },
      { id: 'b', type: 'repeat', rounds: '12', runDuration: '400m', runPace: '3:40 /km', recDuration: '1 min', recPace: 'Libero' },
      { id: 'c', type: 'cooldown', duration: '8 min' },
    ]))
    expect(righe.map(r => r.genere)).toEqual(['esercizio', 'blocco', 'esercizio', 'esercizio', 'esercizio'])
    expect(righe[0]).toMatchObject({ nome: 'Riscaldamento', specifiche: '12 min · Z2' })
    expect(righe[1]).toMatchObject({ titolo: 'Ripetute', dettaglio: '12×' })
    expect(righe[2]).toMatchObject({ nome: 'Corsa', specifiche: '400m · 3:40 /km' })
    // «Libero» non è un ritmo da scrivere: è l'assenza di un ritmo.
    expect(righe[3]).toMatchObject({ nome: 'Recupero', specifiche: '1 min' })
  })

  it('il riscaldamento in bici o pre-run lo dice nel nome (07/12/2026)', () => {
    const righe = righeAllenamento(CORSA([
      { id: 'a', type: 'warmup', modo: 'bike', duration: '10 min', pace: 'Z2' },
      { id: 'b', type: 'warmup', modo: 'prerun', duration: '8 min', pace: '' },
    ]))
    expect(righe[0]).toMatchObject({ nome: 'Riscaldamento · Bike', specifiche: '10 min · Z2' })
    expect(righe[1]).toMatchObject({ nome: 'Riscaldamento · Pre-run', specifiche: '8 min' })
  })

  it('elenca SEMPRE tutto, senza «+N esercizi»', () => {
    // 🔴 Decisione del committente (26/11/2026): «vorrei vederlo sempre
    // tutto, piuttosto lo facciamo molto lungo». Lo sticker si allunga.
    const tanti = Array.from({ length: 20 }, (_, i) => ex(`Esercizio ${i}`, { reps: '10' }))
    const righe = righeAllenamento({ sections: { category: 'Hyrox', blocks: [
      blocco('For Time', { rounds: '2' }, tanti),
      blocco('Cash Out', { rounds: '1' }, [ex('Rowing', { meters: '1000m' })]),
    ] } })

    expect(righe.some(r => r.genere === 'altri')).toBe(false)
    expect(righe.filter(r => r.genere === 'esercizio').length).toBe(21)
    expect(righe.filter(r => r.genere === 'blocco').length).toBe(2)
    expect(righe[righe.length - 1]).toMatchObject({ nome: 'Rowing' })
  })
})

describe('celleStoria — i numeri grandi', () => {
  it('la durata di un workout a blocchi si dichiara come STIMA', () => {
    const durata = celleStoria(HYROX, { rpe: 8 }).find(c => c.chiave === 'durata')
    // 🔴 Senza `circa`, su una storia quel numero si legge come un cronometro.
    // «For Time» e «Cash In» non hanno una durata: il tempo lo fa l'atleta.
    expect(durata.circa).toBe(true)
    expect(durata.unita).toBe('min')
    expect(parseInt(durata.valore, 10)).toBeGreaterThan(30)
  })

  it('l\'RPE dichiarato vince, ed è quello dell\'atleta', () => {
    const celle = celleStoria(HYROX, { rpe: 9 })
    const rpe = celle.find(c => c.chiave === 'rpe')
    expect(rpe.valore).toBe('9')
    expect(rpe.etichetta).toBe('RPE')
    // L'intensità del coach (7) non compare: sarebbe un secondo numero sulla
    // stessa scala, e il lettore non avrebbe modo di sapere quale credere.
    expect(celle.some(c => c.chiave === 'intensita')).toBe(false)
  })

  it('senza RPE dichiarato NON scrive 5, e cambia etichetta', () => {
    const celle = celleStoria(HYROX, { rpe: null })
    expect(celle.some(c => c.chiave === 'rpe')).toBe(false)
    const ripiego = celle.find(c => c.chiave === 'intensita')
    // 🔴 Il ripiego di `parseNotesAndRpe` è 5. Stamparlo qui vorrebbe dire
    // pubblicare un numero che nessuno ha mai dichiarato — sotto l'etichetta
    // «RPE», cioè attribuendolo all'atleta.
    expect(ripiego.valore).toBe('7')
    expect(ripiego.etichetta).toBe('Intensità')
    expect(celle.some(c => c.valore === '5')).toBe(false)
  })

  it('senza nessuno dei due, le celle diventano due', () => {
    const nudo = { sections: { category: 'Hyrox', blocks: HYROX.sections.blocks } }
    const celle = celleStoria(nudo, { rpe: null })
    expect(celle.map(c => c.chiave)).toEqual(['durata', 'blocchi'])
  })

  it('la corsa a distanza dichiara i chilometri, non i minuti', () => {
    const celle = celleStoria(CORSA([
      { id: 'a', type: 'run', duration: '12 km' },
      { id: 'b', type: 'cooldown', duration: '1 km' },
    ]), {})
    const distanza = celle.find(c => c.chiave === 'distanza')
    expect(distanza.valore).toBe('13')
    expect(distanza.unita).toBe('km')
    expect(celle.some(c => c.chiave === 'durata')).toBe(false)
  })

  it('la corsa MISTA non dichiara nessun totale', () => {
    const celle = celleStoria(CORSA([
      { id: 'a', type: 'run', duration: '400m' },
      { id: 'b', type: 'recover', duration: '1 min' },
    ]), {})
    // 🔴 400 metri e 1 minuto hanno due totali veri e nessuno dei due è «la
    // lunghezza dell'allenamento». Sommarli darebbe un numero plausibile e
    // inventato — il caso peggiore (§9-sedecies punto 3).
    expect(celle.map(c => c.chiave)).toEqual(['fasi'])
    expect(celle[0].valore).toBe('2')
  })

  it('Custom ed Evento non inventano né durata né blocchi', () => {
    const celle = celleStoria({ sections: { category: 'Custom', isAutonomous: true } }, { rpe: 6 })
    expect(celle.map(c => c.chiave)).toEqual(['rpe'])
  })

  it('non mostra mai più di tre celle', () => {
    expect(celleStoria(HYROX, { rpe: 8 }).length).toBeLessThanOrEqual(3)
  })
})

describe('recapStoria — il modello completo', () => {
  it('la data è quella in cui l\'allenamento è stato FATTO', () => {
    const recap = recapStoria(HYROX, { rpe: 8, fatto: true, data: '2026-08-30' })
    // Il coach che condivide la scheda di un altro ha `workout.date` sul giorno
    // in programma: il recap deve dire il giorno del completamento.
    expect(recap.data).toBe('30 agosto 2026')
    expect(recap.giornoBreve).toContain('30')
    expect(recap.fatto).toBe(true)
  })

  it('ripiega su workout.date quando non gli si passa niente', () => {
    expect(recapStoria(HYROX, {}).data).toBe('28 agosto 2026')
    expect(recapStoria({ sections: {} }, {}).data).toBe('')
  })

  it('un titolo mancante non lascia un buco nella grafica', () => {
    expect(recapStoria({ title: null, sections: {} }, {}).titolo).toBe('Senza titolo')
    expect(recapStoria({ title: '   ', sections: {} }, {}).titolo).toBe('Senza titolo')
  })

  it('porta la corsia della categoria, non una tabella propria', () => {
    expect(recapStoria(HYROX, {}).etichettaCategoria).toBe('Hyrox')
    expect(recapStoria({ sections: { category: 'Custom' } }, {}).etichettaCategoria).toBe('Libero')
    expect(recapStoria({ sections: { steps: [] } }, {}).etichettaCategoria).toBe('Running')
  })
})

describe('nel tempo che resta nella storia', () => {
  it('la riga dice «20 Burpees + Max Wall Balls»', () => {
    const righe = righeAllenamento({ sections: { category: 'Hyrox', blocks: [
      { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [{ name: 'Burpees', reps: '20', poi: { name: 'Wall Balls', reps: 'Max' } }] },
    ] } })
    expect(JSON.stringify(righe)).toContain('20 Burpees + Max Wall Balls')
  })
})

describe('datiOrologio: i numeri dell’orologio sullo sticker', () => {
  const FORMA = { punti: [[0, 0, 1], [1, 1, 3]] }
  const corsa = {
    garmin_id: 'g1', tipo: 'RUNNING', durata_s: 2718, distanza_m: 9382.76,
    dati: { dispositivo: 'Forerunner 965', velocita_media_ms: 3.452, fc_media: 152, dislivello_m: 41 },
  }

  it('una corsa: distanza, tempo e passo grandi, FC e dislivello piccoli, la fonte e il percorso', () => {
    const o = datiOrologio(corsa, FORMA)
    expect(o.fonte).toBe('Garmin Forerunner 965')
    expect(o.principali.map(c => [c.valore, c.unita])).toEqual([['9,4', 'km'], ['45', 'min'], ['4:50', '/km']])
    expect(o.secondarie.map(c => c.etichetta)).toEqual(['FC media', 'Dislivello'])
    expect(o.secondarie[1].valore).toBe('+41')
    expect(o.forma).toBe(FORMA)
  })

  it('senza distanza (Apple Watch, funzionale) FC e calorie salgono fra i principali', () => {
    const o = datiOrologio({ apple_id: 'a1', tipo: 'STRENGTH_TRAINING', durata_s: 4320, dati: { fc_media: 138.4, calorie: 486 } })
    expect(o.fonte).toBe('Apple Watch')
    expect(o.principali.map(c => `${c.valore} ${c.unita}`)).toEqual(['1:12 h', '138 bpm', '486 kcal'])
    expect(o.secondarie).toEqual([])
    expect(o.forma).toBeNull()
  })

  it('🔴 un dato mancante o a zero non compare, e senza numeri non c’è niente', () => {
    const o = datiOrologio({ garmin_id: 'g', tipo: 'RUNNING', durata_s: 600, distanza_m: 0, dati: { velocita_media_ms: 0 } })
    expect(o.principali.map(c => c.chiave)).toEqual(['tempo'])
    expect(datiOrologio({ garmin_id: 'g', tipo: 'RUNNING', dati: {} })).toBeNull()
    expect(datiOrologio(null)).toBeNull()
  })

  it('il passo solo sulle corse; un percorso con meno di due punti non si disegna', () => {
    const bici = datiOrologio({ ...corsa, tipo: 'CYCLING' }, { punti: [[0, 0, 1]] })
    expect(bici.principali.map(c => c.chiave)).toEqual(['distanza', 'tempo', 'fc'])
    expect(bici.forma).toBeNull()
  })

  it('recapStoria lo porta come `orologio`, e senza attività resta null', () => {
    expect(recapStoria({ sections: { category: 'Custom' } }, { attivita: corsa, forma: FORMA }).orologio.forma).toBe(FORMA)
    expect(recapStoria({ sections: { category: 'Custom' } }, {}).orologio).toBeNull()
  })
})

describe('datiChallenge: lo sticker della PUSHFIT CHALLENGE', () => {
  const challenge = (sesso, fatto_ms) => ({
    title: 'PUSHFIT CHALLENGE',
    sections: { category: 'Hyrox', challenge: 'c1', sesso, blocks: [{ type: 'For Time', exercises: [], ...(fatto_ms ? { fatto_ms } : {}) }] },
  })

  it('un workout normale non ha la challenge', () => {
    expect(datiChallenge({ sections: { category: 'Hyrox', blocks: [] } })).toBeNull()
    expect(recapStoria({ sections: { category: 'Hyrox', blocks: [] } }).challenge).toBeNull()
  })

  it('tempo al centesimo e le stazioni del sesso', () => {
    const d = datiChallenge(challenge('donna', 425340))
    expect(d.tempo).toBe('7:05.34')
    expect(d.etichettaSesso).toBe('Donne')
    expect(d.stazioni.map(s => s.specifiche)).toEqual(['500 m', '50 · 10 kg', '500 m', '50 · 4 kg'])
  })

  it('senza tempo del timer, nessun tempo e nessuna posizione', () => {
    const d = datiChallenge(challenge('uomo'), { posizione: 1, tempoMs: 400000 })
    expect(d.tempo).toBeNull()
    expect(d.posizione).toBeNull()
  })

  it('la posizione solo se è questo tentativo', () => {
    expect(datiChallenge(challenge('uomo', 400000), { posizione: 3, tempoMs: 400000 }).posizione)
      .toEqual({ valore: 3 })
    expect(datiChallenge(challenge('uomo', 410000), { posizione: 3, tempoMs: 400000 }).posizione).toBeNull()
  })

  it('passa dal recap completo', () => {
    const r = recapStoria(challenge('uomo', 400000), { classifica: { posizione: 1, tempoMs: 400000 } })
    expect(r.challenge.posizione).toEqual({ valore: 1 })
  })

  it('i parziali solo se sono di questo tempo, uno per stazione', () => {
    const w = challenge('uomo', 400000)
    const buoni = { tempoMs: 400000, parziali: [100000, 150000, 90000, 60000] }
    expect(datiChallenge(w, null, buoni).stazioni.map(s => s.parziale)).toEqual(['1:40.00', '2:30.00', '1:30.00', '1:00.00'])
    expect(datiChallenge(w, null, { ...buoni, tempoMs: 410000 }).stazioni[0].parziale).toBeNull()
    expect(datiChallenge(w, null, { tempoMs: 400000, parziali: [200000, 200000] }).stazioni[0].parziale).toBeNull()
    expect(datiChallenge(w, null, { tempoMs: 400000, parziali: [100000, 150000, 90000, 0] }).stazioni[0].parziale).toBeNull()
    expect(datiChallenge(w).stazioni[0].parziale).toBeNull()
  })

  it('fucsia sul primo, se no verde o giallo contro il mio record', () => {
    const w = challenge('uomo', 400000)
    const t = { tempoMs: 400000, parziali: [100000, 150000, 90000, 60000] }
    const primo = [110000, 160000, 80000, 50000]
    const record = [120000, 140000, 95000, 0]
    expect(datiChallenge(w, null, t, primo, record).stazioni.map(s => s.colore)).toEqual(['#C125C0', '#C125C0', '#33D635', null])
    expect(datiChallenge(w, null, t, null, record).stazioni.map(s => s.colore)).toEqual(['#33D635', '#f1c517', '#33D635', null])
    expect(datiChallenge(w, null, t).stazioni.every(s => s.colore === null)).toBe(true)
    expect(recapStoria(w, { tentativo: t, primo, record }).challenge.stazioni[2].colore).toBe('#33D635')
  })

  it('il primo con i miei stessi parziali non colora niente', () => {
    const t = { tempoMs: 400000, parziali: [100000, 150000, 90000, 60000] }
    expect(datiChallenge(challenge('uomo', 400000), null, t, [...t.parziali]).stazioni.some(s => s.colore)).toBe(false)
  })
})
