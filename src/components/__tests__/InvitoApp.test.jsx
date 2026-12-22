import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import InvitoApp, { FasciaApp } from '../InvitoApp'

describe('FasciaApp', () => {
  it('iPhone: un solo bottone, «Ottieni», che porta ad App Store', () => {
    render(<FasciaApp dove="ios" onChiudi={() => {}} />)
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Ottieni' }).getAttribute('href')).toBe('https://apps.apple.com/app/id6769451686')
  })

  it('Android senza Play Store: solo «Apri», con l\'intent', () => {
    render(<FasciaApp dove="android" onChiudi={() => {}} />)
    expect(screen.queryByRole('link', { name: 'Ottieni' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Apri' }).getAttribute('href')).toMatch(/^intent:\/\/timer#Intent;scheme=fleofit;/)
  })

  it('la X (che il tasto indietro di Android sa usare) chiama onChiudi', () => {
    const onChiudi = vi.fn()
    render(<FasciaApp dove="ios" onChiudi={onChiudi} />)
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(onChiudi).toHaveBeenCalled()
  })
})

describe('InvitoApp', () => {
  afterEach(() => { delete window.__bannerApple; vi.restoreAllMocks() })
  const monta = () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')
    render(<MemoryRouter initialEntries={['/login']}><InvitoApp /></MemoryRouter>)
  }
  it('si vede dove il banner di Apple non c\'è', () => {
    monta()
    expect(screen.getByRole('link', { name: 'Ottieni' })).toBeTruthy()
  })
  it('tace se Safari mostra già quello di Apple', () => {
    window.__bannerApple = true
    monta()
    expect(screen.queryByRole('link', { name: 'Ottieni' })).toBeNull()
  })
})
