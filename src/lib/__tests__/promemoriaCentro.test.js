import { describe, it, expect } from 'vitest'
import { saltaPromemoria } from '../../../supabase/functions/send-reminders/centro.ts'

// Il promemoria del mattino e della sera (send-reminders) è del coach personal.
// Una lezione del centro non c'è nella lettura (`.is('lezione_id', null)`):
// senza questa regola chi quel giorno ha solo una lezione riceveva «Giorno di
// Rest», e l'atleta solo centro lo riceveva ogni giorno (revisione del piano 3).

const vuoto = { assegnato: false, conLezione: new Set(), delCentro: new Set(), conCoach: new Set() }

describe('saltaPromemoria', () => {
  it('chi ha un allenamento del personal lo riceve sempre', () => {
    expect(saltaPromemoria('a', { ...vuoto, assegnato: true, conLezione: new Set(['a']), delCentro: new Set(['a']) })).toBe(false)
  })
  it('chi quel giorno ha solo una lezione: niente «Giorno di Rest»', () => {
    expect(saltaPromemoria('a', { ...vuoto, conLezione: new Set(['a']), conCoach: new Set(['a']) })).toBe(true)
  })
  it('l\'atleta solo centro non riceve il promemoria del personal', () => {
    expect(saltaPromemoria('a', { ...vuoto, delCentro: new Set(['a']) })).toBe(true)
  })
  it('centro + personal senza niente quel giorno: il «Giorno di Rest» di sempre', () => {
    expect(saltaPromemoria('a', { ...vuoto, delCentro: new Set(['a']), conCoach: new Set(['a']) })).toBe(false)
  })
  it('chi non c\'entra col centro: come oggi', () => {
    expect(saltaPromemoria('a', vuoto)).toBe(false)
  })
})
