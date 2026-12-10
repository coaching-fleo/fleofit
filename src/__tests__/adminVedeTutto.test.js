import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// Decisione del committente del 10/12/2026: «l'admin può vedere sempre tutto»,
// anche gli atleti iscritti da soli e senza coach (registrazione aperta). Le
// Edge Function non hanno test che le eseguano: questi leggono il sorgente,
// come sendRemindersLezioni.test.js. Restano escluse solo le NOTIFICHE di un
// atleta libero agli admin (vedere non è essere avvisati): staffServer.test.js.

const leggi = (f) => readFileSync(`supabase/functions/${f}`, 'utf8')

describe('send-reminders, broadcast «tutti» di un admin', () => {
  it('raggiunge anche gli atleti liberi: nessuna lista di esclusi oltre a staff e già notificati', () => {
    const sorgente = leggi('send-reminders/index.ts')
    const inizio = sorgente.indexOf('destinatariBroadcast(atleti')
    expect(inizio).toBeGreaterThan(-1)
    const chiamata = sorgente.slice(inizio, sorgente.indexOf('});', inizio))
    expect(chiamata).not.toMatch(/liberi/)
    expect(sorgente).not.toMatch(/atletiLiberi/)
    expect(leggi('send-reminders/broadcast.ts')).not.toMatch(/liberi/)
  })

  it('le notifiche di un atleta libero, invece, non vanno agli admin (né quelle dei centri aperti da altri, I-a)', () => {
    const sorgente = leggi('send-reminders/index.ts')
    expect(sorgente).toMatch(/const nienteAdmin = await nienteRipiegoAdmin\(supabase, athleteId\)/)
    expect(sorgente).toMatch(/destinatariNotificaCoach\(suoiCoach, staffIds\.admin, athleteId, senzaRipiegoAdmin\(nienteAdmin,/)
  })
})

describe('estrai-note', () => {
  it('un admin legge le note anche di un atleta libero (niente 403 per i liberi)', () => {
    expect(leggi('estrai-note/index.ts')).not.toMatch(/atletaLibero|nienteRipiegoAdmin/)
  })
})
