import { describe, it, expect, vi, beforeEach } from 'vitest'

const { plugin, stato } = vi.hoisted(() => ({
  plugin: {
    disponibile: vi.fn(),
    richiediPermesso: vi.fn(),
    leggiNuovi: vi.fn(),
    confermaAncora: vi.fn(),
    leggiCorsa: vi.fn(),
    leggiGiornate: vi.fn(),
  },
  stato: { nativo: false, piattaforma: 'web' },
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => stato.nativo,
    getPlatform: () => stato.piattaforma,
  },
  registerPlugin: () => plugin,
}))

import {
  saluteDisponibile,
  chiediPermessoSalute,
  leggiAllenamentiNuovi,
  confermaAncora,
  leggiCorsaApple,
  leggiGiornateApple,
} from '../saluteAllenamenti'

const suIphone = () => {
  stato.nativo = true
  stato.piattaforma = 'ios'
}

beforeEach(() => {
  Object.values(plugin).forEach((f) => f.mockReset())
  stato.nativo = false
  stato.piattaforma = 'web'
})

describe('saluteAllenamenti, fuori da iPhone', () => {
  it('sul web nulla è disponibile e il plugin non viene chiamato', async () => {
    expect(await saluteDisponibile()).toBe(false)
    expect(await chiediPermessoSalute()).toBe(false)
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
    await expect(confermaAncora('abc', 'u1')).resolves.toBeUndefined()
    Object.values(plugin).forEach((f) => expect(f).not.toHaveBeenCalled())
  })

  it('su Android nemmeno', async () => {
    stato.nativo = true
    stato.piattaforma = 'android'
    expect(await saluteDisponibile()).toBe(false)
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
    Object.values(plugin).forEach((f) => expect(f).not.toHaveBeenCalled())
  })
})

describe('saluteAllenamenti, su iPhone', () => {
  it('disponibile secondo il plugin', async () => {
    suIphone()
    plugin.disponibile.mockResolvedValueOnce({ disponibile: true })
    expect(await saluteDisponibile()).toBe(true)
    plugin.disponibile.mockResolvedValueOnce({ disponibile: false })
    expect(await saluteDisponibile()).toBe(false)
  })

  it('un plugin che rifiuta non fa mai lanciare', async () => {
    suIphone()
    plugin.disponibile.mockRejectedValue(new Error('x'))
    plugin.richiediPermesso.mockRejectedValue(new Error('x'))
    plugin.leggiNuovi.mockRejectedValue(new Error('x'))
    plugin.confermaAncora.mockRejectedValue(new Error('x'))
    expect(await saluteDisponibile()).toBe(false)
    expect(await chiediPermessoSalute()).toBe(false)
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
    await expect(confermaAncora('abc', 'u1')).resolves.toBeUndefined()
  })

  it('un plugin che lancia in modo sincrono non fa lanciare', async () => {
    suIphone()
    plugin.leggiNuovi.mockImplementation(() => { throw new Error('sync') })
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
  })

  it('il permesso è vero se la richiesta è stata mostrata', async () => {
    suIphone()
    plugin.richiediPermesso.mockResolvedValueOnce({ mostrato: true })
    expect(await chiediPermessoSalute()).toBe(true)
  })

  it('passa allenamenti e ancora, e ripulisce risposte storte', async () => {
    suIphone()
    const a = { uuid: 'U1', tipoApple: 'running', daWatch: true }
    plugin.leggiNuovi.mockResolvedValueOnce({ allenamenti: [a], ancora: 'QUJD' })
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [a], ancora: 'QUJD' })
    plugin.leggiNuovi.mockResolvedValueOnce({ allenamenti: 'no', ancora: 5 })
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
    plugin.leggiNuovi.mockResolvedValueOnce(undefined)
    expect(await leggiAllenamentiNuovi('u1')).toEqual({ allenamenti: [], ancora: null })
  })

  it('conferma l\'ancora ricevuta, e ignora un\'ancora vuota', async () => {
    suIphone()
    plugin.confermaAncora.mockResolvedValue(undefined)
    await confermaAncora('QUJD', 'u1')
    expect(plugin.confermaAncora).toHaveBeenCalledWith({ ancora: 'QUJD', uid: 'u1' })
    plugin.confermaAncora.mockClear()
    await confermaAncora('', 'u1')
    await confermaAncora(null, 'u1')
    expect(plugin.confermaAncora).not.toHaveBeenCalled()
  })

  it('l\'ancora è per utente: la lettura passa l\'uid, e senza uid il plugin non si chiama', async () => {
    suIphone()
    plugin.leggiNuovi.mockClear()
    plugin.leggiNuovi.mockResolvedValue({ allenamenti: [], ancora: null })
    await leggiAllenamentiNuovi('u1')
    expect(plugin.leggiNuovi).toHaveBeenCalledWith({ uid: 'u1' })
    plugin.leggiNuovi.mockClear()
    plugin.confermaAncora.mockClear()
    expect(await leggiAllenamentiNuovi()).toEqual({ allenamenti: [], ancora: null })
    expect(await leggiAllenamentiNuovi('')).toEqual({ allenamenti: [], ancora: null })
    await confermaAncora('QUJD')
    await confermaAncora('QUJD', '')
    expect(plugin.leggiNuovi).not.toHaveBeenCalled()
    expect(plugin.confermaAncora).not.toHaveBeenCalled()
  })
})

describe('leggiCorsaApple', () => {
  const UUID = '5d1a9e3b-7c42-4f08-8b6e-2a9c0e4d7f13'
  it('sul web torna null senza chiamare il plugin', async () => {
    expect(await leggiCorsaApple(UUID)).toBeNull()
    expect(plugin.leggiCorsa).not.toHaveBeenCalled()
  })
  it('su iPhone torna la corsa del plugin', async () => {
    suIphone()
    const corsa = { uuid: UUID, inizio: '2026-12-03T07:00:00Z', percorso: [], distanza: [[0, 0]], fc: [], passi: [], pause: [] }
    plugin.leggiCorsa.mockResolvedValueOnce({ corsa })
    expect(await leggiCorsaApple(UUID)).toEqual(corsa)
    expect(plugin.leggiCorsa).toHaveBeenCalledWith({ uuid: UUID })
  })
  it('uuid vuoto, corsa assente o plugin che lancia: null', async () => {
    suIphone()
    expect(await leggiCorsaApple('')).toBeNull()
    plugin.leggiCorsa.mockResolvedValueOnce({ corsa: null })
    expect(await leggiCorsaApple(UUID)).toBeNull()
    plugin.leggiCorsa.mockRejectedValueOnce(new Error('no'))
    expect(await leggiCorsaApple(UUID)).toBeNull()
    plugin.leggiCorsa.mockImplementationOnce(() => { throw new Error('sincrono') })
    expect(await leggiCorsaApple(UUID)).toBeNull()
  })
})

describe('leggiGiornateApple', () => {
  it('sul web [] senza chiamare il plugin', async () => {
    expect(await leggiGiornateApple('2026-11-04')).toEqual([])
    expect(plugin.leggiGiornate).not.toHaveBeenCalled()
  })
  it('su iPhone le giornate del plugin dal giorno chiesto', async () => {
    suIphone()
    plugin.leggiGiornate.mockResolvedValueOnce({ giornate: [{ giorno: '2026-12-03', passi: 100 }] })
    expect(await leggiGiornateApple('2026-11-04')).toEqual([{ giorno: '2026-12-03', passi: 100 }])
    expect(plugin.leggiGiornate).toHaveBeenCalledWith({ da: '2026-11-04' })
  })
  it('giorno malformato, risposta storta o errore: []', async () => {
    suIphone()
    expect(await leggiGiornateApple('ieri')).toEqual([])
    plugin.leggiGiornate.mockResolvedValueOnce({ giornate: 'x' })
    expect(await leggiGiornateApple('2026-11-04')).toEqual([])
    plugin.leggiGiornate.mockRejectedValueOnce(new Error('no'))
    expect(await leggiGiornateApple('2026-11-04')).toEqual([])
  })
})
