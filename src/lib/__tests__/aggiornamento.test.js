import { describe, it, expect } from 'vitest'
import { confrontaVersioni, statoAggiornamento, fileValido, urlStore } from '../aggiornamento'

describe('confrontaVersioni', () => {
  it('ordina per parte, numericamente', () => {
    expect(confrontaVersioni('1.2.10', '1.2.9')).toBe(1)
    expect(confrontaVersioni('1.2.5', '1.2.6')).toBe(-1)
    expect(confrontaVersioni('1.2', '1.2.0')).toBe(0)
    expect(confrontaVersioni(' 1.2.6 ', '1.2.6')).toBe(0)
  })
  it('null con stringhe non valide', () => {
    expect(confrontaVersioni('abc', '1.2.6')).toBe(null)
    expect(confrontaVersioni(undefined, '1.2.6')).toBe(null)
    expect(confrontaVersioni('1.2.x', '1.2.6')).toBe(null)
  })
})

describe('statoAggiornamento', () => {
  const file = { minima: '1.2.6', consigliata: '1.3.0', messaggio: '' }
  it('blocco sotto la minima', () => expect(statoAggiornamento({ versioneApp: '1.2.5', file, chiusaFino: null })).toBe('blocco'))
  it('banner sotto la consigliata', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: null })).toBe('banner'))
  it('niente se il banner è stato chiuso per quella consigliata', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: '1.3.0' })).toBe('niente'))
  it('il banner torna con una consigliata più nuova', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: '1.2.9' })).toBe('banner'))
  it('niente se aggiornata', () => expect(statoAggiornamento({ versioneApp: '1.3.0', file, chiusaFino: null })).toBe('niente'))
  it('niente con file o versione invalidi', () => {
    expect(statoAggiornamento({ versioneApp: '1.2.0', file: null, chiusaFino: null })).toBe('niente')
    expect(statoAggiornamento({ versioneApp: 'boh', file, chiusaFino: null })).toBe('niente')
  })
  it('consigliata assente o minore della minima: decide la minima', () => {
    expect(statoAggiornamento({ versioneApp: '1.2.6', file: { minima: '1.2.6', consigliata: null, messaggio: '' }, chiusaFino: null })).toBe('niente')
    expect(statoAggiornamento({ versioneApp: '1.2.5', file: { minima: '1.2.6', consigliata: '1.2.0', messaggio: '' }, chiusaFino: null })).toBe('blocco')
  })
})

describe('fileValido', () => {
  it('accetta il file della spec', () => expect(fileValido({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' })).toEqual({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' }))
  it('rifiuta minima mancante o non valida, array, stringhe', () => {
    for (const x of [null, '<html>', [], {}, { minima: 'x' }]) expect(fileValido(x)).toBe(null)
  })
  it('consigliata non valida → null, messaggio non stringa → ""', () => expect(fileValido({ minima: '1.2.6', consigliata: 3, messaggio: 7 })).toEqual({ minima: '1.2.6', consigliata: null, messaggio: '' }))
})

describe('fileValido, spazi', () => {
  it('toglie gli spazi alle versioni', () => expect(fileValido({ minima: ' 1.2.6', consigliata: '1.3.0 ' })).toEqual({ minima: '1.2.6', consigliata: '1.3.0', messaggio: '' }))
})

describe('urlStore', () => {
  it('iOS → App Store', () => expect(urlStore('ios')).toBe('https://apps.apple.com/app/id6769451686'))
  it('Android → null finché il Play Store non è pubblicato', () => expect(urlStore('android')).toBe(null))
  it('web → null', () => expect(urlStore('web')).toBe(null))
})
