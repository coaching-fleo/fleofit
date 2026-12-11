import { describe, it, expect } from 'vitest'
import { filtraPresenze, perLettera, inizialiPresenza } from '../presenze'

// La schermata «Presenze» (11/12/2026): ordine, filtri, ricerca, lettere.
const P = (id, nome, cognome) => ({ atleta_id: id, nome, cognome })
const persone = [P('3', 'Sara', 'Villa'), P('1', 'Andrea', 'Conti'), P('2', 'Chiara', 'Fabbri'), P('4', 'Alice', 'Rinaldi')]
const fatti = new Set(['2'])

describe('filtraPresenze', () => {
  it('in ordine alfabetico, coi conti dei filtri', () => {
    const { lista, conti } = filtraPresenze(persone, fatti)
    expect(lista.map(p => p.nome)).toEqual(['Alice', 'Andrea', 'Chiara', 'Sara'])
    expect(conti).toEqual({ tutti: 4, mancano: 3, presenti: 1 })
  })
  it('«Da segnare» e «Presenti»', () => {
    expect(filtraPresenze(persone, fatti, { filtro: 'mancano' }).lista.map(p => p.nome)).toEqual(['Alice', 'Andrea', 'Sara'])
    expect(filtraPresenze(persone, fatti, { filtro: 'presenti' }).lista.map(p => p.nome)).toEqual(['Chiara'])
  })
  it('la ricerca non bada alle maiuscole, e i conti non cambiano', () => {
    const r = filtraPresenze(persone, fatti, { testo: '  VIL ' })
    expect(r.lista.map(p => p.nome)).toEqual(['Sara'])
    expect(r.conti.tutti).toBe(4)
  })
})

describe('perLettera', () => {
  it('raggruppa per iniziale del nome', () => {
    const g = perLettera(filtraPresenze(persone, fatti).lista)
    expect(g.map(x => [x.lettera, x.persone.length])).toEqual([['A', 2], ['C', 1], ['S', 1]])
  })
})

it('le iniziali, anche senza cognome', () => {
  expect(inizialiPresenza(P('1', 'Andrea', 'Conti'))).toBe('AC')
  expect(inizialiPresenza(P('1', 'Andrea', null))).toBe('A')
})
