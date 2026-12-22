import { it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Le tre letture della scheda partono insieme (22/12/2026): qui il workout non
// risponde MAI, e le altre due devono essere già partite.
const chiesti = vi.hoisted(() => [])
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase({})
})
vi.mock('../../supabaseClient', () => {
  const muta = (tabella) => {
    const p = new Proxy({}, { get: (_, k) => {
      if (k === 'then') return () => new Promise(() => {})
      return (...a) => { if (k === 'select') chiesti.push(`${tabella}: ${a[0]}`); return p }
    } })
    return p
  }
  return { supabase: { ...finto.supabase, from: muta } }
})
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))
const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default

it('assegnazione e assegnati si chiedono senza aspettare il workout', async () => {
  render(
    <MemoryRouter initialEntries={['/workout/w1?athlete_id=a1']}>
      <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it', user_metadata: {} }, role: 'admin' }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
  await waitFor(() => expect(chiesti).toContain('workouts: *'))
  expect(chiesti).toContain('athlete_workouts: id, athlete_id, notes, voice_note_url, status, completed_date, athletes(name, surname)')
  expect(chiesti).toContain('athlete_workouts: id, completed_date, status, notes, voice_note_url, athletes(id, name, surname, photo_url)')
})
