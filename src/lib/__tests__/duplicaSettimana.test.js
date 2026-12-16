import { describe, it, expect } from 'vitest'
import { vociSettimana, copiaVoci, giaOccupati } from '../duplicaSettimana'
import { generaTitolo } from '../workoutTitle'
import { addDays, format } from 'date-fns'

const lunedi = new Date(2026, 10, 23) // lun 23/11/2026
const oggi = new Date(2026, 11, 2)

const riga = (id, data, titolo, sections, extra = {}) => ({
  id, completed_date: data, status: 'pending', notes: '',
  workouts: { id: `w-${id}`, title: titolo, sections, coach_notes: '' }, ...extra,
})

const sara = () => [
  riga('a1', '2026-11-23', 'Lungo · CL 90′ @6', { category: 'Running', steps: [{ id: 0.1, type: 'run', duration: '90 min' }] },
    { status: 'completed', notes: '[RPE: 7/10]\n' }),
  riga('a2', '2026-11-25', 'Ripetute · RIP 54′ @8', { category: 'Running', steps: [{ id: 0.2, type: 'repeat', rounds: '8', parti: [{ id: 0.3, tipo: 'run' }] }] },
    { status: 'completed', notes: '[RPE: 9/10]\n[GRADIMENTO: no]\nGambe pesanti' }),
  riga('a3', '2026-11-29', 'Fartlek', { category: 'Running', steps: [] }),
  riga('ev', '2026-11-28', 'Gara', { category: 'Event', isEvent: true }),
  riga('fuori', '2026-11-30', 'Fuori settimana', { category: 'Running', steps: [] }),
]

describe('vociSettimana', () => {
  it('legge le tre sedute di Sara, senza l\'evento, in ordine di data', () => {
    const v = vociSettimana(sara(), lunedi, oggi)
    expect(v.map(x => x.giorno)).toEqual([0, 2, 6])
    expect(v.map(x => x.data)).toEqual(['2026-11-23', '2026-11-25', '2026-11-29'])
    expect(v[0].workoutId).toBe('w-a1')
    expect(v[0].esecuzione).toEqual({ stato: 'fatto', rpe: 7, gradimento: null, note: '' })
  })
  it('RPE, gradimento e nota senza marcatori; rpe null dove manca; saltato se passata e non fatta', () => {
    const v = vociSettimana(sara(), lunedi, oggi)
    expect(v[1].esecuzione).toEqual({ stato: 'fatto', rpe: 9, gradimento: 'no', note: 'Gambe pesanti' })
    expect(v[2].esecuzione).toEqual({ stato: 'saltato', rpe: null, gradimento: null, note: '' })
  })
  it('una seduta futura non fatta è da fare', () => {
    const v = vociSettimana(sara(), lunedi, new Date(2026, 10, 24))
    expect(v[2].esecuzione.stato).toBe('da fare')
  })
  it('settimana vuota → []', () => {
    expect(vociSettimana([], lunedi, oggi)).toEqual([])
    expect(vociSettimana(null, lunedi, oggi)).toEqual([])
  })
})

describe('copiaVoci', () => {
  const voci = () => vociSettimana(sara(), lunedi, oggi)
  it('sposta di 7 giorni, anche a cavallo di mese', () => {
    const b = copiaVoci(voci())
    expect(b.map(x => x.data)).toEqual(['2026-11-30', '2026-12-02', '2026-12-06'])
    expect(b.map(x => x.giorno)).toEqual([0, 2, 6])
  })
  it('sposta di più settimane quando il coach ne sceglie una più avanti', () => {
    const b = copiaVoci(voci(), 3)
    expect(b.map(x => x.data)).toEqual(['2026-12-14', '2026-12-16', '2026-12-20'])
    expect(b.map(x => x.giorno)).toEqual([0, 2, 6])
  })
  it('la copia non porta il segno dello scheletro', () => {
    const r = sara()
    r[0].workouts.sections = { ...r[0].workouts.sections, scheletro: { invio: 'i1', giorno: '2026-11-23', seduta: 0, gruppo: 'g' } }
    const b = copiaVoci(vociSettimana(r, lunedi, oggi))
    expect('scheletro' in b[0].sections).toBe(false)
    expect(b[0].sections.category).toBe('Running')
  })
  it('toglie il codice dal titolo', () => {
    expect(copiaVoci(voci()).map(x => x.nome)).toEqual(['Lungo', 'Ripetute', 'Fartlek'])
  })
  it('id nuovi a ogni livello e originale intatto', () => {
    const v = voci()
    const prima = JSON.stringify(v)
    const b = copiaVoci(v)
    expect(JSON.stringify(v)).toBe(prima)
    const step = b[1].sections.steps[0]
    expect(step.id).not.toBe(0.2)
    expect(step.parti[0].id).not.toBe(0.3)
    expect(step.rounds).toBe('8')
  })
  it('id nuovi anche a blocchi, esercizi e gruppi gym', () => {
    const v = [{ giorno: 0, data: '2026-11-23', workoutId: 'x', titolo: 'T', coachNotes: 'n', esecuzione: {},
      sections: { category: 'Hyrox', blocks: [{ id: 1, exercises: [{ id: 2 }] }], gym: [{ id: 3, esercizi: [{ id: 4 }] }] } }]
    const [b] = copiaVoci(v)
    expect(b.sections.blocks[0].id).not.toBe(1)
    expect(b.sections.blocks[0].exercises[0].id).not.toBe(2)
    expect(b.sections.gym[0].id).not.toBe(3)
    expect(b.sections.gym[0].esercizi[0].id).not.toBe(4)
  })
  it('un titolo automatico non porta la data vecchia: il nome resta vuoto e l\'assegnazione lo rigenera', () => {
    const v = [
      { giorno: 0, data: '2026-11-23', titolo: 'Allenamento libero · lun 23 nov', coachNotes: '', sections: { category: 'Custom' }, esecuzione: {} },
      { giorno: 1, data: '2026-11-24', titolo: 'Allenamento libero · mar 24 nov (2)', coachNotes: '', sections: { category: 'Custom' }, esecuzione: {} },
      { giorno: 2, data: '2026-11-25', titolo: 'Allenamento libero di gambe', coachNotes: '', sections: { category: 'Custom' }, esecuzione: {} },
      { giorno: 3, data: '2026-11-26', titolo: 'Allenamento libero', coachNotes: '', sections: { category: 'Custom' }, esecuzione: {} },
    ]
    expect(copiaVoci(v).map(x => x.nome)).toEqual(['', '', 'Allenamento libero di gambe', ''])
  })
  it('riconosce ogni titolo di generaTitolo, anche col codice in coda, e non un nome scritto col punto', () => {
    const titoli = []
    for (let i = 0; i < 31; i++) titoli.push(generaTitolo(format(addDays(new Date(2026, 0, 1), i * 12), 'yyyy-MM-dd')))
    titoli.push(`${generaTitolo('2026-11-23', [generaTitolo('2026-11-23')])} · @6`)
    titoli.push('Allenamento libero · gambe e core')
    const v = titoli.map((titolo, i) => ({ giorno: 0, data: '2026-11-23', titolo, coachNotes: '', sections: { category: 'Custom' }, esecuzione: {}, i }))
    const nomi = copiaVoci(v).map(x => x.nome)
    expect(nomi.slice(0, -1).every(n => n === '')).toBe(true)
    expect(nomi.at(-1)).toBe('Allenamento libero · gambe e core')
  })
  it('coachNotes solo per Custom', () => {
    const v = [
      { giorno: 0, data: '2026-11-23', titolo: 'A', coachNotes: 'testo', sections: { category: 'Custom' }, esecuzione: {} },
      { giorno: 1, data: '2026-11-24', titolo: 'B', coachNotes: 'testo', sections: { category: 'Running', steps: [] }, esecuzione: {} },
    ]
    const b = copiaVoci(v)
    expect(b[0].coachNotes).toBe('testo')
    expect(b[1].coachNotes).toBe('')
  })
})

describe('i workout liberi dell\'atleta non si copiano (revisione finale)', () => {
  // Un allenamento libero segnato dall'atleta (o dal coach per lui): il
  // contenuto sta in athlete_workouts.notes, coach_notes è vuoto.
  const conLibero = () => [
    ...sara(),
    riga('lib', '2026-11-24', 'Allenamento libero · mar 24 nov', { category: 'Custom', isAutonomous: true },
      { status: 'completed', notes: '[RPE: 6/10]\nCorsetta di 40 minuti' }),
    riga('cust', '2026-11-26', 'Mobilità', { category: 'Custom', isAutonomous: true }),
  ].map(r => (r.id === 'cust' ? { ...r, workouts: { ...r.workouts, coach_notes: '20 minuti di mobilità' } } : r))

  it('vociSettimana li tiene, per «Com\'è andata», e dice che non si copiano', () => {
    const v = vociSettimana(conLibero(), lunedi, oggi)
    expect(v.map(x => x.data)).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-29'])
    const libero = v.find(x => x.workoutId === 'w-lib')
    expect(libero.esecuzione).toMatchObject({ stato: 'fatto', rpe: 6, note: 'Corsetta di 40 minuti' })
    expect(libero.siCopia).toBe(false)
    expect(v.filter(x => x.workoutId !== 'w-lib').every(x => x.siCopia)).toBe(true)
  })
  it('copiaVoci li lascia fuori; il Custom del coach (con la descrizione) si copia', () => {
    const b = copiaVoci(vociSettimana(conLibero(), lunedi, oggi))
    expect(b.map(x => x.nome)).toEqual(['Lungo', 'Ripetute', 'Mobilità', 'Fartlek'])
    expect(b[2].coachNotes).toBe('20 minuti di mobilità')
  })
  it('anche una descrizione fatta di soli spazi vale vuota', () => {
    const v = [{ giorno: 0, data: '2026-11-23', titolo: 'X', coachNotes: '  \n', sections: { category: 'Custom', isAutonomous: true }, esecuzione: {} }]
    expect(copiaVoci(v)).toEqual([])
  })
})

describe('giaOccupati', () => {
  it('conta i workout già nella settimana d\'arrivo, per giorno, senza eventi', () => {
    const arrivo = new Date(2026, 10, 30)
    const righe = [
      riga('1', '2026-11-30', 'A', { category: 'Running' }),
      riga('2', '2026-11-30', 'B', { category: 'Gym' }),
      riga('3', '2026-12-02', 'C', { category: 'Running' }),
      riga('4', '2026-12-03', 'Gara', { category: 'Event', isEvent: true }),
      riga('5', '2026-12-07', 'Fuori', { category: 'Running' }),
    ]
    expect(giaOccupati(righe, arrivo)).toEqual({ 0: 2, 2: 1 })
  })
})
