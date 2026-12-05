import { describe, it, expect, vi, afterEach } from 'vitest'
import { render } from '@testing-library/react'
import { FoglioMisure } from '../FoglioMisure'

// Sul desktop del coach (html.desktop, messo da App.jsx) la barra da
// cliccare; ovunque altro il righello del telefono (05/12/2026).
const misure = [{ chiave: 'quanto', etichetta: 'Ripetizioni', scala: 'ripetizioni', valore: '25', onChange: vi.fn() }]
const originale = window.matchMedia
const schermo = (largo) => {
  window.matchMedia = vi.fn(() => ({ matches: largo, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
}
afterEach(() => {
  window.matchMedia = originale
  document.documentElement.classList.remove('desktop')
})

describe('FoglioMisure: barra o righello', () => {
  it('sul desktop del coach mostra la barra', () => {
    schermo(true)
    document.documentElement.classList.add('desktop')
    const { container } = render(<FoglioMisure misure={misure} attiva="quanto" onAttiva={() => {}} />)
    expect(container.querySelector('[data-barra-misura]')).not.toBeNull()
  })

  it('con la finestra larga ma senza html.desktop (l\'atleta) resta il righello', () => {
    schermo(true)
    const { container } = render(<FoglioMisure misure={misure} attiva="quanto" onAttiva={() => {}} />)
    expect(container.querySelector('[data-barra-misura]')).toBeNull()
  })

  it('sul telefono resta il righello', () => {
    schermo(false)
    document.documentElement.classList.add('desktop')
    const { container } = render(<FoglioMisure misure={misure} attiva="quanto" onAttiva={() => {}} />)
    expect(container.querySelector('[data-barra-misura]')).toBeNull()
  })
})
