import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'

// All'accesso la tastiera copriva i campi e «Accedi» (18/12/2026, segnalato dal
// committente). Il bottone sale sopra la tastiera quando lei arriva, e un tocco
// solo lo preme e la chiude. `src/test/setup.js` finge il web: qui si simula il
// nativo, una piattaforma alla volta.

const ascoltatori = new Map()
let mockPiattaforma = 'ios'

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => mockPiattaforma },
  registerPlugin: () => new Proxy({}, { get: () => vi.fn(() => Promise.resolve({ value: null })) }),
  WebPlugin: class {},
}))

vi.mock('@capacitor/keyboard', () => ({
  Keyboard: {
    addListener: (evento, callback) => {
      if (!ascoltatori.has(evento)) ascoltatori.set(evento, [])
      ascoltatori.get(evento).push(callback)
      return Promise.resolve({ remove: () => {} })
    },
  },
}))

const { useSopraLaTastiera, chiudiTastiera, tieniIlFuoco } = await import('../useTastiera')

const scorri = vi.fn()

function Sonda({ onClick }) {
  const t = useSopraLaTastiera()
  return (
    <>
      <input aria-label="campo" />
      <button ref={(el) => { t.ref.current = el; if (el) el.scrollIntoView = scorri }} style={t.stile}
        data-aperta={String(t.aperta)} data-fondo={t.fondo}
        onMouseDown={tieniIlFuoco} onClick={() => { chiudiTastiera(); onClick?.() }}>
        Accedi
      </button>
    </>
  )
}

const evento = async (nome, info) => {
  await act(async () => {
    (ascoltatori.get(nome) || []).forEach(fn => fn(info))
    await Promise.resolve()
  })
}

beforeEach(() => {
  ascoltatori.clear()
  scorri.mockClear()
  mockPiattaforma = 'ios'
  Object.defineProperty(window, 'innerHeight', { value: 874, configurable: true })
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('useSopraLaTastiera', () => {
  it('iOS: quando la tastiera è su, il bottone sale sopra di lei', async () => {
    render(<Sonda />)
    await act(async () => { await Promise.resolve() })
    await evento('keyboardWillShow', { keyboardHeight: 336 })
    await evento('keyboardDidShow', { keyboardHeight: 336 })
    act(() => { vi.advanceTimersByTime(100) })
    expect(scorri).toHaveBeenCalledWith({ block: 'end', behavior: 'smooth' })
    expect(screen.getByText('Accedi').dataset.aperta).toBe('true')
  })

  it('iOS: si riprova quando la webview si accorcia (arriva DOPO didShow)', async () => {
    render(<Sonda />)
    await act(async () => { await Promise.resolve() })
    await evento('keyboardWillShow', { keyboardHeight: 336 })
    act(() => { window.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(100) })
    expect(scorri).toHaveBeenCalledTimes(1)
  })

  it('a tastiera giù, un resize non fa scorrere niente', async () => {
    render(<Sonda />)
    await act(async () => { await Promise.resolve() })
    act(() => { window.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(100) })
    expect(scorri).not.toHaveBeenCalled()
  })

  it('Android: margine e fondo alti quanto la tastiera che copre', async () => {
    mockPiattaforma = 'android'
    render(<Sonda />)
    await act(async () => { await Promise.resolve() })
    await evento('keyboardWillShow', { keyboardHeight: 300 })
    await evento('keyboardDidShow', { keyboardHeight: 300 })
    act(() => { vi.advanceTimersByTime(100) })
    const bottone = screen.getByText('Accedi')
    expect(bottone.dataset.fondo).toBe('300')
    expect(bottone.style.scrollMarginBottom).toBe('312px')
    expect(scorri).toHaveBeenCalled()
  })

  it('il primo tocco su «Accedi» non toglie il fuoco al campo, il clic chiude la tastiera', async () => {
    const preme = vi.fn()
    render(<Sonda onClick={preme} />)
    const campo = screen.getByLabelText('campo')
    campo.focus()
    const giu = fireEvent.mouseDown(screen.getByText('Accedi'))
    expect(giu).toBe(false) // preventDefault: niente salto della pagina prima del clic
    expect(document.activeElement).toBe(campo)
    fireEvent.click(screen.getByText('Accedi'))
    expect(preme).toHaveBeenCalledTimes(1)
    expect(document.activeElement).not.toBe(campo)
  })
})
