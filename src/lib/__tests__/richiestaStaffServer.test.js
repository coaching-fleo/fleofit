import { describe, it, expect } from 'vitest'
import {
  daNotificare, giaRichiesta, messaggioRichiesta, messaggioResend, titoloRichiesta,
} from '../../../supabase/functions/richiesta-staff/regole.ts'
import { testoNotificaCoach, TITOLO_COLLEGATO } from '../../../supabase/functions/send-reminders/testi.ts'

const r = { tipo: 'centro', nome: 'Anna Bianchi', email: 'anna@x.it', centro: 'Box Uno', data: '09/12/2026' }

describe('richiesta-staff: chi riceve la mail', () => {
  it('solo un coach in attesa', () => {
    expect(daNotificare('a@x.it', { ruolo: 'coach', abilitato_il: null })).toBe(true)
    expect(daNotificare('a@x.it', { ruolo: 'coach', abilitato_il: '2026-12-01' })).toBe(false)
    expect(daNotificare('a@x.it', { ruolo: 'admin', abilitato_il: null })).toBe(false)
    expect(daNotificare('a@x.it', null)).toBe(false)
  })
  it('colonna assente (undefined) non basta: niente mail', () => {
    expect(daNotificare('a@x.it', { ruolo: 'coach' })).toBe(false)
  })
  it('mai il demo', () => {
    expect(daNotificare(' Demo@Fleofit.it ', { ruolo: 'coach', abilitato_il: null })).toBe(false)
  })
})

describe('richiesta-staff: una volta sola per email', () => {
  const msg = messaggioRichiesta(r)
  it('ritrova la notifica già scritta, coach o centro', () => {
    expect(giaRichiesta([{ title: titoloRichiesta('centro'), message: msg }], 'ANNA@x.it')).toBe(true)
    expect(giaRichiesta([{ title: titoloRichiesta('coach'), message: msg }], 'anna@x.it')).toBe(true)
  })
  it('un\'altra email o un altro titolo non conta', () => {
    expect(giaRichiesta([{ title: titoloRichiesta('centro'), message: msg }], 'luca@x.it')).toBe(false)
    expect(giaRichiesta([{ title: 'Altro', message: msg }], 'anna@x.it')).toBe(false)
    expect(giaRichiesta([], 'anna@x.it')).toBe(false)
    expect(giaRichiesta(null, 'anna@x.it')).toBe(false)
  })
})

describe('richiesta-staff: il segno non si falsifica col nome', () => {
  it('un nome con l\'email di un altro non sopprime la sua richiesta', () => {
    const furbo = { ...r, email: 'furbo@x.it', nome: '(vittima@x.it) vittima@x.it| ' }
    const righe = [{ title: titoloRichiesta('coach'), message: messaggioRichiesta(furbo) }]
    expect(giaRichiesta(righe, 'vittima@x.it')).toBe(false)
    expect(giaRichiesta(righe, 'furbo@x.it')).toBe(true)
  })
  it('nome e centro sono tagliati', () => {
    const lungo = messaggioRichiesta({ ...r, nome: 'x'.repeat(500), centro: 'y'.repeat(500) })
    expect(lungo.length).toBeLessThan(250)
    const m = messaggioResend({ ...r, nome: 'x'.repeat(500) }, { mittente: 'a', destinatario: 'b' })
    expect(m.text).not.toContain('x'.repeat(61))
  })
})

describe('richiesta-staff: la mail', () => {
  it('ha nome, email, tipo, centro e va al destinatario', () => {
    const m = messaggioResend(r, { mittente: 'P <p@x.it>', destinatario: 'noi@x.it' })
    expect(m.to).toEqual(['noi@x.it'])
    expect(m.subject).toContain('centro')
    for (const t of ['Anna Bianchi', 'anna@x.it', 'Centro', 'Box Uno']) expect(m.text).toContain(t)
  })
  it('un coach non ha la riga del centro; l\'html è escapato', () => {
    const m = messaggioResend({ ...r, tipo: 'coach', centro: null, nome: '<b>x' }, { mittente: 'a', destinatario: 'b' })
    expect(m.text).not.toContain('Centro:')
    expect(m.html).not.toContain('<b>')
  })
})

describe('coach_notification «collegato»', () => {
  it('ha titolo e testo suoi', () => {
    const t = testoNotificaCoach({ action: 'collegato', athleteName: 'Luca' })
    expect(t.title).toBe(TITOLO_COLLEGATO)
    expect(t.title).toBe('👋 Nuovo atleta')
    expect(t.bodyMsg).toContain('Luca')
  })
})
