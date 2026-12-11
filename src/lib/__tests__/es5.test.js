// I file della TV per i browser vecchi devono essere ES5: un `=>` rimasto
// (Vite 8 lo mette nel suo aiutante dei polyfill) ferma tutto prima di Chrome 45.
import { describe, it, expect } from 'vitest'
import { parse } from 'acorn'
import { rendiEs5, eEs5 } from '../../../tools/es5.js'

describe('rendiEs5', () => {
  it('traduce funzioni freccia, const e template', async () => {
    const out = await rendiEs5('!function(){const t=(a,b)=>()=>`${a}${b}`;window.x=t}()')
    expect(() => parse(out, { ecmaVersion: 5 })).not.toThrow()
  }, 30000) // Babel a freddo, con tutta la suite in parallelo, supera i 5 secondi

  it('eEs5 riconosce il codice che non lo è', () => {
    expect(eEs5('var a = 1')).toBe(true)
    expect(eEs5('var t=(a)=>a')).toBe(false)
  })
})
