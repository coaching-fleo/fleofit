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

  it('la riserva va solo nella copia per Chrome < 49: l\'originale resta, la variabile può arrivare dall\'elemento', () => {
    const out = senzaSpazi(appiattisciCss('.x{transition-delay:calc(.1s + var(--i, 0) * .04s)}'))
    const copia = out.indexOf('transition-delay:.1s')
    const originale = out.indexOf('var(--i,0)')
    expect(copia).toBeGreaterThanOrEqual(0)
    expect(originale).toBeGreaterThan(copia)
  })

  it('una variabile senza riserva e senza valore non svuota la dichiarazione (tabular-nums)', () => {
    const out = senzaSpazi(appiattisciCss('.t{--tw-numeric-spacing:tabular-nums;font-variant-numeric:var(--tw-ordinal,) var(--tw-numeric-spacing,)}'))
    expect(out).not.toMatch(/font-variant-numeric:(;|})/)
    expect(out).toContain('font-variant-numeric:var(--tw-ordinal,)var(--tw-numeric-spacing,)')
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

  it('gap delle flexbox: margini solo sotto .senza-gap, in riga a sinistra, in colonna sopra', () => {
    const out = senzaSpazi(appiattisciCss('.gap-4{gap:1rem}.gap-x-2{column-gap:.5rem}'))
    expect(out).toMatch(/\.senza-gap\.flex\.gap-4:not\(\.flex-col\)>\*\+\*[^{]*\{margin-left:1rem\}/)
    expect(out).toContain('.senza-gap.flex-col.gap-4>*+*{margin-top:1rem}')
    expect(out).toMatch(/\.senza-gap\.flex\.gap-x-2:not\(\.flex-col\)>\*\+\*[^{]*\{margin-left:\.5rem\}/)
    expect(out).not.toContain('.senza-gap.flex-col.gap-x-2')
  })

  it('translate: transform solo sotto .senza-translate, anche per la coppia x+y', () => {
    const css = '@property --tw-translate-x{syntax:"*";inherits:false;initial-value:0}' +
      '@property --tw-translate-y{syntax:"*";inherits:false;initial-value:0}' +
      '.-translate-x-1\\/2{--tw-translate-x:-50%;translate:var(--tw-translate-x) var(--tw-translate-y)}' +
      '.-translate-y-1\\/2{--tw-translate-y:-50%;translate:var(--tw-translate-x) var(--tw-translate-y)}'
    const out = senzaSpazi(appiattisciCss(css))
    expect(out).toMatch(/\.senza-translate\.-translate-x-1\\\/2\{[^}]*transform:translate\(-50%(,0)?\)/)
    expect(out).toMatch(/\.senza-translate\.-translate-x-1\\\/2\.-translate-y-1\\\/2\{[^}]*transform:translate\(-50%,-50%\)/)
  })
})
