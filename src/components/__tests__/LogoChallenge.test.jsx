import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import LogoChallenge from '../LogoChallenge'
import { NOME_APP } from '../../lib/marchio'

// Il logo della PUSHFIT CHALLENGE (14/12/2026): il logo PUSHFIT di sempre e
// sotto «CHALLENGE» bianco, larga quanto il logo.
describe('LogoChallenge', () => {
  it('è il logo PUSHFIT con sotto CHALLENGE, e si legge come un nome solo', () => {
    render(<LogoChallenge altezza={40} />)
    const marchio = screen.getByLabelText(`${NOME_APP} CHALLENGE`)
    expect(marchio).toBeTruthy()
    const logo = screen.getByAltText(NOME_APP)
    expect(logo.tagName).toBe('IMG')
    expect(logo.style.height).toBe('40px')
    expect(screen.getByText('CHALLENGE')).toBeTruthy()
  })

  it('la parola è larga quanto il logo raddrizzato, a qualunque altezza', () => {
    // textLength fa allargare la spaziatura al browser: niente misure nel DOM,
    // quindi vale anche in html-to-image e nei test.
    const { rerender } = render(<LogoChallenge altezza={40} />)
    const parola = () => screen.getByText('CHALLENGE')
    const a40 = Number(parola().getAttribute('textLength'))
    rerender(<LogoChallenge altezza={100} />)
    const a100 = Number(parola().getAttribute('textLength'))
    expect(a100 / a40).toBeCloseTo(2.5, 5)
    // Il logo è largo 8,03 volte l'altezza; raddrizzato (tolta l'inclinazione) 7,6:
    // la parola, aria delle lettere compresa, poco di più.
    expect(a100).toBeGreaterThan(760)
    expect(a100).toBeLessThan(780)
  })
})
