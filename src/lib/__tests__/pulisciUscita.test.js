import { describe, it, expect } from 'vitest'
import { pulisciDatiPersonali } from '../pulisciUscita'

// Fino al 20/12/2026 uscire dall'account lasciava sul dispositivo le copie
// delle schede con nomi, note e vocali di tutti gli atleti assegnati.

function memoria(iniziale) {
  const m = new Map(Object.entries(iniziale))
  return {
    get length() { return m.size },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    chiavi: () => [...m.keys()].sort(),
  }
}

describe('pulisciDatiPersonali', () => {
  it('toglie copie, nomi e coach, e lascia le cose del dispositivo e le bozze', () => {
    const locale = memoria({
      pushfit_cache_all_aw_w1: '[{"notes":"[RPE: 8/10] ginocchio"}]',
      pushfit_cache_aw_w1_a1: '{}',
      pushfit_cache_w_w1: '{}',
      pushfit_cache_workouts_u1: '[]',
      pushfit_name_u1: 'Sara',
      pushfit_coach_u1: 'Federico',
      pushfit_ruolo_u1: 'athlete',
      pushfit_tipo_atleta_u1: '{}',
      pushfit_miei_centri_u1: '[]',
      pushfit_visuale_u1: '{}',
      pushfit_regole_report_u1: '{}',
      pushfit_benvenuto_visto: 'true',
      pushfit_statistiche_no: 'true',
      pushfit_cache_gare_hyrox: '[]',
      pushfit_workout_draft: '{}',
      pushfit_offline_queue: '[]',
    })
    const sessione = memoria({ pushfit_prepara_frase_a1: 'frase', altro: 'x' })

    expect(pulisciDatiPersonali(locale, sessione)).toBe(12)
    expect(locale.chiavi()).toEqual([
      'pushfit_benvenuto_visto', 'pushfit_cache_gare_hyrox', 'pushfit_offline_queue',
      'pushfit_statistiche_no', 'pushfit_workout_draft',
    ])
    expect(sessione.chiavi()).toEqual(['altro'])
  })

  it('senza storage non si rompe', () => {
    expect(pulisciDatiPersonali(null, undefined)).toBe(0)
  })
})
