// Il controllo in testa a index.html: su /tv un browser che non regge la TV di
// oggi (Tailwind 4 vuole Chrome 111+) carica, SENZA cambiare indirizzo, la
// stessa TV costruita per i browser vecchi (i file di /tv-vecchia.html).
// docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse } from 'acorn'

const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
const dopo = html.split('<!-- controllo-tv -->')[1] || ''
const codice = (dopo.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || ''

// La pagina vecchia come la scrive la build (src/lib/__tests__ non la costruisce).
const PAGINA = '<script crossorigin id="vite-legacy-polyfill" src="/assets/polyfills-legacy-A.js"></script>\n' +
  '<script crossorigin id="vite-legacy-entry" data-src="/assets/tv-vecchia-legacy-B.js">System.import(...)</script>'

function esegui({ pathname = '/tv', supporta, senzaCSS = false, risposta = PAGINA, stato = 200, errore = false }) {
  const replace = vi.fn()
  const aggiunti = []
  const richieste = []
  const window = { location: { pathname, search: '', replace } }
  if (!senzaCSS) window.CSS = { supports: () => supporta }
  function XMLHttpRequest() { richieste.push(this) }
  XMLHttpRequest.prototype.open = function (m, u) { this.url = u }
  XMLHttpRequest.prototype.send = function () {}
  const radice = { innerHTML: '' }
  const document = {
    createElement: () => ({}),
    head: { appendChild: (s) => aggiunti.push(s) },
    getElementById: () => radice,
  }
  const attese = []
  const setTimeout = (f, ms) => { attese.push({ f, ms }); return attese.length }
  const clearTimeout = () => {}
  new Function('window', 'CSS', 'XMLHttpRequest', 'document', 'setTimeout', 'clearTimeout', codice)(window, window.CSS, XMLHttpRequest, document, setTimeout, clearTimeout)
  // La risposta del server arriva (o non arriva).
  for (const r of richieste.slice()) {
    r.status = stato; r.responseText = risposta
    if (errore) { if (r.onerror) r.onerror() } else if (r.onload) r.onload()
  }
  return { window, replace, aggiunti, richieste, radice, attese }
}

describe('controllo della TV in index.html', () => {
  it('c\'è, e prima del codice dell\'app', () => {
    expect(codice.length).toBeGreaterThan(0)
    expect(html.indexOf('<!-- controllo-tv -->')).toBeLessThan(html.indexOf('type="module"'))
  })

  it('è ES5: lo legge anche un browser vecchissimo', () => {
    expect(() => parse(codice, { ecmaVersion: 5 })).not.toThrow()
  })

  it('browser vecchio su /tv: l\'indirizzo NON cambia, carica i file della TV vecchia', () => {
    const { window, replace, aggiunti, richieste } = esegui({ supporta: false })
    expect(replace).not.toHaveBeenCalled()
    expect(window.__tvVecchia).toBe(true)
    expect(richieste[0].url).toBe('/tv-vecchia.html')
    expect(aggiunti).toHaveLength(1)
    expect(aggiunti[0].src).toBe('/assets/polyfills-legacy-A.js')
  })

  it('caricati i polyfill, parte la TV vecchia', () => {
    const { window, aggiunti } = esegui({ supporta: false })
    window.System = { import: vi.fn() }
    // I polyfill definiscono System su window: lo script lo legge da lì.
    aggiunti[0].onload()
    expect(window.System.import).toHaveBeenCalledWith('/assets/tv-vecchia-legacy-B.js')
  })

  it('/tv/ e /TV valgono come /tv', () => {
    expect(esegui({ pathname: '/tv/', supporta: false }).window.__tvVecchia).toBe(true)
    expect(esegui({ pathname: '/TV', supporta: false }).window.__tvVecchia).toBe(true)
  })

  it('senza window.CSS è vecchio, e non lancia', () => {
    expect(esegui({ senzaCSS: true }).window.__tvVecchia).toBe(true)
  })

  it('una risposta senza i file attesi non lancia, avvisa e riprova', () => {
    const { radice, attese } = esegui({ supporta: false, risposta: '<html></html>' })
    expect(radice.innerHTML).toMatch(/riprov/i)
    expect(attese.some((a) => a.ms === 5000)).toBe(true)
  })

  it('server in errore (500) o rete giù: avvisa e riprova, non resta il nero', () => {
    for (const caso of [{ stato: 500 }, { errore: true }]) {
      const { radice, attese } = esegui({ supporta: false, ...caso })
      expect(radice.innerHTML).toMatch(/riprov/i)
      const nuovo = attese.find((a) => a.ms === 5000)
      expect(nuovo).toBeTruthy()
    }
  })

  it('polyfill che non si caricano: avvisa e riprova', () => {
    const { aggiunti, radice, attese } = esegui({ supporta: false })
    aggiunti[0].onerror()
    expect(radice.innerHTML).toMatch(/riprov/i)
    expect(attese.some((a) => a.ms === 5000)).toBe(true)
  })

  it('browser recente: resta sulla TV di oggi', () => {
    const { window, richieste } = esegui({ supporta: true })
    expect(window.__tvVecchia).toBeUndefined()
    expect(richieste).toHaveLength(0)
  })

  it('le altre pagine non si toccano', () => {
    for (const pathname of ['/', '/tv-vecchia', '/collega-tv/1234', '/login'])
      expect(esegui({ pathname, supporta: false }).richieste).toHaveLength(0)
  })
})

describe('main.jsx', () => {
  it('non monta l\'app moderna quando parte la TV vecchia', () => {
    const main = readFileSync(resolve(__dirname, '../../main.jsx'), 'utf8')
    expect(main).toMatch(/if\s*\(\s*!window\.__tvVecchia\s*\)/)
  })
})
