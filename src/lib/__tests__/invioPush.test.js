import { describe, it, expect, vi } from 'vitest'
import { memoriaToken, aGruppi } from '../../../supabase/functions/send-reminders/invio.ts'

describe('memoriaToken', () => {
  it('più push insieme, una richiesta sola', async () => {
    const chiedi = vi.fn(async () => ({ token: 't', durataS: 3600 }))
    const m = memoriaToken(chiedi)
    expect(await Promise.all([m.prendi(), m.prendi(), m.prendi()])).toEqual(['t', 't', 't'])
    expect(chiedi).toHaveBeenCalledTimes(1)
  })
  it('si rinnova prima della scadenza, e dopo un rifiuto', async () => {
    let ora = 0
    const chiedi = vi.fn(async () => ({ token: 't', durataS: 3600 }))
    const m = memoriaToken(chiedi, () => ora)
    await m.prendi(); ora = 54 * 60_000; await m.prendi()
    expect(chiedi).toHaveBeenCalledTimes(1)
    ora = 56 * 60_000; await m.prendi()
    expect(chiedi).toHaveBeenCalledTimes(2)
    m.dimentica(); await m.prendi()
    expect(chiedi).toHaveBeenCalledTimes(3)
  })
  it('una richiesta fallita non resta in memoria', async () => {
    const chiedi = vi.fn().mockRejectedValueOnce(new Error('giù')).mockResolvedValue({ token: 'ok', durataS: 3600 })
    const m = memoriaToken(chiedi)
    await expect(m.prendi()).rejects.toThrow('giù')
    expect(await m.prendi()).toBe('ok')
  })
})

describe('aGruppi', () => {
  it('mai più di cinque insieme, e un errore non ferma gli altri', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    let ora = 0, massimo = 0
    const fatti = []
    await aGruppi([...Array(12).keys()], async (n) => {
      massimo = Math.max(massimo, ++ora)
      await new Promise(ok => setTimeout(ok, 2))
      ora--
      if (n === 1) throw new Error('uno')
      fatti.push(n)
    })
    expect(massimo).toBe(5)
    expect(fatti).toHaveLength(11)
    expect(log).toHaveBeenCalledTimes(1)
    log.mockRestore()
  })
})
