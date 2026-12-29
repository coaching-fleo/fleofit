import { describe, expect, it } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import GraficoGrande from '../report/GraficoGrande'

const t = {
  chiave: 'allenamenti', grafico: 'barre',
  punti: [{ breve: 'L', nome: 'lunedì', valore: 2, resto: 1 }, { breve: 'M', nome: 'martedì', valore: 3 }, { breve: 'M', nome: 'mercoledì', valore: null }],
}
const monta = (cambi) => {
  const { container } = render(<GraficoGrande t={{ ...t, ...cambi }} />)
  const didascalia = () => container.querySelector('figcaption')?.textContent
  // La colonna del lunedì: prima di quelle che ascoltano il puntatore.
  return { container, didascalia, lunedi: container.querySelector('.absolute.inset-0.flex > span'), figura: container.querySelector('figure') }
}

describe('GraficoGrande', () => {
  it('parte dall\'ultimo dato vero, non dal giorno vuoto', () => {
    expect(monta().didascalia()).toBe('martedì3')
  })
  it('toccando una colonna dice il suo valore, coi saltati', () => {
    const { didascalia, lunedi } = monta()
    fireEvent.pointerDown(lunedi)
    expect(didascalia()).toBe('lunedì2 su 3')
  })
  it('col dito il valore resta quando si alza, col mouse torna all\'ultimo', () => {
    const { didascalia, lunedi, figura } = monta()
    fireEvent.pointerDown(lunedi, { pointerType: 'touch' })
    fireEvent.pointerOut(figura, { pointerType: 'touch' })
    expect(didascalia()).toBe('lunedì2 su 3')
    fireEvent.pointerOut(figura, { pointerType: 'mouse' })
    expect(didascalia()).toBe('martedì3')
  })
  it('senza nessun dato non disegna niente', () => {
    expect(monta({ punti: [{ breve: 'L', nome: 'lunedì', valore: 0 }] }).container.innerHTML).toBe('')
  })
})
