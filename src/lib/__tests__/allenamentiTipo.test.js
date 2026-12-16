import { describe, it, expect } from 'vitest'
import {
  TIPO_ALLENAMENTO, MAX_PEZZI, eAllenamentoTipo, pezziValidi, contenutoDaWorkout,
  pezziDaAllenamentoTipo, nomePropostoTipo, anteprimaTipo, unisciPezzi, sedutaDaAllenamentoTipo,
} from '../allenamentiTipo'
import { modelloValido, anteprimaModello, MAX_NOME } from '../modelliBlocco'

// La modelloValido del 16/12/2026, copiata alla lettera: le app già sugli Store
// la usano e devono scartare la forma nuova senza errori.
const CATEGORIE_VECCHIE = ['Hyrox', 'Running', 'Gym']
const modelloValidoVecchio = (modello) => {
  const c = modello?.contenuto
  if (!modello || !CATEGORIE_VECCHIE.includes(modello.categoria)) return false
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false
  if (modello.categoria === 'Gym') return Array.isArray(c.esercizi)
  return typeof c.type === 'string' && c.type !== ''
}

const idDi = (o, acc = []) => {
  if (Array.isArray(o)) o.forEach(x => idDi(x, acc))
  else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) { if (k === 'id') acc.push(v); else idDi(v, acc) }
  }
  return acc
}

const progressivo = () => [
  { id: 0.1, type: 'run', duration: '8 km', pace: 'Libero' },
  { id: 0.2, type: 'run', duration: '2 km', pace: 'Z3 - Z4' },
]
const modelloCorsa = () => ({ categoria: 'Running', contenuto: contenutoDaWorkout('Running', progressivo()) })
const gym = () => [
  { id: 0.3, fase: 'riscaldamento', serie: '2', esercizi: [{ id: 0.4, name: 'Plank', reps: '30' }] },
  { id: 0.5, fase: 'principale', serie: '3', esercizi: [{ id: 0.6, name: 'Squat', reps: '8', dettaglio: [{ id: 0.7, reps: '8' }] }] },
]
const hyrox = (n) => Array.from({ length: n }, (_, i) => ({
  id: i + 0.5, type: 'EMOM', params: { interval: '1:00', rounds: '10' },
  exercises: [{ id: i + 0.9, name: 'Wall Balls', reps: '12' }],
}))

describe('contenutoDaWorkout', () => {
  it('nessun id a nessun livello, tipo allenamento, due pezzi', () => {
    const c = contenutoDaWorkout('Running', progressivo())
    expect(JSON.stringify(c)).not.toContain('"id"')
    expect(c.tipo).toBe(TIPO_ALLENAMENTO)
    expect(c.pezzi).toHaveLength(2)
  })
  it('Gym conserva la fase', () => {
    const c = contenutoDaWorkout('Gym', gym())
    expect(c.pezzi[0].fase).toBe('riscaldamento')
    expect(idDi(c)).toEqual([])
  })
  it('senza pezzi dà null', () => {
    expect(contenutoDaWorkout('Running', [])).toBeNull()
  })
  it('non cambia l\'originale', () => {
    const p = progressivo()
    contenutoDaWorkout('Running', p)
    expect(p[0].id).toBe(0.1)
  })
})

describe('pezziDaAllenamentoTipo', () => {
  it('id nuovi ovunque e nessun riferimento in comune', () => {
    const m = { categoria: 'Gym', contenuto: contenutoDaWorkout('Gym', gym()) }
    const a = pezziDaAllenamentoTipo(m)
    const b = pezziDaAllenamentoTipo(m)
    const ida = idDi(a), idb = idDi(b)
    expect(ida.length).toBeGreaterThan(0)
    expect(ida.some(x => idb.includes(x))).toBe(false)
    expect(a[0].fase).toBe('riscaldamento')
    a[1].esercizi[0].name = 'Altro'
    expect(b[1].esercizi[0].name).toBe('Squat')
    expect(m.contenuto.pezzi[1].esercizi[0].name).toBe('Squat')
  })
  it('modificare un pezzo di corsa non tocca l\'altro inserimento né il modello', () => {
    const m = modelloCorsa()
    const a = pezziDaAllenamentoTipo(m)
    const b = pezziDaAllenamentoTipo(m)
    a[0].duration = '1 km'
    expect(b[0].duration).toBe('8 km')
    expect(m.contenuto.pezzi[0].duration).toBe('8 km')
  })
  it('un gruppo Gym senza fase va in principale', () => {
    const m = { categoria: 'Gym', contenuto: { tipo: 'allenamento', pezzi: [{ serie: '3', esercizi: [] }] } }
    expect(pezziDaAllenamentoTipo(m)[0].fase).toBe('principale')
  })
})

describe('modelloValido', () => {
  it('vero per il progressivo', () => {
    expect(modelloValido(modelloCorsa())).toBe(true)
    expect(eAllenamentoTipo(modelloCorsa())).toBe(true)
  })
  it('falso con 0 pezzi, 41 pezzi, pezzo senza type, categoria Custom', () => {
    const k = (categoria, pezzi) => ({ categoria, contenuto: { tipo: 'allenamento', pezzi } })
    expect(modelloValido(k('Running', []))).toBe(false)
    expect(modelloValido(k('Hyrox', hyrox(MAX_PEZZI + 1)))).toBe(false)
    expect(modelloValido(k('Hyrox', hyrox(MAX_PEZZI)))).toBe(true)
    expect(modelloValido(k('Running', [{ duration: '5 km' }]))).toBe(false)
    expect(modelloValido(k('Custom', progressivo()))).toBe(false)
  })
  it('il Blocco di sempre resta valido', () => {
    expect(modelloValido({ categoria: 'Running', contenuto: { type: 'run' } })).toBe(true)
    expect(modelloValido({ categoria: 'Gym', contenuto: { esercizi: [] } })).toBe(true)
  })
  it('le app vecchie scartano la forma nuova', () => {
    expect(modelloValidoVecchio(modelloCorsa())).toBe(false)
    expect(modelloValidoVecchio({ categoria: 'Gym', contenuto: contenutoDaWorkout('Gym', gym()) })).toBe(false)
    expect(modelloValidoVecchio({ categoria: 'Hyrox', contenuto: contenutoDaWorkout('Hyrox', hyrox(2)) })).toBe(false)
  })
})

describe('pezziValidi', () => {
  it('rifiuta non array e pezzi non oggetto', () => {
    expect(pezziValidi('Running', null)).toBe(false)
    expect(pezziValidi('Running', [null])).toBe(false)
    expect(pezziValidi('Gym', [{ type: 'x' }])).toBe(false)
  })
})

describe('nomePropostoTipo e anteprima', () => {
  it('corsa: testi delle fasi uniti', () => {
    const n = nomePropostoTipo('Running', progressivo())
    expect(n).toContain('8 km')
    expect(n).toContain('2 km')
    expect(n.length).toBeLessThanOrEqual(MAX_NOME)
  })
  it('Hyrox con 40 pezzi resta entro 80', () => {
    const n = nomePropostoTipo('Hyrox', hyrox(40))
    expect(n.length).toBeLessThanOrEqual(MAX_NOME)
    expect(n.length).toBeGreaterThan(0)
  })
  it('Gym usa i gruppi principali, se no tutti', () => {
    expect(nomePropostoTipo('Gym', gym())).toBe('Squat')
    expect(nomePropostoTipo('Gym', [gym()[0]])).toBe('Plank')
  })
  it('anteprime', () => {
    expect(anteprimaTipo(modelloCorsa())).toBe('2 fasi')
    expect(anteprimaModello(modelloCorsa())).toBe('2 fasi')
    expect(anteprimaTipo({ categoria: 'Gym', contenuto: contenutoDaWorkout('Gym', gym()) })).toBe('2 esercizi')
    const h = anteprimaTipo({ categoria: 'Hyrox', contenuto: contenutoDaWorkout('Hyrox', hyrox(2)) })
    expect(h).toMatch(/^2 blocchi/)
  })
})

describe('unisciPezzi', () => {
  it('coda e sostituisci', () => {
    expect(unisciPezzi(['a'], ['b'], 'coda')).toEqual(['a', 'b'])
    expect(unisciPezzi(['a'], ['b'], 'sostituisci')).toEqual(['b'])
  })
})

describe('sedutaDaAllenamentoTipo', () => {
  it('una seduta dello scheletro: nome del modello, i pezzi al loro posto, id nuovi', () => {
    const m = { ...modelloCorsa(), nome: 'Progressivo' }
    const s = sedutaDaAllenamentoTipo(m)
    expect(s).toMatchObject({ nome: 'Progressivo', coachNotes: '', sections: { category: 'Running', intensity: '5' } })
    expect(s.sections.steps).toHaveLength(m.contenuto.pezzi.length)
    expect(idDi(s.sections.steps).length).toBeGreaterThan(0)
    expect(s.sections.blocks).toBeUndefined()
  })
  it('Gym nei gruppi, Hyrox nei blocchi; senza nome = nome vuoto', () => {
    expect(sedutaDaAllenamentoTipo({ categoria: 'Gym', contenuto: contenutoDaWorkout('Gym', gym()) }).sections.gym).toHaveLength(2)
    const h = sedutaDaAllenamentoTipo({ categoria: 'Hyrox', contenuto: contenutoDaWorkout('Hyrox', hyrox(2)) })
    expect(h.sections.blocks).toHaveLength(2)
    expect(h.nome).toBe('')
  })
  it('una categoria che le sedute non conoscono, o un Blocco di un pezzo solo: null', () => {
    expect(sedutaDaAllenamentoTipo({ categoria: 'Custom', contenuto: contenutoDaWorkout('Custom', gym()) })).toBeNull()
    expect(sedutaDaAllenamentoTipo({ categoria: 'Hyrox', contenuto: { type: 'EMOM', exercises: [] } })).toBeNull()
    expect(sedutaDaAllenamentoTipo(null)).toBeNull()
  })
})
