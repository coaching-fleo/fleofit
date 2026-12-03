import { describe, it, expect, vi } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// `gestisciLotto` è l'unico punto dove gli allenamenti mandati dall'app
// diventano righe e completamenti. Tre cose non devono rompersi in silenzio:
// l'atleta viene SEMPRE da chi è autenticato (mai dal corpo), il backfill
// precedente al collegamento non completa nulla, e un `decidi` fallito la
// volta prima si riprova alla successiva senza rifare quelli già decisi.

const PERCORSO = '../../../supabase/functions/apple-attivita/gestisci.ts'
const { gestisciLotto } = await import(/* @vite-ignore */ PERCORSO)
const PERCORSO_W = '../../../supabase/functions/_shared/appleWatch.ts'
const { MASSIMO_LOTTO } = await import(/* @vite-ignore */ PERCORSO_W)

const ADESSO = '2026-12-03T10:00:00.000Z'
const ID1 = '11111111-1111-4111-8111-111111111111'
const ID2 = '22222222-2222-4222-8222-222222222222'
const atleta = { name: 'Sara', surname: 'Rossi' }

const lotto = (uuid, inizio = '2026-12-03T08:00:00Z', extra = {}) => ({
  uuid, daWatch: true, inizio, fine: '2026-12-03T08:40:00Z', durata_s: 2400,
  tipoApple: 'running', indoor: false, ...extra,
})

/** Finto admin: `esistenti` = righe già in apple_attivita, `daDecidere` = quelle da riprovare. */
function finto({ primaRicevuta = null, nuove = null, daDecidere = [] } = {}) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, op: 'select', filtri: [], valori: null, opzioni: null, ordine: null }
      query.push(q)
      const b = {
        select: (c) => { q.colonne = c; return b },
        upsert: (v, o) => { q.op = 'upsert'; q.valori = v; q.opzioni = o; return b },
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        gte: (k, v) => { q.filtri.push(['gte', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        order: (k) => { q.ordine = k; return b },
        limit: () => b,
        then: (ok, ko) => {
          let r
          if (q.op === 'upsert') {
            r = { data: (nuove ?? q.valori.map((v) => ({ apple_id: v.apple_id }))), error: null }
          } else if (q.filtri.some((f) => f[0] === 'gte')) {
            r = { data: daDecidere, error: null }
          } else {
            r = { data: primaRicevuta ? [{ ricevuto_at: primaRicevuta }] : [], error: null }
          }
          return Promise.resolve(r).then(ok, ko)
        },
      }
      return b
    },
  }
  return { admin, query }
}

describe('gestisciLotto', () => {
  it('salva con l\'atleta autenticato, mai quello del corpo, e scarta i non-Watch', async () => {
    const { admin, query } = finto()
    const dip = { decidi: vi.fn(async () => 'salvata'), segnaDoppioneApple: vi.fn(async () => false) }
    const r = await gestisciLotto(admin, 'a1', {
      allenamenti: [{ ...lotto(ID1), athlete_id: 'altro' }, lotto(ID2, undefined, { daWatch: false })],
      attivatoAt: null,
    }, ADESSO, atleta, dip)
    const up = query.find((q) => q.op === 'upsert')
    expect(up.tabella).toBe('apple_attivita')
    expect(up.opzioni).toEqual({ onConflict: 'apple_id', ignoreDuplicates: true })
    expect(up.valori).toHaveLength(1)
    expect(up.valori[0].athlete_id).toBe('a1')
    expect(up.valori[0].ricevuto_at).toBe(ADESSO)
    expect(r).toMatchObject({ salvate: 1, scartate: 1 })
  })

  it('nessuna scrittura se tutto è scartato', async () => {
    const { admin, query } = finto()
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn() }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [lotto(ID1, undefined, { daWatch: false })], attivatoAt: null }, ADESSO, atleta, dip)
    expect(query.some((q) => q.op === 'upsert')).toBe(false)
    expect(r.scartate).toBe(1)
  })

  it('conta salvate solo le righe davvero nuove', async () => {
    const { admin } = finto({ nuove: [{ apple_id: ID1 }] })
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn() }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [lotto(ID1), lotto(ID2)], attivatoAt: null }, ADESSO, atleta, dip)
    expect(r.salvate).toBe(1)
  })

  it('collegatoAt: la prima ricevuta letta prima dell\'upsert', async () => {
    const { admin, query } = finto({ primaRicevuta: '2026-11-20T00:00:00Z', daDecidere: [{ apple_id: ID1, inizio: '2026-12-03T08:00:00Z' }] })
    const dip = { decidi: vi.fn(async () => 'completata'), segnaDoppioneApple: vi.fn(async () => false) }
    await gestisciLotto(admin, 'a1', { allenamenti: [lotto(ID1)], attivatoAt: '2026-12-03T09:00:00Z' }, ADESSO, atleta, dip)
    expect(dip.decidi.mock.calls[0][2]).toEqual({ athleteId: 'a1', collegatoAt: '2026-11-20T00:00:00Z' })
    const iLettura = query.findIndex((q) => q.tabella === 'apple_attivita' && q.op === 'select')
    const iUpsert = query.findIndex((q) => q.op === 'upsert')
    expect(iLettura).toBeLessThan(iUpsert)
  })

  it('senza ricevute usa attivatoAt (stringa), e un valore non stringa vale null', async () => {
    const riga = [{ apple_id: ID1, inizio: '2026-12-03T08:00:00Z' }]
    const a = finto({ daDecidere: riga })
    const dipA = { decidi: vi.fn(async () => 'salvata'), segnaDoppioneApple: vi.fn(async () => false) }
    await gestisciLotto(a.admin, 'a1', { allenamenti: [], attivatoAt: '2026-12-03T09:00:00Z' }, ADESSO, atleta, dipA)
    expect(dipA.decidi.mock.calls[0][2].collegatoAt).toBe('2026-12-03T09:00:00Z')
    const b = finto({ daDecidere: riga })
    const dipB = { decidi: vi.fn(async () => 'salvata'), segnaDoppioneApple: vi.fn(async () => false) }
    await gestisciLotto(b.admin, 'a1', { allenamenti: [], attivatoAt: 42 }, ADESSO, atleta, dipB)
    expect(dipB.decidi.mock.calls[0][2].collegatoAt).toBe(ADESSO)
  })

  it('rideciderà le righe non abbinate degli ultimi 7 giorni, doppione prima di decidi', async () => {
    const { admin, query } = finto({ daDecidere: [{ apple_id: ID1, inizio: '2026-12-03T08:00:00Z' }, { apple_id: ID2, inizio: '2026-12-02T08:00:00Z' }] })
    const ordine = []
    const dip = {
      segnaDoppioneApple: vi.fn(async (_a, _b, id) => { ordine.push(`d:${id}`); return id === ID2 }),
      decidi: vi.fn(async (_a, _f, _c, _t, id) => { ordine.push(`c:${id}`); return 'creata' }),
    }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [], attivatoAt: null }, ADESSO, atleta, dip)
    expect(ordine).toEqual([`d:${ID1}`, `c:${ID1}`, `d:${ID2}`])
    expect(r).toMatchObject({ completate: 0, create: 1 })
    const sel = query.find((q) => q.filtri.some((f) => f[0] === 'gte'))
    expect(sel.filtri).toContainEqual(['eq', 'athlete_id', 'a1'])
    expect(sel.filtri).toContainEqual(['gte', 'inizio', '2026-11-26T10:00:00.000Z'])
    expect(sel.filtri).toContainEqual(['is', 'athlete_workout_id', null])
    expect(sel.filtri).toContainEqual(['is', 'abbinamento', null])
  })

  it('un decidi che lancia non ferma le altre righe', async () => {
    const { admin } = finto({ daDecidere: [{ apple_id: ID1, inizio: '2026-12-03T08:00:00Z' }, { apple_id: ID2, inizio: '2026-12-03T09:00:00Z' }] })
    const dip = {
      segnaDoppioneApple: vi.fn(async () => false),
      decidi: vi.fn(async (_a, _f, _c, _t, id) => { if (id === ID1) throw new Error('boom'); return 'completata' }),
    }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [], attivatoAt: null }, ADESSO, atleta, dip)
    expect(dip.decidi).toHaveBeenCalledTimes(2)
    expect(r.completate).toBe(1)
  })

  it('un lotto già tutto abbinato non rilancia decidi', async () => {
    const { admin } = finto({ daDecidere: [] })
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn() }
    await gestisciLotto(admin, 'a1', { allenamenti: [lotto(ID1)], attivatoAt: null }, ADESSO, atleta, dip)
    expect(dip.decidi).not.toHaveBeenCalled()
  })

  it('rifiuta un lotto troppo grande o non array', async () => {
    const { admin } = finto()
    await expect(gestisciLotto(admin, 'a1', { allenamenti: 'x' }, ADESSO, atleta)).rejects.toThrow()
    await expect(gestisciLotto(admin, 'a1', { allenamenti: new Array(MASSIMO_LOTTO + 1).fill(0) }, ADESSO, atleta)).rejects.toThrow()
  })
})

describe('gestisciLotto · corse senza dettagli', () => {
  it('risponde con corseSenzaDettagli anche con allenamenti vuoti', async () => {
    const { admin } = finto()
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn(), corseSenzaDettagli: vi.fn(async () => ['x1', 'x2']) }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [], attivatoAt: null }, ADESSO, atleta, dip)
    expect(r.corseSenzaDettagli).toEqual(['x1', 'x2'])
    expect(dip.corseSenzaDettagli).toHaveBeenCalledWith(admin, 'a1', ADESSO)
  })
  it('se la lettura fallisce la lista è vuota e il lotto va bene', async () => {
    const { admin } = finto()
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn(), corseSenzaDettagli: vi.fn(async () => { throw new Error('boom') }) }
    const r = await gestisciLotto(admin, 'a1', { allenamenti: [], attivatoAt: null }, ADESSO, atleta, dip)
    expect(r.corseSenzaDettagli).toEqual([])
  })
})
