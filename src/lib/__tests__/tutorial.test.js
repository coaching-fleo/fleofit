import { describe, it, expect, beforeEach } from 'vitest'
import { statoTutorial } from '../tutorialVisto'
import {
  capitoloDaAprire, mostraCard, avanza, salta, ricomincia, segnaFatto,
  tappaDiPartenza, salvaStato, iscrittoComeCentro,
} from '../tutorial'

const nuovo = { capitolo1: null, capitolo2: { tappa: null, stato: null }, cardChiusa: false }

describe('capitoloDaAprire', () => {
  it('capitolo 1 per il coach nuovo su /', () => {
    expect(capitoloDaAprire({ ruolo: 'coach', iscrittoComeCentro: false, stato: nuovo, rotta: '/' })).toBe('capitolo1')
  })
  it('non per admin, centro, già iscritto, altra rotta', () => {
    const base = { ruolo: 'coach', iscrittoComeCentro: false, stato: nuovo, rotta: '/' }
    expect(capitoloDaAprire({ ...base, ruolo: 'admin' })).toBe(null)
    expect(capitoloDaAprire({ ...base, iscrittoComeCentro: true })).toBe(null)
    expect(capitoloDaAprire({ ...base, stato: statoTutorial('x', { getItem: () => null }) })).toBe(null)
    expect(capitoloDaAprire({ ...base, rotta: '/athletes' })).toBe(null)
  })
  it('capitolo 2 su /modelli per un coach già iscritto, non dopo salta', () => {
    const vecchio = statoTutorial('x', { getItem: () => null })
    const base = { ruolo: 'coach', iscrittoComeCentro: false, stato: vecchio, rotta: '/modelli?tipo=settimana' }
    expect(capitoloDaAprire(base)).toBe('capitolo2')
    expect(capitoloDaAprire({ ...base, stato: salta(vecchio, 'capitolo2') })).toBe(null)
    expect(capitoloDaAprire({ ...base, ruolo: 'admin' })).toBe(null)
  })
  it('capitolo 2 mai da solo per chi si è iscritto come centro (come la vecchia guida delle settimane)', () => {
    const vecchio = statoTutorial('x', { getItem: () => null })
    expect(capitoloDaAprire({ ruolo: 'coach', iscrittoComeCentro: true, stato: vecchio, rotta: '/modelli' })).toBe(null)
  })
})

describe('stato', () => {
  it('riparte dalla tappa salvata e ricomincia da A', () => {
    const s = avanza(nuovo, 'capitolo2', 'C')
    expect(tappaDiPartenza(s)).toBe('C')
    expect(tappaDiPartenza(ricomincia(s, 'capitolo2'))).toBe('A')
    expect(tappaDiPartenza(nuovo)).toBe('A')
  })
  it('le funzioni non mutano e ricomincia riapre il capitolo 1', () => {
    const f = segnaFatto(nuovo, 'capitolo1')
    expect(f.capitolo1).toBe('fatto')
    expect(nuovo.capitolo1).toBe(null)
    expect(ricomincia(f, 'capitolo1').capitolo1).toBe(null)
  })
  it('mostraCard', () => {
    expect(mostraCard(nuovo, 'coach')).toBe(true)
    expect(mostraCard(segnaFatto(nuovo, 'capitolo2'), 'coach')).toBe(false)
    expect(mostraCard({ ...nuovo, cardChiusa: true }, 'coach')).toBe(false)
    expect(mostraCard(nuovo, 'admin')).toBe(false)
    // Titolare di un centro (o iscritto come centro): niente card.
    expect(mostraCard(nuovo, 'coach', true)).toBe(false)
  })
})

describe('salvataggio', () => {
  beforeEach(() => localStorage.clear())
  it('salva e rilegge; senza chiave coach già iscritto', () => {
    expect(statoTutorial('u1').capitolo1).toBe('saltato')
    salvaStato('u1', avanza(nuovo, 'capitolo2', 'B'))
    const s = statoTutorial('u1')
    expect(s.capitolo1).toBe(null)
    expect(s.capitolo2).toEqual({ tappa: 'B', stato: 'in_corso' })
  })
  it('riusa iscrittoComeCentro', () => {
    expect(iscrittoComeCentro({ richiesta: { tipo: 'centro' }, centri: [] })).toBe(true)
  })
  it('sonoDiUnCentro: la richiesta salvata basta; un coach semplice di un centro no; centri illeggibili = non si sa', async () => {
    const { sonoDiUnCentro } = await import('../tutorial')
    const leggi = (centri) => async () => ({ centri })
    localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'centro' }))
    expect(await sonoDiUnCentro('u1', leggi([]))).toBe(true)
    localStorage.clear()
    expect(await sonoDiUnCentro('u1', leggi([{ ruolo: 'titolare' }]))).toBe(true)
    expect(await sonoDiUnCentro('u1', leggi([{ ruolo: 'coach' }]))).toBe(false)
    expect(await sonoDiUnCentro('u1', async () => { throw new Error('rete') })).toBe(null)
  })
})
