import { describe, it, expect, beforeEach } from 'vitest'
import { CHIAVE_ANTEPRIMA, chiudiAnteprimaSeNonStaff, chiudiAnteprima } from '../anteprimaAtleta'

// Segnalazione del 18/11/2026: sullo stesso telefono un admin attiva
// «Visualizza come atleta», esce, ed entra con un atleta vero. La spunta era
// rimasta: le Impostazioni lo trattavano da admin in anteprima (righe admin
// visibili, niente Garmin né consenso).
describe('anteprima atleta', () => {
  beforeEach(() => localStorage.clear())

  it('chi entra senza essere staff (un atleta) la trova spenta', () => {
    localStorage.setItem(CHIAVE_ANTEPRIMA, 'athlete')
    chiudiAnteprimaSeNonStaff(null)
    expect(localStorage.getItem(CHIAVE_ANTEPRIMA)).toBeNull()
    localStorage.setItem(CHIAVE_ANTEPRIMA, 'athlete')
    chiudiAnteprimaSeNonStaff('athlete')
    expect(localStorage.getItem(CHIAVE_ANTEPRIMA)).toBeNull()
  })

  // Dal 09/12/2026 l'anteprima è di tutto lo staff: anche il coach guarda
  // l'app come la vedrebbe un atleta (con i soli dati suoi, li limita la RLS).
  it("admin e coach la ritrovano accesa", () => {
    localStorage.setItem(CHIAVE_ANTEPRIMA, 'athlete')
    chiudiAnteprimaSeNonStaff('admin')
    expect(localStorage.getItem(CHIAVE_ANTEPRIMA)).toBe('athlete')
    chiudiAnteprimaSeNonStaff('coach')
    expect(localStorage.getItem(CHIAVE_ANTEPRIMA)).toBe('athlete')
  })

  it("uscendo dall'account si spegne", () => {
    localStorage.setItem(CHIAVE_ANTEPRIMA, 'athlete')
    chiudiAnteprima()
    expect(localStorage.getItem(CHIAVE_ANTEPRIMA)).toBeNull()
  })
})
