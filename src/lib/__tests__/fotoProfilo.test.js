import { describe, it, expect, vi, afterEach } from 'vitest'
import { riduciFotoProfilo, estFotoProfilo, LATO_PROFILO } from '../fotoProfilo'

// jsdom non ha né createImageBitmap né un canvas vero: si fingono.
const fingi = ({ w = 4000, h = 3000, blob }) => {
  const tela = { getContext: () => ({ fillRect() {}, drawImage() {} }), toBlob: (ok) => ok(blob) }
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: w, height: h, close() {} })))
  vi.spyOn(document, 'createElement').mockReturnValue(tela)
  return tela
}
const file = { name: 'io.HEIC', type: 'image/heic', size: 4_000_000 }
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('riduciFotoProfilo', () => {
  it('porta il lato lungo a 1200 e torna un JPEG', async () => {
    const blob = { type: 'image/jpeg', size: 200_000 }
    const tela = fingi({ blob })
    expect(await riduciFotoProfilo(file)).toBe(blob)
    expect([tela.width, tela.height]).toEqual([LATO_PROFILO, 900])
    expect(estFotoProfilo(blob)).toBe('jpg')
  })
  it('se non fa risparmiare niente resta l\'originale', async () => {
    fingi({ blob: { type: 'image/jpeg', size: 5_000_000 } })
    expect(await riduciFotoProfilo(file)).toBe(file)
  })
  it('se il browser non legge l\'immagine carica l\'originale, con la sua estensione', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('no') }))
    expect(await riduciFotoProfilo(file)).toBe(file)
    expect(estFotoProfilo(file)).toBe('HEIC')
  })
})
