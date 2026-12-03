import { describe, it, expect, vi } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// Le giornate dell'Apple Watch (sonno, HRV, battito a riposo, passi) entrano
// nel Recupero del coach. Una notte senza orologio al polso non deve diventare
// «ha dormito 0 ore» (falso «Dorme meno di 6 ore»), un numero storto non deve
// entrare, e la riga deve essere SEMPRE dell'atleta autenticato.

// Percorsi in una variabile: con la stringa scritta, `tsc -b` della build seguirebbe
// l'import fino al codice Deno delle Edge Function (Cannot find name 'Deno').
const PERCORSO_1 = '../../../supabase/functions/_shared/appleWatch.ts'
const PERCORSO_2 = '../../../supabase/functions/apple-attivita/giornate.ts'
const PERCORSO_3 = '../../../supabase/functions/apple-attivita/gestisci.ts'
const { leggiGiornataApple, MASSIMO_GIORNATE } =
  await import(/* @vite-ignore */ PERCORSO_1)
const { gestisciGiornate } =
  await import(/* @vite-ignore */ PERCORSO_2)
const { gestisciLotto, LottoNonValido } =
  await import(/* @vite-ignore */ PERCORSO_3)

const ADESSO = '2026-12-03T10:00:00.000Z'
const voce = (extra = {}) => ({
  giorno: '2026-12-03', passi: 8200, calorie: 540, minuti_esercizio: 45, fc_riposo: 52,
  sonno: { profondo_min: 60, core_min: 270, rem_min: 90, nonspecificato_min: 30, sveglio_min: 20 },
  hrv_media: 48, ...extra,
})

describe('leggiGiornataApple', () => {
  it('una notte di 7 h 30′: ore 7.5, leggero dal core, i nomi di Garmin', () => {
    expect(leggiGiornataApple(voce(), ADESSO)).toEqual({
      giorno: '2026-12-03',
      giornata: { passi: 8200, calorie: 540, minuti_esercizio: 45, fc_riposo: 52 },
      sonno: { ore: 7.5, profondo_min: 60, leggero_min: 270, rem_min: 90, sveglio_min: 20 },
      hrv: { media_notte: 48 },
    })
  })
  it('una notte con tutte le fasi a zero dà sonno null', () => {
    const r = leggiGiornataApple(voce({ sonno: { profondo_min: 0, core_min: 0, rem_min: 0, nonspecificato_min: 0, sveglio_min: 0 } }), ADESSO)
    expect(r.sonno).toBeNull()
    expect(leggiGiornataApple(voce({ sonno: null }), ADESSO).sonno).toBeNull()
  })
  it('numeri fuori scala si scartano, una colonna vuota è null', () => {
    const r = leggiGiornataApple(voce({ fc_riposo: 0, passi: -1, calorie: 'x', minuti_esercizio: 2000, hrv_media: 0 }), ADESSO)
    expect(r.giornata).toBeNull()
    expect(r.hrv).toBeNull()
  })
  it('giorno troppo vecchio, nel futuro o malformato: null', () => {
    expect(leggiGiornataApple(voce({ giorno: '2026-10-20' }), ADESSO)).toBeNull()
    expect(leggiGiornataApple(voce({ giorno: '2026-12-05' }), ADESSO)).toBeNull()
    expect(leggiGiornataApple(voce({ giorno: '3/12/2026' }), ADESSO)).toBeNull()
    expect(leggiGiornataApple(null, ADESSO)).toBeNull()
  })
  it('nessun campo estraneo entra', () => {
    const r = leggiGiornataApple(voce({ peso: 70, email: 'a@b.it' }), ADESSO)
    expect(JSON.stringify(r)).not.toMatch(/peso|email/)
  })
})

function finto({ errore = null } = {}) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, valori: null, opzioni: null }
      query.push(q)
      const b = {
        upsert: (v, o) => { q.valori = v; q.opzioni = o; return b },
        select: () => b,
        then: (ok, ko) => Promise.resolve({ data: (q.valori || []).map(() => ({})), error: errore }).then(ok, ko),
      }
      return b
    },
  }
  return { admin, query }
}

describe('gestisciGiornate', () => {
  it('upsert per atleta e giorno con l\'atleta del JWT, mai quello del corpo', async () => {
    const { admin, query } = finto()
    const n = await gestisciGiornate(admin, 'a1', [voce({ athlete_id: 'altro' }), voce({ giorno: '2026-12-02' })], ADESSO)
    expect(n).toBe(2)
    expect(query[0].tabella).toBe('apple_giornate')
    expect(query[0].opzioni).toEqual({ onConflict: 'athlete_id,giorno' })
    expect(query[0].valori.every((r) => r.athlete_id === 'a1' && r.aggiornato_at === ADESSO)).toBe(true)
  })
  it('le voci vuote o storte non si scrivono; nessuna buona, nessuna scrittura', async () => {
    const { admin, query } = finto()
    const vuota = { giorno: '2026-12-03' }
    expect(await gestisciGiornate(admin, 'a1', [vuota, null, voce({ giorno: 'x' })], ADESSO)).toBe(0)
    expect(query).toHaveLength(0)
  })
  it('più di MASSIMO_GIORNATE o non array: LottoNonValido', async () => {
    const { admin } = finto()
    expect(MASSIMO_GIORNATE).toBe(31)
    await expect(gestisciGiornate(admin, 'a1', new Array(32).fill(voce()), ADESSO)).rejects.toBeInstanceOf(LottoNonValido)
    await expect(gestisciGiornate(admin, 'a1', 'x', ADESSO)).rejects.toBeInstanceOf(LottoNonValido)
  })
})

describe('gestisciLotto con le giornate', () => {
  const vuoto = () => ({
    from() {
      const b = { select: () => b, eq: () => b, gte: () => b, is: () => b, order: () => b, limit: () => b,
        then: (ok, ko) => Promise.resolve({ data: [], error: null }).then(ok, ko) }
      return b
    },
  })
  it('le giornate viaggiano con gli allenamenti e si contano nell\'esito', async () => {
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn(), corseSenzaDettagli: vi.fn(async () => []), gestisciGiornate: vi.fn(async () => 2) }
    const r = await gestisciLotto(vuoto(), 'a1', { allenamenti: [], attivatoAt: null, giornate: [voce()] }, ADESSO, {}, dip)
    expect(r.giornate).toBe(2)
    expect(dip.gestisciGiornate).toHaveBeenCalledWith(expect.anything(), 'a1', [voce()], ADESSO)
  })
  it('un errore sulle giornate non cambia l\'esito degli allenamenti', async () => {
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn(), corseSenzaDettagli: vi.fn(async () => ['c1']), gestisciGiornate: vi.fn(async () => { throw new Error('boom') }) }
    const r = await gestisciLotto(vuoto(), 'a1', { allenamenti: [], attivatoAt: null, giornate: [voce()] }, ADESSO, {}, dip)
    expect(r).toMatchObject({ giornate: 0, corseSenzaDettagli: ['c1'] })
  })
  it('senza giornate nel corpo non si chiama niente', async () => {
    const dip = { decidi: vi.fn(), segnaDoppioneApple: vi.fn(), corseSenzaDettagli: vi.fn(async () => []), gestisciGiornate: vi.fn() }
    const r = await gestisciLotto(vuoto(), 'a1', { allenamenti: [], attivatoAt: null }, ADESSO, {}, dip)
    expect(dip.gestisciGiornate).not.toHaveBeenCalled()
    expect(r.giornate).toBe(0)
  })
})
