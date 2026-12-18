import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FoglioRegoleReport } from '../FoglioRegoleReport'
import { REGOLE_PREDEFINITE } from '../../lib/regoleReport'

const apri = (props = {}) => {
  const onSalva = vi.fn(async () => ({ errore: null }))
  const onChiudi = vi.fn()
  render(<FoglioRegoleReport regole={REGOLE_PREDEFINITE} manca={false} onSalva={onSalva} onChiudi={onChiudi} {...props} />)
  return { onSalva, onChiudi }
}

describe('FoglioRegoleReport', () => {
  it('il + della soglia di sovraccarico porta 1,5 a 1,6 e Salva lo manda', async () => {
    const { onSalva, onChiudi } = apri()
    fireEvent.click(screen.getByRole('button', { name: 'Aumenta soglia di sovraccarico' }))
    expect(screen.getByText('1,6×')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalled())
    expect(onSalva.mock.calls[0][0]).toMatchObject({ acwrAlto: 1.6 })
  })

  it('l aderenza bassa non supera quella alta', () => {
    apri({ regole: { ...REGOLE_PREDEFINITE, aderenzaBassa: 75 } })
    expect(screen.getByRole('button', { name: 'Aumenta aderenza minima' }).disabled).toBe(true)
  })

  it('spegnere «Togli volume» lo manda in spente', async () => {
    const { onSalva } = apri()
    fireEvent.click(screen.getByRole('switch', { name: 'Togli volume' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(onSalva).toHaveBeenCalled())
    expect(onSalva.mock.calls[0][0].spente).toEqual(['scarica'])
  })

  it('Ripristina riporta i valori iniziali', () => {
    apri({ regole: { ...REGOLE_PREDEFINITE, scartoRpe: 2.5, spente: ['rpe'] } })
    const ripristina = screen.getByRole('button', { name: 'Ripristina i valori iniziali' })
    expect(ripristina.disabled).toBe(false)
    fireEvent.click(ripristina)
    expect(screen.getByText('1,5 punti')).toBeTruthy()
    expect(ripristina.disabled).toBe(true)
  })

  it('senza tabella non si salva e lo dice', () => {
    apri({ manca: true })
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull()
    expect(screen.getByText(/non si possono ancora salvare/)).toBeTruthy()
  })

  it('un errore del salvataggio lascia il foglio aperto e lo mostra', async () => {
    const onSalva = vi.fn(async () => ({ errore: 'Salvataggio non riuscito.' }))
    const { onChiudi } = apri({ onSalva })
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(onChiudi).not.toHaveBeenCalled()
  })

  // Revisione 16/12: con la lettura fallita e nessuna copia sul telefono il
  // foglio partiva dai valori iniziali, e Salva li scriveva sopra quelli veri.
  it('regole non lette: niente Salva, e lo dice', () => {
    apri({ lettura: 'fallita' })
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull()
    expect(screen.getByText(/Non sono riuscito a leggere le tue regole/)).toBeTruthy()
  })

  it('mentre le legge: Salva spento', () => {
    apri({ lettura: 'in_corso' })
    expect(screen.getByRole('button', { name: /Leggo le regole/ }).disabled).toBe(true)
  })
})
