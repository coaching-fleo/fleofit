import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import ResocontoAnno from '../ResocontoAnno'

// «Il tuo <anno>» a schermo intero, come una storia di Instagram (21/12/2026):
// non più un foglio dal basso con la grafica rimpicciolita.
const r = { anno: 2026, allenamenti: 142, minuti: 7260, km: 312.5, categoria: 'Hyrox', meseMigliore: { mese: 2, quanti: 18 }, rpeMedio: 7,
  mesi: [3, 5, 18, 12, 10, 11, 9, 14, 16, 15, 17, 12] }

const apri = (onChiudi = vi.fn()) => { render(<ResocontoAnno resoconto={r} onChiudi={onChiudi} />); return onChiudi }

describe('Il tuo anno, a storia', () => {
  it('occupa tutto lo schermo, con una barra per pagina e la X in cima', () => {
    apri()
    const storia = screen.getByRole('dialog', { name: 'Il tuo 2026' })
    expect(storia.className).toContain('fixed inset-0')
    expect(storia.className).not.toContain('rounded-t-3xl')
    // Cinque fatti più la frase finale.
    expect(within(storia).getAllByRole('button', { name: /^Pagina \d di 6$/ })).toHaveLength(6)
    expect(within(storia).getByRole('button', { name: 'Chiudi' })).toBeInTheDocument()
  })

  it('a destra si va avanti, a sinistra si torna', () => {
    apri()
    expect(screen.getByText('Nel 2026 hai fatto')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pagina successiva' }))
    expect(screen.getByText('Hai lavorato per')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pagina precedente' }))
    expect(screen.getByText('Nel 2026 hai fatto')).toBeInTheDocument()
  })

  // 21/12/2026: fra una pagina e l'altra c'è un passaggio, con il suo verso.
  it('avanti la pagina entra da destra, indietro da sinistra; alla prima apertura niente', () => {
    apri()
    expect(document.querySelector('.passo-entra, .ritorno-entra')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pagina successiva' }))
    expect(screen.getByText('Hai lavorato per').closest('.passo-entra')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pagina precedente' }))
    expect(screen.getByText('Nel 2026 hai fatto').closest('.ritorno-entra')).not.toBeNull()
  })

  it('Salva e Condividi solo sull\'ultima pagina, la frase dell\'anno', () => {
    apri()
    expect(screen.queryByRole('button', { name: /Condividi/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pagina 6 di 6' }))
    expect(screen.getByRole('button', { name: /Salva/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Condividi/ })).toBeInTheDocument()
    // L'ultima non si chiude da sola né col tocco a destra.
    fireEvent.click(screen.getByRole('button', { name: 'Pagina successiva' }))
    expect(screen.getByRole('button', { name: /Condividi/ })).toBeInTheDocument()
  })
})
