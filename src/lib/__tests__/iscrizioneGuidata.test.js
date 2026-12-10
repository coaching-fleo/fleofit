import { describe, it, expect } from 'vitest'
import {
  passiDi, erroreDelPasso, prossimoDalRiepilogo, segmentoDi, segmentiTotali, dataLeggibile,
  ERRORE_TERMINI, ERRORE_ACCORDO, NOME_CENTRO_MAX,
} from '../iscrizioneGuidata'

// La logica dei passi dell'iscrizione guidata (10/12/2026).
const pieno = { name: 'Luca', surname: 'Bianchi', dob: '1995-04-12', weight: '', height: '', nomeCentro: '', termini: true, accordo: true }

describe('passiDi', () => {
  it('atleta della registrazione aperta: ruolo, poi le domande con peso e altezza, senza accordo', () => {
    expect(passiDi({ scegli: true, tipo: 'athlete' })).toEqual(['ruolo', 'nome', 'nascita', 'misure', 'foto'])
  })
  it('coach: niente peso e altezza, c\'è l\'accordo', () => {
    expect(passiDi({ scegli: true, tipo: 'coach' })).toEqual(['ruolo', 'nome', 'nascita', 'foto', 'accordo'])
  })
  it('centro: il nome del centro subito dopo il ruolo', () => {
    expect(passiDi({ scegli: true, tipo: 'centro' })).toEqual(['ruolo', 'centro', 'nome', 'nascita', 'foto', 'accordo'])
  })
  it('invitato (codice di un coach o di un centro): il ruolo non si chiede', () => {
    expect(passiDi({ scegli: false, tipo: 'athlete' })).toEqual(['nome', 'nascita', 'misure', 'foto'])
  })
})

describe('erroreDelPasso', () => {
  it('centro: serve il nome', () => {
    expect(erroreDelPasso('centro', { ...pieno, nomeCentro: '   ' })).toBe('Scrivi il nome del centro.')
    expect(erroreDelPasso('centro', { ...pieno, nomeCentro: 'Box Nord' })).toBeNull()
    expect(NOME_CENTRO_MAX).toBe(60)
  })
  it('accordo: servono i termini E l\'accordo', () => {
    expect(erroreDelPasso('accordo', { ...pieno, termini: false })).toBe(ERRORE_TERMINI)
    expect(erroreDelPasso('accordo', { ...pieno, accordo: false })).toBe(ERRORE_ACCORDO)
    expect(erroreDelPasso('accordo', pieno)).toBeNull()
  })
  it('misure: facoltative, ma se scritte devono essere sensate', () => {
    expect(erroreDelPasso('misure', pieno)).toBeNull()
    expect(erroreDelPasso('misure', { ...pieno, weight: '5' })).toMatch(/peso/i)
  })
  it('nascita: la data impossibile (scritta «x» dalle caselle) va controllata', () => {
    expect(erroreDelPasso('nascita', { ...pieno, dob: 'x' })).toBe('Controlla la data di nascita.')
  })
})

describe('prossimoDalRiepilogo', () => {
  it('niente da sistemare: il riepilogo', () => {
    const passi = passiDi({ scegli: true, tipo: 'athlete' })
    expect(prossimoDalRiepilogo(passi, pieno)).toBe(passi.length)
  })
  it('da Atleta a Centro: prima il nome del centro, poi l\'accordo', () => {
    const passi = passiDi({ scegli: true, tipo: 'centro' })
    expect(passi[prossimoDalRiepilogo(passi, { ...pieno, accordo: false })]).toBe('centro')
    expect(passi[prossimoDalRiepilogo(passi, { ...pieno, nomeCentro: 'Box', accordo: false })]).toBe('accordo')
  })
})

describe('la barra', () => {
  it('ha sempre gli stessi segmenti, qualunque ruolo', () => {
    expect(segmentiTotali(true)).toBe(5)
    expect(segmentiTotali(false)).toBe(4)
    for (const tipo of ['athlete', 'coach', 'centro']) {
      const v = { scegli: true, tipo }
      const segmenti = passiDi(v).map((p) => segmentoDi(p, v))
      // Mai indietro, e l'ultima domanda riempie l'ultimo segmento per tutti i ruoli.
      expect(segmenti).toEqual([...segmenti].sort((a, b) => a - b))
      expect(Math.max(...segmenti)).toBe(segmentiTotali(true) - 1)
      expect(segmentoDi('pronto', v)).toBeGreaterThanOrEqual(segmentiTotali(true) - 1)
    }
  })
})

describe('dataLeggibile', () => {
  it('«12 aprile 1995»', () => {
    expect(dataLeggibile('1995-04-12')).toBe('12 aprile 1995')
    expect(dataLeggibile('x')).toBeNull()
  })
})
