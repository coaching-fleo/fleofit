import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchEntro, fetchIA } from '../../../supabase/functions/_shared/rete.ts'
import { chatGroq } from '../../../supabase/functions/_shared/groq.ts'

const maiRisponde = (_u, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('le chiamate esterne hanno un tempo massimo', () => {
  it('fetchEntro lancia allo scadere', async () => {
    vi.stubGlobal('fetch', maiRisponde)
    await expect(fetchEntro('https://x.it', {}, 10)).rejects.toMatchObject({ name: 'TimeoutError' })
  })
  it('fetchIA allo scadere torna 504, senza scrivere la chiave nei log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', maiRisponde)
    const { res, scaduta } = await fetchIA('https://ia.it/m?key=SEGRETA', {}, 10)
    expect([res.status, scaduta]).toEqual([504, true])
    expect(JSON.stringify(log.mock.calls)).not.toContain('SEGRETA')
  })
  it('scade anche se è il corpo a non arrivare', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async (u, init) => ({ status: 200, text: () => maiRisponde(u, init) }))
    expect((await fetchIA('https://ia.it', {}, 10)).res.status).toBe(504)
  })
  it('un errore di rete vero si lancia ancora', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('rete') })
    await expect(fetchIA('https://ia.it')).rejects.toThrow('rete')
  })
  it('chatGroq legge la risposta come prima, e manda la scadenza', async () => {
    const f = vi.fn(async () => new Response('{"choices":[1]}', { status: 200 }))
    vi.stubGlobal('fetch', f)
    expect(await chatGroq({}, 'k')).toEqual({ stato: 200, ok: true, dati: { choices: [1] } })
    expect(f.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })
})
