import { describe, it, expect } from 'vitest'
import {
  giorniSettimana, perGiorno, testoGiorni, testoPosti, assegnabile,
  lezioniDelGiorno, validaClasse, oraBreve, classiFisse, validaLezioneSingola, classiSconosciute,
  giornoClasse, nomeGiorno, pallini,
} from '../centroSettimana'

// Le 9:30 di giovedì 10 dicembre 2026 in Italia (UTC+1).
const adesso = new Date('2026-12-10T09:30:00+01:00')

describe('giorniSettimana', () => {
  it('da lunedì a domenica della settimana del giorno', () => {
    expect(giorniSettimana('2026-12-10')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  })
  it('il lunedì è già il primo, la domenica l\'ultimo', () => {
    expect(giorniSettimana('2026-12-07')[0]).toBe('2026-12-07')
    expect(giorniSettimana('2026-12-13')[0]).toBe('2026-12-07')
  })
  it('la settimana del cambio d\'ora e quella a cavallo dell\'anno', () => {
    expect(giorniSettimana('2026-03-29')[0]).toBe('2026-03-23')
    expect(giorniSettimana('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
})

describe('testi', () => {
  it('testoGiorni', () => {
    expect(testoGiorni([5, 1, 3])).toBe('Lun · Mer · Ven')
    expect(testoGiorni([1, 2, 3, 4, 5])).toBe('Lun–Ven')
    expect(testoGiorni([1, 2, 3, 4, 5, 6, 7])).toBe('Tutti i giorni')
    expect(testoGiorni([7])).toBe('Dom')
  })
  it('testoPosti', () => {
    expect(testoPosti({ posti: 12, prenotati: 8 })).toBe('8/12')
    expect(testoPosti({ posti: 12, prenotati: 12 })).toBe('Piena')
    expect(testoPosti({ posti: 12 })).toBe('0/12')
  })
  it('oraBreve', () => {
    expect(oraBreve('07:00:00')).toBe('07:00')
    expect(oraBreve('18:30')).toBe('18:30')
  })
})

describe('assegnabile', () => {
  it('no a una lezione di ieri', () => {
    expect(assegnabile({ data: '2026-12-09', ora: '18:00:00', annullata: false }, adesso)).toBe(false)
  })
  it('no a una lezione di oggi già cominciata', () => {
    expect(assegnabile({ data: '2026-12-10', ora: '07:00:00', annullata: false }, adesso)).toBe(false)
  })
  it('sì a una lezione di oggi non ancora cominciata', () => {
    expect(assegnabile({ data: '2026-12-10', ora: '18:00:00', annullata: false }, adesso)).toBe(true)
  })
  it('no a una lezione annullata', () => {
    expect(assegnabile({ data: '2026-12-11', ora: '18:00:00', annullata: true }, adesso)).toBe(false)
  })
})

describe('lezioniDelGiorno', () => {
  it('solo quelle assegnabili di quel giorno', () => {
    const lezioni = [
      { id: 'l-07', data: '2026-12-10', ora: '07:00:00', annullata: false },
      { id: 'l-18', data: '2026-12-10', ora: '18:00:00', annullata: false },
      { id: 'l-19x', data: '2026-12-10', ora: '19:00:00', annullata: true },
      { id: 'l-dom', data: '2026-12-11', ora: '18:00:00', annullata: false },
    ]
    expect(lezioniDelGiorno(lezioni, '2026-12-10', adesso)).toEqual(['l-18'])
  })
})

describe('perGiorno', () => {
  it('raggruppa per data e ordina per ora', () => {
    const m = perGiorno([
      { id: 'b', data: '2026-12-10', ora: '18:00:00' },
      { id: 'c', data: '2026-12-11', ora: '07:00:00' },
      { id: 'a', data: '2026-12-10', ora: '07:00:00' },
    ])
    expect(m.get('2026-12-10').map(l => l.id)).toEqual(['a', 'b'])
    expect(m.get('2026-12-11').map(l => l.id)).toEqual(['c'])
  })
})

describe('validaClasse', () => {
  it('tutti i campi sbagliati', () => {
    expect(validaClasse({ nome: ' ', giorni: [], ora: '25:00', durata_min: 10, posti: 0 }))
      .toEqual({ nome: expect.any(String), giorni: expect.any(String), ora: expect.any(String), durata_min: expect.any(String), posti: expect.any(String) })
  })
  it('una classe valida', () => {
    expect(validaClasse({ nome: 'WOD', giorni: [1], ora: '07:00', durata_min: 60, posti: 12 })).toEqual({})
  })
  it('ai limiti: 40 caratteri, 240 minuti, 500 posti', () => {
    expect(validaClasse({ nome: 'x'.repeat(40), giorni: [1, 7], ora: '23:59', durata_min: 240, posti: 500 })).toEqual({})
    expect(Object.keys(validaClasse({ nome: 'x'.repeat(41), giorni: [1], ora: '07:00', durata_min: 241, posti: 501 }))).toEqual(['nome', 'durata_min', 'posti'])
    expect(Object.keys(validaClasse({ nome: 'WOD', giorni: [0, 8], ora: '7', durata_min: 15, posti: 1 }))).toEqual(['giorni', 'ora'])
  })
})

describe('classiFisse', () => {
  it('toglie le classi delle lezioni singole', () => {
    expect(classiFisse([{ id: 'a', singola: false }, { id: 'b', singola: true }])).toEqual([{ id: 'a', singola: false }])
  })
})

describe('validaLezioneSingola', () => {
  const ora = new Date('2026-12-10T08:30:00Z') // 09:30 a Roma
  const buona = { nome: 'WOD', data: '2026-12-10', ora: '18:00', durata_min: 60, posti: 12 }
  it('una lezione buona non ha errori', () => {
    expect(validaLezioneSingola(buona, ora)).toEqual({})
  })
  it('un giorno passato è un errore sulla data', () => {
    expect(validaLezioneSingola({ ...buona, data: '2026-12-09' }, ora).data).toBe('Scegli un giorno da oggi in poi')
  })
  it('oggi, un\'ora già passata è un errore sull\'ora', () => {
    expect(validaLezioneSingola({ ...buona, ora: '09:00' }, ora).ora).toBe("Quest'ora è già passata")
  })
  it('stessi testi di validaClasse per nome, durata e posti', () => {
    const e = validaLezioneSingola({ ...buona, nome: '', durata_min: 5, posti: 0 }, ora)
    expect(e).toMatchObject({ nome: 'Scrivi un nome', durata_min: 'Fra 15 e 240 minuti', posti: 'Fra 1 e 500 posti' })
    expect(e.giorni).toBeUndefined()
  })
})

describe('classiSconosciute', () => {
  const classi = [{ id: 'k1' }, { id: 'k2' }]
  it('gli id nominati dalle lezioni e non fra le classi, ordinati e senza doppi', () => {
    const lezioni = [{ classe_id: 'k9' }, { classe_id: 'k1' }, { classe_id: 'k3' }, { classe_id: 'k9' }, { classe_id: null }]
    expect(classiSconosciute(lezioni, classi)).toEqual(['k3', 'k9'])
  })
  it('tutte note, o classi/lezioni non ancora lette: vuoto', () => {
    expect(classiSconosciute([{ classe_id: 'k2' }], classi)).toEqual([])
    expect(classiSconosciute([{ classe_id: 'k9' }], null)).toEqual([])
    expect(classiSconosciute(null, classi)).toEqual([])
  })
})

describe('giornoClasse e nomeGiorno', () => {
  it('il giorno della classe dalla data: lunedì 1 … domenica 7', () => {
    expect(giornoClasse('2026-12-14')).toBe(1)
    expect(giornoClasse('2026-12-15')).toBe(2)
    expect(giornoClasse('2026-12-20')).toBe(7)
  })
  it('il nome intero, minuscolo', () => {
    expect(nomeGiorno(2)).toBe('martedì')
    expect(nomeGiorno(7)).toBe('domenica')
  })
})

describe('pallini del mese', () => {
  const L = (id, data, ora, extra = {}) => ({ id, data, ora, annullata: false, workout: null, ...extra })
  it('giallo («da-fare») se c\'è una lezione ancora assegnabile senza workout', () => {
    const m = pallini([L('a', '2026-12-15', '18:00:00')], [], adesso)
    expect(m.get('2026-12-15')).toBe('da-fare')
  })
  it('niente se tutte hanno il workout, se è passata o annullata', () => {
    const m = pallini([
      L('a', '2026-12-15', '18:00:00', { workout: { id: 'w' } }),
      L('b', '2026-12-09', '18:00:00'),
      L('c', '2026-12-10', '07:00:00'),
      L('d', '2026-12-16', '18:00:00', { annullata: true }),
    ], [], adesso)
    expect(m.size).toBe(0)
  })
  it('grigio («chiuso») se tutto il box è chiuso, anche con lezioni da fare', () => {
    const m = pallini([L('a', '2026-12-24', '18:00:00')], [{ id: 'z', data: '2026-12-24', classe_id: null }], adesso)
    expect(m.get('2026-12-24')).toBe('chiuso')
  })
  it('chiusa solo una classe: il giorno non è «chiuso»', () => {
    const m = pallini([], [{ id: 'z', data: '2026-12-24', classe_id: 'k1' }], adesso)
    expect(m.has('2026-12-24')).toBe(false)
  })
})
