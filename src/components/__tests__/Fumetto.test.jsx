import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Fumetto from '../tutorial/Fumetto'

const passo = (extra = {}) => ({ id: 'p', tipo: 'fai', titolo: 'Titolo', testo: 'Testo del passo', ...extra })

describe('Fumetto Faro', () => {
  it('«fai» dice Tocca qui, «guarda» dice Guarda', () => {
    const { unmount } = render(<Fumetto passo={passo()} />)
    expect(screen.getByText('Tocca qui')).toBeInTheDocument()
    unmount()
    render(<Fumetto passo={passo({ tipo: 'guarda' })} />)
    expect(screen.getByText('Guarda')).toBeInTheDocument()
  })

  it('«guarda» senza bottoni ha la freccia Avanti', () => {
    const onAvanti = vi.fn()
    render(<Fumetto passo={passo({ tipo: 'guarda' })} onAvanti={onAvanti} />)
    fireEvent.click(screen.getByRole('button', { name: 'Avanti' }))
    expect(onAvanti).toHaveBeenCalled()
  })

  it('l\'avanzamento è una barretta, non «4 di 21»', () => {
    render(<Fumetto passo={passo()} contatore={{ n: 4, di: 21 }} />)
    expect(screen.getByLabelText('4 di 21')).toBeInTheDocument()
    expect(screen.queryByText('4 di 21')).not.toBeInTheDocument()
  })

  it('i bottoni del passo restano pillole, il primo giallo', () => {
    const onBottone = vi.fn()
    render(<Fumetto passo={passo({ tipo: 'guarda', bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }] })} onBottone={onBottone} />)
    fireEvent.click(screen.getByRole('button', { name: 'Salta' }))
    expect(onBottone).toHaveBeenCalledWith('salta')
    expect(screen.getByRole('button', { name: 'Iniziamo' }).className).toContain('bg-brand')
  })

  it('perso: titolo, testo e i due bottoni', () => {
    const onRiporta = vi.fn()
    const onSaltaPasso = vi.fn()
    render(<Fumetto passo={passo({ tipo: 'guarda' })} perso onRiporta={onRiporta} onSaltaPasso={onSaltaPasso} />)
    expect(screen.getByText('Torniamo al passo.')).toBeInTheDocument()
    expect(screen.getByText('Ti sei spostato da dove eravamo.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Riportami lì' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salta questo passo' }))
    expect(onRiporta).toHaveBeenCalled()
    expect(onSaltaPasso).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Avanti' })).not.toBeInTheDocument()
  })

  it('perso: niente «Tocca qui» né «Guarda» in alto, il coach non deve toccare il tasto', () => {
    const { unmount } = render(<Fumetto passo={passo()} perso />)
    expect(screen.queryByText('Tocca qui')).not.toBeInTheDocument()
    unmount()
    render(<Fumetto passo={passo({ tipo: 'guarda' })} perso />)
    expect(screen.queryByText('Guarda')).not.toBeInTheDocument()
  })

  it('`testo` prende il posto del testo del passo, ma non del testo «perso»', () => {
    const { rerender } = render(<Fumetto passo={passo()} testo="Testo del tasto" />)
    expect(screen.getByText('Testo del tasto')).toBeInTheDocument()
    expect(screen.queryByText('Testo del passo')).not.toBeInTheDocument()
    rerender(<Fumetto passo={passo()} testo="Testo del tasto" perso />)
    expect(screen.getByText('Ti sei spostato da dove eravamo.')).toBeInTheDocument()
  })

  it('la punta c\'è solo con freccia e non in striscia', () => {
    const { container, rerender } = render(<Fumetto passo={passo()} freccia={{ lato: 'su', x: 40 }} />)
    expect(container.ownerDocument.querySelectorAll('[data-punta]')).toHaveLength(1)
    rerender(<Fumetto passo={passo()} freccia={{ lato: 'su', x: 40 }} striscia />)
    expect(container.ownerDocument.querySelectorAll('[data-punta]')).toHaveLength(0)
  })
})
