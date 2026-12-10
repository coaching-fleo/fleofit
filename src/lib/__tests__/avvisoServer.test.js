import { describe, it, expect } from 'vitest'
import {
  TITOLO_AVVISO, puoInviareAvviso, routeAvviso, destinatariAvviso,
} from '../../../supabase/functions/send-reminders/avviso.ts'
import { NOME_APP } from '../marchio'
import { COACHING_ID } from '../constants'

// «Avviso dell'app»: la notifica firmata PUSHFIT a tutti, atleti e staff.

describe('avviso', () => {
  it('il titolo è il nome dell\'app', () => {
    expect(TITOLO_AVVISO).toBe(NOME_APP)
  })

  it('lo manda solo un admin, mai il demo né un coach', () => {
    expect(puoInviareAvviso('a@b.it', 'admin')).toBe(true)
    expect(puoInviareAvviso('a@b.it', 'coach')).toBe(false)
    expect(puoInviareAvviso('a@b.it', null)).toBe(false)
    expect(puoInviareAvviso(' Demo@Fleofit.it ', 'admin')).toBe(false)
    expect(puoInviareAvviso(null, 'admin')).toBe(false)
  })

  it('la route porta l\'id per il dedup e rifiuta id strani', () => {
    expect(routeAvviso('abc123xyz')).toBe('/?avviso=abc123xyz')
    expect(routeAvviso('ab')).toBeNull()
    expect(routeAvviso('abc/../x')).toBeNull()
    expect(routeAvviso(42)).toBeNull()
  })

  it('arriva ad atleti attivi e staff, una volta sola, senza eliminati, account nascosto e già notificati', () => {
    const atleti = [
      { id: 'a1', deleted_at: null },
      { id: 'a2', deleted_at: 123 },
      { id: 'a3', deleted_at: null },
      { id: 'c1', deleted_at: null },
      { id: COACHING_ID, deleted_at: null },
    ]
    const r = destinatariAvviso(atleti, { staff: ['c1', 'c2'], coachingId: COACHING_ID, giaNotificati: ['a3'] })
    expect(r.sort()).toEqual(['a1', 'c1', 'c2'])
  })
})
