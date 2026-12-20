import { describe, it, expect, vi } from 'vitest'

vi.mock('../../supabaseClient', () => ({ supabase: {} }))
const { registraTokenPush } = await import('../pushToken')

// Fino al 20/12/2026 il token si scriveva con un upsert diretto, che reggeva
// solo perché la tabella era aperta a tutti (chiunque leggeva i token di
// tutti). Con `push_privato_2026-12-20.sql` passa da `push_registra`; finché
// la migrazione non è applicata si torna all'upsert.

const TOKEN = { userId: 'u1', endpoint: 'token-fcm-di-prova', auth: 'capacitor_ios', p256dh: 'capacitor_ios' }

function client(rispostaRpc) {
  const upsert = vi.fn(() => Promise.resolve({ error: null }))
  return {
    rpc: vi.fn(() => Promise.resolve(rispostaRpc)),
    from: vi.fn(() => ({ upsert })),
    upsert,
  }
}

describe('registraTokenPush', () => {
  it('con la funzione: niente upsert diretto', async () => {
    const c = client({ data: true, error: null })
    expect(await registraTokenPush(c, TOKEN)).toEqual({ error: null })
    expect(c.rpc).toHaveBeenCalledWith('push_registra', { p_endpoint: 'token-fcm-di-prova', p_auth: 'capacitor_ios', p_p256dh: 'capacitor_ios' })
    expect(c.from).not.toHaveBeenCalled()
  })
  it('con la funzione che risponde un errore: lo restituisce', async () => {
    const c = client({ data: null, error: { code: '22023', message: 'token non valido' } })
    expect((await registraTokenPush(c, TOKEN)).error.code).toBe('22023')
    expect(c.from).not.toHaveBeenCalled()
  })
  it('senza la funzione: l\'upsert di prima', async () => {
    for (const risposta of [{ data: null, error: { code: 'PGRST202' } }, { data: [], error: null }]) {
      const c = client(risposta)
      expect(await registraTokenPush(c, TOKEN)).toEqual({ error: null })
      expect(c.from).toHaveBeenCalledWith('push_subscriptions')
      expect(c.upsert).toHaveBeenCalledWith(
        { user_id: 'u1', endpoint: 'token-fcm-di-prova', auth: 'capacitor_ios', p256dh: 'capacitor_ios' }, { onConflict: 'endpoint' })
    }
  })
})
