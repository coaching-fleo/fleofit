import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// Nessun promemoria del mattino per le lezioni del centro (piano 3, Task 8).
// La lezione si prenota e ha la sua ora: «hai un workout oggi» del coach
// personal non c'entra (spec del Centro, «le lezioni non entrano nelle
// schermate personal»). La Edge Function non ha test che la eseguano: questo
// legge il sorgente, come `garminServer.test.js` fa per bodyComps.

const sorgente = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8')

/** La lettura dei workout del giorno non completati, dal suo commento al primo `if (awError)`. */
function letturaPromemoria() {
  const inizio = sorgente.indexOf('Trova tutti i workout assegnati per la data target')
  expect(inizio).toBeGreaterThan(-1)
  return sorgente.slice(inizio, sorgente.indexOf('if (awError)', inizio))
}

describe('send-reminders, promemoria del mattino', () => {
  it('legge solo le righe che non sono di una lezione del centro', () => {
    const lettura = letturaPromemoria()
    expect(lettura).toMatch(/from\('athlete_workouts'\)/)
    expect(lettura).toMatch(/\.is\('lezione_id', null\)/)
  })
})

describe('send-reminders, chi non riceve il promemoria', () => {
  it('il ciclo dei promemoria salta chi ha solo il centro o solo una lezione', () => {
    // Dal 21/12/2026 il ciclo calcola prima la notifica (`promemoria.ts`), poi salta: finestra più larga.
    const ciclo = sorgente.slice(sorgente.indexOf('for (const sub of destinatari)'))
    expect(ciclo.slice(0, 900)).toMatch(/saltaPromemoria\(/)
  })
})

describe('send-reminders, la push di scadenza al titolare (piano 4)', () => {
  it('usa avvisiScadenza dentro un try, PRIMA di togliere i dispositivi dello staff', () => {
    expect(sorgente).toMatch(/import \{[^}]*avvisiScadenza[^}]*\} from '\.\/centro\.ts'/)
    const punto = sorgente.indexOf('avvisiScadenza(')
    expect(punto).toBeGreaterThan(-1)
    expect(punto).toBeLessThan(sorgente.indexOf('Il coach non è un atleta: fuori dai promemoria'))
    const blocco = sorgente.slice(sorgente.lastIndexOf("if (mode === 'morning')", punto), punto)
    expect(blocco.length).toBeLessThan(2500)
    expect(blocco).toMatch(/try \{/)
    expect(blocco).toMatch(/\.eq\('scadenza', oggiIt\)/)
  })
})
