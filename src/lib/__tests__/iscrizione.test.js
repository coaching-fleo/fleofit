import { describe, it, expect, vi } from 'vitest'
import { fintoSupabase } from '../../test/fintoSupabase'
import { iscrivimiStaff, statoCollegamento, leggiCodiceCoach, collegaCoach, mandaRichiestaStaff } from '../iscrizione'

const base = { valido: true, coach: 'Mario Rossi', coach_id: 'c1', attuali: [], gia_mio: false, sono_staff: false }

describe('statoCollegamento', () => {
  it('assente se la risposta non è un oggetto', () => {
    expect(statoCollegamento(null).stato).toBe('assente')
    expect(statoCollegamento([]).stato).toBe('assente')
  })
  it('staff vince su tutto', () => {
    expect(statoCollegamento({ ...base, sono_staff: true }).stato).toBe('staff')
  })
  it('non_valido', () => {
    expect(statoCollegamento({ ...base, valido: false, coach_id: null }).stato).toBe('non_valido')
  })
  it('gia_mio: il coach del codice lo segue già', () => {
    expect(statoCollegamento({ ...base, gia_mio: true, attuali: ['Mario Rossi'] }).stato).toBe('gia_mio')
  })
  it('libero: nessun coach', () => {
    expect(statoCollegamento(base)).toEqual({ stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] })
  })
  it('gia_seguito: altri coach', () => {
    const s = statoCollegamento({ ...base, attuali: ['Anna Bianchi'] })
    expect(s.stato).toBe('gia_seguito')
    expect(s.attuali).toEqual(['Anna Bianchi'])
  })
})

describe('leggiCodiceCoach', () => {
  it('assente su PGRST202 e su risposta vuota', async () => {
    const a = fintoSupabase({ 'rpc:codice_invito_coach': { error: { code: 'PGRST202' } } })
    expect((await leggiCodiceCoach(a.supabase, 'X')).stato).toBe('assente')
    expect((await leggiCodiceCoach(fintoSupabase().supabase, 'X')).stato).toBe('assente')
  })
  it('errore su altro errore', async () => {
    const a = fintoSupabase({ 'rpc:codice_invito_coach': { error: { code: '500' } } })
    expect((await leggiCodiceCoach(a.supabase, 'X')).stato).toBe('errore')
  })
  it('stato dalla risposta', async () => {
    const a = fintoSupabase({ 'rpc:codice_invito_coach': base })
    expect((await leggiCodiceCoach(a.supabase, 'X')).stato).toBe('libero')
  })
})

describe('iscrivimiStaff', () => {
  it('assente su PGRST202', async () => {
    const a = fintoSupabase({ 'rpc:iscrivimi_staff': { error: { code: 'PGRST202' } } })
    expect(await iscrivimiStaff(a.supabase, 'coach')).toEqual({ esito: 'assente' })
  })
  it('fatto con centro', async () => {
    const a = fintoSupabase({ 'rpc:iscrivimi_staff': { stato: 'fatto', centro_id: 'k1' } })
    expect(await iscrivimiStaff(a.supabase, 'centro', 'Box')).toEqual({ esito: 'fatto', centroId: 'k1' })
    expect(a.supabase.rpc).toHaveBeenCalledWith('iscrivimi_staff', { p_tipo: 'centro', p_nome_centro: 'Box' })
  })
  it('gia_staff e errore', async () => {
    const a = fintoSupabase({ 'rpc:iscrivimi_staff': { stato: 'gia_staff', centro_id: null } })
    expect((await iscrivimiStaff(a.supabase, 'coach')).esito).toBe('gia_staff')
    const b = fintoSupabase({ 'rpc:iscrivimi_staff': { error: { code: '42501' } } })
    expect((await iscrivimiStaff(b.supabase, 'coach')).esito).toBe('errore')
  })
  it('chiusa: 42501 «registrazione chiusa» (interruttore spento sul server); il demo (42501 altro) resta errore', async () => {
    const a = fintoSupabase({ 'rpc:iscrivimi_staff': { error: { code: '42501', message: 'registrazione chiusa' } } })
    expect(await iscrivimiStaff(a.supabase, 'coach')).toEqual({ esito: 'chiusa' })
    const b = fintoSupabase({ 'rpc:iscrivimi_staff': { error: { code: '42501', message: 'non autorizzato' } } })
    expect((await iscrivimiStaff(b.supabase, 'coach')).esito).toBe('errore')
  })
})

describe('collegaCoach', () => {
  it('collegato: avvisa il coach senza aspettare', async () => {
    const a = fintoSupabase({ 'rpc:collega_coach': { esito: 'collegato', coach_id: 'c1' } })
    a.supabase.functions.invoke = vi.fn(() => new Promise(() => {}))
    expect(await collegaCoach(a.supabase, 'X', true)).toEqual({ esito: 'collegato', coachId: 'c1' })
    expect(a.supabase.rpc).toHaveBeenCalledWith('collega_coach', { p_codice: 'X', p_sostituisci: true })
    expect(a.supabase.functions.invoke).toHaveBeenCalledWith('send-reminders',
      { body: { mode: 'coach_notification', action: 'collegato', coach_id: 'c1' } })
  })
  it('collegato: manda l\'evento che fa rileggere il coach alla Home; gia_seguito no', async () => {
    const { EVENTO_COACH_COLLEGATO } = await import('../iscrizione')
    const sentito = vi.fn()
    window.addEventListener(EVENTO_COACH_COLLEGATO, sentito)
    await collegaCoach(fintoSupabase({ 'rpc:collega_coach': { esito: 'gia_seguito', coach_id: 'c1' } }).supabase, 'X')
    expect(sentito).not.toHaveBeenCalled()
    await collegaCoach(fintoSupabase({ 'rpc:collega_coach': { esito: 'collegato', coach_id: 'c1' } }).supabase, 'X')
    expect(sentito).toHaveBeenCalledTimes(1)
    window.removeEventListener(EVENTO_COACH_COLLEGATO, sentito)
  })

  it('gia_seguito: nessun avviso', async () => {
    const a = fintoSupabase({ 'rpc:collega_coach': { esito: 'gia_seguito', coach_id: 'c1' } })
    expect((await collegaCoach(a.supabase, 'X')).esito).toBe('gia_seguito')
    expect(a.supabase.functions.invoke).not.toHaveBeenCalled()
  })
  it('assente senza funzione', async () => {
    const a = fintoSupabase({ 'rpc:collega_coach': { error: { code: '42883' } } })
    expect((await collegaCoach(a.supabase, 'X')).esito).toBe('assente')
  })
  it('chiusa: 42501 «registrazione chiusa», nessun avviso', async () => {
    const a = fintoSupabase({ 'rpc:collega_coach': { error: { code: '42501', message: 'registrazione chiusa' } } })
    expect(await collegaCoach(a.supabase, 'X')).toEqual({ esito: 'chiusa' })
    expect(a.supabase.functions.invoke).not.toHaveBeenCalled()
  })
})

describe('mandaRichiestaStaff', () => {
  it('vero solo con inviata:true', async () => {
    const a = fintoSupabase()
    a.supabase.functions.invoke = vi.fn(() => Promise.resolve({ data: { inviata: true }, error: null }))
    expect(await mandaRichiestaStaff(a.supabase)).toBe(true)
    a.supabase.functions.invoke = vi.fn(() => Promise.resolve({ data: { inviata: false }, error: null }))
    expect(await mandaRichiestaStaff(a.supabase)).toBe(false)
    a.supabase.functions.invoke = vi.fn(() => Promise.reject(new Error('x')))
    expect(await mandaRichiestaStaff(a.supabase)).toBe(false)
  })
})

describe('eSenzaCoach', () => {
  const ok = { acceso: true, libera: true, haCoach: false, tipoCentro: 'personal' }
  it('vero solo con interruttore, iscrizione libera, «nessun coach» certo e nessun centro', async () => {
    const { eSenzaCoach } = await import('../iscrizione')
    expect(eSenzaCoach(ok)).toBe(true)
    expect(eSenzaCoach({ ...ok, tipoCentro: 'nessuno' })).toBe(true)
  })
  it('falso se manca una sola condizione; haCoach null (rete giù) non lo accende mai', async () => {
    const { eSenzaCoach } = await import('../iscrizione')
    expect(eSenzaCoach({ ...ok, acceso: false })).toBe(false)
    expect(eSenzaCoach({ ...ok, acceso: null })).toBe(false)
    expect(eSenzaCoach({ ...ok, libera: false })).toBe(false)
    expect(eSenzaCoach({ ...ok, haCoach: null })).toBe(false)
    expect(eSenzaCoach({ ...ok, haCoach: true })).toBe(false)
    expect(eSenzaCoach({ ...ok, tipoCentro: 'solo-centro' })).toBe(false)
    expect(eSenzaCoach({ ...ok, tipoCentro: 'entrambi' })).toBe(false)
    expect(eSenzaCoach({ ...ok, tipoCentro: null })).toBe(false)
  })
})
