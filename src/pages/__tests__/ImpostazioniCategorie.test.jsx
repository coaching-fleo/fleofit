import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Le notifiche per categoria (21/12/2026): Promemoria e Dal coach per l'atleta,
// «La sera / Subito» per il coach. Una scelta dell'account (user_metadata).

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ invitation_codes: [], athletes: [], workouts: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn(() => Promise.resolve({ version: '1.1.0', build: '4' })) } }))
const Settings = (await import('../Settings')).default

// Notifiche attive sul web: c'è un'iscrizione del browser.
const prima = navigator.serviceWorker
beforeEach(() => {
  window.localStorage.clear()
  finto.supabase.auth.updateUser.mockClear()
  window.PushManager = function PushManager() {}
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true,
    value: { getRegistration: () => Promise.resolve({ pushManager: { getSubscription: () => Promise.resolve({ endpoint: 'e' }) } }) } })
})
afterEach(() => { Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: prima }); delete window.PushManager })

describe('Impostazioni, notifiche per categoria', () => {
  it('l\'atleta spegne i promemoria: si salva nell\'account, il resto resta', async () => {
    montaPagina(<Settings />, { role: 'athlete', user: { ...UTENTE, user_metadata: { notifiche: { dal_coach: false } } } })
    const user = userEvent.setup()
    const promemoria = await screen.findByRole('switch', { name: /Promemoria/ })
    expect(screen.getByRole('switch', { name: /Dal coach/ })).not.toBeChecked()
    await user.click(promemoria)
    await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalledWith(
      { data: { notifiche: { promemoria: false, dal_coach: false, allenamenti: 'riepilogo' } } }))
    expect(screen.queryByRole('group', { name: 'Allenamenti degli atleti' })).toBeNull()
  })

  it('il coach sceglie «Subito»; non vede Promemoria né Dal coach', async () => {
    montaPagina(<Settings />, { role: 'coach', user: { ...UTENTE, email: 'coach@prova.it' } })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Subito' }))
    await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalledWith(
      { data: { notifiche: { promemoria: true, dal_coach: true, allenamenti: 'subito' } } }))
    expect(screen.queryByRole('switch', { name: /Promemoria/ })).toBeNull()
  })
})

describe('send-reminders, le categorie nel sorgente', () => {
  const s = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8')
  it('ogni invio «dal coach» passa dal filtro (note vocali, messaggi, assegnazioni, spostamenti)', () => {
    expect(s.split("conPreferenza(").length - 1).toBe(5)
    expect(s.split("'dal_coach')").length - 1).toBe(5)
  })
  it('promemoria spenti: si salta prima della riga', () => {
    const i = s.indexOf("vuolePush(prefPromemoria.get(sub.user_id), 'promemoria')")
    expect(i).toBeGreaterThan(-1)
    expect(i).toBeLessThan(s.indexOf('notifInserts.push({', i))
  })
  it('«Subito»: push uno per uno, e niente riepilogo la sera', () => {
    expect(s).toMatch(/allenamenti === 'subito'\);\r?\n\s+if \(subito\.length === 0\)/)
    expect(s).toMatch(/prefCoach\.get\(r\.utente\)\?\.allenamenti !== 'subito'/)
  })
})
