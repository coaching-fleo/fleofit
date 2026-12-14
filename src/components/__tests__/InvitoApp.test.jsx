import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FasciaApp } from '../InvitoApp'

describe('FasciaApp', () => {
  it('iPhone: «Scarica» porta ad App Store, «aprila» apre l\'app dov\'era', () => {
    render(<FasciaApp dove="ios" onChiudi={() => {}} />)
    expect(screen.getByRole('link', { name: 'Scarica' }).getAttribute('href')).toBe('https://apps.apple.com/app/id6769451686')
    expect(screen.getByRole('link', { name: "Ho già l'app: aprila" }).getAttribute('href')).toBe('fleofit://timer')
  })

  it('Android senza Play Store: solo «Apri», con l\'intent', () => {
    render(<FasciaApp dove="android" onChiudi={() => {}} />)
    expect(screen.queryByRole('link', { name: 'Scarica' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Apri' }).getAttribute('href')).toMatch(/^intent:\/\/timer#Intent;scheme=fleofit;/)
  })

  it('la X (che il tasto indietro di Android sa usare) chiama onChiudi', () => {
    const onChiudi = vi.fn()
    render(<FasciaApp dove="ios" onChiudi={onChiudi} />)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(onChiudi).toHaveBeenCalled()
  })
})
