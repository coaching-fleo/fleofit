import { describe, it, expect } from 'vitest'
import { durataLibera, durataBreve, durataDaMostrare, DURATA_INDICATIVA, conDurata, testoDurata, oreEMinuti, minutiValidi, sezioniDaSalvare, MINUTI_MASSIMI } from '../durataLibera'
import { durataWorkout } from '../statistiche'
import { metaWorkout } from '../rigaArchivio'

const LIBERO = { category: 'Custom', isAutonomous: true }

describe('durataLibera', () => {
  it('senza durata segnata non inventa niente', () => {
    expect(durataLibera(LIBERO)).toBe(null)
    expect(durataLibera(null)).toBe(null)
    expect(testoDurata(null)).toBe(null)
  })

  it('legge la durata segnata, e solo se ha senso', () => {
    expect(durataLibera({ ...LIBERO, durataMin: 70 })).toBe(70)
    expect(durataLibera({ ...LIBERO, durataMin: '45' })).toBe(45)
    expect(minutiValidi(0)).toBe(null)
    expect(minutiValidi(-5)).toBe(null)
    expect(minutiValidi(MINUTI_MASSIMI + 1)).toBe(null)
    expect(minutiValidi('abc')).toBe(null)
  })

  it('scrive la durata nelle sezioni e la toglie con null, senza perdere il resto', () => {
    const prima = { ...LIBERO, durataMin: 30, altro: 1 }
    expect(conDurata(prima, 75)).toEqual({ ...LIBERO, durataMin: 75, altro: 1 })
    expect(conDurata(prima, null)).toEqual({ ...LIBERO, altro: 1 })
    expect(conDurata(null, 20)).toEqual({ ...LIBERO, durataMin: 20 })
  })

  it('non riscrive sezioni mai lette quando non c\'è niente da mettere', () => {
    expect(sezioniDaSalvare(undefined, null)).toBe(undefined)
    expect(sezioniDaSalvare(undefined, 40)).toEqual({ ...LIBERO, durataMin: 40 })
    expect(sezioniDaSalvare({ ...LIBERO, durataMin: 40 }, null)).toEqual(LIBERO)
  })

  it('scrive la durata in italiano', () => {
    expect(testoDurata(45)).toBe('45 min')
    expect(testoDurata(60)).toBe('1 h')
    expect(testoDurata(70)).toBe('1 h 10 min')
    expect(oreEMinuti(125)).toEqual({ ore: 2, minuti: 5 })
    expect(oreEMinuti(null)).toEqual({ ore: 0, minuti: 0 })
  })

  it('durataWorkout usa la durata segnata invece del ripiego', () => {
    expect(durataWorkout({ ...LIBERO, durataMin: 52 })).toBe(52)
  })

  it('senza durata segnata si mostra quella indicativa, dichiarata come stima', () => {
    expect(durataDaMostrare(LIBERO)).toEqual({ minuti: DURATA_INDICATIVA, indicativa: true })
    expect(durataDaMostrare({ ...LIBERO, durataMin: 30 })).toEqual({ minuti: 30, indicativa: false })
    // Lo stesso numero dei totali: la card non dice una cosa e la settimana un'altra.
    expect(durataWorkout(LIBERO)).toBe(DURATA_INDICATIVA)
    // Un Custom del coach o una gara non hanno una seduta da stimare.
    expect(durataDaMostrare({ category: 'Custom' })).toBe(null)
    expect(durataDaMostrare({ category: 'Event', isEvent: true, isAutonomous: true })).toBe(null)
  })

  it('la riga dello storico mostra la durata del libero, con «≈» se è stimata', () => {
    expect(metaWorkout({ sections: { ...LIBERO, durataMin: 52 } }, { giorno: false })).toBe('52′')
    expect(metaWorkout({ sections: { ...LIBERO, durataMin: 115 } }, { giorno: false })).toBe('1 h 55′')
    expect(metaWorkout({ sections: LIBERO }, { giorno: false })).toBe('≈45′')
  })

  it('oltre l\'ora la forma corta è in ore e minuti', () => {
    expect(durataBreve(45).testo).toBe('45′')
    expect(durataBreve(115)).toEqual({ valore: '1 h 55', unita: '′', testo: '1 h 55′' })
    expect(durataBreve(120)).toEqual({ valore: '2 h', unita: null, testo: '2 h' })
    expect(durataBreve(null)).toBe(null)
  })
})

describe('un libero con l\'attività dell\'orologio', () => {
  it('senza durata segnata vale il tempo dell\'orologio, non la stima', () => {
    expect(durataDaMostrare(LIBERO, 38)).toEqual({ minuti: 38, indicativa: false })
  })
  it('la durata segnata dall\'atleta vince sull\'orologio', () => {
    expect(durataDaMostrare({ ...LIBERO, durataMin: 50 }, 38)).toEqual({ minuti: 50, indicativa: false })
  })
  it('senza orologio resta la stima dichiarata', () => {
    expect(durataDaMostrare(LIBERO, null)).toEqual({ minuti: DURATA_INDICATIVA, indicativa: true })
  })
})
