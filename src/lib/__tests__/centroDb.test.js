import { describe, it, expect, vi, beforeEach } from 'vitest'

// Accesso ai dati del Centro (05/12/2026): la migrazione assente non è un
// errore, le RPC ricevono i parametri giusti, gli errori veri risalgono.
// Spec: docs/superpowers/specs/2026-12-05-centro-design.md.

const ctrl = await vi.hoisted(async () => ({ tabelle: {}, guasti: [], codice: undefined }))
const finti = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const crea = (codiceErrore) => fintoSupabase(() => ctrl.tabelle, { erroreSu: () => ctrl.guasti, codiceErrore })
  return { generico: crea(undefined), assente: crea('PGRST205'), vietato: crea('42501') }
})
const attivo = () => finti[ctrl.codice || 'generico']
vi.mock('../../supabaseClient', () => ({ supabase: {
  from: (t) => attivo().supabase.from(t),
  rpc: (...a) => attivo().supabase.rpc(...a),
  auth: { getUser: () => attivo().supabase.auth.getUser() },
} }))

const db = await import('../centroDb')

beforeEach(() => {
  ctrl.tabelle = {}
  ctrl.guasti = []
  ctrl.codice = undefined
  for (const f of Object.values(finti)) {
    f.chiamate.length = 0
    f.supabase.rpc.mockClear()
  }
})

describe('centroDb', () => {
  it('migrazione assente: i miei centri non ci sono, senza errore', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_membri']
    await expect(db.leggiMieiCentri()).resolves.toEqual({ disponibile: false, centri: [] })
  })

  it('un errore che non è «tabella assente» risale', async () => {
    ctrl.codice = 'vietato'
    ctrl.guasti = ['centro_membri']
    await expect(db.leggiMieiCentri()).rejects.toMatchObject({ code: '42501' })
  })

  it('i miei centri: nome, ruolo e scadenza in una riga sola', async () => {
    ctrl.tabelle = { centro_membri: [
      { ruolo: 'atleta', scadenza: '2026-12-31', centri: { id: 'c1', nome: 'CrossFit Torino' } },
    ] }
    const r = await db.leggiMieiCentri()
    expect(r).toEqual({ disponibile: true, centri: [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'atleta', scadenza: '2026-12-31' }] })
    expect(finti.generico.chiamateA('centro_membri', 'eq')[0].args).toEqual(['utente_id', 'u1'])
  })

  it('prenota passa il risultato della RPC così com\'è', async () => {
    ctrl.tabelle = { 'rpc:prenota': 'piena' }
    await expect(db.prenota('l1')).resolves.toBe('piena')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('prenota', { p_lezione: 'l1' })
  })

  it('togliere il workout a più lezioni è una sola chiamata con null', async () => {
    ctrl.tabelle = { 'rpc:centro_assegna': 2 }
    await expect(db.assegna(['l1', 'l2'], null)).resolves.toBe(2)
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('centro_assegna', { p_lezioni: ['l1', 'l2'], p_workout: null })
  })

  it('gli atleti del centro arrivano nell\'ordine di «Scadenze»', async () => {
    ctrl.tabelle = { 'rpc:centro_atleti': [
      { utente_id: 'a', nome: 'Anna', cognome: 'Bianchi', scadenza: null, stato: 'attivo' },
      { utente_id: 'b', nome: 'Marco', cognome: 'Rossi', scadenza: '2026-11-20', stato: 'sospeso' },
    ] }
    const r = await db.leggiAtletiCentro('c1')
    expect(r.disponibile).toBe(true)
    expect(r.atleti.map(a => a.utente_id)).toEqual(['b', 'a'])
  })

  it('il codice dell\'invito si pulisce prima di riscattarlo', async () => {
    ctrl.tabelle = { 'rpc:riscatta_invito_centro': 'c1' }
    await expect(db.riscattaInvito(' abcd2345 ')).resolves.toBe('c1')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('riscatta_invito_centro', { p_codice: 'ABCD2345' })
  })

  it('un invito sconosciuto non dà informazioni', async () => {
    ctrl.tabelle = { 'rpc:info_invito_centro': [] }
    await expect(db.infoInvito('XXXXXXXX')).resolves.toBeNull()
  })

  it('le lezioni portano i posti occupati, anche quelli degli altri', async () => {
    ctrl.tabelle = {
      centro_lezioni: [
        { id: 'l1', data: '2026-12-06', ora: '09:00:00', posti: 12, annullata: false, workouts: { id: 'w1', title: 'Fran' } },
        { id: 'l2', data: '2026-12-06', ora: '10:00:00', posti: 12, annullata: false, workouts: null },
      ],
      centro_prenotazioni: [{ lezione_id: 'l2' }],
      'rpc:centro_occupati': [{ lezione_id: 'l1', prenotati: 5 }, { lezione_id: 'l2', prenotati: 12 }],
    }
    const r = await db.leggiLezioni('c1', '2026-12-06', '2026-12-12')
    expect(r.disponibile).toBe(true)
    expect(r.lezioni).toEqual([
      expect.objectContaining({ id: 'l1', prenotati: 5, prenotato: false, workout: { id: 'w1', title: 'Fran' } }),
      expect.objectContaining({ id: 'l2', prenotati: 12, prenotato: true, workout: null }),
    ])
  })

  it('migrazione assente: niente lezioni, senza errore', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_lezioni']
    await expect(db.leggiLezioni('c1', '2026-12-06', '2026-12-12')).resolves.toEqual({ disponibile: false, lezioni: [] })
  })

  it('una RPC che manca (PGRST202) su una scrittura risale: il chiamante deve saperlo', async () => {
    ctrl.tabelle = { 'rpc:prenota': { error: { code: 'PGRST202', message: 'manca' } } }
    await expect(db.prenota('l1')).rejects.toMatchObject({ code: 'PGRST202' })
  })
})
