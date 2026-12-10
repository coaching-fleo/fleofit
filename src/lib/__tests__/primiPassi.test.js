import { describe, it, expect } from 'vitest'
import { primiPassi, contaPassi, etichettaLibero, disciplinaLibera, DISCIPLINE_LIBERE } from '../primiPassi'
import { generaTitolo } from '../workoutTitle'

// La Home senza coach (proposta D, 10/12/2026): i passi e le tessere.
describe('primiPassi', () => {
  it('niente fatto: il prossimo è il primo, e il contatore non scrive zero', () => {
    const s = primiPassi()
    expect(s.fatti).toBe(0)
    expect(s.prossimo).toBe('primo')
    expect(contaPassi(s)).toBe('3 passi')
  })

  it('solo l\'orologio: «1 di 3», il prossimo resta il primo allenamento', () => {
    const s = primiPassi({ orologio: true })
    expect(contaPassi(s)).toBe('1 di 3')
    expect(s.prossimo).toBe('primo')
  })

  it('primo e obiettivo: il prossimo è l\'orologio', () => {
    const s = primiPassi({ primo: true, obiettivo: true })
    expect(contaPassi(s)).toBe('2 di 3')
    expect(s.prossimo).toBe('orologio')
  })

  it('tutti: nessun prossimo', () => {
    expect(primiPassi({ primo: true, obiettivo: true, orologio: true }).prossimo).toBeNull()
  })
})

describe('le tessere', () => {
  it('sono le quattro categorie dell\'app, nell\'ordine della proposta D', () => {
    expect(DISCIPLINE_LIBERE.map(d => d.id)).toEqual(['Hyrox', 'Running', 'Gym', 'Custom'])
  })

  it('il titolo generato porta la disciplina; «Altro» e nessuna tessera quello di sempre', () => {
    const giorno = new Date('2026-12-10T10:00:00')
    expect(generaTitolo(giorno, [], etichettaLibero('Running'))).toBe('Corsa · gio 10 dic')
    expect(generaTitolo(giorno, [], etichettaLibero('Custom'))).toBe('Allenamento libero · gio 10 dic')
    expect(generaTitolo(giorno, [], etichettaLibero(null))).toBe('Allenamento libero · gio 10 dic')
    expect(disciplinaLibera('Nuoto')).toBeNull()
  })
})
