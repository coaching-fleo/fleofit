import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import BarraMisura from '../BarraMisura'

// La barra del desktop al posto del righello (05/12/2026, scelta del
// committente): clic dove si vuole, − e +, frecce, rotella.
const voci = Array.from({ length: 100 }, (_, i) => ({ valore: String(i + 1), etichetta: String(i + 1), tacca: i % 5 === 4 ? String(i + 1) : null }))

function Prova({ onScelta, partenza }) {
  const [i, setI] = useState(partenza)
  return <BarraMisura voci={voci} indice={i} etichetta="Ripetizioni" testoValore={String(i + 1)}
    onScelta={(j) => { onScelta(j); setI(j) }} />
}
const monta = (partenza = 24) => {
  const onScelta = vi.fn()
  render(<Prova onScelta={onScelta} partenza={partenza} />)
  const barra = screen.getByRole('slider', { name: 'Ripetizioni' })
  // jsdom non misura: la barra è larga 400px da x=0.
  barra.getBoundingClientRect = () => ({ left: 0, width: 400, top: 0, height: 44, right: 400, bottom: 44 })
  return { barra, onScelta }
}

describe('BarraMisura', () => {
  it('un clic salta dove si clicca', () => {
    const { barra, onScelta } = monta()
    fireEvent.pointerDown(barra, { button: 0, pointerId: 1, clientX: 300 })   // 3/4 → 75
    expect(onScelta).toHaveBeenLastCalledWith(74)
  })

  it('− e + spostano di una voce', () => {
    const { onScelta } = monta()
    fireEvent.click(screen.getByRole('button', { name: 'Ripetizioni: più' }))
    expect(onScelta).toHaveBeenLastCalledWith(25)
    fireEvent.click(screen.getByRole('button', { name: 'Ripetizioni: meno' }))
    expect(onScelta).toHaveBeenLastCalledWith(24)
  })

  it('le frecce e PagSu/PagGiù', () => {
    const { barra, onScelta } = monta()
    fireEvent.keyDown(barra, { key: 'ArrowRight' })
    expect(onScelta).toHaveBeenLastCalledWith(25)
    fireEvent.keyDown(barra, { key: 'PageUp' })
    expect(onScelta).toHaveBeenLastCalledWith(35)
  })

  it('uno scatto di rotella è una voce', () => {
    const { barra, onScelta } = monta()
    fireEvent.wheel(barra, { deltaY: 100 })
    expect(onScelta).toHaveBeenLastCalledWith(25)
  })

  it('agli estremi − e + si spengono', () => {
    monta(0)
    expect(screen.getByRole('button', { name: 'Ripetizioni: meno' })).toBeDisabled()
  })
})
