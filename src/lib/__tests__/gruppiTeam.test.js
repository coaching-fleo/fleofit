import { describe, it, expect, vi, beforeEach } from 'vitest'

// Gruppi e Team (22/12/2026): due elenchi separati, e l'assegnazione a tutti in un
// colpo. Gli errori che non si vedono: un «Assegnato a 3» quando uno ce l'aveva
// già, una notifica partita prima di «Annulla», i gruppi che spariscono perché non
// si sono letti i team.

const ctrl = await vi.hoisted(async () => ({ tabelle: {}, guasti: [], codice: undefined }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ctrl.tabelle, { erroreSu: () => ctrl.guasti, codiceErrore: () => ctrl.codice })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const { alterna, assegnaInsieme, contaGruppo, fraseEsito, gruppiPerAssegnare, leggiGruppi, leggiTeam, teamDaScegliere } = await import('../gruppiTeam')

const A = (id, name) => ({ id, name, surname: '', notes: '', photo_url: null })
const membro = (atleta_id, stato = 'dentro') => ({ atleta_id, stato })
const OGGI = '2026-12-22'

beforeEach(() => {
  finto.chiamate.length = 0
  finto.supabase.functions.invoke.mockClear()
  ctrl.guasti = []
  ctrl.codice = undefined
  ctrl.tabelle = {
    athletes: [A('a', 'Anna'), A('b', 'Bea')],
    gruppi_atleti: [{ id: 'g2', nome: 'Zeta', atleti: ['a', 'sparito'] }, { id: 'g1', nome: 'corsa', atleti: ['a', 'b'] }],
    team: [
      { id: 't1', nome: 'Doppia', coach_id: 'k', chiuso_il: null, team_membri: [membro('a'), membro('b', 'invitato'), membro('spostato')] },
      { id: 't2', nome: 'Vecchio', coach_id: 'k', chiuso_il: '2026-12-01T10:00:00Z', team_membri: [membro('a')] },
      { id: 't3', nome: 'In attesa', coach_id: 'k', chiuso_il: null, team_membri: [membro('b', 'invitato')] },
    ],
    coach_atleti: [{ athlete_id: 'a' }, { athlete_id: 'b' }],
    athlete_workouts: [],
  }
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('gli elenchi', () => {
  it('i gruppi: in ordine di nome, contando chi c\'è ancora, senza i team', async () => {
    const r = await leggiGruppi()
    expect(r.elenco.map(g => [g.nome, contaGruppo(g)])).toEqual([['corsa', '2 atleti'], ['Zeta', '1 atleta']])
    expect(finto.chiamate.some(c => c.tabella === 'team')).toBe(false)
  })

  it('i team: chi è dentro, chi è in attesa, chiusi e di un altro coach segnati', async () => {
    ctrl.tabelle.team[2].coach_id = 'altro'
    const { elenco, disponibile } = await leggiTeam('k')
    expect(disponibile).toBe(true)
    expect(elenco.map(t => [t.nome, contaGruppo(t), t.chiuso, t.altrui])).toEqual([
      ['Doppia', '1 atleta, 1 in attesa', false, false],
      ['In attesa', '0 atleti, 1 in attesa', false, true],
      ['Vecchio', '1 atleta', true, false],
    ])
    expect(finto.chiamate.some(c => c.tabella === 'gruppi_atleti')).toBe(false)
  })

  it('tabella dei team assente: non disponibile, non un errore; una rete caduta invece lancia', async () => {
    ctrl.guasti = ['team']
    ctrl.codice = 'PGRST205'
    await expect(leggiTeam('k')).resolves.toEqual({ disponibile: false, elenco: [] })
    await expect(teamDaScegliere('k')).resolves.toEqual([])
    ctrl.codice = undefined
    await expect(leggiTeam('k')).rejects.toBeTruthy()
  })
})

describe('i destinatari', () => {
  it('teamDaScegliere: i team aperti, con chi ha accettato e segue ancora il coach', async () => {
    expect(await teamDaScegliere('k')).toEqual([
      { id: 't1', nome: 'Doppia', atleti: ['a'] }, { id: 't3', nome: 'In attesa', atleti: [] },
    ])
  })

  it('gruppiPerAssegnare: due liste, e un team vuoto non c\'è', async () => {
    const r = await gruppiPerAssegnare({ conTeam: true, coachId: 'k' })
    expect(r.gruppi).toHaveLength(2)
    expect(r.team.map(t => t.id)).toEqual(['t1'])
  })

  it('interruttore spento: i team non si leggono nemmeno', async () => {
    expect((await gruppiPerAssegnare({ conTeam: false, coachId: 'k' })).team).toEqual([])
    expect(finto.chiamate.some(c => c.tabella === 'team')).toBe(false)
  })

  it('i team che non si leggono non portano via i gruppi', async () => {
    ctrl.guasti = ['team']
    const r = await gruppiPerAssegnare({ conTeam: true, coachId: 'k' })
    expect(r.team).toEqual([])
    expect(r.gruppi).toHaveLength(2)
  })
})

describe('assegnaInsieme', () => {
  const inserite = () => finto.chiamateA('athlete_workouts', 'insert').flatMap(c => c.args[0])

  it('salta la coppia persona-giorno che c\'è già, e conta «ce l\'aveva» solo chi non riceve niente', async () => {
    ctrl.tabelle.athlete_workouts = [
      { id: 1, athlete_id: 'a', completed_date: OGGI },
      { id: 2, athlete_id: 'b', completed_date: OGGI }, { id: 3, athlete_id: 'b', completed_date: '2026-12-23' },
    ]
    const r = await assegnaInsieme({ atletiIds: ['a', 'b'], workoutId: 'w1', date: [OGGI, '2026-12-23'] })
    expect(inserite().map(x => [x.athlete_id, x.completed_date])).toEqual([['a', '2026-12-23']])
    expect(r).toMatchObject({ assegnati: 1, giaPresenti: 1 })
  })

  it('ce l\'hanno già tutti: nessuna insert', async () => {
    ctrl.tabelle.athlete_workouts = [{ athlete_id: 'a', completed_date: OGGI }]
    const r = await assegnaInsieme({ atletiIds: ['a'], workoutId: 'w1', date: [OGGI] })
    expect(inserite()).toEqual([])
    expect(fraseEsito(r)).toBe('Ce l\'aveva già: non ho assegnato niente.')
  })

  it('la notifica parte solo con `avvisa`, una per atleta, e `annulla` cancella proprio le righe create', async () => {
    const vero = finto.supabase.from
    const cancellate = []
    finto.supabase.from = (t) => (t !== 'athlete_workouts' ? vero(t) : {
      select: () => ({ eq: () => ({ in: () => ({ in: async () => ({ data: [], error: null }) }) }) }),
      insert: (righe) => ({ select: async () => ({ data: righe.map((x, i) => ({ id: `r${i}`, ...x })), error: null }) }),
      delete: () => ({ in: async (_c, ids) => { cancellate.push(...ids); return { data: null, error: null } } }),
    })
    try {
      const r = await assegnaInsieme({ atletiIds: ['a', 'b'], workoutId: 'w1', date: [OGGI, '2026-12-23'] })
      expect(finto.supabase.functions.invoke).not.toHaveBeenCalled()
      r.avvisa()
      expect(finto.supabase.functions.invoke).toHaveBeenCalledTimes(2)
      await r.annulla()
      expect(cancellate).toEqual(['r0', 'r1', 'r2', 'r3'])
    } finally { finto.supabase.from = vero }
  })

  it('con `teamId` le persone si rileggono: chi è uscito intanto non riceve', async () => {
    ctrl.tabelle.team_membri = [membro('a', 'uscito'), membro('b')]
    ctrl.tabelle.team = [{ id: 't1', coach_id: 'k' }]
    const r = await assegnaInsieme({ atletiIds: ['a', 'b'], teamId: 't1', workoutId: 'w1', date: [OGGI] })
    expect(inserite().map(x => x.athlete_id)).toEqual(['b'])
    expect(r).toMatchObject({ assegnati: 1, giaPresenti: 0 })
  })
})

it('fraseEsito dice la verità in ogni caso', () => {
  const f = (assegnati, giaPresenti) => fraseEsito({ assegnati, giaPresenti })
  expect(f(1, 0)).toBe('Assegnato a 1 atleta')
  expect(f(2, 1)).toBe('Assegnato a 2 atleti, 1 ce l\'aveva già')
  expect(f(2, 3)).toBe('Assegnato a 2 atleti, 3 ce l\'avevano già')
  expect(f(0, 2)).toBe('Ce l\'avevano già tutti: non ho assegnato niente.')
  expect(f(0, 0)).toBe('Nessun atleta a cui assegnarlo.')
})

it('alterna mette e toglie senza toccare l\'insieme di prima', () => {
  const prima = new Set(['a'])
  expect([...alterna(prima, 'b')]).toEqual(['a', 'b'])
  expect([...alterna(prima, 'a')]).toEqual([])
  expect([...prima]).toEqual(['a'])
})
