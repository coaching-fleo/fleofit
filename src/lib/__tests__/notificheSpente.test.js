import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'

// «Disattiva notifiche» (21/12/2026): solo questo telefono, e spento anche dopo il riavvio.
vi.mock('../../supabaseClient', () => ({ supabase: {} }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } }))
const checkPermissions = vi.fn(() => Promise.resolve({ receive: 'denied' }))
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: { checkPermissions: (...a) => checkPermissions(...a) } }))
vi.mock('@capacitor-community/fcm', () => ({ FCM: { getToken: () => Promise.resolve({ token: 'tok' }) } }))
const { spegniNotificheTelefono, notificheSpente, segnaNotificheSpente, rinfrescaTokenPush } = await import('../pushToken')

function client() {
  const filtri = []
  const q = { eq: vi.fn((c, v) => { filtri.push([c, v]); return q }), then: (r) => r({ error: null }) }
  return { from: vi.fn(() => ({ delete: () => q })), filtri }
}

describe('spegniNotificheTelefono', () => {
  beforeEach(() => { localStorage.clear(); checkPermissions.mockClear() })

  it('cancella solo la riga di questo telefono, e segna «spente»', async () => {
    const c = client()
    expect(await spegniNotificheTelefono(c, 'u1', () => Promise.resolve({ token: 'tok-questo' }))).toEqual({ error: null, tutti: false })
    expect(c.from).toHaveBeenCalledWith('push_subscriptions')
    expect(c.filtri).toEqual([['user_id', 'u1'], ['endpoint', 'tok-questo']])
    expect(notificheSpente('u1')).toBe(true)
    expect(notificheSpente('u2')).toBe(false)
  })

  it('senza token: tutti i telefoni della persona, e lo dice', async () => {
    const c = client()
    expect((await spegniNotificheTelefono(c, 'u1', () => Promise.reject(new Error('no')))).tutti).toBe(true)
    expect(c.filtri).toEqual([['user_id', 'u1'], ['auth', 'capacitor_ios']])
  })

  it('all\'avvio un telefono spento resta spento; acceso dall\'utente, il segno si toglie', async () => {
    segnaNotificheSpente('u1', true)
    await rinfrescaTokenPush('u1')
    expect(checkPermissions).not.toHaveBeenCalled()
    await rinfrescaTokenPush('u1', { daUtente: true })
    expect(checkPermissions).toHaveBeenCalled()
    expect(notificheSpente('u1')).toBe(false)
  })
})

describe('Impostazioni, «Disattiva notifiche» nel sorgente', () => {
  const s = readFileSync('src/pages/Settings.jsx', 'utf8')
  const spegni = s.slice(s.indexOf('const handleDisableNotifications'), s.indexOf('const handleDisableNotifications') + 2000)
  it('niente «Sei sicuro?»: subito, con Annulla', () => {
    expect(spegni).not.toMatch(/setConfirmInfo/)
    expect(spegni).toMatch(/onAnnulla: \(\) => handleEnableNotifications\(\)/)
  })
  it('non toglie mai tutti gli ascolti delle push (il tocco vive in App.jsx)', () => {
    expect(s).not.toMatch(/PushNotifications\.removeAllListeners\(\)/)
  })
  it('l\'interruttore tiene conto del segno «spente»', () => {
    expect(s).toMatch(/permStatus\.receive === 'granted' && !notificheSpente\(user\?\.id\)/)
  })
})
