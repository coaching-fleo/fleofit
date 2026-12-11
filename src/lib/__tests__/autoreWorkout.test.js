import { describe, it, expect } from 'vitest'
import { testoAutore, leggiAutore } from '../autoreWorkout'

function finto({ atleta, erroreAtleta, staff, erroreStaff }) {
  return {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: atleta ?? null, error: erroreAtleta ?? null }) }) }) }),
    rpc: async () => ({ data: staff ?? null, error: erroreStaff ?? null }),
  }
}

describe('testoAutore', () => {
  it('nessun autore: nessuna riga', () => {
    expect(testoAutore({ creatoDa: null, utente: 'a' })).toBeNull()
  })
  it("l'admin stesso: «Creato da te»", () => {
    expect(testoAutore({ creatoDa: 'a', utente: 'a' })).toBe('Creato da te')
  })
  it('il nome prima, poi l\'email', () => {
    expect(testoAutore({ creatoDa: 'b', utente: 'a', nome: 'Marco Rossi', email: 'm@x.it' })).toBe('Creato da Marco Rossi')
    expect(testoAutore({ creatoDa: 'b', utente: 'a', nome: ' ', email: 'm@x.it' })).toBe('Creato da m@x.it')
  })
  it('autore non letto: nessuna riga, mai un nome inventato', () => {
    expect(testoAutore({ creatoDa: 'b', utente: 'a' })).toBeNull()
  })
})

describe('leggiAutore', () => {
  it('prende il nome dalla riga athletes', async () => {
    expect(await leggiAutore(finto({ atleta: { name: 'Marco', surname: 'Rossi' } }), 'b'))
      .toEqual({ nome: 'Marco Rossi', email: null })
  })
  it('senza riga athletes ripiega su elenco_staff', async () => {
    const s = finto({ staff: [{ user_id: 'b', nome: null, email: 'coach@x.it' }] })
    expect(await leggiAutore(s, 'b')).toEqual({ nome: null, email: 'coach@x.it' })
  })
  it('letture fallite: vuoto, senza errori', async () => {
    const s = finto({ erroreAtleta: { message: 'no' }, erroreStaff: { message: 'no' } })
    expect(await leggiAutore(s, 'b')).toEqual({ nome: null, email: null })
  })
})
