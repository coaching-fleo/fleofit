import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthContext } from '../../App'

// Il tasto indietro della pagina del box (11/12/2026): torna da dove si è
// entrati; la Libreria solo se la pagina è la prima (link, ricarica).

vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => [{ id: 'c1', nome: 'PUSHFIT Demo Box', ruolo: 'titolare' }] }))
vi.mock('../../lib/centroDb', () => ({
  leggiCentro: vi.fn(async () => ({ centro: { id: 'c1', nome: 'PUSHFIT Demo Box' } })),
  leggiClassi: vi.fn(async () => ({ classi: [] })),
  leggiLezioni: vi.fn(async () => ({ disponibile: true, lezioni: [] })),
  leggiAtletiCentro: vi.fn(async () => ({ disponibile: true, atleti: [] })),
  leggiInviti: vi.fn(async () => ({ disponibile: true, inviti: [] })),
  leggiChiusure: vi.fn(async () => ({ disponibile: true, chiusure: [] })),
}))

const Centro = (await import('../Centro')).default

const monta = (voci, indice) => render(
  <MemoryRouter initialEntries={voci} initialIndex={indice}>
    <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'coach' }}>
      <Routes>
        <Route path="/centro/:id" element={<Centro />} />
        <Route path="/" element={<p>la home</p>} />
        <Route path="/libreria" element={<p>la libreria</p>} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>,
)

describe('Pagina del box, tasto indietro', () => {
  it('con una schermata prima, torna lì e non in Libreria', async () => {
    monta(['/', '/centro/c1'], 1)
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }))
    expect(screen.getByText('la home')).toBeInTheDocument()
  })

  it('aperta da un link (prima pagina), va in Libreria', async () => {
    monta(['/centro/c1'], 0)
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }))
    expect(screen.getByText('la libreria')).toBeInTheDocument()
  })
})
