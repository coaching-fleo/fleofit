import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import FoglioMedaglia from '../medaglie/FoglioMedaglia'
import { MemoryRouter } from 'react-router-dom'
import { calcolaMedaglie } from '../../lib/medaglie'
import MedagliePagina from '../medaglie/MedagliePagina'
import RigaMedaglieCoach from '../medaglie/RigaMedaglieCoach'
import { sigla, completa } from '../medaglie/scudoDati'
import MedaglieHome from '../medaglie/MedaglieHome'
import FoglioNuovaMedaglia from '../medaglie/FoglioNuovaMedaglia'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

// Le schermate delle medaglie: chi non ne ha non deve vedere zeri spacciati
// per conquiste, e il coach non deve vedere una riga vuota.

const OGGI = new Date('2026-12-07T12:00:00')
const nessuna = calcolaMedaglie({ workouts: [], giorniComeStai: [], oggi: OGGI })
const dieci = calcolaMedaglie({
  workouts: Array.from({ length: 10 }, (_, i) => ({ status: 'completed', completed_date: `2026-11-${String(i + 1).padStart(2, '0')}`, notes: null, lezione_id: null, workouts: { sections: { category: 'Gym', gym: [] } } })),
  giorniComeStai: [], oggi: OGGI,
})

describe('MedagliePagina', () => {
  it('senza prese: 0 di 15 e nessuno scudo fra le conquistate', () => {
    render(<MemoryRouter><MedagliePagina medaglie={nessuna} /></MemoryRouter>)
    expect(screen.getByText('0 di 15')).toBeTruthy()
    const conquistate = screen.getByRole('region', { name: 'Conquistate' })
    expect(conquistate.querySelectorAll('svg[role="img"]')).toHaveLength(0)
  })
  it('con 10 Gym: Allenamenti e Gym fra le conquistate', () => {
    render(<MemoryRouter><MedagliePagina medaglie={dieci} /></MemoryRouter>)
    const conquistate = screen.getByRole('region', { name: 'Conquistate' })
    expect(conquistate.textContent).toContain('Allenamenti')
    expect(conquistate.textContent).toContain('Gym')
    expect(screen.getByText('Ancora 40 allenamenti')).toBeTruthy()
  })
})

describe('RigaMedaglieCoach', () => {
  it('nessuna presa: niente', () => {
    const { container } = render(<RigaMedaglieCoach medaglie={nessuna} />)
    expect(container.innerHTML).toBe('')
  })
  it('con prese: il titolo col numero', () => {
    render(<RigaMedaglieCoach medaglie={dieci} />)
    expect(screen.getByText(/Medaglie · 4/)).toBeTruthy()
  })
})

describe('sigla', () => {
  it('km in K, ore in h, conteggi con ×, da prendere il prossimo', () => {
    const km = completa({ id: 'km', valore: 82, livello: 50, prossimo: 100 })
    expect(sigla(km, true)).toBe('50K')
    expect(sigla(km, false)).toBe('100K')
    expect(sigla(completa({ id: 'ore', valore: 12, livello: 10, prossimo: 50 }), true)).toBe('10h')
    expect(sigla(completa({ id: 'doppietta', valore: 0, livello: null, prossimo: null }), false)).toBe('×1')
  })
})

describe('MedaglieHome', () => {
  it('nessuna presa: niente sezione', () => {
    const { container } = render(<MemoryRouter><MedaglieHome medaglie={nessuna} /></MemoryRouter>)
    expect(container.innerHTML).toBe('')
  })
  it('solo le conquistate, e il link «Tutte»', () => {
    render(<MemoryRouter><MedaglieHome medaglie={dieci} /></MemoryRouter>)
    const sezione = screen.getByRole('region', { name: 'Le tue medaglie' })
    expect(sezione.querySelectorAll('svg[role="img"]')).toHaveLength(4)
    expect(screen.getByText('Tutte')).toBeTruthy()
  })
})

describe('FoglioNuovaMedaglia', () => {
  it('due nuove: «2 nuove medaglie», la X chiude', async () => {
    const onChiudi = vi.fn()
    const nuove = dieci.filter(m => m.livello != null).slice(0, 2)
    render(<FoglioNuovaMedaglia nuove={nuove} onChiudi={onChiudi} />)
    expect(screen.getByText('2 nuove medaglie')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
  })
})

describe('FoglioMedaglia: la chiusura non è secca', () => {
  it('la X fa uscire la card e il velo, e smonta solo a dissolvenza finita', () => {
    vi.useFakeTimers()
    const prima = window.matchMedia
    window.matchMedia = () => ({ matches: false })
    try {
      const onChiudi = vi.fn()
      render(<FoglioMedaglia medaglia={completa(dieci.find(m => m.id === 'gym'))} onChiudi={onChiudi} />)
      fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
      fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
      expect(screen.getByRole('dialog').className).toContain('modal-esce')
      expect(onChiudi).not.toHaveBeenCalled()
      act(() => { vi.advanceTimersByTime(240) })
      expect(onChiudi).toHaveBeenCalledTimes(1)
    } finally {
      window.matchMedia = prima
      vi.useRealTimers()
    }
  })
})
