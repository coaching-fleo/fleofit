import { describe, it, expect } from 'vitest'
import { trioSettimana, trioGarmin } from '../trioDati'

const EMOJI = /\p{Extended_Pictographic}/u
const voce = (t, k) => t.voci.find(v => v.chiave === k)

describe('trioSettimana', () => {
  it('fatti, fatica e giorni di fila', () => {
    const t = trioSettimana({ fatti: 2, totale: 5, rpe: 8, serie: 1, minuti: 105, rpeAttiva: true })
    expect(t.titolo).toBe('La tua settimana')
    expect(voce(t, 'fatti')).toMatchObject({ nome: 'Fatti', valore: '2', unita: '/5', p: 0.4, colore: 'brand' })
    expect(voce(t, 'fatica')).toMatchObject({ nome: 'Fatica', valore: '8,0', unita: '/10', p: 0.8, colore: 'custom' })
    expect(voce(t, 'serie')).toMatchObject({ nome: 'Di fila', valore: '1', unita: 'gg', colore: 'gym' })
    expect(t.frase.forte).toBe('Sei sulla buona strada.')
    expect(t.frase.testo).toContain('2 allenamenti su 5')
    expect(t.frase.testo).toContain('Fatica media 8,0: tieni d’occhio il recupero')
    expect(EMOJI.test(t.frase.forte + t.frase.testo)).toBe(false)
  })

  it('settimana chiusa', () => {
    const t = trioSettimana({ fatti: 5, totale: 5, rpe: 5, serie: 3, minuti: 200, rpeAttiva: true })
    expect(t.frase.forte).toBe('Settimana chiusa.')
    expect(t.frase.testo).toContain('carico ben gestito')
  })

  it('niente zeri inventati', () => {
    const t = trioSettimana({ fatti: 0, totale: 0, rpe: '-', serie: 0, minuti: 0, rpeAttiva: true })
    expect(voce(t, 'fatti').valore).toBeNull()
    expect(voce(t, 'fatica').valore).toBeNull()
    expect(voce(t, 'fatti').p).toBe(0)
  })

  it('nessuna cella mostra uno zero (CLAUDE.md §9)', () => {
    const t = trioSettimana({ fatti: 0, totale: 5, rpe: null, serie: 0, minuti: 0, rpeAttiva: true })
    expect(voce(t, 'fatti').valore).toBeNull()
    expect(voce(t, 'serie').valore).toBeNull()
    expect(t.frase.testo).toBe('5 allenamenti in programma.')
  })

  it('singolare con un allenamento', () => {
    expect(trioSettimana({ fatti: 0, totale: 1 }).frase.testo).toBe('1 allenamento in programma.')
    expect(trioSettimana({ fatti: 1, totale: 3 }).frase.testo).toBe('1 allenamento su 3.')
  })

  it('fatica spenta nella prima settimana', () => {
    const t = trioSettimana({ fatti: 1, totale: 3, rpe: 9, serie: 1, minuti: 40, rpeAttiva: false })
    expect(voce(t, 'fatica').valore).toBeNull()
    expect(t.frase.testo).not.toContain('Fatica')
  })
})

describe('trioGarmin', () => {
  const frase = { forte: 'Recuperi bene:', testo: 'notti regolari.' }
  it('recupero, sonno e stress', () => {
    const t = trioGarmin({
      frase, sonno: { punteggio: 81 },
      tessere: [{ chiave: 'bb', valore: 72 }, { chiave: 'stress', valore: 24 }, { chiave: 'hrv', valore: 50 }],
    })
    expect(t.titolo).toBe('Recupero')
    expect(voce(t, 'bb')).toMatchObject({ nome: 'Recupero', valore: '72', p: 0.72, colore: 'brand' })
    expect(voce(t, 'sonno')).toMatchObject({ nome: 'Sonno', valore: '81', colore: 'running' })
    expect(voce(t, 'stress')).toMatchObject({ nome: 'Stress', valore: '24', p: 0.24, colore: 'gym' })
    expect(t.frase).toEqual(frase)
  })

  // Linee guida di marchio Garmin: la fonte sta accanto al titolo.
  it('dice da quale orologio vengono i numeri', () => {
    expect(trioGarmin({ frase, tessere: [], fonte: 'Garmin e Apple Watch' }).fonte).toBe('Garmin e Apple Watch')
    expect(trioGarmin({ frase, tessere: [] }).fonte).toBe('Garmin')
    expect(trioSettimana({}).fonte).toBeUndefined()
  })

  it('solo il sonno', () => {
    const t = trioGarmin({ frase, sonno: { punteggio: 70 }, tessere: [] })
    expect(voce(t, 'bb').valore).toBeNull()
    expect(voce(t, 'stress').valore).toBeNull()
    expect(voce(t, 'sonno').valore).toBe('70')
  })
})
