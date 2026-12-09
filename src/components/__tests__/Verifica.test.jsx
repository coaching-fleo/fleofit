import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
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

  it('mostra il riquadro quando Cloudflare chiede la casella, e lo toglie dopo', () => {
    render(<Verifica />)
    arriva({ tipo: 'interattivo' })
    expect(screen.getByRole('dialog')).toBeTruthy()
    arriva({ tipo: 'fatto' })
    expect(screen.queryByRole('dialog')).toBeNull()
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
