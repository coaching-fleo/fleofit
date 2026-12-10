import { describe, it, expect, beforeEach } from 'vitest'
import { mostraBenvenuto, segnaBenvenutoVisto, benvenutoVisto, CHIAVE_BENVENUTO } from '../benvenuto'

// Il benvenuto della prima apertura (10/12/2026): quando si mostra.
describe('mostraBenvenuto', () => {
  beforeEach(() => localStorage.clear())

  it('app nativa, radice nuda, prima volta: sì', () => {
    expect(mostraBenvenuto({ pathname: '/' }, true)).toBe(true)
  })

  it('sul sito mai: lì c\'è la landing', () => {
    expect(mostraBenvenuto({ pathname: '/' }, false)).toBe(false)
  })

  it.each([
    [{ pathname: '/', search: '?invite=ABCD1234' }],
    [{ pathname: '/', hash: '#access_token=x' }],
    [{ pathname: '/login' }],
    [{ pathname: '/invito/ABCD1234' }],
    [{ pathname: '/workout/1', search: '?athlete_id=a' }],
  ])('un deep link no: %o', (dove) => {
    expect(mostraBenvenuto(dove, true)).toBe(false)
  })

  it('una volta visto, mai più', () => {
    segnaBenvenutoVisto()
    expect(benvenutoVisto()).toBe(true)
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
    expect(mostraBenvenuto({ pathname: '/' }, true)).toBe(false)
  })
})
