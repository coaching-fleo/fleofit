import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import PilloleConfronto from '../corsa/analisi/PilloleConfronto'

const pillola = (name) => screen.getByRole('button', { name })
const monta = (props = {}) => {
  const onCambia = vi.fn()
  render(<PilloleConfronto valore={null} onCambia={onCambia} {...props} />)
  return onCambia
}

describe('PilloleConfronto', () => {
  it('spente, dicono quale confronto si vuole', () => {
    const onCambia = monta()
    expect(pillola('Periodo prima')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(pillola('Periodo prima'))
    fireEvent.click(pillola('Anno scorso'))
    expect(onCambia.mock.calls).toEqual([['prima'], ['anno']])
  })

  it('una sola accesa, e toccarla la spegne', () => {
    const onCambia = monta({ valore: 'anno', onAtleta: vi.fn() })
    expect(screen.getAllByRole('button', { pressed: true })).toEqual([pillola('Anno scorso')])
    fireEvent.click(pillola('Anno scorso'))
    expect(onCambia.mock.calls).toEqual([[null]])
  })

  it('«Con un atleta» c\'è solo se si può scegliere, e apre la scelta', () => {
    monta()
    expect(screen.queryByRole('button', { name: /Con/ })).toBeNull()
    const onAtleta = vi.fn()
    const onCambia = monta({ onAtleta })
    fireEvent.click(pillola('Con un atleta'))
    expect(onAtleta).toHaveBeenCalledTimes(1)
    expect(onCambia).not.toHaveBeenCalled()
  })

  it('con un atleta scelto ne mostra il nome, e toccarla lo toglie', () => {
    const onAtleta = vi.fn()
    const onCambia = monta({ valore: 'atleta', conAtleta: 'Marco Rossi', onAtleta })
    expect(pillola('Con Marco Rossi')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(pillola('Con Marco Rossi'))
    expect(onCambia.mock.calls).toEqual([[null]])
    expect(onAtleta).not.toHaveBeenCalled()
  })
})
