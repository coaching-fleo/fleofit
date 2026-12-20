import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { AlertHost, CustomAlert, CustomConfirm } from '../CustomModals'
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

// 20/12/2026: «Elimina» confermato col giallo delle conferme positive.
describe('le conferme che buttano via qualcosa', () => {
  const conferma = (info) => {
    render(<CustomConfirm info={{ title: 'T', message: 'M', onConfirm: () => {}, ...info }} onClose={() => {}} />)
    return screen.getByRole('button', { name: info.confirmLabel || 'Conferma' })
  }
  it('«Elimina…» è rossa da sola', () => {
    expect(conferma({ confirmLabel: 'Elimina record' }).className).toContain('bg-red-600')
  })
  it('una conferma normale resta gialla', () => {
    expect(conferma({ confirmLabel: 'Collega' }).className).not.toContain('bg-red-600')
  })
  it('`pericolo` la decide anche contro l etichetta', () => {
    expect(conferma({ confirmLabel: 'Stacca', pericolo: true }).className).toContain('bg-red-600')
  })
})
