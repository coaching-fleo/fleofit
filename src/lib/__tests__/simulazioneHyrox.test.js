import { describe, it, expect } from 'vitest'
import {
  STAZIONI_GARA, PESI_GARA, chiedeSimulazione, categoriaDalTesto,
  contieneSimulazione, conPesiCategoria, serveCategoria,
} from '../simulazioneHyrox'
import { SIMULAZIONE_HYROX, PESI_SIMULAZIONE } from '../../../supabase/functions/ai-workout/regole.ts'

const gara = (kg = {}) => [{
  type: 'For Time', params: { timecap: '120:00' },
  exercises: STAZIONI_GARA.flatMap(n => [
    { name: 'Run', meters: '1000m' },
    { name: n, meters: '50m', ...(kg[n] ? { kg: kg[n] } : {}) },
  ]),
}]

describe('simulazione Hyrox', () => {
  it('la tabella dell\'app è la stessa della Edge Function', () => {
    expect(PESI_GARA).toEqual(PESI_SIMULAZIONE)
    expect(STAZIONI_GARA).toEqual(SIMULAZIONE_HYROX.map(s => s.name))
  })
  it('riconosce la richiesta di simulazione', () => {
    expect(chiedeSimulazione('creami una simulazione di Hyrox')).toBe(true)
    expect(chiedeSimulazione('race sim con corse da 500')).toBe(true)
    expect(chiedeSimulazione('emom 12 minuti')).toBe(false)
  })
  it('legge la categoria solo con livello e sesso', () => {
    expect(categoriaDalTesto('simulazione pro uomo')).toBe('Pro uomo')
    expect(categoriaDalTesto('simulazione open donna')).toBe('Open donna')
    expect(categoriaDalTesto('simulazione per una ragazza, categoria pro')).toBe('Pro donna')
    expect(categoriaDalTesto('simulazione pro')).toBeNull()
    expect(categoriaDalTesto('simulazione')).toBeNull()
    // «programma» non è «pro», «uomini» sì è uomo
    expect(categoriaDalTesto('programma per uomini')).toBeNull()
  })
  it('riconosce una gara dai blocchi', () => {
    expect(contieneSimulazione(gara())).toBe(true)
    expect(contieneSimulazione([{ type: 'EMOM', exercises: [{ name: 'Sled Push' }] }])).toBe(false)
    expect(contieneSimulazione(null)).toBe(false)
  })
  it('riscrive solo i kg delle stazioni con un peso', () => {
    const altro = { type: 'WarmUp', exercises: [{ name: 'Wall Balls', kg: '3' }] }
    const [b, w] = conPesiCategoria([...gara(PESI_GARA['Open uomo']), altro], 'Pro donna')
    const kg = Object.fromEntries(b.exercises.filter(e => e.kg).map(e => [e.name, e.kg]))
    expect(kg).toEqual(PESI_GARA['Pro donna'])
    expect(b.exercises.find(e => e.name === 'SkiErg').kg).toBeUndefined()
    expect(b.exercises.filter(e => e.name === 'Run')).toHaveLength(8)
    expect(w).toBe(altro)
  })
  it('chiede la categoria solo se il testo non la dice', () => {
    expect(serveCategoria(gara(), 'creami una simulazione')).toBe(true)
    expect(serveCategoria(gara(), 'simulazione pro uomo')).toBe(false)
    expect(serveCategoria([{ type: 'EMOM', exercises: [] }], 'simulazione')).toBe(false)
  })
})
