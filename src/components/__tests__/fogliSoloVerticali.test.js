import { describe, it, expect } from 'vitest'

// Un foglio con `overflow-y-auto overscroll-contain` su iPhone può ballare a
// destra e sinistra: l'asse orizzontale diventa `auto` con `contain`, e iOS lo fa
// rimbalzare anche se niente sborda (23/12/2026, docs/memoria/movimento-e-aptica.md).
// Si scrive `overflow-y-auto overflow-x-hidden overscroll-y-contain`.
const sorgenti = import.meta.glob('/src/**/*.jsx', { query: '?raw', import: 'default', eager: true })

describe('i fogli scorrono solo in verticale', () => {
  it('nessuno contiene lo scorrimento anche in orizzontale', () => {
    const file = Object.entries(sorgenti).filter(([f]) => !f.includes('__tests__'))
    expect(file.length).toBeGreaterThan(100)
    // Le righe con la classe, non i commenti che ne parlano.
    const colpevoli = file.flatMap(([f, testo]) => testo.split('\n')
      .filter(r => /(?<![`\w-])overscroll-contain(?![`\w-])/.test(r)).map(r => `${f}: ${r.trim()}`))
    expect(colpevoli).toEqual([])
  })
})
