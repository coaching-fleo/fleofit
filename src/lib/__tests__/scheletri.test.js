import { describe, it, expect } from 'vitest'
import { semi } from '../../demoSemi'

// Scheletri (16/12/2026): la demo parte con due scheletri di sette giorni e l'interruttore acceso.

describe('demo degli scheletri', () => {
  it('la demo ha due scheletri di sette giorni', () => {
    const s = semi().scheletri
    expect(s).toHaveLength(2)
    for (const x of s) expect(x.giorni).toHaveLength(7)
  })

  it('«Corsa 6 giorni» ha sette sedute, una domenica lunga e un giorno con due', () => {
    const c = semi().scheletri.find(x => x.nome === 'Corsa 6 giorni')
    const n = c.giorni.map(g => g.sedute.length)
    expect(n.reduce((a, b) => a + b, 0)).toBe(7)
    expect(n.filter(k => k > 0)).toHaveLength(6)
    expect(n.some(k => k === 2)).toBe(true)
    expect(n[6]).toBeGreaterThan(0)
    expect(c.giorni.flatMap(g => g.sedute).every(s => s.sections.category === 'Running')).toBe(true)
  })

  it('«Ibrido 5 giorni» mescola Running, Hyrox e Gym', () => {
    const c = semi().scheletri.find(x => x.nome === 'Ibrido 5 giorni')
    const cat = new Set(c.giorni.flatMap(g => g.sedute).map(s => s.sections.category))
    expect([...cat].sort()).toEqual(['Gym', 'Hyrox', 'Running'])
    expect(c.giorni.filter(g => g.sedute.length).length).toBe(5)
  })

  it('nella demo l\'interruttore scheletri è acceso', () => {
    const r = semi().funzioni_app.find(f => f.nome === 'scheletri')
    expect(r?.stato).toBe('tutti')
  })
})

// ---- Formato (Task 2) ----
import sorgente from '../../pages/CreateWorkout.jsx?raw'
import {
  MAX_NOME_SCHELETRO, MAX_SEDUTE_GIORNO, MAX_SEDUTE_SETTIMANA, CATEGORIE_SCHELETRO,
  giorniVuoti, sedutaVuota, erroreScheletro, disciplineDi, riassunto,
  senzaId, conIdNuovi, vociDaGiorni, giorniDaVoci,
} from '../scheletri'

const S = (categoria, nome = 'x') => ({ ...sedutaVuota(categoria), nome })
const conSedute = (...perGiorno) => {
  const g = giorniVuoti()
  perGiorno.forEach((s, i) => { g[i] = { sedute: s } })
  return g
}

describe('formato scheletro', () => {
  it('costanti e giorni vuoti', () => {
    expect([MAX_NOME_SCHELETRO, MAX_SEDUTE_GIORNO, MAX_SEDUTE_SETTIMANA]).toEqual([60, 3, 15])
    const g = giorniVuoti()
    expect(g).toHaveLength(7)
    expect(g.every(x => Array.isArray(x.sedute) && x.sedute.length === 0)).toBe(true)
    expect(giorniVuoti()[0]).not.toBe(g[0])
  })

  it('sedutaVuota ha sections minime per categoria', () => {
    expect(sedutaVuota('Hyrox').sections).toMatchObject({ category: 'Hyrox', blocks: [] })
    expect(sedutaVuota('Running').sections).toMatchObject({ category: 'Running', steps: [] })
    expect(sedutaVuota('Gym').sections).toMatchObject({ category: 'Gym', gym: [] })
    expect(sedutaVuota('Custom').sections.category).toBe('Custom')
    expect(sedutaVuota('Custom')).toMatchObject({ nome: '', coachNotes: '' })
  })

  it('erroreScheletro: i cinque testi esatti e null se valido', () => {
    const ok = conSedute([S('Gym')])
    expect(erroreScheletro({ nome: '  ', giorni: ok })).toBe('Dai un nome alla settimana.')
    expect(erroreScheletro({ nome: 'x'.repeat(61), giorni: ok })).toBe('Il nome può avere al massimo 60 caratteri.')
    expect(erroreScheletro({ nome: 'A', giorni: conSedute([S('Gym'), S('Gym'), S('Gym'), S('Gym')]) })).toBe('Al massimo 3 sedute in un giorno.')
    const tre = () => [S('Gym'), S('Gym'), S('Gym')]
    expect(erroreScheletro({ nome: 'A', giorni: conSedute(tre(), tre(), tre(), tre(), tre(), [S('Gym')]) })).toBe('Al massimo 15 sedute in una settimana.')
    expect(erroreScheletro({ nome: 'A', giorni: giorniVuoti() })).toBe('Aggiungi almeno una seduta.')
    expect(erroreScheletro({ nome: 'x'.repeat(60), giorni: ok })).toBe(null)
  })

  it('disciplineDi e riassunto', () => {
    const g = conSedute([S('Gym'), S('Hyrox')], [S('Running')], [S('Gym')])
    expect(disciplineDi(g)).toEqual(['Hyrox', 'Running', 'Gym'])
    expect(riassunto(g)).toBe('3 giorni · 4 sedute')
    expect(riassunto(conSedute([S('Gym')]))).toBe('1 giorno · 1 seduta')
  })

  it('senzaId toglie ogni id, conIdNuovi li rimette', () => {
    const sec = { category: 'Hyrox', blocks: [{ id: 1, exercises: [{ id: 2, name: 'a' }] }] }
    const pulita = senzaId(sec)
    expect(JSON.stringify(pulita)).not.toContain('"id"')
    const nuova = conIdNuovi(pulita)
    expect(nuova.blocks[0].id).toBeTypeOf('number')
    expect(nuova.blocks[0].exercises[0].id).toBeTypeOf('number')
  })

  it('voci e giorni: andata e ritorno identica', () => {
    const g = conSedute([S('Gym', 'a'), S('Hyrox', 'b')], [], [S('Running', 'c')])
    const voci = vociDaGiorni(g)
    expect(voci.map(v => v.data)).toEqual(['g0-0', 'g0-1', 'g2-0'])
    expect(giorniDaVoci(voci)).toEqual(g)
  })

  it('ogni categoria del builder è in CATEGORIE_SCHELETRO', () => {
    const blocco = sorgente.match(/const CATEGORIE = \[([\s\S]*?)\n\]/)[1]
    const categorie = [...blocco.matchAll(/id:\s*'([^']+)'/g)].map(m => m[1])
    for (const c of categorie.filter(c => c !== 'Event')) {
      expect(CATEGORIE_SCHELETRO, 'una categoria nuova entra negli scheletri').toContain(c)
    }
  })
})

// ---- Il deposito della bozza in modifica (Task 6) ----
import { DEPOSITO_SCHELETRO, giornoDiVoce, GIORNI_SCHELETRO } from '../scheletri'

describe('DEPOSITO_SCHELETRO', () => {
  it('legge, salva e cancella sotto pushfit_scheletro_in_modifica_<id>', () => {
    globalThis.localStorage.clear()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toBeNull()
    const bozza = { id: null, nome: 'Corsa', creata: '2026-12-16T10:00:00.000Z', voci: [], passo: 3 }
    DEPOSITO_SCHELETRO.salva('nuovo', bozza)
    expect(JSON.parse(globalThis.localStorage.getItem('pushfit_scheletro_in_modifica_nuovo'))).toEqual(bozza)
    DEPOSITO_SCHELETRO.salva('sk1', { ...bozza, id: 'sk1' })
    expect(DEPOSITO_SCHELETRO.leggi('sk1').id).toBe('sk1')
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toEqual(bozza)
    DEPOSITO_SCHELETRO.cancella('nuovo')
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toBeNull()
    expect(DEPOSITO_SCHELETRO.leggi('sk1')).not.toBeNull()
  })

  it('il giorno di una voce dello scheletro, dal suo «g<giorno>-<n>»', () => {
    expect(giornoDiVoce('g0-1')).toBe(0)
    expect(giornoDiVoce('g6-0')).toBe(6)
    expect(giornoDiVoce('2026-12-28')).toBeNull()
    expect(giornoDiVoce(undefined)).toBeNull()
    expect(GIORNI_SCHELETRO[giornoDiVoce('g0-1')]).toBe('Lunedì')
    expect(GIORNI_SCHELETRO).toHaveLength(7)
  })
})

// ---- La settimana in modifica (Task 7) ----
import {
  sedutaDaCompletare, sostanzaSeduta, puoiAggiungere, conSedutaAggiunta, senzaSeduta, conSettimanaCopiata,
} from '../scheletri'

describe('la settimana dello scheletro in modifica', () => {
  it('una seduta appena aggiunta è da completare, per ogni categoria', () => {
    for (const c of CATEGORIE_SCHELETRO) expect(sedutaDaCompletare(sedutaVuota(c))).toBe(true)
    expect(sedutaDaCompletare({ nome: '', sections: { category: 'Hyrox', blocks: [{ type: 'EMOM' }] }, coachNotes: '' })).toBe(false)
    expect(sedutaDaCompletare({ nome: '', sections: { category: 'Running', steps: [{ type: 'run' }] }, coachNotes: '' })).toBe(false)
    expect(sedutaDaCompletare({ nome: '', sections: { category: 'Gym', gym: [{ esercizi: [] }] }, coachNotes: '' })).toBe(false)
    expect(sedutaDaCompletare({ nome: '', sections: { category: 'Custom' }, coachNotes: '  ' })).toBe(true)
    expect(sedutaDaCompletare({ nome: '', sections: { category: 'Custom' }, coachNotes: '10 km facili' })).toBe(false)
  })

  it('la riga di sostanza: la parte centrale della corsa, il testo del Custom, niente se vuota', () => {
    const corsa = { nome: 'Ripetute', coachNotes: '', sections: { category: 'Running', steps: [
      { type: 'warmup', duration: '15 min', pace: 'Z2' },
      { type: 'repeat', rounds: '8', runDuration: '400m', recDuration: '1 min' },
      { type: 'cooldown', duration: '10 min', pace: 'Z1' },
    ] } }
    expect(sostanzaSeduta(corsa)).toBe('Ripetute 8 × 400m · rec 1 min')
    expect(sostanzaSeduta({ nome: '', sections: { category: 'Custom' }, coachNotes: 'Bici facile\n60 minuti' })).toBe('Bici facile')
    expect(sostanzaSeduta({ nome: '', sections: { category: 'Gym', gym: [
      { fase: 'riscaldamento', serie: '2', esercizi: [{ name: 'Corda', reps: '50' }] },
      { fase: 'principale', serie: '4', esercizi: [{ name: 'Squat con bilanciere', reps: '8' }] },
    ] }, coachNotes: '' })).toBe('Squat con bilanciere 4 × 8')
    expect(sostanzaSeduta({ nome: '', sections: { category: 'Hyrox', blocks: [
      { type: 'WarmUp', params: { duration: '8:00' }, exercises: [] },
      { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [{ name: 'Wall Balls' }] },
    ] }, coachNotes: '' })).toMatch(/^EMOM/)
    for (const c of CATEGORIE_SCHELETRO) expect(sostanzaSeduta(sedutaVuota(c))).toBe('')
  })

  it('si aggiunge fino a 3 sedute in un giorno e 15 in settimana', () => {
    const voci = (perGiorno) => vociDaGiorni(conSedute(...perGiorno.map(n => Array.from({ length: n }, () => S('Running')))))
    expect(puoiAggiungere(voci([2]), 0)).toBe(true)
    expect(puoiAggiungere(voci([3]), 0)).toBe(false)
    expect(puoiAggiungere(voci([3]), 1)).toBe(true)
    expect(puoiAggiungere(voci([3, 3, 3, 3, 3]), 5)).toBe(false)
    expect(puoiAggiungere(voci([3, 3, 3, 3, 2]), 5)).toBe(true)
  })

  it('aggiungere mette la voce IN CODA (nessuna voce cambia posto) e dice il suo indice', () => {
    const bozza = { id: 'sk1', nome: 'X', creata: 'c1', voci: vociDaGiorni(conSedute([S('Running', 'a')], [S('Gym', 'b')])) }
    const { bozza: nuova, indice } = conSedutaAggiunta(bozza, 0, sedutaVuota('Hyrox'))
    expect(indice).toBe(2)
    expect(nuova.voci.slice(0, 2)).toEqual(bozza.voci)
    expect(nuova.voci[2]).toMatchObject({ data: 'g0-1', sections: { category: 'Hyrox', blocks: [] } })
    expect(nuova.creata).toBe('c1')
    expect(bozza.voci).toHaveLength(2)
    expect(giorniDaVoci(nuova.voci)[0].sedute.map(s => s.nome)).toEqual(['a', ''])
  })

  it('togliere rifà le voci in ordine e cambia `creata` (un builder aperto se ne accorge)', () => {
    const bozza = { id: 'sk1', nome: 'X', creata: 'c1', passo: 3,
      voci: vociDaGiorni(conSedute([S('Running', 'a'), S('Running', 'b')], [S('Gym', 'c')])) }
    const nuova = senzaSeduta(bozza, 0, 'c2')
    expect(nuova.voci.map(v => [v.data, v.nome])).toEqual([['g0-0', 'b'], ['g1-0', 'c']])
    expect(nuova.creata).toBe('c2')
    expect(nuova.passo).toBe(3)
    expect(bozza.voci).toHaveLength(3)
  })

  // «Da una settimana salvata» (18/12/2026).
  it('copiare una settimana mette le sue sedute ai loro giorni, al posto di quelle di prima', () => {
    const bozza = { id: 'nuovo', nome: 'Mia', creata: 'c1', passo: 3, discipline: ['Gym'], giorniScelti: [0, 1],
      voci: vociDaGiorni(conSedute([S('Gym', 'vecchia')])) }
    const altra = conSedute([], [S('Running', 'a'), S('Running', 'b')], [], [S('Gym', 'c')])
    const nuova = conSettimanaCopiata(bozza, altra, 'c2')
    expect(nuova.voci.map(v => [v.data, v.nome])).toEqual([['g1-0', 'a'], ['g1-1', 'b'], ['g3-0', 'c']])
    expect(nuova.giorniScelti).toEqual([1, 3])
    expect(nuova).toMatchObject({ nome: 'Mia', discipline: ['Gym'], passo: 3, creata: 'c2' })
  })

  it('in modifica (niente giorni scelti) i giorni scelti non compaiono', () => {
    const nuova = conSettimanaCopiata({ id: 'sk1', nome: 'X', voci: [] }, conSedute([S('Hyrox', 'h')]), 'c2')
    expect(nuova.voci).toHaveLength(1)
    expect(nuova).not.toHaveProperty('giorniScelti')
  })
})
