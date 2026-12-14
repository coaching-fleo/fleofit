import { describe, it, expect } from 'vitest'
import { mostraInvitoApp, intentApriApp, LINK_APRI_APP, GIORNI_PAUSA } from '../invitoApp'

const GIORNO = 24 * 60 * 60 * 1000
const ORA = Date.UTC(2026, 11, 14, 12)
const telefono = (altro = {}) => ({ nativa: false, dispositivo: 'ios', conSessione: false, chiusoIl: null, ora: ORA, ...altro })
const qui = (pathname, search = '', hash = '') => ({ pathname, search, hash })

describe('mostraInvitoApp', () => {
  it('mai da computer né dentro l\'app', () => {
    expect(mostraInvitoApp(qui('/login'), telefono({ dispositivo: 'desktop' }))).toBe(false)
    expect(mostraInvitoApp(qui('/login'), telefono({ nativa: true }))).toBe(false)
  })

  it('non sulla landing, sì sulla Home di chi è entrato', () => {
    expect(mostraInvitoApp(qui('/'), telefono())).toBe(false)
    expect(mostraInvitoApp(qui('/benvenuto'), telefono())).toBe(false)
    expect(mostraInvitoApp(qui('/'), telefono({ conSessione: true }))).toBe(true)
  })

  it('dopo «Entra»: registrazione, login e web app', () => {
    for (const p of ['/registrati', '/login', '/calendar', '/workout/abc'])
      expect(mostraInvitoApp(qui(p), telefono({ dispositivo: 'android' }))).toBe(true)
  })

  it('non sulle pagine che non portano dentro', () => {
    for (const p of ['/tv', '/invito/AB12CD34', '/privacy', '/termini', '/verifica', '/conferma'])
      expect(mostraInvitoApp(qui(p), telefono({ conSessione: true }))).toBe(false)
  })

  it(`chiusa con la X torna dopo ${GIORNI_PAUSA} giorni`, () => {
    expect(mostraInvitoApp(qui('/login'), telefono({ chiusoIl: ORA - 13 * GIORNO }))).toBe(false)
    expect(mostraInvitoApp(qui('/login'), telefono({ chiusoIl: ORA - 15 * GIORNO }))).toBe(true)
  })

  it('una data strana vale «mai chiusa»', () => {
    expect(mostraInvitoApp(qui('/login'), telefono({ chiusoIl: ORA + 5 * GIORNO }))).toBe(true)
    expect(mostraInvitoApp(qui('/login'), telefono({ chiusoIl: 'ieri' }))).toBe(true)
  })
})

describe('aprire l\'app', () => {
  it('usa il link del timer, che l\'app ignora e quindi si apre dov\'era', () => {
    expect(LINK_APRI_APP).toBe('fleofit://timer')
  })

  it('su Android passa da un intent con il ritorno al sito', () => {
    const intent = intentApriApp('https://pushfit.it/login')
    expect(intent).toBe('intent://timer#Intent;scheme=fleofit;package=it.federicoleo.fleofit;'
      + 'S.browser_fallback_url=https%3A%2F%2Fpushfit.it%2Flogin;end')
  })
})
