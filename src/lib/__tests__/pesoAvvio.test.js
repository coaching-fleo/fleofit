import { describe, it, expect } from 'vitest'
import { pesoAvvio } from '../../../tools/pesoAvvio.js'

// Un bundle finto come lo passa Vite a writeBundle: `imports` sono gli import
// statici (caricati all'avvio), `dynamicImports` quelli pigri (no).
const chunk = (fileName, kb, { isEntry = false, imports = [], dynamicImports = [] } = {}) => ({
  type: 'chunk', fileName, isEntry, imports, dynamicImports, code: 'x'.repeat(kb * 1000),
})

describe('pesoAvvio', () => {
  it('somma index e tutti i chunk che index importa in modo statico, anche a catena', () => {
    const bundle = {
      'index.js': chunk('index.js', 600, { isEntry: true, imports: ['stima.js'], dynamicImports: ['Crea.js'] }),
      'stima.js': chunk('stima.js', 17, { imports: ['esercizi.js'] }),
      'esercizi.js': chunk('esercizi.js', 5),
      'Crea.js': chunk('Crea.js', 190, { imports: ['esercizi.js'] }),
    }
    const r = pesoAvvio(bundle)
    expect(r.index).toBe(600)
    expect(r.totale).toBe(622)
    expect(r.file).toEqual(['index.js', 'stima.js', 'esercizi.js'])
  })

  it('lo stesso codice pesa uguale che stia dentro index o in un file a parte', () => {
    const separato = {
      'index.js': chunk('index.js', 600, { isEntry: true, imports: ['stima.js'] }),
      'stima.js': chunk('stima.js', 17),
    }
    const accorpato = { 'index.js': chunk('index.js', 617, { isEntry: true }) }
    expect(pesoAvvio(separato).totale).toBe(pesoAvvio(accorpato).totale)
  })

  it('un chunk importato da due strade si conta una volta, e i file non-chunk non contano', () => {
    const bundle = {
      'index.js': chunk('index.js', 100, { isEntry: true, imports: ['a.js', 'b.js'] }),
      'a.js': chunk('a.js', 10, { imports: ['c.js'] }),
      'b.js': chunk('b.js', 10, { imports: ['c.js'] }),
      'c.js': chunk('c.js', 5),
      'index.css': { type: 'asset', fileName: 'index.css', source: 'x'.repeat(200000) },
    }
    expect(pesoAvvio(bundle).totale).toBe(125)
  })

  it('senza chunk d\'ingresso torna null', () => {
    expect(pesoAvvio({ 'a.js': chunk('a.js', 10) })).toBeNull()
  })
})
