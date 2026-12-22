import { describe, it, expect, vi } from 'vitest'
import * as app from '../preferenzeNotifiche'
import * as server from '../../../supabase/functions/send-reminders/preferenze.ts'

const CASI = [undefined, {}, { notifiche: null }, { notifiche: { promemoria: false } },
  { notifiche: { dal_coach: false, allenamenti: 'subito' } }, { notifiche: { allenamenti: 'boh', promemoria: 'no' } }]

describe('preferenze delle notifiche', () => {
  it('senza scelta tutto acceso e riepilogo; un valore strano non spegne niente', () => {
    expect(app.leggiPreferenze(undefined)).toEqual({ promemoria: true, dal_coach: true, allenamenti: 'riepilogo' })
    expect(app.leggiPreferenze({ notifiche: { allenamenti: 'boh', promemoria: 'no' } }))
      .toEqual({ promemoria: true, dal_coach: true, allenamenti: 'riepilogo' })
    expect(app.leggiPreferenze({ notifiche: { dal_coach: false, allenamenti: 'subito' } }))
      .toEqual({ promemoria: true, dal_coach: false, allenamenti: 'subito' })
  })
  it('app e server leggono allo stesso modo', () => {
    for (const m of CASI) expect(server.leggiPreferenze(m)).toEqual(app.leggiPreferenze(m))
    expect(server.PREFERENZE_INIZIALI).toEqual(app.PREFERENZE_INIZIALI)
  })
  it('salvaPreferenza cambia una chiave e tiene le altre', async () => {
    const client = { auth: { updateUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'u' } }, error: null })) } }
    const r = await app.salvaPreferenza(client, { notifiche: { dal_coach: false } }, 'promemoria', false)
    expect(client.auth.updateUser).toHaveBeenCalledWith({ data: { notifiche: { promemoria: false, dal_coach: false, allenamenti: 'riepilogo' } } })
    expect(r.error).toBeNull()
  })
  it('preferenzeDi: chi non si legge ha le iniziali', async () => {
    const db = { auth: { admin: { getUserById: vi.fn(async (id) => {
      if (id === 'rotto') throw new Error('auth giù')
      return { data: { user: { user_metadata: { notifiche: { promemoria: false } } } } }
    }) } } }
    const m = await server.preferenzeDi(db, ['a', 'rotto', 'a'])
    expect(db.auth.admin.getUserById).toHaveBeenCalledTimes(2)
    expect(server.vuolePush(m.get('a'), 'promemoria')).toBe(false)
    expect(server.vuolePush(m.get('rotto'), 'promemoria')).toBe(true)
    expect(server.vuolePush(undefined, 'dal_coach')).toBe(true)
  })
})
