import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { render, waitFor } from '@testing-library/react'

// Perché questo test esiste
// ──────────────────────────
// Fino al 20/12/2026 la TV (senza account) leggeva e scriveva `tv_sessions` e
// leggeva i workout da sola: per farlo la tabella era aperta a tutti, e chi
// conosceva l'id di un workout lo leggeva intero. Con le funzioni di
// `tv_privata_2026-12-20.sql` la TV passa SOLO da `tv_apri`, `tv_stato` e
// `tv_chiudi`, con il suo segreto, e non tocca più nessuna tabella.
// (Il percorso di prima, senza le funzioni, lo prova TVDashboardSessione.test.jsx.)

const db = await vi.hoisted(async () => {
  const stato = { tabelle: [], rpc: [], canali: [], ascolti: [], occupati: 0 }
  const client = {
    from: (t) => { stato.tabelle.push(t); throw new Error('la TV ha toccato una tabella: ' + t) },
    rpc: (nome, argomenti) => {
      stato.rpc.push({ nome, argomenti })
      if (nome === 'tv_apri') {
        if (stato.occupati > 0) { stato.occupati -= 1; return Promise.resolve({ data: false, error: null }) }
        return Promise.resolve({ data: true, error: null })
      }
      if (nome === 'tv_stato') return Promise.resolve({ data: { workout: null }, error: null })
      return Promise.resolve({ data: null, error: null })
    },
    channel: (nome) => {
      const c = { on: (tipo, filtro) => { stato.ascolti.push(tipo === 'postgres_changes' ? filtro.table : filtro.event); return c },
        subscribe: () => { stato.canali.push(nome); return c }, send: () => Promise.resolve() }
      return c
    },
    removeChannel: () => {},
  }
  return { stato, client }
})

vi.mock('../../supabaseClient', () => ({
  clientTV: () => db.client,
  supabase: new Proxy({}, { get: () => () => { throw new Error('la TV ha usato il client con la sessione') } }),
}))
vi.mock('qrcode', () => ({ default: { toDataURL: () => Promise.resolve('data:image/png;base64,xx') } }))

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
})

const TVDashboard = (await import('../TVDashboard')).default

beforeEach(() => {
  db.stato.tabelle.length = 0
  db.stato.rpc.length = 0
  db.stato.canali.length = 0
  db.stato.ascolti.length = 0
  db.stato.occupati = 0
  localStorage.clear()
})

describe('TV con le funzioni nuove', () => {
  it('apre con un segreto, chiede cosa c\'è in onda e non tocca nessuna tabella', async () => {
    const { unmount } = render(<TVDashboard />)
    await waitFor(() => expect(db.stato.rpc.some(r => r.nome === 'tv_stato')).toBe(true))

    const apri = db.stato.rpc.find(r => r.nome === 'tv_apri')
    expect(apri.argomenti.p_code).toMatch(/^\d{4}$/)
    expect(apri.argomenti.p_segreto).toMatch(/^[0-9a-f]{32}$/)
    expect(db.stato.rpc.find(r => r.nome === 'tv_stato').argomenti).toEqual(apri.argomenti)
    // Il canale porta solo lo stato del timer: niente tempo reale sulla tabella.
    expect(db.stato.canali).toEqual([`tv_${apri.argomenti.p_code}`])
    expect(db.stato.ascolti).not.toContain('tv_sessions')

    unmount()
    expect(db.stato.rpc.at(-1)).toEqual({ nome: 'tv_chiudi', argomenti: apri.argomenti })
    expect(db.stato.tabelle).toEqual([])
  })

  it('un codice occupato da un\'altra TV: ne prova un altro, con lo stesso segreto', async () => {
    db.stato.occupati = 2
    const { unmount } = render(<TVDashboard />)
    await waitFor(() => expect(db.stato.canali).toHaveLength(1))
    const prove = db.stato.rpc.filter(r => r.nome === 'tv_apri')
    expect(prove).toHaveLength(3)
    expect(new Set(prove.map(p => p.argomenti.p_segreto)).size).toBe(1)
    expect(db.stato.canali[0]).toBe(`tv_${prove[2].argomenti.p_code}`)
    unmount()
  })
})
