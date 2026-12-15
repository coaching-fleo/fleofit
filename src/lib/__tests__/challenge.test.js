import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { beepChallengeTV,
  STAZIONI_CHALLENGE, sectionsChallenge, eChallenge, formatTempoChallenge, iniziali, quantoStazione,
  cronoNuovo, cronoParti, cronoAvanti, cronoStop, cronoTrascorso, stopArmato,
  avantiPermesso, AVANTI_MIN_MS, leggiTempoScritto, paginaClassifica, tempoChallengeSulWorkout,
} from '../challenge'

describe('stazioni', () => {
  it('i pesi delle donne', () => {
    const lunges = STAZIONI_CHALLENGE.donna.find((s) => s.nome === 'Lunges')
    expect(lunges).toEqual({ nome: 'Lunges', reps: '50', kg: '10' })
    expect(STAZIONI_CHALLENGE.uomo.find((s) => s.nome === 'Wall Balls').kg).toBe('6')
  })
  it('l\'ordine: SkiErg, lunges, Rowing, Wall Balls', () => {
    expect(STAZIONI_CHALLENGE.uomo.map((s) => s.nome)).toEqual(['SkiErg', 'Lunges', 'Rowing', 'Wall Balls'])
  })
})

describe('sectionsChallenge', () => {
  it('è un Hyrox con un For Time a time cap di 30 minuti e le quattro stazioni', () => {
    const s = sectionsChallenge('abc', 'donna')
    expect(s).toMatchObject({ category: 'Hyrox', intensity: '9', challenge: 'abc', sesso: 'donna', durataStimata: 15 })
    expect(s.blocks).toHaveLength(1)
    expect(s.blocks[0]).toMatchObject({ type: 'For Time', params: { timecap: '30:00' }, notes: '' })
    expect(s.blocks[0].exercises.map((e) => { const copia = { ...e }; delete copia.id; return copia })).toEqual([
      { name: 'SkiErg', meters: '500m' },
      { name: 'Lunges', reps: '50', kg: '10' },
      { name: 'Rowing', meters: '500m' },
      { name: 'Wall Balls', reps: '50', kg: '4' },
    ])
    expect(s.blocks[0].exercises.every((e) => typeof e.id === 'number')).toBe(true)
  })
  it('sesso sconosciuto: errore', () => {
    expect(() => sectionsChallenge('abc', 'x')).toThrow()
  })
  it('eChallenge', () => {
    expect(eChallenge({ sections: sectionsChallenge('abc', 'uomo') })).toBe(true)
    expect(eChallenge({ sections: { category: 'Hyrox' } })).toBe(false)
    expect(eChallenge(null)).toBe(false)
  })
})

describe('parità con il database', () => {
  it('le stazioni del seme SQL coincidono con STAZIONI_CHALLENGE', () => {
    const sql = readFileSync('supabase/schema/challenge_lunges_kg_2026-12-15.sql', 'utf8')
    const m = sql.match(/update public\.challenge set stazioni =[\s\S]*?'(\{[\s\S]*?\})'::jsonb/)
    expect(m).not.toBeNull()
    const seme = JSON.parse(m[1])
    for (const sesso of ['uomo', 'donna']) {
      const daSql = seme[sesso].map((e) => ({ nome: e.name, metri: e.meters, reps: e.reps, kg: e.kg }))
      const daApp = STAZIONI_CHALLENGE[sesso].map((s) => ({ nome: s.nome, metri: s.metri, reps: s.reps, kg: s.kg }))
      expect(daApp).toEqual(daSql)
    }
  })
})

describe('formato', () => {
  it('formatta senza arrotondare per eccesso', () => {
    expect(formatTempoChallenge(425_399)).toBe('7:05.39')
    expect(formatTempoChallenge(0)).toBe('0:00.00')
    expect(formatTempoChallenge(59_999)).toBe('0:59.99')
  })
  it('sopra l\'ora', () => expect(formatTempoChallenge(3_725_300)).toBe('1:02:05.30'))
  it('valori strani', () => {
    expect(formatTempoChallenge(-5)).toBe('0:00.00')
    expect(formatTempoChallenge(NaN)).toBe('0:00.00')
  })
  it('quanto fare in una stazione', () => {
    expect(STAZIONI_CHALLENGE.uomo.map(quantoStazione)).toEqual(['500 m', '50 · 20 kg', '500 m', '50 · 6 kg'])
    expect(STAZIONI_CHALLENGE.donna.map(quantoStazione)).toEqual(['500 m', '50 · 10 kg', '500 m', '50 · 4 kg'])
  })
  it('iniziali', () => {
    expect(iniziali('Mario', 'Rossi')).toBe('M. R.')
    expect(iniziali('mario', '')).toBe('M.')
    expect(iniziali('', '')).toBe('—')
    expect(iniziali(null, undefined)).toBe('—')
  })
})

describe('cronometro', () => {
  it('il tempo non dipende dai tick: telefono bloccato 4 minuti', () => {
    const c = cronoParti(cronoNuovo(), 1_000)
    expect(cronoTrascorso(c, 241_000)).toBe(240_000)
  })
  it('prima della partenza il trascorso è 0 e avanti/stop non fanno niente', () => {
    const c = cronoNuovo()
    expect(cronoTrascorso(c, 5000)).toBe(0)
    expect(cronoAvanti(c, 5000)).toBe(c)
    expect(cronoStop(c, 5000)).toBe(c)
  })
  it('un secondo parti non riparte', () => {
    const c = cronoParti(cronoNuovo(), 100)
    expect(cronoParti(c, 900)).toBe(c)
  })
  it('avanti chiude la stazione in corso con il suo parziale', () => {
    let c = cronoParti(cronoNuovo(), 1000)
    c = cronoAvanti(c, 1500)
    c = cronoAvanti(c, 2700)
    expect(c.parziali).toEqual([500, 1200])
    expect(c.stazione).toBe(2)
  })
  it('avanti sull\'ultima stazione è ignorato', () => {
    let c = cronoParti(cronoNuovo(), 0)
    c = cronoAvanti(cronoAvanti(cronoAvanti(c, 100), 200), 300)
    expect(cronoAvanti(c, 400)).toBe(c)
  })
  it('stop solo sull\'ultima stazione e solo una volta', () => {
    let c = cronoParti(cronoNuovo(), 0)
    expect(cronoStop(c, 10).fine).toBeNull()
    c = cronoAvanti(cronoAvanti(cronoAvanti(c, 100), 200), 300)
    c = cronoStop(c, 450)
    expect(c.fine).toBe(450)
    expect(c.parziali).toEqual([100, 100, 100, 150])
    expect(cronoStop(c, 999)).toBe(c)
  })
  it('a cronometro fermo il trascorso non cresce', () => {
    let c = cronoParti(cronoNuovo(), 0)
    c = cronoStop(cronoAvanti(cronoAvanti(cronoAvanti(c, 100), 200), 300), 450)
    expect(cronoTrascorso(c, 10_000)).toBe(450)
  })
  // L'orologio del telefono che torna indietro (ora legale, sincronizzazione
  // di rete): un parziale negativo farebbe rifiutare a challenge_salva tutto
  // il tempo («parziali non validi»), e il tentativo sarebbe perso.
  it('orologio che torna indietro: trascorso e parziali mai negativi', () => {
    let c = cronoParti(cronoNuovo(), 10_000)
    expect(cronoTrascorso(c, 4_000)).toBe(0)
    c = cronoAvanti(c, 60_000)
    c = cronoAvanti(c, 50_000)   // l'orologio è tornato indietro di 20 s
    expect(c.parziali).toEqual([50_000, 0])
    c = cronoAvanti(c, 100_000)
    c = cronoStop(c, 30_000)     // e di nuovo
    expect(c.parziali.every(p => p >= 0)).toBe(true)
    expect(cronoTrascorso(c, 30_000)).toBeGreaterThanOrEqual(0)
  })
  it('lo STOP a tutto schermo si arma dopo 3 secondi', () => {
    let c = cronoParti(cronoNuovo(), 0)
    expect(stopArmato(c, 99_999)).toBe(false) // non è l'ultima stazione
    c = cronoAvanti(cronoAvanti(cronoAvanti(c, 100), 200), 1000)
    expect(stopArmato(c, 1000 + 2999)).toBe(false)
    expect(stopArmato(c, 1000 + 3000)).toBe(true)
    expect(stopArmato(cronoStop(c, 5000), 9000)).toBe(false)
  })
  it('«Avanti» vale solo dopo 1,5 s dall\'inizio della stazione (doppio tocco = una stazione sola)', () => {
    expect(AVANTI_MIN_MS).toBe(1500)
    expect(avantiPermesso(cronoNuovo(), 99_999)).toBe(false) // non partito
    let c = cronoParti(cronoNuovo(), 1000)
    expect(avantiPermesso(c, 1000 + 1499)).toBe(false)
    expect(avantiPermesso(c, 1000 + 1500)).toBe(true)
    c = cronoAvanti(c, 61_000)
    expect(avantiPermesso(c, 61_200)).toBe(false) // il secondo tocco del doppio
    expect(avantiPermesso(c, 62_500)).toBe(true)
    c = cronoAvanti(cronoAvanti(c, 70_000), 80_000)
    expect(avantiPermesso(c, 999_999)).toBe(false) // ultima stazione: c'è lo STOP
  })
})

describe('leggiTempoScritto', () => {
  it('m:ss.d e m:ss', () => {
    expect(leggiTempoScritto('4:41.2')).toBe(281200)
    expect(leggiTempoScritto('4:41')).toBe(281000)
    expect(leggiTempoScritto(' 12:05.9 ')).toBe(725900)
    // Anche coi centesimi (dal 15/12/2026).
    expect(leggiTempoScritto('4:41.25')).toBe(281250)
    expect(leggiTempoScritto('4:41.05')).toBe(281050)
  })
  it('illeggibile o secondi >= 60 = null', () => {
    for (const t of ['', 'abc', '4', '4:6', '4:60', '4:41.256', '-1:10', '0:00', null, undefined]) {
      expect(leggiTempoScritto(t), String(t)).toBeNull()
    }
  })
})

describe('beepChallengeTV', () => {
  const pronto = (preparazione) => ({ fase: 'pronto', stazione: 0, ...(preparazione != null ? { preparazione } : {}) })
  it('gli ultimi tre secondi della preparazione: corto', () => {
    expect(beepChallengeTV(pronto(4), pronto(3))).toBe('corto')
    expect(beepChallengeTV(pronto(2), pronto(1))).toBe('corto')
  })
  it('prima degli ultimi tre, e su un salto o una ripetizione: niente', () => {
    expect(beepChallengeTV(pronto(6), pronto(5))).toBe(null)
    expect(beepChallengeTV(pronto(5), pronto(2))).toBe(null)
    expect(beepChallengeTV(pronto(3), pronto(3))).toBe(null)
    expect(beepChallengeTV(pronto(null), pronto(10))).toBe(null)
  })
  it('il via: lungo', () => {
    expect(beepChallengeTV(pronto(1), { fase: 'corsa', stazione: 0 })).toBe('lungo')
  })
  it('la fine: finale, una volta', () => {
    const corsa = { fase: 'corsa', stazione: 3 }
    expect(beepChallengeTV(corsa, { fase: 'fine' })).toBe('finale')
    expect(beepChallengeTV({ fase: 'fine' }, { fase: 'fine', posizione: 2 })).toBe(null)
  })
  it('in corsa, al cambio di stazione e senza stato di prima: niente', () => {
    expect(beepChallengeTV({ fase: 'corsa', stazione: 0 }, { fase: 'corsa', stazione: 1 })).toBe(null)
    expect(beepChallengeTV(null, { fase: 'fine' })).toBe(null)
    expect(beepChallengeTV({ fase: 'fine' }, null)).toBe(null)
  })
})

describe('beepChallengeTV con la classifica', () => {
  it('da fine a classifica e ritorno: niente finale', () => {
    expect(beepChallengeTV({ fase: 'fine' }, { fase: 'classifica' })).toBe(null)
    expect(beepChallengeTV({ fase: 'classifica' }, { fase: 'fine' })).toBe(null)
  })
  it('dalla corsa alla fine il finale resta', () => {
    expect(beepChallengeTV({ fase: 'corsa' }, { fase: 'fine' })).toBe('finale')
  })
})

describe('paginaClassifica', () => {
  const righe = Array.from({ length: 23 }, (_, i) => ({ posizione: i + 1, chiave: `k${i + 1}`, nome: `N${i + 1}`, tempo_ms: 1000 * (i + 1), ospite: false }))
  it('23 righe a 10 per pagina: 3 pagine, e quella della 15ª è la seconda', () => {
    const r = paginaClassifica(righe, 'k15')
    expect(r.pagine.map((p) => p.length)).toEqual([10, 10, 3])
    expect(r.paginaEvidenziata).toBe(1)
  })
  it('senza evidenzia o con una chiave che non c\'è: pagina 0', () => {
    expect(paginaClassifica(righe, null).paginaEvidenziata).toBe(0)
    expect(paginaClassifica(righe, 'zzz').paginaEvidenziata).toBe(0)
  })
  it('nessuna riga: nessuna pagina', () => {
    expect(paginaClassifica([], null)).toEqual({ pagine: [], paginaEvidenziata: 0 })
  })
})

describe('il fucsia della stazione più veloce del primo (15/12/2026)', () => {
  it('piuVelociDelPrimo: solo strettamente più veloce, e mai senza un parziale del primo', async () => {
    const { piuVelociDelPrimo } = await import('../challenge')
    expect(piuVelociDelPrimo([90_000, 100_000, 50_000], [100_000, 100_000, 0, 40_000])).toEqual([true, false, false])
    expect(piuVelociDelPrimo([90_000], null)).toEqual([false])
    expect(piuVelociDelPrimo([90_000, 80_000], [])).toEqual([false, false])
    expect(piuVelociDelPrimo(null, [1])).toEqual([])
  })

  it('coloriParziali: fucsia sul primo, poi verde o giallo contro il mio record', async () => {
    const { coloriParziali, COLORE_PIU_VELOCE: F, COLORE_MEGLIO: V, COLORE_PEGGIO: G } = await import('../challenge')
    const primo = [80_000, 80_000, 80_000, 80_000]
    const record = [100_000, 100_000, 100_000, 0]
    // batte il primo · batte il record · più lento del record · record senza quel parziale
    expect(coloriParziali([70_000, 90_000, 110_000, 90_000], primo, record)).toEqual([F, V, G, null])
    // uguale al record: non lo batte, giallo
    expect(coloriParziali([100_000], null, record)).toEqual([G])
    // nessun record (primo tentativo): solo il fucsia
    expect(coloriParziali([70_000, 90_000], primo, null)).toEqual([F, null])
    expect(coloriParziali(null, primo, record)).toEqual([])
    expect(V).toBe('#33D635')
    expect(G).toBe('#f1c517')
    expect(F).toBe('#C125C0')
  })

  it('lampoVeloce: la stazione appena chiusa per 5 secondi, se batte il primo', async () => {
    const { lampoVeloce, LAMPO_MS } = await import('../challenge')
    const primo = [100_000, 100_000, 100_000, 100_000]
    // Chiusa la prima a 90 s: a 92 s lampeggia, a 95 s no più.
    expect(lampoVeloce([90_000], primo, 92_000)).toBe(0)
    expect(lampoVeloce([90_000], primo, 90_000 + LAMPO_MS)).toBeNull()
    // La seconda più lenta: niente, anche se la prima era veloce.
    expect(lampoVeloce([90_000, 120_000], primo, 211_000)).toBeNull()
    expect(lampoVeloce([], primo, 1000)).toBeNull()
    expect(lampoVeloce([90_000], null, 91_000)).toBeNull()
  })
})


describe('tempoChallengeSulWorkout: il tempo vero sul workout dopo lo STOP', () => {
  const workout = () => ({ id: 'w1', sections: sectionsChallenge('ch-1', 'uomo') })

  it('scrive fatto_ms nel blocco della challenge, senza toccare il time cap né il workout di prima', () => {
    const prima = workout()
    const dopo = tempoChallengeSulWorkout(prima, 754600)
    expect(dopo.sections.blocks[0].fatto_ms).toBe(754600)
    expect(dopo.sections.blocks[0].params.timecap).toBe('30:00')
    expect(prima.sections.blocks[0].fatto_ms).toBeUndefined()
  })

  it('un workout che non è della challenge o un tempo non valido tornano com\'è', () => {
    const libero = { id: 'w2', sections: { category: 'Hyrox', blocks: [{ type: 'For Time', params: {} }] } }
    expect(tempoChallengeSulWorkout(libero, 1000)).toBe(libero)
    const w = workout()
    expect(tempoChallengeSulWorkout(w, 0)).toBe(w)
    expect(tempoChallengeSulWorkout(null, 1000)).toBe(null)
  })
})

describe('siglaClassifica (l\'avatar della classifica, 15/12/2026)', () => {
  it('due parole: le iniziali; una parola: le prime due lettere', async () => {
    const { siglaClassifica } = await import('../challenge')
    expect(siglaClassifica('Mario Rossi')).toBe('MR')
    expect(siglaClassifica('M. R.')).toBe('MR')
    expect(siglaClassifica('Mario R.')).toBe('MR')
    expect(siglaClassifica('SESPO')).toBe('SE')
    expect(siglaClassifica('Giulia (ospite)')).toBe('GO')
    expect(siglaClassifica('élodie dupont')).toBe('ÉD')
    expect(siglaClassifica('—')).toBe('?')
    expect(siglaClassifica('')).toBe('?')
    expect(siglaClassifica(null)).toBe('?')
  })
})

describe('cercaInClassifica (15/12/2026)', () => {
  const righe = [
    { posizione: 1, nome: 'Mario Rossi' }, { posizione: 2, nome: 'Nicolò Bianchi' },
    { posizione: 3, nome: 'SESPO' }, { posizione: 4, nome: 'M. R.' },
  ]
  it('maiuscole e accenti non contano, tutte le parole devono esserci, la posizione resta', async () => {
    const { cercaInClassifica } = await import('../challenge')
    expect(cercaInClassifica(righe, 'nicolo').map(r => r.posizione)).toEqual([2])
    expect(cercaInClassifica(righe, 'sespo').map(r => r.posizione)).toEqual([3])
    expect(cercaInClassifica(righe, 'mario  ro ').map(r => r.posizione)).toEqual([1])
    expect(cercaInClassifica(righe, 'mario bi')).toEqual([])
    expect(cercaInClassifica(righe, '   ')).toBe(righe)
  })
})
