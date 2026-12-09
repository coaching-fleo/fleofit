import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  ORIGINE_VERIFICA, URL_VERIFICA, MESSAGGIO_CAPTCHA,
  leggiMessaggio, riceviMessaggio, attendiToken, consumaToken,
  registraRinnovo, iscriviti, opzioniCaptcha, eErroreCaptcha, azzeraCaptcha,
  annullaVerifica, dimenticaToken,
} from '../captcha'

// Perché questi test esistono
// ────────────────────────────
// Il CAPTCHA del login (Turnstile, 09/12/2026) arriva da un iframe su
// pushfit.it. Quando la protezione sarà accesa in Supabase, un token riusato,
// un token preso da un messaggio qualunque o un'attesa infinita del widget
// vogliono dire persone che non riescono a entrare.

const msg = (data, origin = 'https://pushfit.it') => ({ origin, data })
const token = (t) => msg({ fonte: 'pushfit-captcha', tipo: 'token', token: t })

beforeEach(() => azzeraCaptcha())
afterEach(() => vi.useRealTimers())

describe('captcha: costanti', () => {
  it("l'iframe e l'origine sono quelli di pushfit.it", () => {
    expect(ORIGINE_VERIFICA).toBe('https://pushfit.it')
    expect(URL_VERIFICA).toBe('https://pushfit.it/verifica')
    expect(MESSAGGIO_CAPTCHA).toBe('Non siamo riusciti a verificare che sei una persona. Controlla la connessione e riprova.')
  })
})

describe('leggiMessaggio', () => {
  it("ignora un messaggio da un'altra origine", () => {
    expect(leggiMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'token', token: 'x' }, 'https://evil.example'))).toBeNull()
  })
  it('ignora un messaggio che non è del captcha', () => {
    expect(leggiMessaggio(msg({ fonte: 'altro', tipo: 'token', token: 'x' }))).toBeNull()
    expect(leggiMessaggio(msg(null))).toBeNull()
  })
  it('legge un token da pushfit.it', () => {
    expect(leggiMessaggio(token('abc'))).toEqual({ tipo: 'token', token: 'abc' })
  })
})

describe('attendiToken', () => {
  it('torna subito il token già arrivato', async () => {
    riceviMessaggio(token('abc'))
    await expect(attendiToken(10)).resolves.toBe('abc')
  })
  it('un token da un\'altra origine non diventa il token', async () => {
    riceviMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'token', token: 'rubato' }, 'https://evil.example'))
    await expect(attendiToken(10)).resolves.toBeNull()
  })
  it('senza widget, dopo 4 secondi torna null', async () => {
    vi.useFakeTimers()
    const attesa = attendiToken(4000)
    vi.advanceTimersByTime(4000)
    await expect(attesa).resolves.toBeNull()
  })
  it("un token che arriva durante l'attesa la chiude subito", async () => {
    vi.useFakeTimers()
    const attesa = attendiToken(4000)
    riceviMessaggio(token('arrivato'))
    await expect(attesa).resolves.toBe('arrivato')
  })
})

describe('consumaToken', () => {
  it('ogni token si usa una volta sola, e se ne chiede uno nuovo', async () => {
    const rinnova = vi.fn()
    registraRinnovo(rinnova)
    riceviMessaggio(token('abc'))
    consumaToken()
    await expect(attendiToken(10)).resolves.toBeNull()
    expect(rinnova).toHaveBeenCalledTimes(1)
  })
  it('un rinnovo tolto non viene più chiamato', () => {
    const rinnova = vi.fn()
    const togli = registraRinnovo(rinnova)
    togli()
    consumaToken()
    expect(rinnova).not.toHaveBeenCalled()
  })
})

describe('riceviMessaggio: scadenza, errore, casella', () => {
  it('un token scaduto non si usa più', async () => {
    riceviMessaggio(token('abc'))
    riceviMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'scaduto' }))
    await expect(attendiToken(10)).resolves.toBeNull()
  })
  it('avvisa gli iscritti di casella, token ed errore', () => {
    const visti = []
    iscriviti((s) => visti.push(s))
    riceviMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'interattivo' }))
    expect(visti.at(-1)).toMatchObject({ interattivo: true })
    riceviMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'fatto' }))
    expect(visti.at(-1)).toMatchObject({ interattivo: false })
    riceviMessaggio(token('abc'))
    expect(visti.at(-1)).toMatchObject({ haToken: true, errore: false })
    riceviMessaggio(msg({ fonte: 'pushfit-captcha', tipo: 'errore' }))
    expect(visti.at(-1)).toMatchObject({ haToken: false, errore: true })
  })
})

describe('opzioniCaptcha ed eErroreCaptcha', () => {
  it('senza token non aggiunge niente', () => {
    expect(opzioniCaptcha(null)).toEqual({})
    expect(opzioniCaptcha('x')).toEqual({ captchaToken: 'x' })
  })
  it("riconosce l'errore del captcha di Supabase", () => {
    expect(eErroreCaptcha({ message: 'captcha verification process failed' })).toBe(true)
    expect(eErroreCaptcha({ message: 'Invalid login credentials' })).toBe(false)
    expect(eErroreCaptcha(null)).toBe(false)
  })
})

describe('la casella di Cloudflare (revisione finale)', () => {
  const tipo = (t) => msg({ fonte: 'pushfit-captcha', tipo: t })

  it("mentre si spunta la casella l'attesa non scade a 4 secondi", async () => {
    vi.useFakeTimers()
    riceviMessaggio(tipo('interattivo'))
    let esito = 'in corso'
    attendiToken(4000).then((t) => { esito = t })
    vi.advanceTimersByTime(10000)
    await Promise.resolve()
    expect(esito).toBe('in corso')
    riceviMessaggio(token('risolto'))
    await vi.waitFor(() => expect(esito).toBe('risolto'))
  })

  it('«Annulla» chiude l\'attesa senza token', async () => {
    riceviMessaggio(tipo('interattivo'))
    const attesa = attendiToken(4000)
    annullaVerifica()
    await expect(attesa).resolves.toBeNull()
  })

  it('un errore durante la casella chiude l\'attesa e toglie la casella', async () => {
    const visti = []
    iscriviti((s) => visti.push(s))
    riceviMessaggio(tipo('interattivo'))
    const attesa = attendiToken(4000)
    riceviMessaggio(tipo('errore'))
    await expect(attesa).resolves.toBeNull()
    expect(visti.at(-1)).toMatchObject({ interattivo: false, errore: true })
  })

  it('gli iscritti sanno se una chiamata sta aspettando', async () => {
    const visti = []
    iscriviti((s) => visti.push(s))
    const attesa = attendiToken(4000)
    expect(visti.at(-1)).toMatchObject({ inAttesa: true })
    riceviMessaggio(token('t'))
    await attesa
    expect(visti.at(-1)).toMatchObject({ inAttesa: false })
  })

  it('dimenticaToken toglie il token di un widget che non c\'è più', async () => {
    riceviMessaggio(token('vecchio'))
    dimenticaToken()
    await expect(attendiToken(10)).resolves.toBeNull()
  })
})
