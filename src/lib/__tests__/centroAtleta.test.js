import { describe, it, expect } from 'vitest'
import { statoLezione, testoPostiLiberi, testoEsito, prossimaLezione, workoutDellaRiga, lezioniVisibiliAtleta } from '../centroAtleta'

// La logica dell'atleta del centro (piano 3, Task 1).

// 09:00 di Roma dell'8 dicembre (inverno: UTC+1).
const adesso = new Date('2026-12-08T08:00:00Z')
const base = { data: '2026-12-08', ora: '18:30:00', posti: 12, prenotati: 3, prenotato: false, annullata: false }
const attivo = { stato: 'attivo', adesso }

describe('statoLezione', () => {
  it('libera, piena, prenotato, cominciata, annullata', () => {
    expect(statoLezione(base, attivo)).toBe('libera')
    expect(statoLezione({ ...base, prenotati: 12 }, attivo)).toBe('piena')
    expect(statoLezione({ ...base, prenotato: true, prenotati: 12 }, attivo)).toBe('prenotato')
    expect(statoLezione({ ...base, ora: '08:30:00', prenotato: true }, attivo)).toBe('cominciata')
    expect(statoLezione({ ...base, annullata: true, prenotato: true }, attivo)).toBe('annullata')
  })
  it('il sospeso non può prenotare, ma resta prenotato se lo era', () => {
    expect(statoLezione(base, { stato: 'sospeso', adesso })).toBe('sospeso')
    expect(statoLezione({ ...base, prenotato: true }, { stato: 'sospeso', adesso })).toBe('prenotato')
  })
  it('lo scaduto (3 giorni di tolleranza) prenota ancora', () => {
    expect(statoLezione(base, { stato: 'scaduto', adesso })).toBe('libera')
  })
})

describe('testi', () => {
  it('i posti', () => {
    expect(testoPostiLiberi({ posti: 12, prenotati: 11 })).toBe('1 posto libero')
    expect(testoPostiLiberi({ posti: 12, prenotati: 3 })).toBe('9 posti liberi')
    expect(testoPostiLiberi({ posti: 12, prenotati: 14 })).toBe('Piena')
  })
  it('gli esiti', () => {
    expect(testoEsito('ok', { azione: 'prenota', centro: 'X' })).toBeNull()
    expect(testoEsito('piena', { azione: 'prenota', centro: 'X' })).toBe('La lezione si è appena riempita.')
    expect(testoEsito('chiusa', { azione: 'prenota', centro: 'X' })).toBe('La lezione è già cominciata o è stata annullata.')
    expect(testoEsito('non_attivo', { azione: 'prenota', centro: 'CrossFit Torino' }))
      .toBe('Il tuo abbonamento risulta scaduto: chiedi a CrossFit Torino di aggiornare la data.')
    expect(testoEsito('chiusa', { azione: 'cancella', centro: 'X' })).toBe('La lezione è già cominciata: non si può più cancellare.')
  })
})

describe('prossimaLezione', () => {
  it('salta annullate, cominciate e non prenotate', () => {
    const lez = [
      { ...base, id: 'dopo', data: '2026-12-09', ora: '07:00:00', prenotato: true },
      { ...base, id: 'cominciata', ora: '08:00:00', prenotato: true },
      { ...base, id: 'annullata', ora: '12:00:00', prenotato: true, annullata: true },
      { ...base, id: 'non-mia', ora: '10:00:00' },
      { ...base, id: 'oggi', ora: '18:30:00', prenotato: true },
    ]
    expect(prossimaLezione(lez, adesso).id).toBe('oggi')
    expect(prossimaLezione(lez.filter(l => l.id !== 'oggi'), adesso).id).toBe('dopo')
    expect(prossimaLezione([], adesso)).toBeNull()
  })
})

describe('workoutDellaRiga', () => {
  it('lezione → workout_lezione, mai il segnaposto', () => {
    const seg = { id: 'seg', title: 'Allenamento al X' }
    const vero = { id: 'w', title: 'WOD' }
    expect(workoutDellaRiga({ lezione_id: 'l1', workouts: seg }, null)).toBeNull()
    expect(workoutDellaRiga({ lezione_id: 'l1', workouts: seg }, vero)).toBe(vero)
    expect(workoutDellaRiga({ lezione_id: null, workouts: seg }, vero)).toBe(seg)
  })
})

describe('lezioniVisibiliAtleta', () => {
  it('toglie le annullate da una chiusura, tiene le altre', () => {
    const a = { id: 'a', annullata: true, chiusura_id: null }
    const b = { id: 'b', annullata: true, chiusura_id: 'z' }
    const c = { id: 'c', annullata: false, chiusura_id: 'z' }
    expect(lezioniVisibiliAtleta([a, b, c])).toEqual([a, c])
  })
})
