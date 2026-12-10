import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'
import { semi } from '../demoSemi'
import { rpcRegistrazione } from '../demoRegistrazione'

// Le funzioni di registrazione_aperta_2026-12-09.sql nell'ambiente di prova:
// stessi nomi, stesse risposte (spec 2026-12-09, Task 11).

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const ADMIN = { id: '0118e43f-8791-4fd6-8032-bee028334c99', email: 'coaching@federicoleo.it' }
const account = { 'coaching@federicoleo.it': ADMIN.id, 'coach.demo@fleofit.it': 'coach-demo', 'coach.nuovo@fleofit.it': 'coach-nuovo' }
const come = (d, utente, nome, a) => rpcRegistrazione(d, nome, a, { utente, account })
const LIBERA = { id: 'at-libero', email: 'lia@esempio.invalid' }

describe('demo: la registrazione aperta', () => {
  it('i semi: interruttore acceso, un coach non abilitato, un\'atleta libera', async () => {
    const d = semi()
    expect(d.funzioni_app.find(f => f.nome === 'registrazione_aperta').stato).toBe('tutti')
    expect(d.staff.filter(s => !s.abilitato_il).map(s => s.email)).toEqual(['coach.nuovo@fleofit.it'])
    expect(d.athletes.some(a => a.id === 'at-libero')).toBe(true)
    expect(d.coach_atleti.some(r => r.athlete_id === 'at-libero')).toBe(false)
    expect(d.invitation_codes.some(c => c.used_by === 'at-libero')).toBe(false)
  })

  it('i semi: demo@fleofit.it è un coach, admin@pushfit.it un admin (10/12/2026)', () => {
    const d = semi()
    expect(d.staff.find(s => s.email === 'demo@fleofit.it')?.ruolo).toBe('coach')
    expect(d.staff.find(s => s.email === 'admin@pushfit.it')?.ruolo).toBe('admin')
  })

  it('elenco_staff dà abilitato_il e iscritto_il, e abilita_coach li cambia', async () => {
    const db = clientDemo()
    const { data } = await db.rpc('elenco_staff')
    const nuovo = data.find(r => r.email === 'coach.nuovo@fleofit.it')
    expect(nuovo).toEqual(expect.objectContaining({ abilitato_il: null, nome: 'Nuovo Coach', iscritto_il: expect.any(String) }))
    expect(data.find(r => r.email === 'coach.demo@fleofit.it').abilitato_il).toEqual(expect.any(String))
    const r = await db.rpc('abilita_coach', { p_email: 'coach.nuovo@fleofit.it', p_abilitato: true })
    expect(r.error).toBeNull()
    const { data: dopo } = await db.rpc('elenco_staff')
    expect(dopo.find(x => x.email === 'coach.nuovo@fleofit.it').abilitato_il).toEqual(expect.any(String))
    const { error } = await db.rpc('abilita_coach', { p_email: 'nessuno@esempio.invalid', p_abilitato: true })
    expect(error).toBeTruthy()
  })

  it('iscrivimi_staff: crea la riga non abilitata, il centro, ed è idempotente', () => {
    const d = semi()
    const nuova = { id: 'u-nuovo', email: 'Nuova@Esempio.invalid' }
    const r = come(d, nuova, 'iscrivimi_staff', { p_tipo: 'centro', p_nome_centro: '  Box Prova ' })
    expect(r.stato).toBe('fatto')
    expect(d.staff.find(s => s.email === 'nuova@esempio.invalid')).toEqual(expect.objectContaining({ ruolo: 'coach', abilitato_il: null }))
    expect(d.centri.find(c => c.id === r.centro_id)).toEqual(expect.objectContaining({ nome: 'Box Prova', titolare_id: 'u-nuovo' }))
    expect(come(d, nuova, 'iscrivimi_staff', { p_tipo: 'coach' })).toEqual({ stato: 'gia_staff', centro_id: r.centro_id })
    expect(() => come(d, nuova, 'iscrivimi_staff', { p_tipo: 'x' })).toThrow()
    expect(() => come(d, { id: 'd', email: 'demo@fleofit.it' }, 'iscrivimi_staff', { p_tipo: 'coach' })).toThrow('non autorizzato')
  })

  it('interruttore non a «tutti»: iscrivimi_staff e collega_coach rifiutano con 42501 «registrazione chiusa»', () => {
    for (const stato of ['spenta', 'admin', null]) {
      const d = semi()
      d.funzioni_app = d.funzioni_app.filter(f => f.nome !== 'registrazione_aperta')
      if (stato) d.funzioni_app.push({ nome: 'registrazione_aperta', stato })
      const nuova = { id: 'u-nuovo', email: 'nuova@esempio.invalid' }
      for (const [rpc, args] of [['iscrivimi_staff', { p_tipo: 'coach' }], ['collega_coach', { p_codice: 'PUSH-2026-AAA' }]]) {
        let preso
        try { come(d, rpc === 'collega_coach' ? LIBERA : nuova, rpc, args) } catch (e) { preso = e }
        expect(preso?.message).toBe('registrazione chiusa')
        expect(preso?.code).toBe('42501')
      }
      expect(d.staff.some(s => s.email === 'nuova@esempio.invalid')).toBe(false)
      // Chi è già staff (riprova dopo una risposta persa): gia_staff, non «chiusa» (M-c).
      const prima = d.staff.length
      expect(come(d, { id: 'u-coach-nuovo', email: 'coach.nuovo@fleofit.it' }, 'iscrivimi_staff', { p_tipo: 'coach' }))
        .toEqual(expect.objectContaining({ stato: 'gia_staff' }))
      expect(d.staff.length).toBe(prima)
    }
  })

  it('codice_invito_coach e collega_coach: libera, già seguita, sostituzione, staff, codice sbagliato', () => {
    const d = semi()
    const v = come(d, LIBERA, 'codice_invito_coach', { p_codice: 'PUSH-2026-AAA' })
    expect(v).toEqual(expect.objectContaining({ valido: true, coach: 'Federico Leo', attuali: [], gia_mio: false, sono_staff: false }))
    expect(come(d, LIBERA, 'codice_invito_coach', { p_codice: 'PUSH-2026-CCC' }).valido).toBe(false)
    expect(come(d, LIBERA, 'collega_coach', { p_codice: 'sbagliato' }).esito).toBe('non_valido')
    expect(come(d, LIBERA, 'collega_coach', { p_codice: 'PUSH-2026-AAA' })).toEqual({ esito: 'collegato', coach_id: expect.any(String) })
    // il codice è segnato come usato, e la stessa chiamata di nuovo non cambia niente
    expect(d.invitation_codes.find(c => c.code === 'PUSH-2026-AAA').used_by).toBe('at-libero')
    expect(come(d, LIBERA, 'collega_coach', { p_codice: 'PUSH-2026-AAA' }).esito).toBe('collegato')
    expect(d.coach_atleti.filter(r => r.athlete_id === 'at-libero')).toHaveLength(1)
    // un altro coach: ora ne ha già uno
    const v2 = come(d, LIBERA, 'codice_invito_coach', { p_codice: 'NUOVO001' })
    expect(v2).toEqual(expect.objectContaining({ valido: true, coach: 'Nuovo Coach', attuali: ['Federico Leo'] }))
    expect(come(d, LIBERA, 'collega_coach', { p_codice: 'NUOVO001', p_sostituisci: true }).esito).toBe('collegato')
    expect(d.coach_atleti.filter(r => r.athlete_id === 'at-libero').map(r => r.coach_id)).toEqual(['coach-nuovo'])
    // un membro dello staff non si collega
    expect(come(d, ADMIN, 'collega_coach', { p_codice: 'PUSH-2026-BBB' }).esito).toBe('staff')
  })

  it('i codici da 8 caratteri della demo: libera → collegato, già seguita → la domanda, sbagliato → non valido', () => {
    const d = semi()
    const SARA = { id: 'at-sara', email: 'sara@esempio.invalid' }
    expect(come(d, LIBERA, 'collega_coach', { p_codice: 'NUOVO001' })).toEqual({ esito: 'collegato', coach_id: 'coach-nuovo' })
    const d2 = semi()
    const v = come(d2, SARA, 'codice_invito_coach', { p_codice: 'NUOVO001' })
    expect(v).toEqual(expect.objectContaining({ valido: true, coach: 'Nuovo Coach', attuali: ['Coach Demo'], gia_mio: false }))
    expect(come(d2, SARA, 'collega_coach', { p_codice: 'NUOVO001', p_sostituisci: true }).esito).toBe('collegato')
    expect(d2.coach_atleti.filter(r => r.athlete_id === 'at-sara').map(r => r.coach_id)).toEqual(['coach-nuovo'])
    expect(come(semi(), LIBERA, 'codice_invito_coach', { p_codice: 'COACH001' })).toEqual(expect.objectContaining({ valido: true, coach: 'Federico Leo' }))
    expect(come(semi(), LIBERA, 'collega_coach', { p_codice: 'XXXXXXXX' }).esito).toBe('non_valido')
  })

  it('mio-coach: { haCoach, nome }', async () => {
    const db = clientDemo()
    const { data } = await db.functions.invoke('mio-coach', { body: {} })
    expect(data).toEqual({ haCoach: false, nome: null })
    const r = await db.functions.invoke('richiesta-staff', { body: {} })
    expect(r.data).toEqual({ inviata: false })
  })

  it('le liste della sessione admin mostrano l\'atleta libera (l\'admin vede tutto), non il coach nuovo', async () => {
    const db = clientDemo()
    const { data } = await db.from('athletes').select('id, name')
    const ids = data.map(a => a.id)
    expect(ids).not.toContain('coach-nuovo')
    expect(ids).toContain('at-libero')
    expect(ids).toContain('at-marco')
    // ma per id (ProtectedRoute, profilo) ci sono
    const { data: lia } = await db.from('athletes').select('id').eq('id', 'at-libero')
    expect(lia).toHaveLength(1)
  })

  it('la sessione at-libero è un atleta vero, non staff: valido e collegato, mai «staff»', async () => {
    vi.stubEnv('VITE_DEMO_ATLETA', 'at-libero')
    vi.resetModules()
    const { clientDemo: cd, azzeraDemo: az } = await import('../supabaseDemo')
    az()
    const db = cd()
    const { data: u } = await db.auth.getUser()
    expect(u.user.email).toBe('lia@esempio.invalid')
    const { data: v } = await db.rpc('codice_invito_coach', { p_codice: 'NUOVO001' })
    expect(v).toEqual(expect.objectContaining({ valido: true, sono_staff: false, coach: 'Nuovo Coach' }))
    const { data: c } = await db.rpc('collega_coach', { p_codice: 'NUOVO001' })
    expect(c).toEqual({ esito: 'collegato', coach_id: 'coach-nuovo' })
    const { data: m } = await db.functions.invoke('mio-coach', { body: {} })
    expect(m).toEqual({ haCoach: true, nome: 'Nuovo Coach' })
    vi.unstubAllEnvs()
  })

  it('i messaggi «tutti» di un admin arrivano anche all\'atleta libera, prima e dopo il coach', async () => {
    vi.stubEnv('VITE_DEMO_ATLETA', 'at-libero')
    vi.resetModules()
    const { clientDemo: cd, azzeraDemo: az } = await import('../supabaseDemo')
    az()
    const db = cd()
    await db.from('messaggi_coach').insert({ testo: 'Per tutti dall\'admin', autore: ADMIN.id, destinatari: 'tutti' })
    const testi = async () => (await db.from('messaggi_coach').select('*')).data.map(m => m.testo)
    expect(await testi()).toContain('Per tutti dall\'admin')
    await db.rpc('collega_coach', { p_codice: 'NUOVO001' })
    expect(await testi()).toContain('Per tutti dall\'admin')
    vi.unstubAllEnvs()
  })

  it('l\'admin (sessione di default) il messaggio «tutti» lo vede', async () => {
    const db = clientDemo()
    await db.from('messaggi_coach').insert({ testo: 'Per tutti dall\'admin', autore: ADMIN.id, destinatari: 'tutti' })
    expect((await db.from('messaggi_coach').select('*')).data.map(m => m.testo)).toContain('Per tutti dall\'admin')
  })

  it('auth.updateUser fonde i metadati, getUser li restituisce e chi ascolta riceve USER_UPDATED', async () => {
    const db = clientDemo()
    const eventi = []
    const { data: { subscription } } = db.auth.onAuthStateChange((e) => eventi.push(e))
    const r = await db.auth.updateUser({ data: { consenso: { versione: 1 } } })
    expect(r.error).toBeNull()
    expect(r.data.user.user_metadata.consenso).toEqual({ versione: 1 })
    const { data } = await db.auth.getUser()
    expect(data.user.user_metadata).toEqual(expect.objectContaining({ consenso: { versione: 1 }, first_name: 'Federico' }))
    const { data: { session } } = await db.auth.getSession()
    expect(session.user.user_metadata.consenso).toEqual({ versione: 1 })
    await new Promise(r => setTimeout(r, 10))
    expect(eventi).toContain('USER_UPDATED')
    subscription.unsubscribe()
  })
})
