import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import CardHaiUnCoach from '../CardHaiUnCoach'
import { registraAvvisoHost } from '../../lib/avviso'
import { chiaveCardCoach } from '../../lib/cardCoach'

describe('CardHaiUnCoach chiudibile', () => {
  beforeEach(() => { localStorage.clear() })

  it('senza utente non ha la X', () => {
    render(<CardHaiUnCoach />)
    expect(screen.queryByLabelText('Nascondi «Hai un coach?»')).toBeNull()
  })

  it('la X la nasconde, lo ricorda e «Annulla» la rimette', () => {
    let avviso = null
    const togli = registraAvvisoHost(a => { avviso = a })
    const { unmount } = render(<CardHaiUnCoach userId="u1" />)
    const card = () => document.querySelector('[data-card-coach]')
    fireEvent.click(screen.getByLabelText('Nascondi «Hai un coach?»'))
    // Resta montata, chiusa e fuori dal tocco: «Annulla» la riapre senza salti.
    expect(card().dataset.cardCoach).toBe('chiusa')
    expect(card().hasAttribute('inert')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Hai un coach?' })).toBeNull()
    expect(JSON.parse(localStorage.getItem(chiaveCardCoach('u1'))).chiusure).toBe(1)
    expect(avviso.testo).toContain('Profilo')

    act(() => { avviso.onAnnulla() })
    expect(card().dataset.cardCoach).toBe('aperta')
    expect(card().hasAttribute('inert')).toBe(false)
    expect(screen.getByRole('button', { name: 'Hai un coach?' })).toBeTruthy()
    expect(localStorage.getItem(chiaveCardCoach('u1'))).toBeNull()

    fireEvent.click(screen.getByLabelText('Nascondi «Hai un coach?»'))
    unmount()
    togli()
    // Riaperta la Home, resta nascosta.
    render(<CardHaiUnCoach userId="u1" compatta />)
    expect(screen.queryByLabelText('Hai un coach?')).toBeNull()
  })
})
