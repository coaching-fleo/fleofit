import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Perché questi test esistono
// ────────────────────────────
// Registrazione aperta (spec §8): con l'IA non abilitata ognuno dei tre
// ingressi (Prepara workout, Duplica settimana, Chiedi all'IA) apre il foglio
// che lo spiega, SENZA chiamare nessuna Edge Function.

const invoke = vi.hoisted(() => vi.fn(() => Promise.resolve({ data: null, error: null })))
vi.mock('../../useIaAbilitata', async (o) => ({ ...(await o()), useIaAbilitata: () => ({ abilitata: false }) }))
vi.mock('../../supabaseClient', () => ({
  supabase: { functions: { invoke }, from: () => { throw new Error('nessuna lettura') } },
}))

const Prepara = (await import('../FoglioPreparaWorkout')).default
const Duplica = (await import('../FoglioDuplicaSettimana')).default
const Ricerca = (await import('../RicercaCoach')).default

const FRASE = /L'IA si attiva quando il tuo profilo è abilitato\. Ti scriviamo noi\./

describe('i fogli dell\'IA con il profilo non abilitato', () => {
  it.each([
    ['Prepara workout', () => <Prepara athleteId="a1" nome="Sara" assegnazioni={[]} onChiudi={() => {}} />],
    ['Duplica settimana', () => <Duplica athleteId="a1" nome="Sara" assegnazioni={[]} lunedi={new Date(2026, 10, 23)} onChiudi={() => {}} />],
    ['Chiedi all\'IA', () => <Ricerca onChiudi={() => {}} />],
  ])('%s: si apre il foglio che spiega, nessuna chiamata', async (_n, el) => {
    render(<MemoryRouter>{el()}</MemoryRouter>)
    expect(await screen.findByText(FRASE)).toBeTruthy()
    expect(invoke).not.toHaveBeenCalled()
  })
})
