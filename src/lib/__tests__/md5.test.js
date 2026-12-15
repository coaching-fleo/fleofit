import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { md5 } from '../md5'

// Deve dare lo stesso valore di `md5()` di Postgres (la chiave della classifica).
describe('md5', () => {
  it('i valori noti', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
  })
  it('come node:crypto su uuid e testi lunghi', () => {
    for (const t of ['0118e43f-8791-4fd6-8032-bee028334c99', 'x'.repeat(130), crypto.randomUUID()]) {
      expect(md5(t)).toBe(createHash('md5').update(t).digest('hex'))
    }
  })
})
