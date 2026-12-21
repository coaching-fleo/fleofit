import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { promemoriaMattina, promemoriaSera, oraGiusta, contaDaSegnare, ORA_MATTINA, ORA_SERA } from '../../../supabase/functions/send-reminders/promemoria.ts'

// I promemoria del mattino e della sera (21/12/2026): la sera ricorda di
// segnare l'allenamento di oggi, i giorni senza allenamento non mandano niente.

const riga = (extra = {}) => ({
  id: 'aw1', athlete_id: 'u1', workout_id: 'w1', status: 'pending', completed_date: '2026-12-21',
  workouts: { title: 'Engine', sections: { category: 'Hyrox' } }, ...extra,
})

describe('contaDaSegnare', () => {
  it('conta solo gli allenamenti non segnati', () => {
    expect(contaDaSegnare(riga())).toBe(true)
    expect(contaDaSegnare(riga({ status: 'completed' }))).toBe(false)
  })
  it('una gara non si segna come fatta: fuori', () => {
    expect(contaDaSegnare(riga({ workouts: { title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true } } }))).toBe(false)
  })
  it('la challenge la chiude solo il suo cronometro: fuori', () => {
    expect(contaDaSegnare(riga({ workouts: { title: 'PUSHFIT CHALLENGE', sections: { challenge: { id: 'c' } } } }))).toBe(false)
  })
  it('una riga senza workout leggibile: fuori', () => {
    expect(contaDaSegnare(riga({ workouts: null }))).toBe(false)
  })
})

describe('promemoriaMattina', () => {
  it('con un allenamento: il testo di sempre, e il tocco apre quell\'allenamento', () => {
    expect(promemoriaMattina([riga()], 'Sara', 'u1')).toEqual({
      title: 'Buongiorno, Sara',
      bodyMsg: 'Oggi ti aspetta Engine. Buon allenamento!',
      route: '/workout/w1?athlete_id=u1&aw=aw1',
    })
  })
  it('con due allenamenti il tocco porta alla Home, dove ci sono tutti e due', () => {
    expect(promemoriaMattina([riga(), riga({ id: 'aw3', workout_id: 'w3' })], 'Sara', 'u1').route).toBe('/')
    // e il testo li conta, invece di nominare solo il primo (21/12/2026)
    expect(promemoriaMattina([riga(), riga({ id: 'aw3', workout_id: 'w3' })], 'Sara', 'u1').bodyMsg).toBe('Oggi ti aspettano 2 allenamenti. Buon allenamento!')
  })
  it('senza allenamenti da fare: nessuna notifica (niente più «Giorno di Rest»)', () => {
    expect(promemoriaMattina([], 'Sara', 'u1')).toBeNull()
    expect(promemoriaMattina([riga({ status: 'completed' })], 'Sara', 'u1')).toBeNull()
  })
})

describe('promemoriaSera', () => {
  const opz = { uid: 'u1', conCoach: true }

  it('un allenamento di oggi non segnato: chiede di segnarlo e apre la scheda pronta', () => {
    expect(promemoriaSera([riga()], [], opz)).toEqual({
      title: "Hai fatto l'allenamento di oggi?",
      bodyMsg: 'Se hai fatto Engine, segnalo in un attimo: al tuo coach serve per preparare i prossimi.',
      route: '/workout/w1?athlete_id=u1&aw=aw1&segna=1',
    })
  })
  it('con anche un allenamento domani lo aggiunge in coda: una notifica sola', () => {
    const domani = [riga({ id: 'aw2', workout_id: 'w2', completed_date: '2026-12-22', workouts: { title: 'Lungo Z2', sections: {} } })]
    expect(promemoriaSera([riga()], domani, opz).bodyMsg)
      .toBe('Se hai fatto Engine, segnalo in un attimo: al tuo coach serve per preparare i prossimi. Domani ti aspetta Lungo Z2.')
  })
  it('senza coach non nomina il coach', () => {
    expect(promemoriaSera([riga()], [], { uid: 'u1', conCoach: false }).bodyMsg).toBe('Se hai fatto Engine, segnalo in un attimo.')
  })
  it('due da segnare: il conto, e la Home', () => {
    const due = [riga(), riga({ id: 'aw3', workout_id: 'w3' })]
    expect(promemoriaSera(due, [], opz)).toEqual({
      title: 'Hai fatto gli allenamenti di oggi?',
      bodyMsg: 'Ne hai 2 ancora da segnare: al tuo coach servono per preparare i prossimi.',
      route: '/',
    })
  })
  it('oggi già segnato e domani un allenamento: il testo di sempre su domani, e il tocco lo apre', () => {
    const domani = [riga({ id: 'aw2', workout_id: 'w2', completed_date: '2026-12-22', workouts: { title: 'Lungo Z2', sections: {} } })]
    expect(promemoriaSera([riga({ status: 'completed' })], domani, opz)).toEqual({
      title: 'Domani si riparte',
      bodyMsg: 'Domani ti aspetta Lungo Z2. Riposa bene.',
      route: '/workout/w2?athlete_id=u1&aw=aw2',
    })
  })
  it('una gara oggi non chiede di essere segnata', () => {
    const gara = riga({ workouts: { title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true } } })
    expect(promemoriaSera([gara], [], opz)).toBeNull()
  })
  it('niente da segnare e niente domani: nessuna notifica (niente più «Domani Giorno di Rest»)', () => {
    expect(promemoriaSera([], [], opz)).toBeNull()
    expect(promemoriaSera([riga({ status: 'completed' })], [], opz)).toBeNull()
  })
})

describe('oraGiusta', () => {
  // 21/12/2026 alle 20:00 UTC = 21:00 a Roma (ora solare).
  const inverno = new Date('2026-12-21T20:00:00Z')
  // 21/06/2026 alle 19:00 UTC = 21:00 a Roma (ora legale).
  const estate = new Date('2026-06-21T19:00:00Z')

  it('senza ora richiesta vale sempre (chiamate a mano, cron di prima)', () => {
    expect(oraGiusta(undefined, inverno)).toBe(true)
  })
  it("l'ora si conta in Italia, d'inverno e d'estate", () => {
    expect(oraGiusta(ORA_SERA, inverno)).toBe(true)
    expect(oraGiusta(ORA_SERA, estate)).toBe(true)
    expect(oraGiusta(ORA_SERA, new Date('2026-06-21T20:00:00Z'))).toBe(false)
    expect(oraGiusta(ORA_MATTINA, new Date('2026-12-21T06:00:00Z'))).toBe(true)
    expect(oraGiusta(ORA_MATTINA, new Date('2026-06-21T06:00:00Z'))).toBe(false)
  })
  it("un'ora non valida non blocca niente", () => {
    expect(oraGiusta('ciao', inverno)).toBe(true)
  })
})

// La Edge Function non ha test che la eseguano: questi leggono il sorgente,
// come sendRemindersLezioni.test.js.
describe('send-reminders usa promemoria.ts', () => {
  const sorgente = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8')

  it("l'ora italiana si controlla PRIMA di scadenze e compleanni, che partirebbero due volte", () => {
    const ora = sorgente.indexOf('oraGiusta(body.ora)')
    expect(ora).toBeGreaterThan(-1)
    expect(ora).toBeLessThan(sorgente.indexOf('avvisiScadenza('))
    expect(ora).toBeLessThan(sorgente.indexOf('compieOggi('))
  })
  it('il ciclo sceglie il testo con promemoriaMattina e promemoriaSera, e salta chi non ha niente', () => {
    const ciclo = sorgente.slice(sorgente.indexOf('for (const sub of destinatari)'))
    expect(ciclo.slice(0, 900)).toMatch(/promemoriaMattina\(/)
    expect(ciclo.slice(0, 900)).toMatch(/promemoriaSera\(/)
    expect(ciclo.slice(0, 900)).toMatch(/if \(!push\) continue/)
  })
  it('niente più «Giorno di Rest»', () => {
    // Nei commenti il nome resta, come storia: si guardano solo le stringhe.
    expect(sorgente).not.toMatch(/["'`][^"'`\n]*Giorno di Rest/)
    expect(sorgente).not.toMatch(/non hai allenamenti in programma/)
  })
})
