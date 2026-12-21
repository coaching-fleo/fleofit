import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { riepiloghiCoach, elencoNomi, TITOLO_RIEPILOGO, AZIONI_NEL_RIEPILOGO } from '../../../supabase/functions/send-reminders/riepilogoCoach.ts'
import { testoNotificaCoach } from '../../../supabase/functions/send-reminders/testi.ts'

// Le righe come le scrive `coach_notification`, con i testi veri.
const riga = (coach, action, nome, atleta, titolo = 'Forza') => {
  const { title, bodyMsg } = testoNotificaCoach({ action, athleteName: nome, workoutTitle: titolo, noteText: 'ok' })
  return { user_id: coach, title, message: bodyMsg, route: `/workout/w-${titolo}?athlete_id=${atleta}` }
}

describe('riepiloghiCoach', () => {
  it('i titoli che il riepilogo rilegge', () => {
    expect(testoNotificaCoach({ action: 'completed', athleteName: 'A', workoutTitle: 'T' }).title).toBe('Allenamento completato')
    expect(testoNotificaCoach({ action: 'custom_workout', athleteName: 'A', workoutTitle: 'T' }).title).toBe('Nuovo allenamento libero')
    expect(testoNotificaCoach({ action: 'note', athleteName: 'A', workoutTitle: 'T', noteText: 'x' }).title).toBe('Nota da A')
  })

  it('conta anche le righe scritte prima del 21/12/2026, coi titoli vecchi', () => {
    const [r] = riepiloghiCoach([
      { user_id: 'c1', title: '✅ Workout completato!', message: 'Marco ha completato: Forza', route: '/workout/w1?athlete_id=a1' },
      { user_id: 'c1', title: '🏃‍♂️ Nuovo allenamento libero', message: 'Sara ha aggiunto: Bici', route: '/workout/w2?athlete_id=a2' },
      { user_id: 'c1', title: '📝 Nota da Sara', message: 'Bici: "ok"', route: '/workout/w2?athlete_id=a2' },
    ])
    expect(r.bodyMsg).toBe('Marco e Sara hanno fatto 2 allenamenti, di cui uno libero. Hai una nota da leggere.')
  })

  it('un allenamento: il nome, e la scheda come destinazione', () => {
    const [r] = riepiloghiCoach([riga('c1', 'completed', 'Marco Rossi', 'a1')])
    expect(r).toEqual({
      utente: 'c1', title: TITOLO_RIEPILOGO, bodyMsg: 'Marco Rossi ha fatto un allenamento.',
      route: '/workout/w-Forza?athlete_id=a1', righe: 1,
    })
  })

  it('più atleti, liberi e note: un riepilogo solo, verso la Home', () => {
    const [r, altro] = riepiloghiCoach([
      riga('c1', 'completed', 'Marco Rossi', 'a1'),
      riga('c1', 'completed', 'Marco Rossi', 'a1', 'Corsa'),
      riga('c1', 'custom_workout', 'Sara Bianchi', 'a2'),
      riga('c1', 'note', 'Sara Bianchi', 'a2'),
    ])
    expect(altro).toBeUndefined()
    expect(r.bodyMsg).toBe('Marco Rossi e Sara Bianchi hanno fatto 3 allenamenti, di cui uno libero. Hai una nota da leggere.')
    expect(r.route).toBe('/')
    expect(r.righe).toBe(4)
  })

  it('solo liberi, e più di tre atleti', () => {
    const righe = ['a1', 'a2', 'a3', 'a4', 'a5'].map((a, i) => riga('c1', 'custom_workout', `Atleta ${i + 1}`, a))
    expect(riepiloghiCoach(righe)[0].bodyMsg).toBe('Atleta 1, Atleta 2 e altri 3 atleti hanno fatto 5 allenamenti liberi.')
  })

  it('un coach per riepilogo; solo note o niente = nessun riepilogo', () => {
    const fuori = riepiloghiCoach([
      riga('c1', 'completed', 'Marco', 'a1'),
      riga('c2', 'completed', 'Luca', 'a3'),
      riga('c3', 'note', 'Ugo', 'a4'),
    ])
    expect(fuori.map(r => r.utente)).toEqual(['c1', 'c2'])
    expect(riepiloghiCoach([])).toEqual([])
  })

  it('stesso nome, atleti diversi: contati due volte', () => {
    const r = riepiloghiCoach([riga('c1', 'completed', 'Marco', 'a1'), riga('c1', 'completed', 'Marco', 'a2')])[0]
    expect(r.bodyMsg).toBe('Marco e Marco hanno fatto 2 allenamenti.')
  })

  it('elencoNomi', () => {
    expect(elencoNomi(['A', 'B', 'C'])).toBe('A, B e C')
  })
})

describe('send-reminders, il riepilogo nel sorgente', () => {
  const s = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8')
  const ramo = s.slice(s.indexOf("if (mode === 'coach_notification')"), s.indexOf("if (mode !== 'morning' && mode !== 'evening')"))

  it('completati e liberi: la riga nella campanella sì, la push no', () => {
    expect(AZIONI_NEL_RIEPILOGO).toEqual(['completed', 'custom_workout'])
    const iRiga = ramo.indexOf(".from('notifications').insert(notifInserts)")
    const iSalto = ramo.indexOf('AZIONI_NEL_RIEPILOGO.includes(body.action)')
    const iPush = ramo.indexOf(".from('push_subscriptions')")
    expect(iRiga).toBeGreaterThan(-1)
    expect(iSalto).toBeGreaterThan(iRiga)
    expect(iPush).toBeGreaterThan(iSalto)
  })

  it('la sera manda i riepiloghi, prima dei promemoria degli atleti', () => {
    const iRiep = s.indexOf('riepiloghiCoach(')
    expect(iRiep).toBeGreaterThan(s.indexOf("if (mode !== 'morning' && mode !== 'evening')"))
    expect(iRiep).toBeLessThan(s.indexOf("const giorniLetti = mode === 'evening'"))
    expect(s.slice(iRiep - 1500, iRiep)).toMatch(/mode === 'evening'/)
    expect(s.slice(iRiep - 1500, iRiep)).toMatch(/\.eq\('is_read', false\)/)
  })
})
