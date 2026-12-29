import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { readFileSync } from 'node:fs'

// Perché questo test esiste
// ──────────────────────────
// I fogli dal basso su iPhone (29/12/2026, segnalato dal committente): la webview
// si accorcia solo 0,2 s dopo che la tastiera è salita, e il foglio saltava su in
// ritardo. Ora, finché un foglio è aperto, l'accorciamento si ferma e il foglio
// sale con la tastiera. Il ramo che conta è nativo iOS: Capacitor qui è finto.

const ascoltatori = new Set()
const setResizeMode = vi.fn(() => Promise.resolve())
let piattaforma = 'ios'

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => piattaforma !== 'web', getPlatform: () => piattaforma },
  registerPlugin: () => new Proxy({}, { get: () => vi.fn(() => Promise.resolve({ value: null })) }),
  WebPlugin: class {},
}))

vi.mock('@capacitor/keyboard', () => ({
  Keyboard: {
    setResizeMode: (o) => setResizeMode(o),
    addListener: (evento, fn) => {
      const voce = { evento, fn }
      ascoltatori.add(voce)
      return Promise.resolve({ remove: () => ascoltatori.delete(voce) })
    },
  },
}))

const { default: CorniceFoglio } = await import('../components/CorniceFoglio')

const manda = (evento, info) => act(async () => {
  [...ascoltatori].filter(v => v.evento === evento).forEach(v => v.fn(info))
})
const assesta = () => act(async () => { await Promise.resolve() })
const html = document.documentElement
const tastiera = () => html.style.getPropertyValue('--tastiera')
const alzato = () => html.classList.contains('tastiera-foglio')
const foglio = (titolo) => <CorniceFoglio titolo={titolo} onChiudi={() => {}}><input aria-label={titolo + ' campo'} /></CorniceFoglio>
const altezza = window.innerHeight

beforeEach(() => { setResizeMode.mockClear(); piattaforma = 'ios' })
afterEach(() => { window.innerHeight = altezza })

describe('i fogli dal basso salgono con la tastiera (iOS)', () => {
  it('segue la tastiera all\'inizio della salita e rimette tutto a posto quando è scesa', async () => {
    render(foglio('Prova'))
    await assesta()
    expect(setResizeMode).not.toHaveBeenCalled()

    await manda('keyboardWillShow', { keyboardHeight: 336.4 })
    expect(setResizeMode).toHaveBeenLastCalledWith({ mode: 'none' })
    expect(tastiera()).toBe('336px')
    expect(alzato()).toBe(true)
    expect(screen.getByRole('dialog').style.maxHeight).toContain('--tastiera')

    await manda('keyboardWillHide')
    expect(tastiera()).toBe('0px')
    expect(alzato()).toBe(true) // la discesa è ancora in corso

    await manda('keyboardDidHide')
    expect(alzato()).toBe(false)
    expect(screen.getByRole('dialog').style.maxHeight).toBe('')
    expect(setResizeMode).toHaveBeenLastCalledWith({ mode: 'native' })
  })

  it('chiuso il foglio di sopra, quello di sotto resta alzato', async () => {
    render(foglio('Sotto'))
    const sopra = render(foglio('Sopra'))
    await assesta()
    await manda('keyboardWillShow', { keyboardHeight: 300 })
    sopra.unmount()
    expect(alzato()).toBe(true)
    expect(setResizeMode).toHaveBeenLastCalledWith({ mode: 'none' })
  })

  it('chiuso l\'ultimo a tastiera aperta, la pagina torna ad accorciarsi da sé', async () => {
    const { unmount } = render(foglio('Prova'))
    await assesta()
    await manda('keyboardWillShow', { keyboardHeight: 300 })
    unmount()
    expect(alzato()).toBe(false)
    expect(tastiera()).toBe('')
    expect(setResizeMode).toHaveBeenLastCalledWith({ mode: 'native' })
    expect(ascoltatori.size).toBe(0)
  })

  it('se la pagina è già accorciata non alza il foglio due volte', async () => {
    render(foglio('Prova'))
    await assesta()
    window.innerHeight = altezza - 300
    await manda('keyboardWillShow', { keyboardHeight: 300 })
    expect(alzato()).toBe(false)
    expect(setResizeMode).not.toHaveBeenCalled()
  })

  it('porta in vista il campo quando la tastiera è salita', async () => {
    vi.useFakeTimers()
    try {
      render(foglio('Prova'))
      const campo = screen.getByLabelText('Prova campo')
      campo.scrollIntoView = vi.fn()
      campo.focus()
      await manda('keyboardWillShow', { keyboardHeight: 300 })
      act(() => { vi.advanceTimersByTime(400) })
      expect(campo.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
    } finally { vi.useRealTimers() }
  })

  it.each(['android', 'web'])('su %s non tocca niente', async (p) => {
    piattaforma = p
    render(foglio('Prova'))
    await assesta()
    await manda('keyboardWillShow', { keyboardHeight: 300 })
    expect(alzato()).toBe(false)
    expect(setResizeMode).not.toHaveBeenCalled()
  })

  it('il CSS alza le cornici a tutto schermo e anima la misura', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toMatch(/@property --tastiera/)
    expect(css).toMatch(/html\.tastiera-foglio\s*\{[^}]*transition:\s*--tastiera/)
    expect(css).toMatch(/html\.tastiera-foglio \.fixed\.inset-0\s*\{[^}]*bottom:[^}]*--tastiera/)
  })
})
