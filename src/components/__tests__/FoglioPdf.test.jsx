import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FoglioPdf } from '../FoglioPdf'
import { GLOSSARIO_BASE } from '../../lib/templatePdf'

const apri = (props = {}) => {
  const onSalva = props.onSalva || vi.fn(() => Promise.resolve({ errore: null }))
  const onChiudi = vi.fn()
  render(<FoglioPdf valori={{ nome: '', note: '' }} nomeAccount="Mario Rossi" onSalva={onSalva} onChiudi={onChiudi} {...props} />)
  return { onSalva, onChiudi }
}

describe('FoglioPdf', () => {
  it('conta i caratteri delle note e ha i limiti del database', async () => {
    apri()
    const note = screen.getByLabelText('Note aggiuntive')
    expect(note).toHaveAttribute('maxLength', '600')
    expect(screen.getByLabelText('Nome in intestazione')).toHaveAttribute('maxLength', '60')
    await userEvent.type(note, '0123456789')
    expect(screen.getByText('10 / 600')).toBeInTheDocument()
  })

  it('il placeholder del nome è il nome dell’account', () => {
    apri()
    expect(screen.getByLabelText('Nome in intestazione')).toHaveAttribute('placeholder', 'Mario Rossi')
  })

  it('parte dai valori già salvati', () => {
    apri({ valori: { nome: 'Coach Mario', note: 'Ciao' } })
    expect(screen.getByLabelText('Nome in intestazione')).toHaveValue('Coach Mario')
    expect(screen.getByLabelText('Note aggiuntive')).toHaveValue('Ciao')
  })

  it('salva e chiude', async () => {
    const { onSalva, onChiudi } = apri()
    await userEvent.type(screen.getByLabelText('Nome in intestazione'), 'Mario')
    await userEvent.type(screen.getByLabelText('Note aggiuntive'), 'Scrivimi')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenCalledWith({ nome: 'Mario', note: 'Scrivimi', contatti: '', glossario: true, glossarioTesto: GLOSSARIO_BASE })
    await waitFor(() => expect(onChiudi).toHaveBeenCalledWith(true))
  })

  it('con un errore resta aperto e lo mostra', async () => {
    const onSalva = vi.fn(() => Promise.resolve({ errore: 'Funzione non ancora attiva: manca la tabella nel database.' }))
    const { onChiudi } = apri({ onSalva })
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(await screen.findByText('Funzione non ancora attiva: manca la tabella nel database.')).toBeInTheDocument()
    expect(onChiudi).not.toHaveBeenCalled()
  })

  it('si chiude con «Annulla»', async () => {
    const { onChiudi, onSalva } = apri()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(onChiudi).toHaveBeenCalled()
    expect(onSalva).not.toHaveBeenCalled()
  })

  it('l’anteprima cambia mentre si scrive, glossario compreso', async () => {
    apri({ titolo: 'Motore lungo' })
    const anteprima = within(screen.getByRole('group', { name: 'Anteprima del PDF' }))
    expect(anteprima.getByText('Motore lungo')).toBeInTheDocument()
    expect(anteprima.queryByText('NOTE AGGIUNTIVE')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Nome in intestazione'), 'Mario')
    await userEvent.type(screen.getByLabelText('Contatti'), '@mario')
    await userEvent.type(screen.getByLabelText('Note aggiuntive'), 'Ciao')
    expect(anteprima.getByText('- Coach Mario')).toBeInTheDocument()
    expect(anteprima.getByText('@mario')).toBeInTheDocument()
    expect(anteprima.getByText('NOTE AGGIUNTIVE')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('switch', { name: 'Glossario' }))
    expect(anteprima.queryByText('GLOSSARIO')).not.toBeInTheDocument()
  })

  it('senza le colonne nuove nasconde i due campi e non li salva', async () => {
    const { onSalva } = apri({ valori: { nome: 'Mario', note: '', campiNuovi: false } })
    expect(screen.queryByLabelText('Contatti')).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenCalledWith({ nome: 'Mario', note: '' })
  })

  it('il coach riscrive il glossario; spento, il testo sparisce', async () => {
    const { onSalva } = apri()
    const testo = screen.getByLabelText('Testo del glossario')
    expect(testo).toHaveValue(GLOSSARIO_BASE)
    await userEvent.clear(testo)
    await userEvent.type(testo, 'RIR: margine')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva.mock.calls[0][0]).toMatchObject({ glossario: true, glossarioTesto: 'RIR: margine' })
    await userEvent.click(screen.getByRole('switch', { name: 'Glossario' }))
    expect(screen.queryByLabelText('Testo del glossario')).not.toBeInTheDocument()
  })

  it('senza la colonna del testo resta il solo interruttore', async () => {
    const { onSalva } = apri({ valori: { nome: 'M', note: '', campiNuovi: true, campoTesto: false } })
    expect(screen.queryByLabelText('Testo del glossario')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenCalledWith({ nome: 'M', note: '', contatti: '', glossario: true })
  })

  it('per il singolo workout: solo note e glossario, e si torna alla base', async () => {
    const base = { nome: 'Mario', note: 'La base', contatti: '@m', glossario: true, glossarioTesto: null }
    const { onSalva } = apri({ base, valori: base })
    expect(screen.getByRole('dialog', { name: 'PDF di questo workout' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome in intestazione')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Torna alla mia base' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Note aggiuntive'), ' più oggi')
    await userEvent.click(screen.getByRole('button', { name: 'Torna alla mia base' }))
    expect(screen.getByLabelText('Note aggiuntive')).toHaveValue('La base')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenCalledWith({ note: 'La base', glossario: true, glossarioTesto: GLOSSARIO_BASE })
  })
})
