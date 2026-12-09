import { describe, it, expect, beforeEach, vi } from 'vitest'
import { coachSalvato, leggiMioCoach } from '../coach'

// Il nome del coach dell'atleta (Home, giorno 1): dalla funzione `mio-coach`,
// con l'ultima risposta tenuta sul dispositivo. Mai un nome inventato.
const conRisposta = (risposta) => ({ functions: { invoke: vi.fn(() => risposta) } })

beforeEach(() => window.localStorage.clear())

const ok = (data) => conRisposta(Promise.resolve({ data, error: null }))
const ko = () => conRisposta(Promise.resolve({ data: null, error: { message: 'giù' } }))

describe('leggiMioCoach', () => {
  it('contratto nuovo: haCoach vero/falso, e lo salva', async () => {
    const db = ok({ haCoach: true, nome: ' Giulia Bianchi ' })
    expect(await leggiMioCoach(db, 'u1')).toEqual({ haCoach: true, nome: 'Giulia Bianchi' })
    expect(db.functions.invoke).toHaveBeenCalledWith('mio-coach', { body: {} })
    expect(coachSalvato('u1')).toBe('Giulia Bianchi')
    expect(coachSalvato('u2')).toBeNull()
    expect(await leggiMioCoach(ok({ haCoach: false, nome: null }), 'u2')).toEqual({ haCoach: false, nome: null })
  })

  it('haCoach vero ma senza nome: certo, nome null', async () => {
    expect(await leggiMioCoach(ok({ haCoach: true, nome: null }), 'u1')).toEqual({ haCoach: true, nome: null })
  })

  it('funzione vecchia: {nome} vale haCoach vero, {nome:null} non si sa', async () => {
    expect(await leggiMioCoach(ok({ nome: 'Giulia Bianchi' }), 'u1')).toEqual({ haCoach: true, nome: 'Giulia Bianchi' })
    expect(await leggiMioCoach(ok({ nome: null }), 'u9')).toEqual({ haCoach: null, nome: null })
  })

  it('errore o rete giù: l\'ultima risposta certa, se no non si sa', async () => {
    await leggiMioCoach(ok({ haCoach: true, nome: 'Giulia Bianchi' }), 'u1')
    const atteso = { haCoach: true, nome: 'Giulia Bianchi' }
    expect(await leggiMioCoach(ko(), 'u1')).toEqual(atteso)
    expect(await leggiMioCoach(ok({ nome: null }), 'u1')).toEqual(atteso)
    expect(await leggiMioCoach(conRisposta(Promise.reject(new Error('rete'))), 'u1')).toEqual(atteso)
    expect(await leggiMioCoach(ko(), 'u7')).toEqual({ haCoach: null, nome: null })
  })

  it('legge anche la stringa salvata dalla versione di prima', async () => {
    window.localStorage.setItem('pushfit_coach_u1', JSON.stringify('Giulia Bianchi'))
    expect(coachSalvato('u1')).toBe('Giulia Bianchi')
    expect(await leggiMioCoach(ko(), 'u1')).toEqual({ haCoach: true, nome: 'Giulia Bianchi' })
    expect(coachSalvato(null)).toBeNull()
  })
})
