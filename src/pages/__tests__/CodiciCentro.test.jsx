import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// I codici invito del coach del centro (piano 4, Task 7; spec §9, «Decise dal
// committente»): chi è coach di un centro e non ha atleti personal invita dal
// centro, non genera codici personal. Chi ha atleti personal sceglie.

const ctrl = await vi.hoisted(async () => ({ miei: [], coachAtleti: [], erroreSu: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    invitation_codes: [],
    coach_atleti: ctrl.coachAtleti,
    athletes: [],
    workouts: [],
  }), { erroreSu: () => ctrl.erroreSu })
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => ctrl.miei }))
vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    checkPermissions: vi.fn(() => Promise.resolve({ receive: 'prompt' })),
    requestPermissions: vi.fn(() => Promise.resolve({ receive: 'granted' })),
    removeAllListeners: vi.fn(() => Promise.resolve()),
    addListener: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
  },
}))
vi.mock('@capacitor-community/fcm', () => ({ FCM: { getToken: vi.fn(() => Promise.resolve({ token: 't' })) } }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn(() => Promise.resolve({ version: '1.1.0', build: '4' })) } }))
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn() }, Directory: {}, Encoding: {} }))
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }))

const Settings = (await import('../Settings')).default
function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}${l.search}`}</p> }

const monta = (role = 'coach') => montaPagina(
  <Routes><Route path="/settings" element={<Settings />} /><Route path="*" element={<Dove />} /></Routes>,
  { role, percorso: '/settings', rotta: '*', user: { ...UTENTE, id: 'coach-1', email: 'coach@esempio.it' } })

const apriFoglio = async () => {
  await userEvent.click(await screen.findByRole('button', { name: /Codici invito/i }))
  return screen.findByRole('dialog', { name: 'Codici invito' })
}

beforeEach(() => {
  finto.chiamate.length = 0
  localStorage.clear()
  ctrl.miei = [{ id: 'c1', nome: 'CrossFit Demo', ruolo: 'coach' }]
  ctrl.coachAtleti = []
  ctrl.erroreSu = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('Codici invito e centro', () => {
  it('coach del centro senza atleti personal: niente «Genera», si invita dal centro', async () => {
    monta()
    const foglio = await apriFoglio()
    expect(await within(foglio).findByText(/I tuoi inviti sono del centro/)).toBeInTheDocument()
    expect(within(foglio).queryByRole('button', { name: /Genera/ })).toBeNull()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Vai al centro' }))
    expect(await screen.findByText('qui /centro/c1?scheda=atleti')).toBeInTheDocument()
  })

  it('coach del centro con atleti personal: «Genera» c\'è', async () => {
    ctrl.coachAtleti = [{ athlete_id: 'a1' }]
    monta()
    const foglio = await apriFoglio()
    expect(await within(foglio).findByRole('button', { name: /Genera/ })).toBeInTheDocument()
  })

  it('l\'admin genera sempre', async () => {
    monta('admin')
    const foglio = await apriFoglio()
    expect(within(foglio).getByRole('button', { name: /Genera/ })).toBeInTheDocument()
  })

  it('coach senza centri: come oggi', async () => {
    ctrl.miei = []
    monta()
    const foglio = await apriFoglio()
    expect(within(foglio).getByRole('button', { name: /Genera/ })).toBeInTheDocument()
  })

  it('lettura di coach_atleti fallita: «Genera» resta', async () => {
    ctrl.erroreSu = ['coach_atleti']
    monta()
    const foglio = await apriFoglio()
    expect(within(foglio).getByRole('button', { name: /Genera/ })).toBeInTheDocument()
  })
})
