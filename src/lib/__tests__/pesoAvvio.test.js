import { describe, it, expect } from 'vitest'
import { pesoAvvio, moduliDemo } from '../../../tools/pesoAvvio.js'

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

// I dati della demo fuori dal codice pubblicato (15/12/2026): una costante
// costruita con una chiamata a livello di modulo resta nel bundle anche se
// nessuno la usa, e i nomi finti finivano nel sito e nell'app per gli Store.
describe('moduliDemo', () => {
  const conModuli = (moduli) => ({
    'index.js': { type: 'chunk', fileName: 'index.js', isEntry: true, imports: [], code: '',
      modules: Object.fromEntries(Object.entries(moduli).map(([id, n]) => [id, { renderedLength: n }])) },
  })

  it('trova i file della demo che hanno lasciato codice', () => {
    const b = conModuli({ '/app/src/demoSemi.js': 2800, '/app/src/supabaseDemo.js': 0, '/app/src/pages/Home.jsx': 78000 })
    expect(moduliDemo(b)).toEqual(['src/demoSemi.js'])
  })

  it('nessun resto: lista vuota, anche con i file della demo a zero', () => {
    const b = conModuli({ '/app/src/demoSemi.js': 0, '/app/src/demoChallenge.js': 0, '/app/src/lib/demo.js': 500 })
    expect(moduliDemo(b)).toEqual([])
  })
})
