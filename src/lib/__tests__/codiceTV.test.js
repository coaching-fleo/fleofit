import { describe, it, expect } from 'vitest'
import { codiceDaQR, contenutoQR, tvRicordata, tvCollegata, ricordaTV, dimenticaTV } from '../codiceTV'

describe('contenutoQR', () => {
  it('scrive il link della TV con il codice a quattro cifre', () => {
    expect(contenutoQR('1234')).toBe('fleofit://tv/1234')
  })
})

describe('codiceDaQR', () => {
  it('legge il codice da un link ben formato', () => {
    expect(codiceDaQR('fleofit://tv/1234')).toBe('1234')
  })

  it('tollera spazi attorno al testo letto dalla fotocamera', () => {
    expect(codiceDaQR(' fleofit://tv/5678 ')).toBe('5678')
  })

  it('rifiuta tutto ciò che non è un link della TV', () => {
    expect(codiceDaQR('https://example.com')).toBeNull()
    expect(codiceDaQR('fleofit://tv/123')).toBeNull()
    expect(codiceDaQR('fleofit://tv/12345')).toBeNull()
    expect(codiceDaQR('fleofit://tv/abcd')).toBeNull()
    expect(codiceDaQR('')).toBeNull()
    expect(codiceDaQR(undefined)).toBeNull()
  })

  it('torna indietro da contenutoQR', () => {
    expect(codiceDaQR(contenutoQR('4321'))).toBe('4321')
  })
})

describe('tvRicordata', () => {
  it('dà il codice della TV collegata anche da un altro workout', () => {
    dimenticaTV()
    expect(tvRicordata()).toBeNull()
    ricordaTV('w1', '4321')
    expect(tvRicordata()).toBe('4321')
    expect(tvCollegata('w2')).toBeNull()
    dimenticaTV()
    expect(tvRicordata()).toBeNull()
  })
})

describe('più TV sullo stesso workout (21/12/2026)', () => {
  it('aggiunge in ordine, senza doppioni, fino a MAX_TV', async () => {
    const { aggiungiTV, tvCollegate, MAX_TV } = await import('../codiceTV')
    dimenticaTV()
    expect(aggiungiTV('w1', '1111')).toBe(true)
    expect(aggiungiTV('w1', '2222')).toBe(true)
    expect(aggiungiTV('w1', '1111')).toBe(true)
    expect(tvCollegate('w1')).toEqual(['1111', '2222'])
    aggiungiTV('w1', '3333'); aggiungiTV('w1', '4444')
    expect(aggiungiTV('w1', '5555')).toBe(false)
    expect(tvCollegate('w1')).toHaveLength(MAX_TV)
    expect(tvCollegata('w1')).toBe('1111')
  })

  it('su un altro workout riparte dalla TV nuova sola', async () => {
    const { aggiungiTV, tvCollegate } = await import('../codiceTV')
    dimenticaTV()
    aggiungiTV('w1', '1111'); aggiungiTV('w1', '2222')
    aggiungiTV('w2', '3333')
    expect(tvCollegate('w1')).toEqual([])
    expect(tvCollegate('w2')).toEqual(['3333'])
  })

  it('ricordaTV sostituisce l\'elenco; togliTV ne toglie una, l\'ultima toglie tutto', async () => {
    const { aggiungiTV, tvCollegate, togliTV, tvRicordate } = await import('../codiceTV')
    dimenticaTV()
    aggiungiTV('w1', '1111'); aggiungiTV('w1', '2222')
    expect(tvRicordate()).toEqual(['1111', '2222'])
    togliTV('1111')
    expect(tvCollegate('w1')).toEqual(['2222'])
    togliTV('2222')
    expect(tvRicordata()).toBeNull()
    aggiungiTV('w1', '1111'); aggiungiTV('w1', '2222')
    ricordaTV('w1', '9999')
    expect(tvCollegate('w1')).toEqual(['9999'])
  })

  it('l\'elenco restituito è una copia', async () => {
    const { aggiungiTV, tvCollegate } = await import('../codiceTV')
    dimenticaTV()
    aggiungiTV('w1', '1111')
    tvCollegate('w1').push('x')
    expect(tvCollegate('w1')).toEqual(['1111'])
  })
})
