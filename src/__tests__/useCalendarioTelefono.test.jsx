import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { format } from 'date-fns'

const nativo = vi.hoisted(() => ({
  statoPermesso: vi.fn(),
  assicuraCalendario: vi.fn(),
  applicaDiff: vi.fn(),
}))
vi.mock('../lib/calendarioNativo', () => nativo)

const db = vi.hoisted(() => ({ risposta: { data: [], error: null }, filtri: [] }))
vi.mock('../supabaseClient', () => {
  const q = {
    select() { return q },
    eq(c, v) { db.filtri.push(['eq', c, v]); return q },
    gte(c, v) { db.filtri.push(['gte', c, v]); return Promise.resolve(db.risposta) },
  }
  return { supabase: { from: () => q } }
})

const app = vi.hoisted(() => ({ addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })) }))
vi.mock('@capacitor/app', () => ({ App: app }))
const cap = vi.hoisted(() => ({ nativo: true }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => cap.nativo, getPlatform: () => 'ios' } }))

import { useCalendarioTelefono } from '../useCalendarioTelefono'
import { sincronizzaCalendario } from '../lib/sincronizzaCalendario'
import { leggiStato, scriviStato } from '../lib/calendarioStato'

const oggi = format(new Date(), 'yyyy-MM-dd')
const riga = (id) => ({ id, athlete_id: 'u1', completed_date: oggi, workouts: { title: `W${id}`, sections: { category: 'Hyrox' } } })

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  db.risposta = { data: [riga(1), riga(2)], error: null }
  db.filtri = []
  cap.nativo = true
  nativo.statoPermesso.mockResolvedValue('granted')
  nativo.assicuraCalendario.mockImplementation(async (id) => id || 'cal')
  nativo.applicaDiff.mockImplementation(async (_c, diff, salvati) => {
    const m = { ...salvati }
    for (const e of diff.crea) m[e.chiave] = { eventoId: `e${e.chiave}`, firma: e.firma }
    return m
  })
})

describe('sincronizzaCalendario', () => {
  it('spento: non tocca il calendario', async () => {
    await sincronizzaCalendario('u1')
    expect(nativo.assicuraCalendario).not.toHaveBeenCalled()
  })

  it('permesso tolto: non scrive', async () => {
    scriviStato('u1', { acceso: true, calendarioId: 'cal', eventi: {} })
    nativo.statoPermesso.mockResolvedValue('denied')
    await sincronizzaCalendario('u1')
    expect(nativo.applicaDiff).not.toHaveBeenCalled()
  })

  it('legge solo i suoi workout da oggi e salva la mappa', async () => {
    scriviStato('u1', { acceso: true, calendarioId: null, eventi: {} })
    db.risposta = { data: [riga(1), { ...riga(3), athlete_id: 'altro' }], error: null }
    await sincronizzaCalendario('u1')
    expect(db.filtri).toEqual([['eq', 'athlete_id', 'u1'], ['gte', 'completed_date', oggi]])
    expect(leggiStato('u1')).toEqual({ acceso: true, calendarioId: 'cal', eventi: { 1: { eventoId: 'e1', firma: `${oggi}|🏋️ W1` } } })
  })

  it('due sincronizzazioni insieme non creano doppioni', async () => {
    scriviStato('u1', { acceso: true, calendarioId: 'cal', eventi: {} })
    await Promise.all([sincronizzaCalendario('u1'), sincronizzaCalendario('u1'), sincronizzaCalendario('u1')])
    const creati = nativo.applicaDiff.mock.calls.flatMap(c => c[1].crea.map(e => e.chiave))
    expect(creati.sort()).toEqual(['1', '2'])
  })

  it('calendario ricreato: si riscrivono tutti gli eventi', async () => {
    scriviStato('u1', { acceso: true, calendarioId: 'vecchio', eventi: { 1: { eventoId: 'e1', firma: `${oggi}|🏋️ W1` } } })
    nativo.assicuraCalendario.mockResolvedValue('nuovo')
    await sincronizzaCalendario('u1')
    expect(nativo.applicaDiff.mock.calls[0][1].crea.map(e => e.chiave)).toEqual(['1', '2'])
    expect(leggiStato('u1').calendarioId).toBe('nuovo')
  })

  it('errore di rete: stato invariato', async () => {
    const prima = { acceso: true, calendarioId: 'cal', eventi: { 1: { eventoId: 'e1', firma: 'f' } } }
    scriviStato('u1', prima)
    db.risposta = { data: null, error: { message: 'offline' } }
    await sincronizzaCalendario('u1')
    expect(nativo.applicaDiff).not.toHaveBeenCalled()
    expect(leggiStato('u1')).toEqual(prima)
  })
})

describe('useCalendarioTelefono', () => {
  it('coach: non fa niente', () => {
    renderHook(() => useCalendarioTelefono('u1', 'coach'))
    expect(app.addListener).not.toHaveBeenCalled()
  })
  it('admin in anteprima atleta: non fa niente', () => {
    localStorage.setItem('adminRoleOverride', 'athlete')
    renderHook(() => useCalendarioTelefono('u1', 'athlete'))
    expect(app.addListener).not.toHaveBeenCalled()
  })
  it('web: non fa niente', () => {
    cap.nativo = false
    renderHook(() => useCalendarioTelefono('u1', 'athlete'))
    expect(app.addListener).not.toHaveBeenCalled()
  })
  it('atleta sul telefono: ascolta il ritorno in primo piano', () => {
    renderHook(() => useCalendarioTelefono('u1', 'athlete'))
    expect(app.addListener).toHaveBeenCalledWith('appStateChange', expect.any(Function))
  })
})
