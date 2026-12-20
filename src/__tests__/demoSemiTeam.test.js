import { describe, it, expect, vi } from 'vitest'
import { semi, VERSIONE_SEME, COACH_DEMO } from '../demoSemi'

// Il team della demo (INVENTATO): serve a vedere in `npm run demo` il lato coach
// e in `demo:atleta` i due lati dell'atleta — Sara dentro (testa a testa con
// Luca), Giulia con l'invito in attesa (DEMO_ATLETA=at-giulia).
describe('il team della demo', () => {
  const db = semi()

  it('la versione dei semi è almeno 22', () => {
    expect(VERSIONE_SEME).toBeGreaterThanOrEqual(22)
  })

  it('un team del coach finto, con la classifica visibile', () => {
    expect(db.team).toHaveLength(1)
    expect(db.team[0]).toMatchObject({ id: 't-doppia', coach_id: COACH_DEMO.id, classifica_visibile: true, chiuso_il: null })
  })

  it('Sara e Luca dentro, Giulia invitata', () => {
    const stato = Object.fromEntries(db.team_membri.map(m => [m.atleta_id, m.stato]))
    expect(stato).toEqual({ 'at-sara': 'dentro', 'at-luca': 'dentro', 'at-giulia': 'invitato' })
  })

  it('due sfide chiuse e una aperta, sui workout della demo', () => {
    expect(db.team_sfide.filter(s => s.chiusa_il)).toHaveLength(2)
    expect(db.team_sfide.filter(s => !s.chiusa_il)).toHaveLength(1)
    for (const s of db.team_sfide) expect(db.workouts.some(w => w.id === s.workout_id)).toBe(true)
  })

  it('i risultati delle chiuse danno una vittoria a testa', () => {
    const chiuse = db.team_sfide.filter(s => s.chiusa_il)
    const vincitori = chiuse.map((s) => {
      const r = db.team_risultati.filter(x => x.sfida_id === s.id)
      const migliore = s.verso === 'minore' ? Math.min(...r.map(x => x.valore)) : Math.max(...r.map(x => x.valore))
      return r.find(x => x.valore === migliore).atleta_id
    })
    expect(vincitori.sort()).toEqual(['at-luca', 'at-sara'])
  })

  it('la sfida aperta è assegnata a Sara, da fare, nel suo giorno: si prova il foglio RPE', () => {
    const aperta = db.team_sfide.find(s => !s.chiusa_il)
    const aw = db.athlete_workouts.find(a => a.athlete_id === 'at-sara' && a.workout_id === aperta.workout_id)
    expect(aw).toMatchObject({ completed_date: aperta.data, status: 'pending' })
  })

  it("Giulia ha la notifica dell'invito", () => {
    expect(db.notifications.some(n => n.user_id === 'at-giulia' && n.route === '/team/invito/t-doppia')).toBe(true)
  })

  it('nella demo la funzione è accesa', () => {
    expect(db.funzioni_app).toContainEqual(expect.objectContaining({ nome: 'team', stato: 'tutti' }))
  })
})

// Le pagine del Team leggono con relazioni annidate (membri di un team,
// risultati e titolo di una sfida, il team di un membro). La demo le deve
// saper risolvere, o «I miei team» e la scheda si rompono in `npm run demo`.
describe('le relazioni del Team nella demo', () => {
  it('team → team_membri, sfida → workouts e team_risultati, membro → team', async () => {
    const { clientDemo, azzeraDemo } = await import('../supabaseDemo')
    azzeraDemo()
    const sb = clientDemo()
    const { data: team } = await sb.from('team').select('id, team_membri(stato)')
    expect(team[0].team_membri.map(m => m.stato).sort()).toEqual(['dentro', 'dentro', 'invitato'])
    const { data: sfide } = await sb.from('team_sfide').select('id, workouts(title), team_risultati(atleta_id, valore), team(classifica_visibile)').eq('id', 'ts-1')
    expect(sfide[0].team_risultati).toHaveLength(2)
    expect(sfide[0].workouts.title).toBeTruthy()
    expect(sfide[0].team.classifica_visibile).toBe(true)
    const { data: membri } = await sb.from('team_membri').select('stato, team(id, nome)').eq('atleta_id', 'at-sara')
    expect(membri[0].team.nome).toBe('Doppia Hyrox Milano')
  })
})

// team_scheda manda le date d'invito e di risposta solo al coach (controllo
// privacy del 20/12/2026, supabase/schema/privacy_funzioni_2026-12-20.sql):
// all'atleta arrivano vuote, come dalla funzione vera.
describe('team_scheda nella demo: le date solo al coach', () => {
  it('il coach le riceve, Sara no', async () => {
    vi.resetModules()
    let m = await import('../supabaseDemo')
    m.azzeraDemo()
    const { data: perCoach } = await m.clientDemo().rpc('team_scheda', { t: 't-doppia' })
    expect(perCoach.membri.some(x => x.invitato_il)).toBe(true)

    vi.stubEnv('VITE_DEMO_ATLETA', 'at-sara')
    vi.resetModules()
    m = await import('../supabaseDemo')
    m.azzeraDemo()
    const { data: perSara } = await m.clientDemo().rpc('team_scheda', { t: 't-doppia' })
    expect(perSara.membri.length).toBeGreaterThan(0)
    expect(perSara.membri.every(x => x.invitato_il === null && x.risposto_il === null)).toBe(true)
    vi.unstubAllEnvs()
  })
})
