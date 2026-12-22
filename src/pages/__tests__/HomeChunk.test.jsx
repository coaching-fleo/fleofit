import { describe, it, expect, vi } from 'vitest'

// Peso del chunk d'ingresso (CLAUDE.md §2): la card «Il tuo allenamento» la
// vede solo il coach, ma porta `codiceWorkout` (e con lui stima, archivio,
// statistiche). Importata in testa a Home.jsx finiva in `index`, scaricato
// anche dall'atleta all'avvio: +8 kB misurati il 18/11/2026. Va pigra.
const spia = vi.hoisted(() => ({ codice: false, giornoUno: false, riga: false, gym: false, recupero: false, messaggi: false }))
vi.mock('../../lib/codiceWorkout', async (originale) => {
  spia.codice = true
  return await originale()
})
// Il giorno 1 (con e senza coach, proposta D) e le righe delle notifiche sono
// pigri dal 10/12/2026: in testa portavano `index` oltre i 620 KB.
vi.mock('../../components/HomeAtletaVuotiUI', async (originale) => {
  spia.giornoUno = true
  return await originale()
})
vi.mock('../../components/RigaNotifica', async (originale) => {
  spia.riga = true
  return await originale()
})
// Dal 22/12/2026: la scheda Gym (alla Home basta `durataGym`), il recupero
// dell'orologio (solo il coach) e la card «Dal coach» (arriva dopo i workout).
vi.mock('../../lib/gym', async (originale) => { spia.gym = true; return await originale() })
vi.mock('../../lib/recuperoGarmin', async (originale) => { spia.recupero = true; return await originale() })
vi.mock('../../components/MessaggiUI', async (originale) => { spia.messaggi = true; return await originale() })
vi.mock('../../supabaseClient', () => ({ supabase: {} }))

describe('Peso del chunk della Home', () => {
  it('caricare Home.jsx non carica codiceWorkout', async () => {
    await import('../Home')
    expect(spia.codice).toBe(false)
  }, 30_000)

  it('caricare Home.jsx non carica il giorno 1 né le righe delle notifiche', async () => {
    await import('../Home')
    expect(spia.giornoUno).toBe(false)
    expect(spia.riga).toBe(false)
  }, 30_000)

  it('né la scheda Gym, il recupero e la card «Dal coach»', async () => {
    await import('../Home')
    expect([spia.gym, spia.recupero, spia.messaggi]).toEqual([false, false, false])
  }, 30_000)
})
