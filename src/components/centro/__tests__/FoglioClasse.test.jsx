import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Il foglio di una classe del centro: l'orario fisso (piano 2, Task 4).

const db = await vi.hoisted(async () => ({ salvaClasse: null, disattivaClasse: null }))
vi.mock('../../../lib/centroDb', () => ({
  salvaClasse: (...a) => db.salvaClasse(...a),
  disattivaClasse: (...a) => db.disattivaClasse(...a),
}))
const FoglioClasse = (await import('../FoglioClasse')).default

const classe = { id: 'k1', nome: 'WOD', giorni: [1, 3, 5], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true }

beforeEach(() => {
  db.salvaClasse = vi.fn(async (r) => ({ id: 'k9', ...r }))
  db.disattivaClasse = vi.fn(async () => {})
})

describe('FoglioClasse', () => {
  it('non salva una classe senza nome e senza giorni, e dice perché', async () => {
    render(<FoglioClasse centroId="c1" onSalvata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(db.salvaClasse).not.toHaveBeenCalled()
    expect(screen.getByText('Scrivi un nome')).toBeInTheDocument()
    expect(screen.getByText('Scegli almeno un giorno')).toBeInTheDocument()
  })

  it('una classe nuova: giorni ordinati, poi onSalvata', async () => {
    const onSalvata = vi.fn()
    render(<FoglioClasse centroId="c1" onSalvata={onSalvata} onChiudi={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Nome'), 'Hyrox')
    await userEvent.click(screen.getByRole('button', { name: 'Gio' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(db.salvaClasse).toHaveBeenCalledWith({ centro_id: 'c1', nome: 'Hyrox', giorni: [2, 4], ora: '18:00', durata_min: 60, posti: 12 })
    await vi.waitFor(() => expect(onSalvata).toHaveBeenCalled())
  })

  it('la durata sale e scende di 15 minuti, fra 15 e 240', async () => {
    render(<FoglioClasse centroId="c1" classe={{ ...classe, durata_min: 30 }} onSalvata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Meno minuti' }))
    expect(screen.getByText('15 min')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Meno minuti' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Più minuti' }))
    expect(screen.getByText('30 min')).toBeInTheDocument()
  })

  it('modificata: avvisa che le lezioni con prenotati restano come erano', async () => {
    render(<FoglioClasse centroId="c1" classe={classe} onSalvata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.clear(screen.getByLabelText('Posti'))
    await userEvent.type(screen.getByLabelText('Posti'), '16')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(db.salvaClasse).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1', posti: 16, giorni: [1, 3, 5], ora: '07:00' }))
    expect(await screen.findByText('Le lezioni che hanno già dei prenotati restano come erano.')).toBeInTheDocument()
  })

  it('disattiva, dopo la conferma', async () => {
    const onSalvata = vi.fn()
    render(<FoglioClasse centroId="c1" classe={classe} onSalvata={onSalvata} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Disattiva' }))
    expect(db.disattivaClasse).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Disattiva la classe' }))
    expect(db.disattivaClasse).toHaveBeenCalledWith('k1')
    await vi.waitFor(() => expect(onSalvata).toHaveBeenCalled())
  })

  it('un errore del salvataggio si legge nel foglio', async () => {
    db.salvaClasse = vi.fn(async () => { throw new Error('rete assente') })
    render(<FoglioClasse centroId="c1" classe={classe} onSalvata={vi.fn()} onChiudi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a salvare la classe.')
  })
})
