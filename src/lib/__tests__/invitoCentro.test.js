import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fintoSupabase } from '../../test/fintoSupabase'

// L'ingresso nel centro col codice del link (piano 4, Task 1): mai
// un'eccezione, perché lo chiama il cancello dell'app.

const ctrl = await vi.hoisted(async () => ({ esito: null }))
vi.mock('../centroDb', () => ({
  riscattaInvito: vi.fn(async () => {
    if (ctrl.esito instanceof Error) throw ctrl.esito
    return ctrl.esito
  }),
}))

const { entraConCodice, sonoAtletaDiUnCentro } = await import('../invitoCentro')

beforeEach(() => { ctrl.esito = null })

describe('entraConCodice', () => {
  it('torna il centro quando il database lo fa entrare', async () => {
    ctrl.esito = 'c1'
    await expect(entraConCodice('ABCD2345')).resolves.toBe('c1')
  })
  it('null quando l\'invito non c\'è o è di un altro', async () => {
    await expect(entraConCodice('ABCD2345')).resolves.toBeNull()
  })
  it('null, senza lanciare, quando la chiamata fallisce', async () => {
    ctrl.esito = new Error('rete')
    await expect(entraConCodice('ABCD2345')).resolves.toBeNull()
  })
})

describe('sonoAtletaDiUnCentro', () => {
  it('true con una riga da atleta', async () => {
    const f = fintoSupabase({ centro_membri: [{ centro_id: 'c1' }] })
    await expect(sonoAtletaDiUnCentro(f.supabase, 'u1')).resolves.toBe(true)
    const c = f.chiamateA('centro_membri', 'eq').map(x => x.args)
    expect(c).toEqual(expect.arrayContaining([['utente_id', 'u1'], ['ruolo', 'atleta']]))
  })
  it('false senza righe', async () => {
    const f = fintoSupabase({ centro_membri: [] })
    await expect(sonoAtletaDiUnCentro(f.supabase, 'u1')).resolves.toBe(false)
  })
  it('false con la tabella assente', async () => {
    const f = fintoSupabase({}, { erroreSu: ['centro_membri'], codiceErrore: 'PGRST205' })
    await expect(sonoAtletaDiUnCentro(f.supabase, 'u1')).resolves.toBe(false)
  })
})
