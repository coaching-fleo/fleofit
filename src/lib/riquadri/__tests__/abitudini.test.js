import { describe, it, expect } from 'vitest'
import { settimaneDelPeriodo } from '../../analisi'
import { abitudiniDi, giornoCritico, giorniDellaSettimana, sedutePeriodo } from '../abitudini'

const OGGI = new Date(2026, 9, 14, 10) // mercoledì 14 ottobre 2026
const SETTIMANE = settimaneDelPeriodo(4, OGGI) // da lunedì 21 settembre
const ATLETA = { id: 'at', name: 'Sara', notes: null }

const riga = (id, data, extra = {}) => ({
  id, athlete_id: 'at', completed_date: data, status: 'completed', notes: null,
  workouts: { id: `w-${id}`, title: `Seduta ${id}`, sections: { category: 'Hyrox', blocks: [] } }, ...extra,
})
const saltata = (id, data, extra = {}) => riga(id, data, { status: 'pending', ...extra })
const di = (category, extra = {}) => ({ workouts: { id: 'w', title: 'Titolo', sections: { category, ...extra } } })
const calcola = (righe, extra = {}) => abitudiniDi({ atleta: ATLETA, righe, settimane: SETTIMANE, ...extra })
const giorno = (esito, i) => esito.giorni[i]

describe('quando si allena', () => {
  it('conta fatte e saltate dal lunedì alla domenica', () => {
    const e = calcola([riga('a', '2026-10-05'), saltata('b', '2026-10-12'), riga('c', '2026-10-11')])
    expect(e.giorni.map(g => g.nome)).toEqual(['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'])
    expect(giorno(e, 0)).toMatchObject({ fatte: 1, saltate: 1, totale: 2 })
    expect(giorno(e, 6)).toMatchObject({ fatte: 1, saltate: 0, totale: 1 })
  })

  it('oggi non fatto non è saltato, oggi fatto conta', () => {
    expect(giorno(calcola([saltata('a', '2026-10-14')]), 2).totale).toBe(0)
    expect(giorno(calcola([riga('a', '2026-10-14')]), 2)).toMatchObject({ fatte: 1, totale: 1 })
  })

  it('giorni futuri e settimane fuori dal periodo restano fuori', () => {
    expect(calcola([saltata('a', '2026-10-16'), saltata('b', '2026-09-20')]).categorie).toEqual([])
  })

  it('le gare non sono allenamenti, nemmeno col solo isEvent', () => {
    const e = calcola([
      saltata('a', '2026-10-05', di('Event')),
      saltata('b', '2026-10-06', di('Custom', { isEvent: true })),
    ])
    expect(e.categorie).toEqual([])
  })

  it('le settimane in pausa non contano come saltate', () => {
    const atleta = { ...ATLETA, notes: '[PAUSA: 2026-10-07]' }
    const e = calcola([saltata('a', '2026-10-01'), saltata('b', '2026-10-08'), saltata('c', '2026-10-12')], { atleta })
    expect(e.categorie[0]).toMatchObject({ saltate: 1, totale: 1 })
  })

  it('non muta le righe', () => {
    const righe = Object.freeze([Object.freeze(riga('b', '2026-10-06')), Object.freeze(riga('a', '2026-10-05'))])
    expect(() => calcola(righe)).not.toThrow()
  })
})

describe('il giorno critico', () => {
  const giorni = (fatte, saltate) => giorniDellaSettimana([
    ...Array.from({ length: fatte }, (_, i) => riga(`f${i}`, '2026-10-08')),
    ...Array.from({ length: saltate }, (_, i) => saltata(`s${i}`, '2026-10-08')),
  ])
  it('vuole almeno tre sedute', () => {
    expect(giornoCritico(giorni(0, 2))).toBeNull()
    expect(giornoCritico(giorni(0, 3))).toMatchObject({ nome: 'giovedì', saltate: 3, totale: 3 })
  })
  it('vuole almeno il 40% di saltate', () => {
    expect(giornoCritico(giorni(3, 2))).toMatchObject({ saltate: 2, totale: 5 })
    expect(giornoCritico(giorni(5, 3))).toBeNull()
  })
  it('fra due giorni prende quello con la quota più alta', () => {
    const lunedi = [riga('1', '2026-10-05'), riga('2', '2026-10-05'), saltata('3', '2026-10-05'), saltata('4', '2026-10-05')]
    const venerdi = [riga('5', '2026-10-09'), saltata('6', '2026-10-09'), saltata('7', '2026-10-09')]
    expect(giornoCritico(giorniDellaSettimana([...lunedi, ...venerdi])).nome).toBe('venerdì')
  })
})

describe('cosa salta', () => {
  it('conta per categoria, solo quelle presenti, coi nomi del coach', () => {
    const e = calcola([
      riga('a', '2026-10-05', di('Running')), saltata('b', '2026-10-06', di('Running')),
      riga('c', '2026-10-07', di('Autonomo')),
    ])
    expect(e.categorie.map(c => [c.nome, c.fatte, c.totale])).toEqual([['Corsa', 1, 2], ['Libero', 1, 1]])
  })
})

describe('cosa piace', () => {
  it('nessuna risposta è null, non zero', () => {
    const e = calcola([riga('a', '2026-10-05', { notes: '[RPE: 7/10]\nbene' })])
    expect(e.gradimento).toBeNull()
  })
})

it('senza dati non rompe', () => {
  expect(sedutePeriodo({ atleta: ATLETA, righe: [], settimane: SETTIMANE }).contate).toEqual([])
  expect(calcola([]).critico).toBeNull()
})
