import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// La proposta del PDF dopo il primo workout (22/12/2026): una volta sola, mai
// vuota per una lettura fallita, mai sopra un altro foglio.
const ctrl = await vi.hoisted(async () => ({ righe: [], erroreSu: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ pdf_coach: ctrl.righe, athletes: [{ name: 'Mario', surname: 'Rossi' }] }), { erroreSu: () => ctrl.erroreSu })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avviso', () => ({ mostraAvviso: vi.fn() }))

const { mostraAvviso } = await import('../../lib/avviso')
const PropostaPdf = (await import('../PropostaPdf')).default
const { puoProporrePdf, segnaPropostaPdf, haPropostaPdf } = await import('../../lib/propostaPdf')

const COACH = { uid: 'c1', email: 'coach@x.it', role: 'coach' }
const DIALOGO = { name: 'Il PDF dei tuoi workout' }
const monta = (props = {}) => {
  const onFine = vi.fn()
  const elemento = (p) => <PropostaPdf user={{ id: 'c1' }} nomeAccount="Mario" titolo="W" bloccata={false} onFine={onFine} {...p} />
  const r = render(elemento(props))
  return { onFine, cambia: (p) => r.rerender(elemento(p)) }
}

beforeEach(() => {
  localStorage.clear()
  ctrl.righe = []
  ctrl.erroreSu = []
  finto.chiamate.length = 0
  segnaPropostaPdf('w1')
  vi.clearAllMocks()
})

describe('a chi si propone', () => {
  it('al coach e all’admin sì, agli altri casi no', () => {
    expect(puoProporrePdf(COACH)).toBe(true)
    expect(puoProporrePdf({ ...COACH, role: 'admin' })).toBe(true)
    expect(puoProporrePdf({ ...COACH, role: 'athlete' })).toBe(false)
    expect(puoProporrePdf({ ...COACH, centro: true })).toBe(false)
    expect(puoProporrePdf({ ...COACH, tutorial: true })).toBe(false)
    expect(puoProporrePdf({ ...COACH, email: 'demo@fleofit.it' })).toBe(false)
  })
  it('vale solo per il workout appena creato', () => {
    expect(haPropostaPdf('w1')).toBe(true)
    expect(haPropostaPdf('w2')).toBe(false)
  })
})

describe('PropostaPdf', () => {
  it('parte dal nome del profilo, salva e non torna più', async () => {
    const { onFine } = monta()
    await screen.findByRole('dialog', DIALOGO, { timeout: 2000 })
    expect(screen.getByLabelText('Nome in intestazione')).toHaveValue('Mario Rossi')
    await userEvent.type(screen.getByLabelText('Contatti'), '@mario')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(onFine).toHaveBeenCalled())
    expect(finto.chiamateA('pdf_coach', 'upsert')[0].args[0])
      .toMatchObject({ coach_id: 'c1', nome_firma: 'Mario Rossi', contatti: '@mario', glossario: true })
    expect(puoProporrePdf(COACH)).toBe(false)
  })

  it('«Non ora»: niente scritture, non torna, e dice dove trovarlo', async () => {
    const { onFine } = monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Non ora' }, { timeout: 2000 }))
    expect(onFine).toHaveBeenCalled()
    expect(finto.chiamateA('pdf_coach', 'upsert')).toHaveLength(0)
    expect(puoProporrePdf(COACH)).toBe(false)
    expect(mostraAvviso.mock.calls[0][0].testo).toMatch(/Impostazioni/)
  })

  it('chi ha già una nota non la vede', async () => {
    ctrl.righe = [{ coach_id: 'c1', nome_firma: 'Mario', note_finali: 'Ciao' }]
    const { onFine } = monta()
    await waitFor(() => expect(onFine).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(puoProporrePdf(COACH)).toBe(false)
  })

  it('con la lettura fallita non si apre, e si riprova al prossimo workout', async () => {
    ctrl.erroreSu = ['pdf_coach']
    const { onFine } = monta()
    await waitFor(() => expect(onFine).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(puoProporrePdf(COACH)).toBe(true)
  })

  it('aspetta che si chiuda il foglio già aperto', async () => {
    const { cambia } = monta({ bloccata: true })
    await new Promise(r => setTimeout(r, 1000))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    cambia({ bloccata: false })
    expect(await screen.findByRole('dialog', DIALOGO, { timeout: 2000 })).toBeInTheDocument()
  })

  it('un nome tolto apposta resta vuoto', async () => {
    ctrl.righe = [{ coach_id: 'c1', nome_firma: null, note_finali: null }]
    monta()
    await screen.findByRole('dialog', DIALOGO, { timeout: 2000 })
    expect(screen.getByLabelText('Nome in intestazione')).toHaveValue('')
  })
})
