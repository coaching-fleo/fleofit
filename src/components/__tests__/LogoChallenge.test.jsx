import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import LogoChallenge from '../LogoChallenge'
import { NOME_APP } from '../../lib/marchio'

// Il logo della PUSHFIT CHALLENGE (14/12/2026): il logo PUSHFIT di sempre e
// sotto «CHALLENGE» bianco. È un'immagine sola, uguale su iPhone, Android,
// web e TV: la fa tools/logo-challenge.py.
describe('LogoChallenge', () => {
  it('è l\'immagine del marchio, con il nome intero come testo alternativo', () => {
    render(<LogoChallenge altezza={40} />)
    const logo = screen.getByAltText(`${NOME_APP} CHALLENGE`)
    expect(logo.tagName).toBe('IMG')
    expect(logo.getAttribute('src')).toMatch(/pushfit-challenge\.webp/)
    expect(logo.getAttribute('draggable')).toBe('false')
  })

  it('`altezza` è l\'altezza delle lettere PUSHFIT, come in <Logo />', () => {
    // L'immagine intera è alta 1,76 volte le lettere PUSHFIT (logo + spazio + CHALLENGE).
    const { rerender } = render(<LogoChallenge altezza={40} />)
    const img = () => screen.getByAltText(`${NOME_APP} CHALLENGE`)
    expect(img().style.height).toBe(`${40 * 1.76}px`)
    expect(img().style.width).toBe('auto')
    rerender(<LogoChallenge altezza={100} />)
    expect(img().style.height).toBe('176px')
  })

  it('le immagini sono quelle per cui vale 1,76: se si rigenerano diverse, va rivisto', () => {
    // tools/logo-challenge.py stampa ALTO_SU_LETTERE; 3000×638 è la misura di oggi.
    const png = readFileSync(join(__dirname, '..', '..', 'assets', 'marchio', 'pushfit-challenge.png'))
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([3000, 638])
  })
})
