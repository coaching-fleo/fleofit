// Il CSS della TV per i browser vecchi (tools/cssVecchio.js): niente @layer,
// variabili risolte, colori moderni in rgb.
import { describe, it, expect } from 'vitest'
import { appiattisciCss } from '../../../tools/cssVecchio.js'

const senzaSpazi = (s) => s.replace(/\s+/g, '').replace(/;}/g, '}')

describe('appiattisciCss', () => {
  it('toglie @layer e tiene l\'ordine', () => {
    const out = senzaSpazi(appiattisciCss('@layer a,b;@layer a{.x{color:#111}}@layer b{.y{color:#222}}'))
    expect(out).not.toContain('@layer')
    expect(out.indexOf('.x{color:#111}')).toBeGreaterThanOrEqual(0)
    expect(out.indexOf('.x{color:#111}')).toBeLessThan(out.indexOf('.y{color:#222}'))
  })

  it('risolve le variabili di :root, anche a catena', () => {
    const out = senzaSpazi(appiattisciCss(':root{--c:#f1c517;--d:var(--c)}.x{color:var(--d)}'))
    expect(out).toContain('.x{color:#f1c517}')
  })

  it('risolve le variabili di :root,:host (come le scrive Tailwind)', () => {
    const out = senzaSpazi(appiattisciCss(':root,:host{--s:.25rem}.x{margin:calc(var(--s)*2)}'))
    expect(out).toMatch(/margin:(calc\(\.25rem\*2\)|\.5rem)/)
  })

  it('usa il valore di riserva', () => {
    expect(senzaSpazi(appiattisciCss('.x{margin:var(--nessuna, 4px)}'))).toContain('.x{margin:4px}')
  })

  it('lascia intatta una variabile che non si può risolvere', () => {
    expect(appiattisciCss('.x{transform:var(--tw-rotate)}')).toContain('var(--tw-rotate)')
  })

  it('toglie @property', () => {
    expect(appiattisciCss('@property --tw-x{syntax:"*";inherits:false}').trim()).toBe('')
  })

  it('oklch diventa rgb', () => {
    const out = appiattisciCss('.x{color:oklch(70% .1 200)}')
    expect(out).not.toContain('oklch')
    expect(out).toMatch(/#|rgb/)
  })

  it('per Chrome < 49 mette prima una copia senza var(), con i valori della regola e di @property', () => {
    const out = senzaSpazi(appiattisciCss(
      '@property --tw-b{syntax:"*";inherits:false;initial-value:0 0 #0000}' +
      '.x{--tw-a:1px 1px #000;box-shadow:var(--tw-a),var(--tw-b)}'))
    const copia = out.search(/box-shadow:1px1px#000,00(#0000|rgba\(0,0,0,0\))/)
    const originale = out.indexOf('box-shadow:var(--tw-a),var(--tw-b)')
    expect(copia).toBeGreaterThanOrEqual(0)
    expect(originale).toBeGreaterThan(copia)
  })

  it('i valori iniziali di @property diventano una regola su tutti gli elementi, in testa', () => {
    const out = senzaSpazi(appiattisciCss(
      '.a{color:#111}@property --tw-border-style{syntax:"*";inherits:false;initial-value:solid}'))
    expect(out).toMatch(/^\*,:before,:after\{--tw-border-style:solid\}/)
    expect(out).not.toContain('@property')
  })

  it('i gradienti perdono «in oklab», che i browser vecchi non capiscono', () => {
    const out = appiattisciCss('.g{--tw-gradient-position:to bottom in oklab}.h{background-image:linear-gradient(in oklch longer hue, #111, #222)}')
    expect(out).not.toMatch(/ in ok(lab|lch)/)
    expect(senzaSpazi(out)).toContain('--tw-gradient-position:tobottom')
  })
})
