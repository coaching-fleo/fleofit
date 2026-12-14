import { describe, it, expect } from 'vitest'
import { wavBeep, beepURI, audioBeep } from '../beepWav'

// I beep di timer, TV e challenge escono da UN generatore (prima erano tre
// copie). Deve dare gli STESSI byte di prima: qui sotto la copia di com'era in
// WorkoutDetail e TVDashboard fino al 14/12/2026, come riferimento.
function wavDiPrima(freq, durationMs) {
  const writeString = (view, offset, string) => {
    for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i))
  }
  const sampleRate = 44100
  const numSamples = Math.floor(sampleRate * (durationMs / 1000))
  const buffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(buffer)
  writeString(view, 0, 'RIFF')
  view.setUint32(4, 36 + numSamples * 2, true)
  writeString(view, 8, 'WAVE')
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(view, 36, 'data')
  view.setUint32(40, numSamples * 2, true)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const sample = Math.sin(2 * Math.PI * freq * t)
    let envelope = 1
    if (i < 1000) envelope = i / 1000
    else if (i > numSamples - 1000) envelope = (numSamples - i) / 1000
    view.setInt16(44 + i * 2, sample * 32767 * envelope, true)
  }
  return buffer
}

const byte = (b) => Array.from(new Uint8Array(b))

describe('il beep WAV', () => {
  it('gli stessi byte di prima, per i tre beep dell\'app', () => {
    for (const [f, ms] of [[600, 200], [1200, 1000], [1200, 1500]]) {
      expect(byte(wavBeep(f, ms))).toEqual(byte(wavDiPrima(f, ms)))
    }
  })
  it('un WAV vero: intestazione RIFF/WAVE, 44,1 kHz, 16 bit mono', () => {
    const v = new DataView(wavBeep(600, 200))
    const testo = (o) => String.fromCharCode(...byte(v.buffer.slice(o, o + 4)))
    expect(testo(0)).toBe('RIFF')
    expect(testo(8)).toBe('WAVE')
    expect(v.getUint32(24, true)).toBe(44100)
    expect(v.getUint16(34, true)).toBe(16)
    expect(v.byteLength).toBe(44 + 8820 * 2)
  })
  it('beepURI: un indirizzo blob, o null dove non si può fare', () => {
    const vero = URL.createObjectURL
    URL.createObjectURL = () => 'blob:finto'
    expect(beepURI(600, 200)).toBe('blob:finto')
    URL.createObjectURL = undefined
    expect(beepURI(600, 200)).toBeNull()
    URL.createObjectURL = vero
  })
  it('audioBeep: niente <audio> se il beep non c\'è (mai new Audio(null))', () => {
    const vero = globalThis.Audio
    const creati = []
    globalThis.Audio = class { constructor(src) { creati.push(src) } }
    expect(audioBeep(null)).toBeNull()
    expect(creati).toEqual([])
    expect(audioBeep('blob:x')).toBeInstanceOf(globalThis.Audio)
    expect(creati).toEqual(['blob:x'])
    globalThis.Audio = vero
  })
})
