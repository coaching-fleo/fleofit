import { describe, it, expect } from 'vitest'
import { sentryAcceso, senzaQuery, pulisciEvento, pulisciBriciola } from '../sentry'

describe('sentry', () => {
  it('è acceso solo nella build vera', () => {
    expect(sentryAcceso({ PROD: true, MODE: 'production' })).toBe(true)
    expect(sentryAcceso({ PROD: false, MODE: 'development' })).toBe(false)
    expect(sentryAcceso({ PROD: true, MODE: 'production', VITE_DEMO: '1' })).toBe(false)
    expect(sentryAcceso({ PROD: true, MODE: 'test' })).toBe(false)
  })

  it('toglie gli id degli atleti dagli indirizzi', () => {
    expect(senzaQuery('https://x.supabase.co/rest/v1/athletes?id=eq.abc#y')).toBe('https://x.supabase.co/rest/v1/athletes')
  })

  it("dall'evento toglie utente, corpo e intestazioni", () => {
    const e = pulisciEvento({
      user: { email: 'a@b.it' },
      request: { url: 'https://p.it/w?athlete_id=1', data: 'note', headers: { a: 1 }, query_string: 'x' },
    })
    expect(e.user).toBeUndefined()
    expect(e.request).toEqual({ url: 'https://p.it/w' })
  })

  it('scarta la console e pulisce le richieste', () => {
    expect(pulisciBriciola({ category: 'console', message: 'nota' })).toBeNull()
    expect(pulisciBriciola({ category: 'fetch', data: { url: 'https://s.co/a?id=eq.1' } }).data.url).toBe('https://s.co/a')
  })
})
