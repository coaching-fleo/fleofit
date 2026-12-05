import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import CreaWorkoutDesktop from '../CreaWorkoutDesktop'

// 05/12/2026: su un portatile «Salva workout» finiva sotto il bordo della
// colonna, perché scorreva insieme a tutto il resto. Ora sta in una parte
// ferma, FUORI da quella che scorre: è questo che il test fissa.
const props = {
  categorie: [{ id: 'Hyrox', nome: 'Hyrox', colore: '#f1c517', testoSuColore: '#000' }],
  categoria: 'Hyrox', onCategoria: vi.fn(),
  nome: '', onNome: vi.fn(), segnapostoNome: 'Facoltativo',
  data: '2026-12-05', onData: vi.fn(),
  riepilogo: null, intensita: null,
  azioni: <button type="button">Salva workout</button>,
}

describe('CreaWorkoutDesktop', () => {
  it('il salvataggio sta fuori dalla parte che scorre', () => {
    const { container } = render(<CreaWorkoutDesktop {...props} />)
    const salva = screen.getByRole('button', { name: 'Salva workout' })
    const fermo = container.querySelector('[data-salva-fermo]')
    expect(fermo).not.toBeNull()
    expect(fermo).toContainElement(salva)
    expect(salva.closest('.overflow-y-auto')).toBeNull()
  })

  it('la colonna prende l\'altezza che resta nella finestra', () => {
    render(<CreaWorkoutDesktop {...props} />)
    const colonna = screen.getByRole('complementary', { name: 'Impostazioni del workout' })
    expect(colonna.style.maxHeight).toMatch(/px$/)
  })
})
