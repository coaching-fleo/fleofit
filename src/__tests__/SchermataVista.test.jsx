import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom'

// Statistiche d'uso (spec §5.1, §5): `schermata_vista` al cambio di rotta, al posto
// del `$pageview` automatico. Restano FUORI dalla misura la landing (/benvenuto), la
// TV (/tv) e la pagina ponte dell'invito (/invito/:codice): pagine pubbliche, nessun
// uso dell'app. Il modello della rotta lo mette il motore: qui si vede solo CHE parte.

vi.mock('../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
const { traccia } = await import('../lib/avvioStatistiche')
const { SchermataVista } = await import('../App')

let vai
function Navigatore() { vai = useNavigate(); return null }

const monta = (percorso) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <SchermataVista />
    <Navigatore />
    <Routes><Route path="*" element={<p>pagina</p>} /></Routes>
  </MemoryRouter>
)

beforeEach(() => traccia.mockClear())

describe('schermata_vista', () => {
  it('all\'apertura di una pagina privata dice schermata_vista', () => {
    monta('/athletes')
    expect(traccia.mock.calls).toEqual([['schermata_vista']])
  })

  it('a ogni cambio di rotta ne dice una nuova, e mai due per la stessa', () => {
    monta('/athletes')
    act(() => vai('/calendar'))
    act(() => vai('/calendar?x=1')) // stessa pagina, cambia solo la query
    expect(traccia).toHaveBeenCalledTimes(2)
  })

  it.each(['/benvenuto', '/tv', '/invito/ABC123'])('%s resta fuori dalla misura', (percorso) => {
    monta(percorso)
    expect(traccia).not.toHaveBeenCalled()
  })

  it('uscendo da una pagina fuori misura verso una dentro, la dice', () => {
    monta('/benvenuto')
    act(() => vai('/login'))
    expect(traccia).toHaveBeenCalledTimes(1)
  })
})
