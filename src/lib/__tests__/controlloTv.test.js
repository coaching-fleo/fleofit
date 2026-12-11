// Il controllo in testa a index.html: su /tv un browser che non regge la TV di
// oggi (Tailwind 4 vuole Chrome 111+) passa a /tv-vecchia, la stessa TV
// costruita per i browser vecchi (docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md).
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse } from 'acorn'

const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
const dopo = html.split('<!-- controllo-tv -->')[1] || ''
const codice = (dopo.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || ''

function esegui({ pathname = '/tv', search = '', supporta, senzaCSS = false }) {
  const replace = vi.fn()
  const window = { location: { pathname, search, replace } }
  if (!senzaCSS) window.CSS = { supports: () => supporta }
  new Function('window', 'CSS', codice)(window, window.CSS)
  return replace
}

describe('controllo della TV in index.html', () => {
  it('c\'è, e prima del codice dell\'app', () => {
    expect(codice.length).toBeGreaterThan(0)
    expect(html.indexOf('<!-- controllo-tv -->')).toBeLessThan(html.indexOf('type="module"'))
  })

  it('è ES5: lo legge anche un browser vecchissimo', () => {
    expect(() => parse(codice, { ecmaVersion: 5 })).not.toThrow()
  })

  it('browser vecchio su /tv → /tv-vecchia', () => {
    expect(esegui({ supporta: false })).toHaveBeenCalledWith('/tv-vecchia')
  })

  it('porta con sé la query', () => {
    expect(esegui({ search: '?a=1', supporta: false })).toHaveBeenCalledWith('/tv-vecchia?a=1')
  })

  it('/tv/ e /TV valgono come /tv', () => {
    expect(esegui({ pathname: '/tv/', supporta: false })).toHaveBeenCalledWith('/tv-vecchia')
    expect(esegui({ pathname: '/TV', supporta: false })).toHaveBeenCalledWith('/tv-vecchia')
  })

  it('senza window.CSS è vecchio, e non lancia', () => {
    expect(esegui({ senzaCSS: true })).toHaveBeenCalledWith('/tv-vecchia')
  })

  it('browser recente: resta sulla TV di oggi', () => {
    expect(esegui({ supporta: true })).not.toHaveBeenCalled()
  })

  it('le altre pagine non si toccano', () => {
    for (const pathname of ['/', '/tv-vecchia', '/collega-tv/1234', '/login'])
      expect(esegui({ pathname, supporta: false })).not.toHaveBeenCalled()
  })
})
