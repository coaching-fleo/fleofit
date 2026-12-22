// Il banner di Apple messo dallo script in testa a index.html (22/12/2026): deve
// dire le stesse cose di mostraInvitoApp, di cui copia le regole.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mostraInvitoApp, LINK_APRI_APP, CHIAVE_CHIUSO } from '../invitoApp'
import { APP_STORE_ID } from '../linkInvito'

const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
const codice = (html.split('<!-- banner-apple -->')[1]?.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || ''
const progetto = readFileSync(resolve(__dirname, '../../supabaseClient.js'), 'utf8').match(/https:\/\/(\w+)\.supabase\.co/)[1]

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const SAFARI = IPHONE + 'Version/18.5 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const GIORNO = 864e5

function esegui({ ua = SAFARI, tocchi = 5, pathname = '/login', search = '', hash = '', conSessione = false, chiusoIl = null }) {
  const memoria = { [CHIAVE_CHIUSO]: chiusoIl === null ? null : JSON.stringify(chiusoIl) }
  if (conSessione) memoria[`sb-${progetto}-auth-token`] = '{}'
  const messi = []
  const window = { location: { pathname, search, hash } }
  const document = { createElement: () => ({}), head: { appendChild: (m) => messi.push(m) } }
  new Function('window', 'navigator', 'document', 'localStorage', codice)(
    window, { userAgent: ua, maxTouchPoints: tocchi }, document, { getItem: (k) => memoria[k] ?? null })
  expect(!!window.__bannerApple).toBe(messi.length === 1)
  return messi[0] || null
}

describe('banner di Apple in index.html', () => {
  it('in Safari su iPhone e iPad porta la nostra app, aperta dov\'era', () => {
    const atteso = { name: 'apple-itunes-app', content: `app-id=${APP_STORE_ID}, app-argument=${LINK_APRI_APP}` }
    expect(esegui({})).toEqual(atteso)
    expect(esegui({ ua: MAC, tocchi: 5 })).toEqual(atteso)
  })

  it('non altrove: lì c\'è la nostra fascia', () => {
    expect(esegui({ ua: MAC, tocchi: 0 })).toBeNull()
    expect(esegui({ ua: IPHONE + 'CriOS/140.0 Mobile/15E148 Safari/604.1' })).toBeNull()
    expect(esegui({ ua: IPHONE + 'Mobile/15E148 Instagram 300.0' })).toBeNull()
    expect(esegui({ ua: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36' })).toBeNull()
  })

  it('segue le stesse regole di mostraInvitoApp', () => {
    const ora = Date.now()
    const luoghi = ['/', '/login', '/registrati', '/calendar', '/workout/abc', '/benvenuto', '/tv', '/tv-vecchia',
      '/invito/AB12', '/privacy', '/termini', '/verifica', '/conferma'].map((pathname) => ({ pathname, search: '', hash: '' }))
    luoghi.push({ pathname: '/', search: '?invite=AB12', hash: '' }, { pathname: '/', search: '', hash: '#a' })
    for (const luogo of luoghi) for (const conSessione of [true, false])
      for (const chiusoIl of [null, ora - 13 * GIORNO, ora - 15 * GIORNO, ora + 5 * GIORNO, 'ieri'])
        expect(!!esegui({ ...luogo, conSessione, chiusoIl }), JSON.stringify({ luogo, conSessione, chiusoIl }))
          .toBe(mostraInvitoApp(luogo, { nativa: false, dispositivo: 'ios', conSessione, chiusoIl, ora }))
  })
})
