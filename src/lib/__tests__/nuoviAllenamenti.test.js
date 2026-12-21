import { describe, it, expect } from 'vitest'
import { testoNuoviAllenamenti, periodoNuovi, testoNuovoSingolo } from '../../../supabase/functions/send-reminders/testi.ts'

// Più allenamenti assegnati in un giro = UNA notifica per atleta (21/12/2026).
// Prima: una per allenamento (11 in un giorno a un atleta, 13/12/2026), poi
// una per atleta ma col titolo del solo primo («ti ha assegnato: X»).

const riga = (data, extra = {}) => ({ completed_date: data, workouts: { title: 'X', sections: { category: 'Hyrox' } }, ...extra })
const gara = (data) => riga(data, { workouts: { title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true } } })

describe('periodoNuovi', () => {
  it('stesso mese, giorni diversi', () => {
    expect(periodoNuovi(['2026-12-14', '2026-12-20', '2026-12-16'])).toBe('dal 14 al 20 dicembre')
  })
  it('mesi diversi', () => {
    expect(periodoNuovi(['2026-12-28', '2027-01-03'])).toBe('dal 28 dicembre al 3 gennaio')
  })
  it('un giorno solo', () => {
    expect(periodoNuovi(['2026-12-14', '2026-12-14'])).toBe('per il 14 dicembre')
  })
  it('date non leggibili: niente periodo', () => {
    expect(periodoNuovi(['', 'ciao'])).toBe('')
  })
})

describe('testoNuoviAllenamenti', () => {
  it('solo allenamenti', () => {
    expect(testoNuoviAllenamenti([riga('2026-12-14'), riga('2026-12-15'), riga('2026-12-20')])).toEqual({
      title: 'Nuovi allenamenti',
      bodyMsg: 'Il coach ti ha caricato 3 allenamenti, dal 14 al 20 dicembre.',
    })
  })
  it('allenamenti e una gara', () => {
    expect(testoNuoviAllenamenti([riga('2026-12-14'), riga('2026-12-15'), gara('2026-12-20')]).bodyMsg)
      .toBe('Il coach ti ha caricato 2 allenamenti e una gara, dal 14 al 20 dicembre.')
  })
  it('un allenamento e due gare', () => {
    expect(testoNuoviAllenamenti([riga('2026-12-14'), gara('2026-12-15'), gara('2026-12-20')]).bodyMsg)
      .toBe('Il coach ti ha caricato un allenamento e 2 gare, dal 14 al 20 dicembre.')
  })
  it('solo gare', () => {
    expect(testoNuoviAllenamenti([gara('2026-12-14'), gara('2027-01-10')])).toEqual({
      title: 'Nuove gare in calendario',
      bodyMsg: 'Il coach ha aggiunto 2 gare al tuo calendario, dal 14 dicembre al 10 gennaio.',
    })
  })
  it('senza date leggibili non lascia una virgola appesa', () => {
    expect(testoNuoviAllenamenti([riga(''), riga('')]).bodyMsg).toBe('Il coach ti ha caricato 2 allenamenti.')
  })
})

describe('testoNuovoSingolo', () => {
  it('il testo di sempre, byte per byte', () => {
    expect(testoNuovoSingolo({ title: 'Engine', sections: { category: 'Hyrox' } })).toEqual({
      title: 'Nuovo Allenamento! 🏋️‍♂️',
      bodyMsg: "Il coach ti ha appena assegnato: Engine. Dai un'occhiata!",
    })
    expect(testoNuovoSingolo({ title: 'Hyrox Milano', sections: { category: 'Event' } })).toEqual({
      title: 'Nuovo Obiettivo in Calendario 🏁',
      bodyMsg: 'Il coach ha aggiunto al tuo calendario: Hyrox Milano. Preparati!',
    })
  })
})

// La Edge Function non ha test che la eseguano: questi leggono il sorgente.
describe('send-reminders, il modo immediate con più righe', async () => {
  const { readFileSync } = await import('node:fs')
  const sorgente = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8')
  const inizio = sorgente.indexOf("if (mode === 'immediate' && idsNuovi.length > 1)")
  const ramo = sorgente.slice(inizio, sorgente.indexOf("if (mode === 'immediate' && body.record_id)"))

  it('esiste, e viene PRIMA del ramo di una riga sola', () => {
    expect(inizio).toBeGreaterThan(-1)
    expect(ramo.length).toBeGreaterThan(0)
  })
  it('un coach avvisa solo i suoi atleti', () => {
    expect(ramo).toMatch(/coachPuoSuAtleta\(/)
  })
  it('una notifica per atleta, col riepilogo', () => {
    expect(ramo).toMatch(/perAtleta\(ammesse\)/)
    expect(ramo).toMatch(/testoNuoviAllenamenti\(/)
  })
})
