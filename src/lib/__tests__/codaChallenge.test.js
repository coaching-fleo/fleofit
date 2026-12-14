import { describe, it, expect, beforeEach } from 'vitest'
import { CHIAVE_ATTESA, leggiCoda, mettiInCoda, togliDallaCoda, tentativoInCoda, vociDi } from '../codaChallenge'

// La coda dei tempi della challenge non ancora salvati (pushfit_challenge_attesa).

const voce = (aw, uid = 'u1', tempoMs = 400000) => ({ uid, athleteWorkoutId: aw, tempoMs, parziali: [] })

beforeEach(() => localStorage.clear())

describe('codaChallenge', () => {
  it('valore illeggibile o non lista: coda vuota', () => {
    localStorage.setItem(CHIAVE_ATTESA, '{rotto')
    expect(leggiCoda()).toEqual([])
    localStorage.setItem(CHIAVE_ATTESA, JSON.stringify({ a: 1 }))
    expect(leggiCoda()).toEqual([])
  })
  it('lo stesso tentativo due volte: resta il primo tempo', () => {
    mettiInCoda(voce('aw1', 'u1', 400000))
    mettiInCoda(voce('aw1', 'u1', 390000))
    expect(leggiCoda()).toEqual([voce('aw1', 'u1', 400000)])
  })
  it('tentativoInCoda: solo il tentativo in coda', () => {
    mettiInCoda(voce('aw1'))
    expect(tentativoInCoda('aw1')).toBe(true)
    expect(tentativoInCoda('aw2')).toBe(false)
    expect(tentativoInCoda(null)).toBe(false)
    togliDallaCoda('aw1')
    expect(tentativoInCoda('aw1')).toBe(false)
  })
  it('vociDi: solo quelle dell\'utente; senza utente nessuna', () => {
    mettiInCoda(voce('a', 'u1'))
    mettiInCoda(voce('b', 'u2'))
    expect(vociDi('u1')).toEqual([voce('a', 'u1')])
    expect(vociDi(null)).toEqual([])
  })
})
