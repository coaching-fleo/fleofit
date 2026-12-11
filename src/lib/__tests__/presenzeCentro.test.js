import { describe, it, expect } from 'vitest'
import { presenzeAperte, oraPresenze } from '../centro'

// Le presenze si segnano da 30 minuti prima dell'inizio (11/12/2026).
describe('presenzeAperte', () => {
  const l = { data: '2026-12-10', ora: '18:30' }
  it('chiuse fino alle 17:59, aperte dalle 18:00 (ora di Roma)', () => {
    expect(presenzeAperte(l, new Date('2026-12-10T17:59:00+01:00'))).toBe(false)
    expect(presenzeAperte(l, new Date('2026-12-10T18:00:00+01:00'))).toBe(true)
    expect(presenzeAperte(l, new Date('2026-12-12T09:00:00+01:00'))).toBe(true)
  })
})

describe('oraPresenze', () => {
  it('mezz\'ora prima, anche a cavallo dell\'ora', () => {
    expect(oraPresenze('18:30:00')).toBe('18:00')
    expect(oraPresenze('07:00')).toBe('06:30')
    expect(oraPresenze('00:15')).toBe('23:45')
  })
})
