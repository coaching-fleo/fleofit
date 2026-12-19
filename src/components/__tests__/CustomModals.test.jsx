import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { AlertHost, CustomAlert } from '../CustomModals'
import { mostraErrore, mostraSuccesso } from '../../lib/alert'
import { segnaTutorialInCorso } from '../../lib/tutorialEventi'

afterEach(() => segnaTutorialInCorso(false))

describe('alert e guida del coach', () => {
  it('a guida aperta l\'alert sta sopra il velo della guida (z-200)', () => {
    segnaTutorialInCorso(true)
    render(<CustomAlert info={{ title: 'Errore', message: 'No', type: 'error' }} onClose={() => {}} />)
    expect(screen.getByRole('dialog').parentElement.className).toContain('z-[210]')
  })

  it('senza guida resta al suo posto (z-150)', () => {
    render(<CustomAlert info={{ title: 'Errore', message: 'No', type: 'error' }} onClose={() => {}} />)
    expect(screen.getByRole('dialog').parentElement.className).toContain('z-[150]')
  })

  it('a guida aperta le conferme positive non si mostrano, gli errori sì', () => {
    segnaTutorialInCorso(true)
    render(<AlertHost />)
    act(() => mostraSuccesso('Lo trovi in Modelli.', 'Blocco salvato'))
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => mostraErrore('Senza rete.'))
    expect(screen.getByRole('dialog', { name: 'Errore' })).toBeInTheDocument()
  })

  it('senza guida le conferme positive si mostrano', () => {
    render(<AlertHost />)
    act(() => mostraSuccesso('Lo trovi in Modelli.', 'Blocco salvato'))
    expect(screen.getByRole('dialog', { name: 'Blocco salvato' })).toBeInTheDocument()
  })
})
