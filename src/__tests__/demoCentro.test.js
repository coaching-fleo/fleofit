import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'
import { oggiRoma } from '../lib/centro'
import { rpcCentro } from '../demoCentro'

// Il Centro nell'ambiente di prova (piano 2, Task 9). La demo non ha trigger
// né funzioni SQL: demoCentro.js fa quello che fa il database
// (centro_2026-12-05.sql) sui semi, così `npm run demo` mostra il centro vero.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const dopo = (n) => new Date(Date.parse(`${oggiRoma()}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

describe('demo: il centro', () => {
  it('l\'utente della demo è titolare di «CrossFit Demo», con l\'interruttore acceso', async () => {
    const db = clientDemo()
    const { data: miei } = await db.from('centro_membri').select('ruolo, scadenza, centri(id, nome)').eq('utente_id', '0118e43f-8791-4fd6-8032-bee028334c99')
    expect(miei).toEqual([expect.objectContaining({ ruolo: 'titolare', centri: expect.objectContaining({ nome: 'CrossFit Demo' }) })])
    const { data: f } = await db.from('funzioni_app').select('nome, stato').eq('nome', 'centro')
    expect(f[0].stato).toBe('tutti')
  })

  it('le lezioni dei prossimi 28 giorni, col workout e la sua categoria', async () => {
    const db = clientDemo()
    const { data: lez } = await db.from('centro_lezioni')
      .select('id, data, ora, workouts(id, title, categoria:sections->>category)')
      .gte('data', oggiRoma()).lte('data', dopo(28))
    expect(lez.length).toBeGreaterThan(20)
    const conWorkout = lez.find(l => l.workouts)
    expect(conWorkout.workouts.categoria).toBe('Hyrox')
  })

  it('centro_occupati conta le prenotazioni per lezione', async () => {
    const db = clientDemo()
    const { data: pren } = await db.from('centro_prenotazioni').select('lezione_id')
    expect(pren.length).toBeGreaterThan(0)
    const { data: occ } = await db.rpc('centro_occupati', { p_centro: 'centro-demo', p_dal: oggiRoma(), p_al: dopo(28) })
    const l = pren[0].lezione_id
    expect(occ.find(r => r.lezione_id === l).prenotati).toBe(pren.filter(p => p.lezione_id === l).length)
  })

  it('centro_prenotati e centro_atleti danno i nomi', async () => {
    const db = clientDemo()
    const { data: pren } = await db.from('centro_prenotazioni').select('lezione_id')
    const { data: nomi } = await db.rpc('centro_prenotati', { p_lezione: pren[0].lezione_id })
    expect(nomi[0]).toEqual(expect.objectContaining({ atleta_id: expect.any(String), nome: expect.any(String) }))
    const { data: atl } = await db.rpc('centro_atleti', { p_centro: 'centro-demo' })
    expect(atl.map(a => a.stato).sort()).toEqual(['attivo', 'attivo', 'scaduto', 'sospeso'])
  })

  it('centro_coach: titolare e coach, il titolare prima', async () => {
    const db = clientDemo()
    const { data } = await db.rpc('centro_coach', { p_centro: 'centro-demo' })
    expect(data.map(c => c.ruolo)).toEqual(['titolare', 'coach'])
  })

  it('centro_coach: l\'email la vede solo il titolare', () => {
    const d = { athletes: [], staff: [], centro_membri: [
      { centro_id: 'c', utente_id: 't', ruolo: 'titolare' },
      { centro_id: 'c', utente_id: 'k', ruolo: 'coach' },
    ] }
    const account = { 't@x.it': 't', 'k@x.it': 'k' }
    const per = (id) => rpcCentro(d, 'centro_coach', { p_centro: 'c' }, { utente: { id }, account })
    expect(per('t').map(r => r.email)).toEqual(['t@x.it', 'k@x.it'])
    expect(per('k').map(r => r.email)).toEqual([null, null])
  })

  it('centro_assegna: copia un workout non del centro; rifiuta il passato', async () => {
    const db = clientDemo()
    const { data: lez } = await db.from('centro_lezioni').select('id, data').gte('data', dopo(1)).limit(1)
    const { data: r } = await db.rpc('centro_assegna', { p_lezioni: [lez[0].id], p_workout: 'w-medio' })
    expect(r).toBe(1)
    const { data: [aggiornata] } = await db.from('centro_lezioni').select('workout_id').eq('id', lez[0].id)
    expect(aggiornata.workout_id).not.toBe('w-medio')
    const { data: [copia] } = await db.from('workouts').select('centro_id, title').eq('id', aggiornata.workout_id)
    expect(copia.centro_id).toBe('centro-demo')
    const { data: ieri } = await db.from('centro_lezioni').select('id').lt('data', oggiRoma()).limit(1)
    const { error } = await db.rpc('centro_assegna', { p_lezioni: [ieri[0].id], p_workout: 'w-medio' })
    expect(error.message).toBe('lezione passata')
  })

  it('una classe nuova genera le sue lezioni', async () => {
    const db = clientDemo()
    const { data: [k] } = await db.from('centro_classi')
      .insert({ centro_id: 'centro-demo', nome: 'Yoga', giorni: [1, 2, 3, 4, 5, 6, 7], ora: '12:00', durata_min: 60, posti: 10, attiva: true })
      .select()
    const { data: lez } = await db.from('centro_lezioni').select('id').eq('classe_id', k.id)
    expect(lez.length).toBe(29)
  })

  it('aggiungere e togliere un coach, creare un centro', async () => {
    const db = clientDemo()
    expect((await db.rpc('centro_aggiungi_coach', { p_centro: 'centro-demo', p_email: 'nessuno@prova.it' })).data).toBe(false)
    const { data: c } = await db.rpc('centro_crea', { p_nome: 'Studio Due', p_email_titolare: 'coach.demo@fleofit.it' })
    const { data: centri } = await db.from('centri').select('id, nome')
    expect(centri.map(x => x.nome)).toContain('Studio Due')
    expect(c).toBeTruthy()
    await db.rpc('centro_togli_membro', { p_centro: 'centro-demo', p_utente: 'coach-demo' })
    const { data } = await db.rpc('centro_coach', { p_centro: 'centro-demo' })
    expect(data.map(x => x.ruolo)).toEqual(['titolare'])
  })

  it('.or() sui workout: i miei o quelli del centro', async () => {
    const db = clientDemo()
    const { data } = await db.from('workouts').select('id, centro_id').or('creato_da.eq.nessuno,centro_id.eq.centro-demo')
    expect(data.length).toBeGreaterThan(0)
    expect(data.every(w => w.centro_id === 'centro-demo')).toBe(true)
  })
})
