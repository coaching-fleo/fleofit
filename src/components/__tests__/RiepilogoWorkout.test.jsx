import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { RiepilogoWorkout } from '../CreaWorkoutUI'

// Review UX del 20/12/2026: mentre lo storico si legge, la riga del confronto
// col carico ha già il suo posto, così quando arriva non sposta il builder.
const base = { secondi: 1800, blocchi: 3, rpe: 7, segmenti: [], carico: 210 }
const posto = () => document.querySelector('[data-posto-collocazione]')

describe('RiepilogoWorkout, la riga del confronto', () => {
  it('in arrivo: c è un posto vuoto', () => {
    render(<RiepilogoWorkout {...base} collocazione={null} collocazioneInArrivo />)
    expect(posto()).not.toBeNull()
  })
  it('arrivato il testo: niente posto, c è il testo', () => {
    const { getByText } = render(<RiepilogoWorkout {...base} collocazione={{ testo: 'Più alto delle ultime sedute' }} collocazioneInArrivo />)
    expect(posto()).toBeNull()
    expect(getByText('Più alto delle ultime sedute')).toBeInTheDocument()
  })
  it('letto e senza confronto: niente', () => {
    render(<RiepilogoWorkout {...base} collocazione={null} />)
    expect(posto()).toBeNull()
  })
})
