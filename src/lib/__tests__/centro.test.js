import { describe, it, expect } from 'vitest'
import { TOLLERANZA_GIORNI, statoAbbonamento, oggiRoma, tipoAtleta, postiLiberi, lezioneIniziata, ordinaScadenze, validaRinnovo } from '../centro'

// Il Centro (box, palestre): scadenza con 3 giorni di tolleranza, i giorni
// contati in Italia, che tipo di atleta è chi apre l'app.
// Spec: docs/superpowers/specs/2026-12-05-centro-design.md §9.
// Le stesse regole stanno in SQL (atleta_attivo, centro_atleti): devono coincidere.

describe('statoAbbonamento', () => {
  it('la tolleranza è di 3 giorni', () => expect(TOLLERANZA_GIORNI).toBe(3))
  it('senza scadenza non scade mai', () => expect(statoAbbonamento(null, '2026-12-05')).toBe('attivo'))
  it('il giorno della scadenza è ancora attivo', () => expect(statoAbbonamento('2026-12-05', '2026-12-05')).toBe('attivo'))
  it('dal giorno dopo è scaduto', () => expect(statoAbbonamento('2026-12-05', '2026-12-06')).toBe('scaduto'))
  it('il 3° giorno è ancora tolleranza', () => expect(statoAbbonamento('2026-12-05', '2026-12-08')).toBe('scaduto'))
  it('dal 4° giorno è sospeso', () => expect(statoAbbonamento('2026-12-05', '2026-12-09')).toBe('sospeso'))
  it('attraversa il mese', () => expect(statoAbbonamento('2026-11-29', '2026-12-03')).toBe('sospeso'))
  it('attraversa il cambio dell\'ora (fine ottobre)', () => expect(statoAbbonamento('2026-10-24', '2026-10-27')).toBe('scaduto'))
})

describe('oggiRoma', () => {
  it('alle 23:30 UTC del 5 dicembre a Roma è già il 6', () =>
    expect(oggiRoma(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06'))
  it('in estate (UTC+2) le 22:30 UTC sono già il giorno dopo', () =>
    expect(oggiRoma(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02'))
  it('alle 22:30 UTC d\'inverno è ancora lo stesso giorno', () =>
    expect(oggiRoma(new Date('2026-12-05T22:30:00Z'))).toBe('2026-12-05'))
})

describe('tipoAtleta', () => {
  it.each([
    [{ haCoach: false, centri: 0 }, 'nessuno'], [{ haCoach: true, centri: 0 }, 'personal'],
    [{ haCoach: false, centri: 2 }, 'solo-centro'], [{ haCoach: true, centri: 1 }, 'entrambi'],
  ])('%o → %s', (input, atteso) => expect(tipoAtleta(input)).toBe(atteso))
})

describe('postiLiberi', () => {
  it('i posti meno i prenotati', () => expect(postiLiberi({ posti: 12, prenotati: 5 })).toBe(7))
  it('mai negativo', () => expect(postiLiberi({ posti: 10, prenotati: 12 })).toBe(0))
})

describe('lezioneIniziata', () => {
  it('la lezione delle 9 a Roma è iniziata alle 8:00 UTC d\'inverno', () =>
    expect(lezioneIniziata({ data: '2026-12-05', ora: '09:00:00' }, new Date('2026-12-05T08:00:00Z'))).toBe(true))
  it('non ancora alle 7:59 UTC', () =>
    expect(lezioneIniziata({ data: '2026-12-05', ora: '09:00' }, new Date('2026-12-05T07:59:00Z'))).toBe(false))
  it('d\'estate le 9 di Roma sono le 7 UTC', () =>
    expect(lezioneIniziata({ data: '2026-07-01', ora: '09:00' }, new Date('2026-07-01T07:00:00Z'))).toBe(true))
})

describe('ordinaScadenze', () => {
  it('sospesi, poi scaduti dal più vecchio, poi gli altri per cognome', () => {
    const r = ordinaScadenze([
      { stato: 'attivo', cognome: 'Bianchi' }, { stato: 'scaduto', scadenza: '2026-12-04', cognome: 'Z' },
      { stato: 'sospeso', scadenza: '2026-11-20', cognome: 'Rossi' }, { stato: 'scaduto', scadenza: '2026-12-02', cognome: 'A' },
      { stato: 'attivo', cognome: 'Arno' },
    ])
    expect(r.map(a => a.cognome)).toEqual(['Rossi', 'A', 'Z', 'Arno', 'Bianchi'])
  })
  it('non cambia l\'array che riceve', () => {
    const lista = [{ stato: 'attivo', cognome: 'B' }, { stato: 'sospeso', cognome: 'A' }]
    ordinaScadenze(lista)
    expect(lista[0].cognome).toBe('B')
  })
})

describe('validaRinnovo (piano 4)', () => {
  it('da oggi in avanti va bene', () => {
    expect(validaRinnovo('2026-12-05', '2026-12-05')).toBeNull()
    expect(validaRinnovo('2027-01-05', '2026-12-05')).toBeNull()
  })
  it('una data passata o vuota no', () => {
    expect(validaRinnovo('2026-12-04', '2026-12-05')).toBe('Scegli una data da oggi in avanti.')
    expect(validaRinnovo('', '2026-12-05')).toBe('Scegli una data da oggi in avanti.')
    expect(validaRinnovo('05/12/2026', '2026-12-05')).toBe('Scegli una data da oggi in avanti.')
  })
})
