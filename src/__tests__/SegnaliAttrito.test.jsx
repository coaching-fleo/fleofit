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
  it('POP (indietro) entro 3 s: parte, con la schermata LASCIATA', () => {
    monta('/')
    act(() => vai('/athletes/abc'))
    adesso += 2999
    act(() => vai(-1))
    expect(traccia.mock.calls).toEqual([['indietro_subito', {}, '/athletes/abc']])
  })

  it('POP dopo 3 s: niente', () => {
    monta('/')
    act(() => vai('/athletes'))
    adesso += 3000
    act(() => vai(-1))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('PUSH (avanti: tab bar, Home → workout) entro 3 s: niente', () => {
    monta('/')
    act(() => vai('/athletes'))
    adesso += 100
    act(() => vai('/calendar'))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('un replace (rimando del codice) non conta', () => {
    monta('/')
    act(() => vai('/athletes'))
    adesso += 100
    act(() => vai('/calendar', { replace: true }))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('la prima schermata non ha ora d\'ingresso (l\'avvio dell\'app): non conta', () => {
    render(
      <MemoryRouter initialEntries={['/', '/athletes']} initialIndex={1}>
        <SegnaliAttrito />
        <Navigatore />
        <Routes><Route path="*" element={<p>pagina</p>} /></Routes>
      </MemoryRouter>
    )
    adesso += 100
    act(() => vai(-1))
    expect(traccia).not.toHaveBeenCalled()
  })

  it('l\'ora d\'ingresso è quella del cambio di rotta; la query non è una schermata nuova', () => {
    monta('/')
    adesso += 60_000
    act(() => vai('/calendar'))
    adesso += 2000
    act(() => vai('/calendar?giorno=2'))
    adesso += 500
    act(() => vai(-2))
    expect(traccia.mock.calls).toEqual([['indietro_subito', {}, '/calendar']])
  })

  it('le pagine fuori dalla misura non contano', () => {
    monta('/')
    act(() => vai('/benvenuto'))
    adesso += 100
    act(() => vai(-1))
    expect(traccia).not.toHaveBeenCalled()
  })
})

describe('tocchi_ripetuti', () => {
  // Un tocco vero: giù e su nello stesso punto (o quasi).
  const tocca = (x, y, el = document.body, { spostaY = 0, id = 1 } = {}) => {
    fireEvent.pointerDown(el, { clientX: x, clientY: y, pointerId: id })
    fireEvent.pointerUp(el, { clientX: x, clientY: y + spostaY, pointerId: id })
  }
  // Un colpo di pollice per scorrere: il browser annulla il puntatore.
  const scorri = (x, y) => {
    fireEvent.pointerDown(document.body, { clientX: x, clientY: y, pointerId: 1 })
    fireEvent.pointerCancel(document.body, { clientX: x, clientY: y, pointerId: 1 })
  }

  it('tre tocchi veloci nello stesso punto: uno solo, senza proprietà', () => {
    monta('/athletes')
    for (let i = 0; i < 5; i++) { tocca(50, 50); adesso += 150 }
    expect(traccia.mock.calls).toEqual([['tocchi_ripetuti']])
  })

  it('tre colpi per scorrere (giù → annullato): niente', () => {
    monta('/athletes')
    for (let i = 0; i < 3; i++) { scorri(50, 50); adesso += 150 }
    expect(traccia).not.toHaveBeenCalled()
  })

  it('un su che arriva dopo l\'annullamento (alcune WebView lo mandano) non rende tocco lo scorrimento', () => {
    monta('/athletes')
    for (let i = 0; i < 3; i++) {
      scorri(50, 50)
      fireEvent.pointerUp(document.body, { clientX: 50, clientY: 50, pointerId: 1 })
      adesso += 150
    }
    expect(traccia).not.toHaveBeenCalled()
  })

  it('mosso di 20 px fra giù e su non è un tocco', () => {
    monta('/athletes')
    for (let i = 0; i < 3; i++) { tocca(50, 50, document.body, { spostaY: 20 }); adesso += 150 }
    expect(traccia).not.toHaveBeenCalled()
  })

  it('mosso di 10 px è ancora un tocco', () => {
    monta('/athletes')
    for (let i = 0; i < 3; i++) { tocca(50, 50, document.body, { spostaY: 10 }); adesso += 150 }
    expect(traccia.mock.calls).toEqual([['tocchi_ripetuti']])
  })

  it('un su senza giù (iniziato altrove) non conta', () => {
    monta('/athletes')
    for (let i = 0; i < 3; i++) { fireEvent.pointerUp(document.body, { clientX: 50, clientY: 50, pointerId: 1 }); adesso += 150 }
    expect(traccia).not.toHaveBeenCalled()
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

  it('smontato, gli ascoltatori se ne vanno', () => {
    const { unmount } = monta('/athletes')
    unmount()
    for (let i = 0; i < 4; i++) { tocca(50, 50); adesso += 100 }
    expect(traccia).not.toHaveBeenCalled()
  })
})
