import { describe, it, expect } from 'vitest'
import { metricheOrologio, segnaliPeriodo, risposteComeStai, peggioramento } from '../recupero'
import { settimaneDelPeriodo } from '../../analisi'
import { aggiungiGiorni } from '../../recuperoGarmin'

// Mercoledì: l'ultima delle quattro settimane è in corso.
const OGGI = new Date(2026, 11, 23, 12)
const settimane = settimaneDelPeriodo(4, OGGI)
const DA = settimane[0].da // 2026-11-30

const giornata = (giorno, { ore = 7.5, hrv = 60, fc = 50 } = {}) => ({
  giorno, sonno: { ore }, hrv: { media_notte: hrv }, giornata: { fc_riposo: fc },
})
const giorni = (da, n, dati) => Array.from({ length: n }, (_, i) => giornata(aggiungiGiorni(da, i), dati))
const PRIMA = giorni(aggiungiGiorni(DA, -28), 28)
const di = (lista, chiave) => lista.find(m => m.chiave === chiave)
const risposta = (giorno, dati = {}) => ({ giorno, sonno: 4, energia: 4, dolori: 4, stress: 4, ...dati })

describe('metricheOrologio', () => {
  it('fa la media della settimana e la confronta con i 28 giorni prima', () => {
    const m = metricheOrologio([...PRIMA, ...giorni(DA, 7, { ore: 6.5, hrv: 50, fc: 57 })], settimane)
    expect(di(m, 'hrv')).toMatchObject({ abituale: 60, periodo: 50, soglia: 54 })
    expect(di(m, 'hrv').punti.map(p => p.valore)).toEqual([50, null, null, null])
    expect(di(m, 'fc')).toMatchObject({ abituale: 50, soglia: 55 })
    expect(di(m, 'sonno')).toMatchObject({ abituale: 7.5, periodo: 6.5, soglia: 6 })
  })

  it('la fascia ha un solo limite: HRV e sonno verso il basso, battito verso l’alto', () => {
    const m = metricheOrologio([...PRIMA, ...giorni(DA, 7, { hrv: 90, fc: 40 })], settimane)
    expect(di(m, 'hrv').fascia[0]).toBe(54)
    expect(di(m, 'hrv').fascia[1]).toBeGreaterThan(90)
    expect(di(m, 'fc').fascia[1]).toBe(55)
    expect(di(m, 'fc').fascia[0]).toBeLessThan(40)
  })

  it('una settimana con meno di tre giorni di dato non ha un valore', () => {
    const m = metricheOrologio([...PRIMA, ...giorni(DA, 2), ...giorni(aggiungiGiorni(DA, 7), 3)], settimane)
    expect(di(m, 'sonno').punti.map(p => p.valore)).toEqual([null, 7.5, null, null])
  })

  it('senza riferimento non c’è fascia, tranne il sonno che ha una soglia fissa', () => {
    const m = metricheOrologio(giorni(DA, 7), settimane)
    expect(di(m, 'hrv')).toMatchObject({ abituale: null, soglia: null, fascia: null })
    expect(di(m, 'fc').fascia).toBeNull()
    expect(di(m, 'sonno').abituale).toBeNull()
    expect(di(m, 'sonno').fascia[0]).toBe(6)
  })

  it('zero ore di sonno sono un dato che manca', () => {
    const m = metricheOrologio(giorni(DA, 7, { ore: 0 }), settimane)
    expect(di(m, 'sonno').punti[0].valore).toBeNull()
    expect(di(m, 'sonno').periodo).toBeNull()
  })

  it('la settimana in corso si vede ma non entra nella media del periodo', () => {
    const m = metricheOrologio([...giorni(DA, 7, { ore: 8 }), ...giorni(settimane[3].da, 3, { ore: 5 })], settimane)
    expect(di(m, 'sonno').punti[3]).toMatchObject({ valore: 5, corrente: true })
    expect(di(m, 'sonno').periodo).toBe(8)
  })
})

describe('segnaliPeriodo', () => {

  it('i segnali ci sono solo se il periodo finisce oggi', () => {
    const righe = [...giorni(DA, 21), ...giorni('2026-12-21', 3, { ore: 5 })]
    expect(segnaliPeriodo(righe, settimane, OGGI).map(s => s.tipo)).toEqual(['sonno'])
    expect(segnaliPeriodo(righe, settimane.slice(0, 3), OGGI)).toEqual([])
  })
})

describe('risposteComeStai', () => {
  it('tiene separate le quattro domande, con parola e numero di risposte', () => {
    const r = risposteComeStai([risposta(DA, { dolori: 1 }), risposta(aggiungiGiorni(DA, 1), { dolori: 2 })], settimane)
    expect(r.map(d => d.chiave)).toEqual(['sonno', 'energia', 'dolori', 'stress'])
    expect(di(r, 'dolori').celle[0]).toMatchObject({ valore: 1.5, risposte: 2, livello: 2, parola: 'Parecchi' })
    expect(di(r, 'dolori').celle[1]).toMatchObject({ valore: null, risposte: 0, livello: null, parola: null })
    expect(di(r, 'sonno').risposte).toBe(2)
  })

  it('una domanda saltata non conta', () => {
    const r = risposteComeStai([risposta(DA, { stress: null })], settimane)
    expect(di(r, 'stress').risposte).toBe(0)
  })
})

describe('peggioramento', () => {
  const prima = [0, 2, 4].map(i => risposta(aggiungiGiorni(DA, i)))
  const dopo = (dati, n = 3) => Array.from({ length: n }, (_, i) => risposta(aggiungiGiorni(DA, 14 + i), dati))

  it('sceglie la domanda che cala di più', () => {
    expect(peggioramento([...prima, ...dopo({ energia: 3, dolori: 2 })], settimane))
      .toMatchObject({ chiave: 'dolori', calo: 2, parolaPrima: 'Pochi', parolaDopo: 'Parecchi', risposte: [3, 3] })
  })
  it('vale da un punto esatto in su', () => {
    expect(peggioramento([...prima, ...dopo({ energia: 3 })], settimane)?.chiave).toBe('energia')
    expect(peggioramento([...prima, ...dopo({ energia: 3 }, 2), risposta(aggiungiGiorni(DA, 17))], settimane)).toBeNull()
  })
  it('tace con meno di tre risposte in una metà, o se migliora', () => {
    expect(peggioramento([...prima, ...dopo({ energia: 1 }, 2)], settimane)).toBeNull()
    expect(peggioramento([...prima, ...dopo({ energia: 5 })], settimane)).toBeNull()
    expect(peggioramento([], settimane)).toBeNull()
  })
  it('non guarda la settimana in corso', () => {
    const inCorso = [0, 1, 2].map(i => risposta(aggiungiGiorni(settimane[3].da, i), { energia: 1 }))
    expect(peggioramento([...prima, ...inCorso], settimane)).toBeNull()
  })
})

