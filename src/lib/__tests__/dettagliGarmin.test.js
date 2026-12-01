import { describe, it, expect } from 'vitest'
import { leggiDettagli, idRiepilogo, CORSA_GARMIN } from '../../../supabase/functions/_shared/dettagliGarmin.ts'
import fixture from './fixtures/garminDettagli.json'

describe('leggiDettagli', () => {
  it('prende solo le corse', () => {
    const v = leggiDettagli(fixture)
    expect(v).toHaveLength(1)
    expect(v[0].riepilogo.tipo).toBe('RUNNING')
  })
  it('il garmin_id è quello del riepilogo, senza «-detail»', () => {
    expect(idRiepilogo({ summaryId: '123-detail' })).toBe('123')
    expect(idRiepilogo({ summaryId: '123-detail', summary: { summaryId: '999' } })).toBe('999')
    expect(leggiDettagli(fixture)[0].riepilogo.garmin_id).toBe(fixture.activityDetails[0].summaryId.replace(/-detail$/, ''))
  })
  it('campioni e giri', () => {
    const [c] = leggiDettagli(fixture)
    expect(c.campioni.length).toBe(fixture.activityDetails[0].samples.length)
    expect(c.giri).toEqual(fixture.activityDetails[0].laps.map(l => l.startTimeInSeconds))
    expect(c.campioni[0]).toHaveProperty('timer')
    expect(c.campioni[42].v).toBe(0)
  })
  it('il riepilogo porta activity_id e cadenza', () => {
    const [c] = leggiDettagli(fixture)
    expect(c.riepilogo.dati.activity_id).toBe('1000000101')
    expect(c.riepilogo.dati.cadenza_media).toBe(172)
  })
  it('le quattro corse', () => {
    expect([...CORSA_GARMIN].sort()).toEqual(['RUNNING', 'TRACK_RUNNING', 'TRAIL_RUNNING', 'TREADMILL_RUNNING'])
  })
  it('corpi sbagliati → []', () => {
    expect(leggiDettagli(null)).toEqual([])
    expect(leggiDettagli({ activities: [] })).toEqual([])
    expect(leggiDettagli({ activityDetails: [{}] })).toEqual([])
    expect(leggiDettagli({ activityDetails: [null, 3, 'x'] })).toEqual([])
  })
})
