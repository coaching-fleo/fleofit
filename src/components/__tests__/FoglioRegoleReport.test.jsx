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

// Il valore grande si tocca e si scrive: è il modo sicuro di cambiarlo in un test.
const scrivi = (titolo, testo) => {
  fireEvent.click(screen.getByRole('button', { name: `Scrivi ${titolo}` }))
  const campo = screen.getByRole('textbox', { name: titolo })
  fireEvent.change(campo, { target: { value: testo } })
  fireEvent.blur(campo)
}

describe('FoglioRegoleReport', () => {
  it('apre una voce, si scrive la soglia e Salva la manda', async () => {
    const { onSalva, onChiudi } = apri()
    fireEvent.click(screen.getByRole('button', { name: /Togli volume/ }))
    expect(screen.getByRole('slider', { name: 'Quanto più del solito' })).toBeTruthy()
    scrivi('Quanto più del solito', '1,65')
    expect(screen.getByRole('button', { name: 'Scrivi Quanto più del solito' }).textContent).toBe('1,65×')
    fireEvent.click(screen.getByRole('button', { name: 'Fatto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva.mock.calls[0][0]).toMatchObject({ acwrAlto: 1.65 })
    await waitFor(() => expect(onChiudi).toHaveBeenCalled(), { timeout: 2000 })
  })

  it('l aderenza bassa non supera quella alta', () => {
    apri({ regole: { ...REGOLE_PREDEFINITE, aderenzaAlta: 70 } })
    fireEvent.click(screen.getByRole('button', { name: /Meno sedute/ }))
    scrivi('Sedute fatte, sotto', '95')
    expect(screen.getByRole('button', { name: 'Scrivi Sedute fatte, sotto' }).textContent).toBe('69%')
  })

  it('spegnere «Togli volume» lo manda in spente', async () => {
    const { onSalva } = apri()
    fireEvent.click(screen.getByRole('button', { name: /Togli volume/ }))
    fireEvent.click(screen.getByRole('switch', { name: 'Proponila nel report' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fatto' }))
    expect(screen.getByText('Spenta')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(onSalva).toHaveBeenCalled())
    expect(onSalva.mock.calls[0][0].spente).toEqual(['scarica'])
  })

  it('Torna ai valori iniziali c è solo se qualcosa è cambiato, e li riporta', () => {
    apri({ regole: { ...REGOLE_PREDEFINITE, scartoRpe: 2.5, spente: ['rpe'] } })
    fireEvent.click(screen.getByRole('button', { name: 'Torna ai valori iniziali' }))
    expect(screen.queryByRole('button', { name: 'Torna ai valori iniziali' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Intensità/ }))
    expect(screen.getByRole('button', { name: 'Scrivi Differenza di fatica' }).textContent).toBe('±1,5')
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
