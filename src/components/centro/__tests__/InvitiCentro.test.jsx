import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../../test/montaPagina'

// Gli inviti del centro (piano 4, Task 6): un link monouso per un atleta,
// con nome e scadenza; quelli in attesa si copiano o si eliminano.

const stato = await vi.hoisted(async () => ({ inviti: [], letture: 0 }))
vi.mock('../../../lib/centroDb', async (orig) => ({
  ...(await orig()),
  leggiAtletiCentro: vi.fn(async () => ({ disponibile: true, atleti: [] })),
  leggiInviti: vi.fn(async () => { stato.letture++; return { disponibile: true, inviti: stato.inviti } }),
  creaInvito: vi.fn(async () => 'ABCD2345'),
  eliminaInvito: vi.fn(async () => {}),
}))

const db = await import('../../../lib/centroDb')
const AtletiCentroUI = (await import('../AtletiCentroUI')).default
const centro = { id: 'c1', nome: 'CrossFit Demo' }
const monta = (titolare = true) => montaPagina(<AtletiCentroUI centro={centro} titolare={titolare} />)

let appunti
beforeEach(() => {
  stato.inviti = []
  stato.letture = 0
  vi.clearAllMocks()
  appunti = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: appunti }, configurable: true })
})

describe('Inviti del centro', () => {
  it('«Invita un atleta»: nome obbligatorio, senza scadenza, il link a schermo e negli appunti', async () => {
    const u = userEvent.setup()
    // Dopo setup(): userEvent mette i suoi appunti finti.
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: appunti }, configurable: true })
    monta()
    await u.click(await screen.findByRole('button', { name: 'Invita un atleta' }))
    const foglio = await screen.findByRole('dialog', { name: 'Invita un atleta' })
    expect(within(foglio).getByRole('button', { name: 'Crea il link' })).toBeDisabled()
    await u.type(within(foglio).getByLabelText('Nome'), 'Luca')
    await u.click(within(foglio).getByLabelText('Senza scadenza'))
    await u.click(within(foglio).getByRole('button', { name: 'Crea il link' }))
    expect(db.creaInvito).toHaveBeenCalledWith('c1', 'Luca', null)
    expect(await within(foglio).findByText('https://pushfit.it/invito/ABCD2345')).toBeInTheDocument()
    expect(within(foglio).getByText('Vale una volta sola, solo per Luca.')).toBeInTheDocument()
    await u.click(within(foglio).getByRole('button', { name: 'Copia link' }))
    expect(appunti).toHaveBeenCalledWith('https://pushfit.it/invito/ABCD2345')
    expect(await within(foglio).findByText('Link copiato')).toBeInTheDocument()
  })

  it('con la scadenza: la data scelta va all\'invito', async () => {
    const u = userEvent.setup()
    monta()
    await u.click(await screen.findByRole('button', { name: 'Invita un atleta' }))
    const foglio = await screen.findByRole('dialog', { name: 'Invita un atleta' })
    await u.type(within(foglio).getByLabelText('Nome'), 'Luca')
    const campo = within(foglio).getByLabelText('Scadenza dell\'abbonamento')
    await u.clear(campo)
    await u.type(campo, '2099-01-31')
    await u.click(within(foglio).getByRole('button', { name: 'Crea il link' }))
    expect(db.creaInvito).toHaveBeenCalledWith('c1', 'Luca', '2099-01-31')
  })

  it('gli inviti in attesa: «Elimina» dopo la conferma', async () => {
    stato.inviti = [{ codice: 'ABCD2345', nome_atleta: 'Luca', scadenza: null, creato_il: '2026-12-05T10:00:00Z' }]
    monta()
    const sez = await screen.findByRole('region', { name: 'Inviti in attesa' })
    expect(within(sez).getByText('Luca')).toBeInTheDocument()
    await userEvent.click(within(sez).getByRole('button', { name: 'Elimina l\'invito di Luca' }))
    expect(db.eliminaInvito).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
    expect(db.eliminaInvito).toHaveBeenCalledWith('ABCD2345')
  })

  it('anche un coach del centro invita', async () => {
    monta(false)
    expect(await screen.findByRole('button', { name: 'Invita un atleta' })).toBeInTheDocument()
  })
})
