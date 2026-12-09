import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom'

// Statistiche d'uso, segnali di attrito montati in App.jsx (spec §5.3):
// `indietro_subito` al cambio di rotta e `tocchi_ripetuti` da un solo ascoltatore.

vi.mock('../lib/avvioStatistiche', () => ({ traccia: vi.fn(), impostaUtenteStatistiche: vi.fn(), ruoloPerStatistiche: vi.fn() }))
const { traccia } = await import('../lib/avvioStatistiche')
const { SegnaliAttrito } = await import('../App')

let vai
function Navigatore() { vai = useNavigate(); return null }

const monta = (percorso) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <SegnaliAttrito />
    <Navigatore />
    <Routes><Route path="*" element={<p>pagina</p>} /></Routes>
  </MemoryRouter>
)

let adesso = 0
beforeEach(() => {
  traccia.mockClear()
  adesso = 1_000_000
  vi.spyOn(Date, 'now').mockImplementation(() => adesso)
})
afterEach(() => vi.restoreAllMocks())

describe('indietro_subito', () => {
  it('lasciata entro 3 s: parte, con la schermata LASCIATA', () => {
    monta('/athletes/abc')
    adesso += 2999
    act(() => vai('/calendar'))
    expect(traccia.mock.calls).toEqual([['indietro_subito', {}, '/athletes/abc']])
  })

  it('lasciata dopo 3 s: niente', () => {
    monta('/athletes')
    adesso += 3000
    act(() => vai('/calendar'))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('un replace (rimando del codice) non conta', () => {
    monta('/')
    adesso += 100
    act(() => vai('/calendar', { replace: true }))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('il tempo riparte a ogni schermata; la query non è una schermata nuova', () => {
    monta('/athletes')
    adesso += 5000
    act(() => vai('/calendar'))
    adesso += 2000
    act(() => vai('/calendar?giorno=2'))
    adesso += 500
    act(() => vai('/athletes'))
    expect(traccia.mock.calls).toEqual([['indietro_subito', {}, '/calendar']])
  })

  it('le pagine fuori dalla misura non contano', () => {
    monta('/benvenuto')
    adesso += 100
    act(() => vai('/login'))
    expect(traccia).not.toHaveBeenCalled()
  })
})

describe('tocchi_ripetuti', () => {
  const tocca = (x, y, el = document.body) => fireEvent.pointerDown(el, { clientX: x, clientY: y })

  it('tre tocchi nello stesso punto entro un secondo: uno solo, senza proprietà', () => {
    monta('/athletes')
    for (let i = 0; i < 5; i++) { tocca(50, 50); adesso += 150 }
    expect(traccia.mock.calls).toEqual([['tocchi_ripetuti']])
  })

  it('due tocchi, o tre lenti: niente', () => {
    monta('/athletes')
    tocca(50, 50); adesso += 600; tocca(50, 50); adesso += 600; tocca(50, 50)
    expect(traccia).not.toHaveBeenCalled()
  })

  it('un controllo con data-tocchi-ok non conta', () => {
    monta('/athletes')
    const bottone = document.createElement('button')
    bottone.setAttribute('data-tocchi-ok', '')
    document.body.appendChild(bottone)
    try {
      for (let i = 0; i < 4; i++) { tocca(50, 50, bottone); adesso += 100 }
      expect(traccia).not.toHaveBeenCalled()
    } finally { bottone.remove() }
  })

  it('smontato, l\'ascoltatore se ne va', () => {
    const { unmount } = monta('/athletes')
    unmount()
    for (let i = 0; i < 4; i++) { tocca(50, 50); adesso += 100 }
    expect(traccia).not.toHaveBeenCalled()
  })
})
