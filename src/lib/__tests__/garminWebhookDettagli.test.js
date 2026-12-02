import { describe, it, expect, vi, beforeEach } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// I dettagli di una corsa (Push `activityDetails`) si fondono in
// `garmin_attivita.dati`, che il Push del riepilogo può riscrivere nello stesso
// momento. `dati` va riletto SUBITO prima dell'update, non usato com'era
// all'inizio della voce: altrimenti un riepilogo arrivato nel frattempo (con
// `fc_media`, per esempio) verrebbe cancellato dai dettagli.

vi.mock('../../../supabase/functions/_shared/garmin.ts', () => ({ scollegaAtleta: vi.fn(async () => {}) }))

// Percorso non letterale: tsc non deve seguirlo fino al file Deno.
const PERCORSO = '../../../supabase/functions/garmin-webhook/dettagli.ts'
const { gestisciDettagli } = await import(/* @vite-ignore */ PERCORSO)

// Un finto admin: `letture` sono le righe di garmin_attivita, una per lettura.
function finto(letture) {
  const updates = []
  let n = 0
  const admin = {
    from(tabella) {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => {
          if (tabella === 'garmin_collegamenti') return { data: { athlete_id: 'a1', collegato_at: null, stato: 'attivo' }, error: null }
          if (tabella === 'garmin_attivita') return { data: letture[Math.min(n++, letture.length - 1)], error: null }
          return { data: null, error: null }
        },
        update: (valori) => { updates.push({ tabella, valori }); return { eq: () => ({ eq: async () => ({ error: null }) }) } },
      }
      return q
    },
  }
  return { admin, updates }
}

const voce = {
  riepilogo: { garminUserId: 'gu1', garmin_id: 'g1', tipo: 'RUNNING', giorno: '2026-12-01', inizio: '2026-12-01T07:00:00Z', durata_s: 600, distanza_m: 2000, dati: {} },
  campioni: [], giri: [],
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('gestisciDettagli', () => {
  it('🔴 rilegge `dati` subito prima di scrivere: il riepilogo arrivato nel frattempo resta', async () => {
    const { admin, updates } = finto([
      { dati: { dispositivo: 'Forerunner 265' }, tipo: 'RUNNING', athlete_workout_id: null },
      { dati: { dispositivo: 'Forerunner 265', fc_media: 150 }, tipo: 'RUNNING', athlete_workout_id: null },
    ])
    await gestisciDettagli(admin, [voce])
    expect(updates).toHaveLength(1)
    expect(updates[0].valori.dati).toMatchObject({ dispositivo: 'Forerunner 265', fc_media: 150 })
    expect(updates[0].valori.dati.dettagli.versione).toBe(1)
  })
})
