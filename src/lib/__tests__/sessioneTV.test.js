import { describe, it, expect, vi } from 'vitest'
import {
  apriSessioneTV, statoSessioneTV, collegaSessioneTV, scollegaSessioneTV, nuovoSegretoTV, codiceTVCasuale,
} from '../sessioneTV'

// Perché questo test esiste
// ──────────────────────────
// Fino al 20/12/2026 la tabella `tv_sessions` era aperta a tutti, anche senza
// account, e la TV leggeva da sola ogni workout messo in una sessione. Con
// `tv_privata_2026-12-20.sql` si passa da funzioni; finché la migrazione non è
// applicata si torna al percorso di prima. Qui si controllano le due strade.

const SEGRETO = 'f'.repeat(32)

// Una catena di `from(...)` che registra cosa le si chiede.
function tabella(risposte = {}) {
  const chiamate = []
  const catena = (nome) => {
    const q = { tabella: nome, op: 'select', args: [] }
    const proxy = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') {
          chiamate.push(q)
          const r = risposte[q.op] ?? { data: null, error: null }
          return (ok, ko) => Promise.resolve(r).then(ok, ko)
        }
        return (...args) => {
          if (['select', 'update', 'upsert', 'delete'].includes(prop)) { q.op = prop; q.args = args }
          return proxy
        }
      },
    })
    return proxy
  }
  return { from: vi.fn(catena), chiamate }
}

const conRpc = (risposta, risposte) => {
  const t = tabella(risposte)
  return { ...t, rpc: vi.fn(() => Promise.resolve(risposta)) }
}

describe('nuovoSegretoTV e codiceTVCasuale', () => {
  it('il segreto è di 32 caratteri esadecimali, anche senza crypto', () => {
    expect(nuovoSegretoTV()).toMatch(/^[0-9a-f]{32}$/)
    expect(nuovoSegretoTV(null)).toMatch(/^[0-9a-f]{32}$/)
    expect(nuovoSegretoTV()).not.toBe(nuovoSegretoTV())
  })
  it('il codice è di 4 cifre', () => {
    for (let i = 0; i < 50; i++) expect(codiceTVCasuale()).toMatch(/^[1-9]\d{3}$/)
  })
})

describe('TV: apriSessioneTV', () => {
  it('con la funzione: aperta, occupata o errore', async () => {
    expect(await apriSessioneTV(conRpc({ data: true, error: null }), '1234', SEGRETO)).toBe('aperta')
    expect(await apriSessioneTV(conRpc({ data: false, error: null }), '1234', SEGRETO)).toBe('occupata')
    expect(await apriSessioneTV(conRpc({ data: null, error: { code: '08006' } }), '1234', SEGRETO)).toBe('errore')
  })
  it('senza la funzione (migrazione non applicata, demo, test): senzaFunzione', async () => {
    expect(await apriSessioneTV(conRpc({ data: null, error: { code: 'PGRST202' } }), '1234', SEGRETO)).toBe('senzaFunzione')
    expect(await apriSessioneTV(conRpc({ data: null, error: null }), '1234', SEGRETO)).toBe('senzaFunzione')
    expect(await apriSessioneTV(tabella(), '1234', SEGRETO)).toBe('senzaFunzione')
  })
  it('passa codice e segreto', async () => {
    const db = conRpc({ data: true, error: null })
    await apriSessioneTV(db, '1234', SEGRETO)
    expect(db.rpc).toHaveBeenCalledWith('tv_apri', { p_code: '1234', p_segreto: SEGRETO })
  })
})

describe('TV: statoSessioneTV', () => {
  it('il workout in onda, niente in onda, sessione persa, rete giù', async () => {
    const w = { id: 'w1', title: 'Engine', sections: {}, coach_notes: '' }
    expect(await statoSessioneTV(conRpc({ data: { workout: w }, error: null }), '1234', SEGRETO)).toEqual({ esiste: true, workout: w })
    expect(await statoSessioneTV(conRpc({ data: { workout: null }, error: null }), '1234', SEGRETO)).toEqual({ esiste: true, workout: null })
    expect(await statoSessioneTV(conRpc({ data: null, error: null }), '1234', SEGRETO)).toEqual({ esiste: false, workout: null })
    expect(await statoSessioneTV(conRpc({ data: null, error: { code: '08006' } }), '1234', SEGRETO)).toBeNull()
  })
})

describe('telefono: collegaSessioneTV', () => {
  it('con la funzione: non tocca la tabella', async () => {
    const sb = conRpc({ data: true, error: null })
    expect(await collegaSessioneTV(sb, '1234', 'w1')).toBe('ok')
    expect(sb.rpc).toHaveBeenCalledWith('tv_collega', { p_code: '1234', p_workout: 'w1' })
    expect(sb.from).not.toHaveBeenCalled()
  })
  it('con la funzione: codice assente, workout non permesso, errore', async () => {
    expect(await collegaSessioneTV(conRpc({ data: false, error: null }), '1234', 'w1')).toBe('assente')
    expect(await collegaSessioneTV(conRpc({ data: null, error: { code: '42501' } }), '1234', 'w1')).toBe('negato')
    expect(await collegaSessioneTV(conRpc({ data: null, error: { code: '08006' } }), '1234', 'w1')).toBe('errore')
  })
  it('senza la funzione: il percorso di prima, senza scrivere l\'atleta', async () => {
    const sb = conRpc({ data: null, error: { code: 'PGRST202' } }, { select: { data: { code: '1234' }, error: null } })
    expect(await collegaSessioneTV(sb, '1234', 'w1')).toBe('ok')
    const agg = sb.chiamate.find(c => c.op === 'update')
    expect(agg.args[0]).toMatchObject({ workout_id: 'w1', athlete_id: null })
    expect(sb.chiamate.find(c => c.op === 'select').args[0]).toBe('code')
  })
  it('senza la funzione: codice che non c\'è', async () => {
    const sb = conRpc({ data: null, error: null }, { select: { data: null, error: null } })
    expect(await collegaSessioneTV(sb, '9999', 'w1')).toBe('assente')
  })
})

describe('telefono: scollegaSessioneTV', () => {
  it('con la funzione, e senza', async () => {
    const sb = conRpc({ data: true, error: null })
    expect(await scollegaSessioneTV(sb, '1234')).toEqual({ error: null })
    expect(sb.rpc).toHaveBeenCalledWith('tv_scollega', { p_code: '1234' })
    expect(sb.from).not.toHaveBeenCalled()

    const vecchio = conRpc({ data: null, error: { code: 'PGRST202' } })
    expect(await scollegaSessioneTV(vecchio, '1234')).toEqual({ error: null })
    expect(vecchio.chiamate.find(c => c.op === 'update').args[0]).toMatchObject({ workout_id: null, athlete_id: null })
  })
})
