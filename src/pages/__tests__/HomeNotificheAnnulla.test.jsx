import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// Gli ultimi punti della review delle notifiche (21/12/2026): «Segna come lette»
// si disfa con «Annulla», e il pallino della campanella fa un «pop» all'arrivo.

const avvisi = await vi.hoisted(async () => ({ lista: [] }))
vi.mock('../../lib/avviso', async (orig) => ({ ...(await orig()), mostraAvviso: (a) => avvisi.lista.push(a) }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [], athlete_workouts: [], workouts: [], come_stai: [], note_estratte: [],
    notifications: [
      { id: 'n1', title: 'Nota da Sara', message: 'ok', is_read: false, created_at: new Date().toISOString(), route: '/' },
      { id: 'n2', title: 'Allenamento completato', message: 'ok', is_read: true, created_at: new Date().toISOString(), route: '/' },
    ],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
const { default: Home } = await import('../Home')
const { BottoneVetro } = await import('../../components/HomeAtletaUI')

beforeEach(() => { window.localStorage.clear(); avvisi.lista.length = 0; finto.chiamate.length = 0 })

describe('«Segna come lette» con Annulla', () => {
  it('segna subito, e «Annulla» rimette da leggere proprio quelle', async () => {
    montaPagina(<Home />, { role: 'coach' })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /centro notifiche, 1 da leggere/i }))
    await user.click(await screen.findByRole('button', { name: 'Segna come lette' }))
    await waitFor(() => expect(avvisi.lista).toHaveLength(1))
    expect(screen.queryByRole('button', { name: 'Segna come lette' })).toBeNull()
    expect(avvisi.lista[0].testo).toMatch(/segnat/)

    await act(() => avvisi.lista[0].onAnnulla())
    expect(await screen.findByRole('button', { name: 'Segna come lette' })).toBeInTheDocument()
    const ultima = finto.chiamateA('notifications', 'update').at(-1)
    expect(ultima.args[0]).toEqual({ is_read: false })
  })
})

describe('il pallino della campanella', () => {
  it('fermo all\'apertura, un «pop» a ogni arrivo', () => {
    const { container, rerender } = render(<BottoneVetro label="c" badge arrivi={0}>x</BottoneVetro>)
    expect(container.querySelector('[data-arrivi]').className).not.toMatch('badge-pop')
    rerender(<BottoneVetro label="c" badge arrivi={1}>x</BottoneVetro>)
    expect(container.querySelector('[data-arrivi]').className).toMatch('badge-pop')
  })
})
