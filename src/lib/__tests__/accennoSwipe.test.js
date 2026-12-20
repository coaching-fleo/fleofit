import { describe, it, expect, beforeEach } from 'vitest'
import { prendiAccennoSwipe, chiaveAccennoSwipe } from '../accennoSwipe'

describe('prendiAccennoSwipe', () => {
  beforeEach(() => localStorage.clear())

  it('una volta sola per utente su questo dispositivo', () => {
    expect(prendiAccennoSwipe('u1')).toBe(true)
    expect(prendiAccennoSwipe('u1')).toBe(false)
    expect(localStorage.getItem(chiaveAccennoSwipe('u1'))).toBe('true')
  })

  it('un altro utente sullo stesso telefono lo vede lo stesso', () => {
    prendiAccennoSwipe('u1')
    expect(prendiAccennoSwipe('u2')).toBe(true)
  })

  it('senza utente niente accenno, e niente scritto', () => {
    expect(prendiAccennoSwipe(null)).toBe(false)
    expect(localStorage.length).toBe(0)
  })
})
