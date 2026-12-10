// «Da un'immagine» è spenta (10/12/2026): anche col plugin presente il
// bottone non deve comparire. Quando si riaccende, questo test va tolto.
import { describe, it, expect, vi } from 'vitest'

vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: () => true },
  registerPlugin: () => ({}),
}))

import { fotoDisponibile, IMMAGINE_ACCESA } from '../lettoreTesto'

describe("«Da un'immagine» spenta", () => {
  it('fotoDisponibile è falso anche se il plugin c\'è', () => {
    expect(IMMAGINE_ACCESA).toBe(false)
    expect(fotoDisponibile()).toBe(false)
  })
})
