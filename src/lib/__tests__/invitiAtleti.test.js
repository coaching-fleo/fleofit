import { describe, it, expect } from 'vitest'
import {
  nuovoCodiceInvito, testoInvito, quandoInvitato, ordinaInviti,
  leggiNomiInviti, salvaNomeInvito, NOME_MASSIMO, riassuntoInviti,
} from '../invitiAtleti'

const memoria = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }
}

describe('invitiAtleti', () => {
  it('il codice ha otto caratteri maiuscoli', () => {
    expect(nuovoCodiceInvito()).toMatch(/^[0-9A-Z]{8}$/)
  })

  it('il messaggio usa il nome solo se c\'è', () => {
    expect(testoInvito('  Luca ')).toMatch(/^Ciao Luca! Ti ho invitato su /)
    expect(testoInvito('')).toMatch(/^Ciao! Ti ho invitato su /)
  })

  it('quando: oggi, ieri, giorni; senza data è oggi, non «NaN giorni»', () => {
    const adesso = new Date('2026-12-21T12:00:00Z')
    expect(quandoInvitato('2026-12-21T08:00:00Z', adesso)).toBe('Invitato oggi')
    expect(quandoInvitato('2026-12-20T08:00:00Z', adesso)).toBe('Invitato ieri')
    expect(quandoInvitato('2026-12-16T08:00:00Z', adesso)).toBe('Invitato 5 giorni fa')
    expect(quandoInvitato(null, adesso)).toBe('Invitato oggi')
  })

  it('i nominati vengono prima, gli altri restano nel loro ordine', () => {
    const inviti = [{ code: 'A' }, { code: 'B' }, { code: 'C' }, { code: 'D' }]
    expect(ordinaInviti(inviti, { C: 'Luca', D: 'Sara' }).map(x => x.code)).toEqual(['C', 'D', 'A', 'B'])
    expect(ordinaInviti(null, {})).toEqual([])
  })

  it('i nomi sono per utente, tagliati e mai vuoti', () => {
    const s = memoria()
    salvaNomeInvito('u1', 'AAA', '  Luca  ', s)
    salvaNomeInvito('u1', 'BBB', '   ', s)
    salvaNomeInvito('u1', 'CCC', 'x'.repeat(80), s)
    expect(leggiNomiInviti('u1', s)).toEqual({ AAA: 'Luca', CCC: 'x'.repeat(NOME_MASSIMO) })
    expect(leggiNomiInviti('u2', s)).toEqual({})
  })

  it('una memoria rovinata non rompe niente', () => {
    const s = memoria()
    s.setItem('pushfit_nomi_inviti_u1', '[1,2]')
    expect(leggiNomiInviti('u1', s)).toEqual({})
  })

  it('il riassunto della fascia: nomi, numero, e mai «altri 0»', () => {
    const inv = (...c) => c.map(code => ({ code }))
    const nomi = { A: 'Luca', B: 'Sara', C: 'Giulia' }
    expect(riassuntoInviti(inv('A', 'B', 'C', 'X', 'Y'), nomi)).toBe('Luca, Sara e altri 3')
    expect(riassuntoInviti(inv('A', 'B', 'X'), nomi)).toBe('Luca, Sara e un altro')
    expect(riassuntoInviti(inv('A', 'B'), nomi)).toBe('Luca e Sara')
    expect(riassuntoInviti(inv('A', 'X'), nomi)).toBe('Luca e un altro')
    expect(riassuntoInviti(inv('A'), nomi)).toBe('Luca')
    expect(riassuntoInviti(inv('X'), nomi)).toBe('1 invito non ancora usato')
    expect(riassuntoInviti(inv('X', 'Y'), nomi)).toBe('2 inviti non ancora usati')
  })
})
