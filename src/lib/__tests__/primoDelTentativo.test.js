import { describe, it, expect } from 'vitest'
import { ricordaPrimo, primoDelTentativo, MASSIMO } from '../primoDelTentativo'

const memoria = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }
}

describe('primoDelTentativo', () => {
  it('ricorda e rilegge per tentativo', () => {
    const s = memoria()
    ricordaPrimo('aw1', [1, 2, 3, 4], [9, 9, 9, 9], s)
    ricordaPrimo('aw2', [5, 6, 7, 8], null, s)
    expect(primoDelTentativo('aw1', s)).toEqual({ primo: [1, 2, 3, 4], record: [9, 9, 9, 9] })
    expect(primoDelTentativo('aw2', s)).toEqual({ primo: [5, 6, 7, 8], record: null })
    expect(primoDelTentativo('aw3', s)).toBeNull()
  })

  it('niente primo, niente memoria', () => {
    const s = memoria()
    ricordaPrimo('aw1', null, null, s)
    ricordaPrimo('aw1', [], [], s)
    expect(primoDelTentativo('aw1', s)).toBeNull()
  })

  it('tiene solo gli ultimi', () => {
    const s = memoria()
    for (let i = 0; i <= MASSIMO; i++) ricordaPrimo(`aw${i}`, [i + 1], null, s)
    expect(primoDelTentativo('aw0', s)).toBeNull()
    expect(primoDelTentativo(`aw${MASSIMO}`, s)).toEqual({ primo: [MASSIMO + 1], record: null })
  })
})
