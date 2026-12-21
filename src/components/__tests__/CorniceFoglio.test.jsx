import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CorniceFoglio from '../CorniceFoglio'

// La cornice dei fogli del Centro: la stessa del foglio dei feedback della
// Home (FoglioListaCoach), regola del committente per ogni foglio nuovo.

describe('CorniceFoglio', () => {
  it('titolo, sottotitolo e contenuto in un dialogo col nome del titolo', () => {
    render(<CorniceFoglio titolo="Lezione" sottotitolo="gio 10 dic" onChiudi={vi.fn()}><p>dentro</p></CorniceFoglio>)
    expect(screen.getByRole('dialog', { name: 'Lezione' })).toBeInTheDocument()
    expect(screen.getByText('gio 10 dic')).toBeInTheDocument()
    expect(screen.getByText('dentro')).toBeInTheDocument()
  })
  it('la X «Chiudi» chiude (è quella che cerca il tasto indietro di Android)', async () => {
    const onChiudi = vi.fn()
    render(<CorniceFoglio titolo="Lezione" onChiudi={onChiudi}><p>x</p></CorniceFoglio>)
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await vi.waitFor(() => expect(onChiudi).toHaveBeenCalled())
  })
  it('sul telefono la maniglia, sul desktop (laterale) no', () => {
    const { unmount } = render(<CorniceFoglio titolo="A" onChiudi={vi.fn()}><p>x</p></CorniceFoglio>)
    expect(document.querySelector('[data-maniglia]')).not.toBeNull()
    unmount()
    render(<CorniceFoglio titolo="A" laterale onChiudi={vi.fn()}><p>x</p></CorniceFoglio>)
    expect(document.querySelector('[data-maniglia]')).toBeNull()
  })
  it('senza `laterale` segue la versione desktop (classe `desktop` su <html>); `laterale={false}` resta in basso', () => {
    document.documentElement.classList.add('desktop')
    try {
      const { unmount } = render(<CorniceFoglio titolo="A" onChiudi={vi.fn()}><p>x</p></CorniceFoglio>)
      expect(document.querySelector('[data-maniglia]')).toBeNull()
      expect(screen.getByRole('dialog', { name: 'A' }).className).toMatch(/right-0 top-0/)
      unmount()
      render(<CorniceFoglio titolo="B" laterale={false} onChiudi={vi.fn()}><p>x</p></CorniceFoglio>)
      expect(document.querySelector('[data-maniglia]')).not.toBeNull()
    } finally {
      document.documentElement.classList.remove('desktop')
    }
  })
})
