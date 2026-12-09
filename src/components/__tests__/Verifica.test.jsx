import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import Verifica from '../Verifica'
import { azzeraCaptcha, attendiToken } from '../../lib/captcha'

// Il riquadro di Turnstile resta invisibile finché Cloudflare non chiede la
// casella: lì deve comparire, se no il login resta fermo senza spiegazione.

function arriva(data, origin = 'https://pushfit.it') {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { origin, data: { fonte: 'pushfit-captcha', ...data } }))
  })
}

beforeEach(() => azzeraCaptcha())

describe('Verifica', () => {
  it("carica l'iframe di pushfit.it/verifica", () => {
    render(<Verifica />)
    expect(screen.getByTitle('Verifica di sicurezza').getAttribute('src')).toBe('https://pushfit.it/verifica')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mostra il riquadro quando Cloudflare chiede la casella e una chiamata aspetta, e lo toglie dopo', () => {
    render(<Verifica />)
    act(() => { attendiToken(4000) })
    arriva({ tipo: 'interattivo' })
    expect(screen.getByRole('dialog')).toBeTruthy()
    arriva({ tipo: 'fatto' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // Revisione finale: il velo compariva appena il widget chiedeva la casella,
  // cioè all'apertura del login, e copriva tutto senza uscita.
  it('senza una chiamata in attesa la casella non copre il login', () => {
    render(<Verifica />)
    arriva({ tipo: 'interattivo' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('«Annulla» toglie il riquadro e la chiamata parte senza token', async () => {
    render(<Verifica />)
    let attesa
    act(() => { attesa = attendiToken(4000) })
    arriva({ tipo: 'interattivo' })
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    await expect(attesa).resolves.toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("l'iframe resta lo stesso elemento quando compare il riquadro", () => {
    render(<Verifica />)
    const prima = screen.getByTitle('Verifica di sicurezza')
    act(() => { attendiToken(4000) })
    arriva({ tipo: 'interattivo' })
    expect(screen.getByTitle('Verifica di sicurezza')).toBe(prima)
    arriva({ tipo: 'fatto' })
    expect(screen.getByTitle('Verifica di sicurezza')).toBe(prima)
  })

  it('smontato, il suo token non resta per il prossimo widget', async () => {
    const { unmount } = render(<Verifica />)
    arriva({ tipo: 'token', token: 'vecchio' })
    unmount()
    await expect(attendiToken(10)).resolves.toBeNull()
  })

  it("ignora i messaggi da un'altra origine", () => {
    render(<Verifica />)
    arriva({ tipo: 'interattivo' }, 'https://evil.example')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('passa i token arrivati al deposito', async () => {
    render(<Verifica />)
    arriva({ tipo: 'token', token: 'tok1' })
    await expect(attendiToken(10)).resolves.toBe('tok1')
  })
})
