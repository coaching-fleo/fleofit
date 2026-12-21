import { describe, it, expect } from 'vitest'
import { MINIMO_ANNO, annoDaMostrare, resocontoAnno, compieOggiLocale } from '../annoAtleta'
import { MINIMO_ANNO as MINIMO_SERVER } from '../../../supabase/functions/send-reminders/compleanno.ts'

const hyrox = { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: '20:00' }, exercises: [] }] }
const corsa = { category: 'Running', steps: [{ type: 'run', duration: '5 km', pace: 'Z2' }] }
const riga = (data, sections = hyrox, extra = {}) => ({ status: 'completed', completed_date: data, notes: '', workouts: { sections }, ...extra })

describe('annoDaMostrare', () => {
  it('dal 21/12 al 07/01, l\'anno appena chiuso', () => {
    expect(annoDaMostrare(new Date(2026, 11, 20))).toBeNull()
    expect(annoDaMostrare(new Date(2026, 11, 21))).toBe(2026)
    expect(annoDaMostrare(new Date(2026, 11, 28))).toBe(2026)
    expect(annoDaMostrare(new Date(2026, 11, 31))).toBe(2026)
    expect(annoDaMostrare(new Date(2027, 0, 3))).toBe(2026)
    expect(annoDaMostrare(new Date(2027, 0, 7))).toBe(2026)
    expect(annoDaMostrare(new Date(2027, 0, 8))).toBeNull()
  })
})

describe('resocontoAnno', () => {
  it('conta gli allenamenti di ogni mese, per le figure', () => {
    const riga = (d) => ({ status: 'completed', completed_date: d, workouts: { sections: { category: 'Hyrox' } } })
    const r = resocontoAnno(['2026-01-05', '2026-01-06', '2026-03-01', '2026-03-02', '2026-03-03'].map(riga), 2026)
    expect(r.mesi).toEqual([2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  })
  it('conta gli allenamenti di ogni settimana dell\'anno (53 caselle, dal 1° gennaio)', () => {
    const riga = (d) => ({ status: 'completed', completed_date: d, workouts: { sections: { category: 'Hyrox' } } })
    const r = resocontoAnno(['2026-01-01', '2026-01-07', '2026-01-08', '2026-01-08', '2026-12-31'].map(riga), 2026)
    expect(r.settimane).toHaveLength(53)
    expect(r.settimane.slice(0, 2)).toEqual([2, 2])
    expect(r.settimane[52]).toBe(1)
  })
  it('la soglia è la stessa del server', () => {
    expect(MINIMO_ANNO).toBe(MINIMO_SERVER)
    expect(MINIMO_ANNO).toBe(5)
  })
  it('sotto i 5 completati: niente', () => {
    const righe = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-04-10'].map(d => riga(d))
    expect(resocontoAnno(righe, 2026)).toBeNull()
  })
  it('conta solo i completati di quell\'anno', () => {
    const righe = [
      ...['2026-01-10', '2026-02-10', '2026-03-10', '2026-03-11', '2026-04-10'].map(d => riga(d)),
      riga('2026-05-01', hyrox, { status: 'pending' }),
      riga('2025-12-31'),
      riga('2027-01-01'),
    ]
    const r = resocontoAnno(righe, 2026)
    expect(r.anno).toBe(2026)
    expect(r.allenamenti).toBe(5)
    expect(r.minuti).toBe(100)
    expect(r.categoria).toBe('Hyrox')
    expect(r.meseMigliore).toEqual({ mese: 2, quanti: 2 })
  })
  it('a pari merito vince il primo mese', () => {
    const righe = ['2026-01-10', '2026-01-11', '2026-06-10', '2026-06-11', '2026-09-01'].map(d => riga(d))
    expect(resocontoAnno(righe, 2026).meseMigliore).toEqual({ mese: 0, quanti: 2 })
  })
  it('RPE: solo quelli dichiarati, media a un decimale; nessuno = null', () => {
    const senza = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-03-11', '2026-04-10'].map(d => riga(d))
    expect(resocontoAnno(senza, 2026).rpeMedio).toBeNull()
    const con = [riga('2026-01-01', hyrox, { notes: '[RPE: 6/10] ok' }), riga('2026-01-02', hyrox, { notes: '[RPE: 8/10]' }), ...senza.slice(0, 3)]
    expect(resocontoAnno(con, 2026).rpeMedio).toBe(7)
  })
  it('km: null senza corsa, la somma con la corsa', () => {
    const senza = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-03-11', '2026-04-10'].map(d => riga(d))
    expect(resocontoAnno(senza, 2026).km).toBeNull()
    const con = [...senza.slice(0, 3), riga('2026-05-01', corsa), riga('2026-05-02', corsa)]
    const r = resocontoAnno(con, 2026)
    expect(r.km).toBe(10)
    expect(r.categoria).toBe('Hyrox')
  })
  it('gli eventi (gare) non contano', () => {
    const righe = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-04-10'].map(d => riga(d))
    righe.push(riga('2026-05-10', { category: 'Event', isEvent: true, isAutonomous: true }))
    expect(resocontoAnno(righe, 2026)).toBeNull()
  })
  it('righe senza workout non rompono', () => {
    const righe = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-03-11', '2026-04-10'].map(d => riga(d, null))
    expect(resocontoAnno([...righe, null], 2026).allenamenti).toBe(5)
  })
})

describe('compieOggiLocale', () => {
  it('come sul server, 29 febbraio compreso', () => {
    expect(compieOggiLocale('1995-04-12', new Date(2027, 3, 12))).toBe(true)
    expect(compieOggiLocale('1995-04-12', new Date(2027, 3, 13))).toBe(false)
    expect(compieOggiLocale('2000-02-29', new Date(2027, 1, 28))).toBe(true)
    expect(compieOggiLocale('2000-02-29', new Date(2028, 1, 28))).toBe(false)
    expect(compieOggiLocale(null, new Date())).toBe(false)
    expect(compieOggiLocale('abc', new Date())).toBe(false)
  })
})

import { numeroAnno, celleAnno } from '../annoAtleta'
describe('numeroAnno e celleAnno', () => {
  it('migliaia col punto anche a quattro cifre, decimali con la virgola', () => {
    expect(numeroAnno(1200)).toBe('1.200')
    expect(numeroAnno(312.5)).toBe('312,5')
    expect(numeroAnno(7)).toBe('7')
  })
  it('niente cella km o RPE quando mancano', () => {
    const celle = celleAnno({ allenamenti: 20, minuti: 900, km: null, rpeMedio: null })
    expect(celle.map(c => c.etichetta)).toEqual(['allenamenti', 'ore'])
  })
})
