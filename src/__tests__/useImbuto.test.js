import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// Statistiche d'uso, gli imbuti (spec §5.2): stesso nome base, proprietà `passo`.
// `chiudi` parte una volta sola; senza `chiudi`, smontaggio, uscita dall'app
// (appStateChange) e chiusura della pagina (pagehide) mandano l'esito d'abbandono.

vi.mock('../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
let suStatoApp = null
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn((nome, fn) => {
      if (nome === 'appStateChange') suStatoApp = fn
      return Promise.resolve({ remove: vi.fn() })
    }),
  },
}))
const { traccia } = await import('../lib/avvioStatistiche')
const { Capacitor } = await import('@capacitor/core')
const { App: CapacitorApp } = await import('@capacitor/app')
const { useImbuto, useFoglioSubito, decina, percentualeTimer } = await import('../useImbuto')

const chiamate = () => traccia.mock.calls.map(([nome, p]) => [nome, p])
const dopoAscolto = () => act(async () => { await Promise.resolve(); await Promise.resolve() })

// L'uscita dall'app (appStateChange) si ascolta solo sul NATIVO: qui di base si
// finge di esserci; il test del web lo rimette a falso.
let nativo = true
beforeEach(() => {
  traccia.mockClear()
  CapacitorApp.addListener.mockClear()
  suStatoApp = null
  nativo = true
  vi.spyOn(Capacitor, 'isNativePlatform').mockImplementation(() => nativo)
})
afterEach(() => vi.restoreAllMocks())

describe('useImbuto', () => {
  it('dopo chiudi(\'salvato\') lo smontaggio non manda niente: un solo evento finale', () => {
    const { result, unmount } = renderHook(() => useImbuto('crea_workout'))
    act(() => result.current.passo('aperto'))
    act(() => result.current.passo('primo_blocco'))
    act(() => result.current.chiudi('salvato'))
    act(() => result.current.chiudi('salvato'))
    unmount()
    expect(chiamate()).toEqual([
      ['crea_workout', { passo: 'aperto' }],
      ['crea_workout', { passo: 'primo_blocco' }],
      ['crea_workout', { passo: 'salvato' }],
    ])
  })

  it('smontato senza chiudi: abbandonato', () => {
    const { result, unmount } = renderHook(() => useImbuto('crea_workout'))
    act(() => result.current.passo('aperto'))
    unmount()
    expect(chiamate().at(-1)).toEqual(['crea_workout', { passo: 'abbandonato' }])
  })

  it('mai aperto: lo smontaggio non manda niente', () => {
    const { unmount } = renderHook(() => useImbuto('assegna'))
    unmount()
    expect(traccia).not.toHaveBeenCalled()
  })

  it('un passo intermedio prima del primo, o ripetuto, non parte', () => {
    const { result } = renderHook(() => useImbuto('completamento'))
    act(() => result.current.passo('rpe_scelto'))
    act(() => result.current.passo('aperto'))
    act(() => result.current.passo('rpe_scelto'))
    act(() => result.current.passo('rpe_scelto'))
    expect(chiamate()).toEqual([
      ['completamento', { passo: 'aperto' }],
      ['completamento', { passo: 'rpe_scelto' }],
    ])
  })

  it('app in background senza chiudi: abbandonato, una volta sola', async () => {
    const { result, unmount } = renderHook(() => useImbuto('crea_workout'))
    await dopoAscolto()
    act(() => result.current.passo('aperto'))
    act(() => suStatoApp({ isActive: false }))
    act(() => suStatoApp({ isActive: false }))
    unmount()
    expect(chiamate()).toEqual([
      ['crea_workout', { passo: 'aperto' }],
      ['crea_workout', { passo: 'abbandonato' }],
    ])
  })

  it('tornato dal background, il salvataggio conta ancora (una volta)', async () => {
    const { result, unmount } = renderHook(() => useImbuto('assegna'))
    await dopoAscolto()
    act(() => result.current.passo('foglio_aperto'))
    act(() => suStatoApp({ isActive: false }))
    act(() => suStatoApp({ isActive: true }))
    act(() => result.current.chiudi('assegnato'))
    unmount()
    expect(chiamate().map(([, p]) => p.passo)).toEqual(['foglio_aperto', 'chiuso', 'assegnato'])
  })

  it('abbandono già partito col background: il «chiuso» esplicito dopo non si ripete', async () => {
    const { result, unmount } = renderHook(() => useImbuto('assegna'))
    await dopoAscolto()
    act(() => result.current.passo('foglio_aperto'))
    act(() => suStatoApp({ isActive: false }))
    act(() => result.current.chiudi('chiuso'))
    unmount()
    expect(chiamate().map(([, p]) => p.passo)).toEqual(['foglio_aperto', 'chiuso'])
  })

  it('🔴 «Fatto!» premuto DOPO un background: lo smontaggio manda salvato', async () => {
    let premuto = false
    const { result, unmount } = renderHook(() => useImbuto('completamento', { esitoUscita: () => (premuto ? 'salvato' : undefined) }))
    await dopoAscolto()
    act(() => result.current.passo('aperto'))
    act(() => suStatoApp({ isActive: false })) // background: parte l'abbandono
    act(() => suStatoApp({ isActive: true }))
    premuto = true // tornato nell'app, preme «Fatto!» e il salvataggio riesce
    unmount()
    expect(chiamate().map(([, p]) => p.passo)).toEqual(['aperto', 'chiuso', 'salvato'])
  })

  it('sul web l\'uscita dall\'app non si ascolta: un cambio di scheda non è un abbandono', async () => {
    nativo = false
    const { result } = renderHook(() => useImbuto('crea_workout'))
    await dopoAscolto()
    act(() => result.current.passo('aperto'))
    expect(CapacitorApp.addListener).not.toHaveBeenCalledWith('appStateChange', expect.anything())
    expect(suStatoApp).toBeNull()
    expect(chiamate()).toEqual([['crea_workout', { passo: 'aperto' }]])
  })

  it('sul nativo l\'uscita dall\'app si ascolta', async () => {
    renderHook(() => useImbuto('crea_workout'))
    await dopoAscolto()
    expect(CapacitorApp.addListener).toHaveBeenCalledWith('appStateChange', expect.any(Function))
  })

  it('pagehide senza chiudi: esito d\'abbandono', () => {
    const { result } = renderHook(() => useImbuto('completamento'))
    act(() => result.current.passo('aperto'))
    act(() => { window.dispatchEvent(new Event('pagehide')) })
    expect(chiamate().at(-1)).toEqual(['completamento', { passo: 'chiuso' }])
  })

  it('il timer non si chiude andando in background (continua: Live Activity, audio)', async () => {
    const { result } = renderHook(() => useImbuto('timer'))
    await dopoAscolto()
    act(() => result.current.passo('avviato'))
    if (suStatoApp) act(() => suStatoApp({ isActive: false }))
    expect(chiamate()).toEqual([['timer', { passo: 'avviato' }]])
  })

  it('timer chiuso_a_meta: percentuale arrotondata alla decina', () => {
    const { result } = renderHook(() => useImbuto('timer'))
    act(() => result.current.passo('avviato'))
    act(() => result.current.chiudi('chiuso_a_meta', { percentuale: 43 }))
    expect(chiamate().at(-1)).toEqual(['timer', { passo: 'chiuso_a_meta', percentuale: 40 }])
  })

  it('timer smontato a metà: percentuale dalla funzione d\'uscita', () => {
    let fatto = 0.67
    const { result, unmount } = renderHook(() => useImbuto('timer', { extraUscita: () => ({ percentuale: fatto * 100 }) }))
    act(() => result.current.passo('avviato'))
    fatto = 0.71
    unmount()
    expect(chiamate().at(-1)).toEqual(['timer', { passo: 'chiuso_a_meta', percentuale: 70 }])
  })

  it('esitoUscita decide l\'esito dello smontaggio (RPE: salva premuto)', () => {
    const { result, unmount } = renderHook(() => useImbuto('completamento', { esitoUscita: () => 'salvato' }))
    act(() => result.current.passo('aperto'))
    unmount()
    expect(chiamate().at(-1)).toEqual(['completamento', { passo: 'salvato' }])
  })

  it('riaperto dopo la chiusura riparte da capo', () => {
    const { result } = renderHook(() => useImbuto('timer'))
    act(() => result.current.passo('avviato'))
    act(() => result.current.chiudi('finito'))
    act(() => result.current.passo('avviato'))
    act(() => result.current.chiudi('finito'))
    expect(chiamate().map(([, p]) => p.passo)).toEqual(['avviato', 'finito', 'avviato', 'finito'])
  })

  it('i passi portano la schermata di quando l\'imbuto si è aperto', () => {
    window.history.pushState({}, '', '/create')
    const { result, unmount } = renderHook(() => useImbuto('crea_workout'))
    act(() => result.current.passo('aperto'))
    window.history.pushState({}, '', '/workout/123')
    unmount()
    expect(traccia.mock.calls.at(-1)[2]).toBe('/create')
  })
})

describe('decina e percentualeTimer', () => {
  it('decina: arrotonda e tiene fra 10 e 90', () => {
    expect(decina(43)).toBe(40)
    expect(decina(45)).toBe(50)
    expect(decina(2)).toBe(10)
    expect(decina(99)).toBe(90)
    expect(decina(NaN)).toBeUndefined()
  })

  it('percentualeTimer: dal tempo dei passi', () => {
    const seq = [{ type: 'work', duration: 60 }, { type: 'rest', duration: 40 }, { type: 'done' }]
    expect(percentualeTimer(seq, 0, 60)).toBe(0)
    expect(percentualeTimer(seq, 0, 30)).toBe(30)
    expect(percentualeTimer(seq, 1, 20)).toBe(80)
  })

  it('percentualeTimer: senza durate, dal numero del passo', () => {
    const seq = [{ type: 'stopwatch' }, { type: 'stopwatch' }, { type: 'done' }]
    expect(percentualeTimer(seq, 1, 0)).toBe(50)
  })
})

describe('useFoglioSubito', () => {
  it('chiuso entro 2 s senza fare niente: foglio_chiuso_subito', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = renderHook(({ aperto }) => useFoglioSubito('aggiungi_blocco', aperto), { initialProps: { aperto: true } })
      vi.advanceTimersByTime(1500)
      rerender({ aperto: false })
      expect(chiamate()).toEqual([['foglio_chiuso_subito', { foglio: 'aggiungi_blocco' }]])
    } finally { vi.useRealTimers() }
  })

  it('chiuso dopo 2 s: niente', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = renderHook(({ aperto }) => useFoglioSubito('assegna', aperto), { initialProps: { aperto: true } })
      vi.advanceTimersByTime(2000)
      rerender({ aperto: false })
      expect(traccia).not.toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })

  it('chiuso subito ma dopo aver fatto la cosa del foglio: niente', () => {
    vi.useFakeTimers()
    try {
      const { result, rerender } = renderHook(({ aperto }) => useFoglioSubito('aggiungi_blocco', aperto), { initialProps: { aperto: true } })
      vi.advanceTimersByTime(500)
      act(() => result.current())
      rerender({ aperto: false })
      expect(traccia).not.toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })

  it('smontato subito mentre è aperto (foglio che si monta e smonta): conta', () => {
    vi.useFakeTimers()
    try {
      const { unmount } = renderHook(() => useFoglioSubito('rpe', true))
      vi.advanceTimersByTime(300)
      unmount()
      expect(chiamate()).toEqual([['foglio_chiuso_subito', { foglio: 'rpe' }]])
    } finally { vi.useRealTimers() }
  })
})
