import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FoglioPersoneTV from '../FoglioPersoneTV'

// Il foglio «Persone sulla TV» con i turni di blocco (16/12/2026): con due
// blocchi a turni si sceglie anche il blocco da cui parte ognuno.

const BLOCCHI = [{ numero: 1, tipo: 'AMRAP', durata: '12:00' }, { numero: 3, tipo: 'AMRAP', durata: '12:00' }]
const A = { id: 1, nome: 'A', colore: '#38bdf8', partenza: 1, blocco: 1 }

describe('FoglioPersoneTV, blocco di partenza', () => {
  it('con due AMRAP: si sceglie con quale inizia, per nome, e il tocco manda il blocco', async () => {
    const onCambia = vi.fn()
    render(<FoglioPersoneTV persone={[A]} esercizi={[]} blocchi={BLOCCHI} apriId={1} onCambia={onCambia} onChiudi={vi.fn()} />)
    const blocco = screen.getByRole('radiogroup', { name: 'Con quale blocco inizia' })
    expect(within(blocco).getByRole('radio', { name: /1° AMRAP/ })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: /parte da/i })).toBeNull()
    await userEvent.setup().click(within(blocco).getByRole('radio', { name: /2° AMRAP/ }))
    expect(onCambia).toHaveBeenCalledWith([{ ...A, blocco: 2 }])
  })

  it('con un blocco a turni solo, niente scelta del blocco; l\'esercizio dice di quale blocco è', () => {
    render(<FoglioPersoneTV persone={[A]} esercizi={['SkiErg', 'Row']} tipoEsercizi="EMOM" blocchi={BLOCCHI.slice(0, 1)} apriId={1} onCambia={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.queryByRole('radiogroup', { name: 'Con quale blocco inizia' })).toBeNull()
    expect(screen.getByRole('radiogroup', { name: 'Nell\'EMOM parte da' })).toBeInTheDocument()
  })

  it('nell\'elenco si legge con che cosa inizia ognuno, per nome', () => {
    const MISTI = [{ numero: 1, tipo: 'AMRAP', durata: '3:00' }, { numero: 3, tipo: 'EMOM', durata: '4:00' }]
    render(<FoglioPersoneTV persone={[A, { ...A, id: 2, nome: 'B', blocco: 2, partenza: 2 }]} esercizi={['SkiErg', 'Burpees']} tipoEsercizi="EMOM"
      blocchi={MISTI} onCambia={vi.fn()} onChiudi={vi.fn()} />)
    expect(screen.getByText('Inizia con l\'AMRAP · nell\'EMOM da SkiErg')).toBeInTheDocument()
    expect(screen.getByText('Inizia con l\'EMOM, da Burpees')).toBeInTheDocument()
  })

  it('cambiando blocco, un esercizio già preso là passa al primo libero', async () => {
    const onCambia = vi.fn()
    const C = { id: 3, nome: 'C', colore: '#4ade80', partenza: 1, blocco: 2 }
    render(<FoglioPersoneTV persone={[A, C]} esercizi={['SkiErg', 'Row']} blocchi={BLOCCHI} apriId={1} onCambia={onCambia} onChiudi={vi.fn()} />)
    await userEvent.setup().click(within(screen.getByRole('radiogroup', { name: 'Con quale blocco inizia' })).getByRole('radio', { name: /2° AMRAP/ }))
    expect(onCambia).toHaveBeenCalledWith([{ ...A, blocco: 2, partenza: 2 }, C])
  })
})
