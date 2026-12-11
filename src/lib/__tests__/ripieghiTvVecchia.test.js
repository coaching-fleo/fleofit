// /tv-vecchia: i pezzi che i browser vecchi non hanno, e che Supabase e la TV usano.
import { describe, it, expect } from 'vitest'

describe('ripieghiTvVecchia', () => {
  it('rimette quello che manca', async () => {
    for (const k of ['AbortController', 'AbortSignal', 'TextEncoder', 'TextDecoder', 'ResizeObserver']) {
      delete window[k]
      delete globalThis[k]
    }
    await import('../ripieghiTvVecchia.js')
    expect(typeof window.AbortController).toBe('function')
    expect(typeof window.TextEncoder).toBe('function')
    expect(typeof window.TextDecoder).toBe('function')
    expect(typeof window.ResizeObserver).toBe('function')
    expect(typeof window.fetch).toBe('function')
  })

  it('transform in linea passa a webkitTransform dove manca (Chrome < 36)', async () => {
    const { prefissaStili } = await import('../ripieghiTvVecchia.js')
    // Uno stile come quello di Chrome 30: solo le proprietà col prefisso.
    function Stile() { this.webkitTransform = ''; this.webkitTransformOrigin = '' }
    const campione = new Stile()
    prefissaStili(Stile.prototype, campione)
    const s = new Stile()
    s.transform = 'scale(0.5)'
    s.transformOrigin = 'top left'
    expect(s.webkitTransform).toBe('scale(0.5)')
    expect(s.webkitTransformOrigin).toBe('top left')
    expect(s.transform).toBe('scale(0.5)')
  })

  it('dove transform esiste non tocca niente', async () => {
    const { prefissaStili } = await import('../ripieghiTvVecchia.js')
    function Stile() { this.transform = '' }
    prefissaStili(Stile.prototype, new Stile())
    expect(Object.getOwnPropertyDescriptor(Stile.prototype, 'transform')).toBeUndefined()
  })

  it('classiMancanti: cosa il browser non ha', async () => {
    const { classiMancanti } = await import('../ripieghiTvVecchia.js')
    expect(classiMancanti(null, false)).toEqual(['senza-gap', 'senza-translate', 'senza-grid'])
    expect(classiMancanti(() => true, true)).toEqual([])
    expect(classiMancanti((p) => p === 'display', false)).toEqual(['senza-gap', 'senza-translate'])
  })

  it('adattaGriglia: 3 colonne × 2 righe diventano una flexbox con larghezze e margini', async () => {
    const { adattaGriglia } = await import('../ripieghiTvVecchia.js')
    const g = document.createElement('div')
    g.className = 'h-full grid gap-x-[1.4em] gap-y-[.55em]'
    g.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))'
    g.style.gridTemplateRows = 'repeat(2, 1fr)'
    for (let i = 0; i < 5; i++) g.appendChild(document.createElement('div'))
    adattaGriglia(g)
    const f = [...g.children]
    expect(g.style.flexWrap).toBe('wrap')
    expect(f[0].style.width).toContain('33.3')
    expect(f[0].style.marginRight).toBe('1.4em')
    expect(f[2].style.marginRight).toBe('0px')
    expect(f[0].style.marginBottom).toBe('.55em'.replace(/^\./, '0.'))
    expect(f[3].style.marginBottom).toBe('0px')
  })
})
