import { describe, it, expect } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// `gestisciCorsa` scrive i dettagli di una corsa dell'Apple Watch nella riga
// dell'atleta autenticato. Non deve: salvare coordinate, scrivere sulla riga di
// un altro atleta, cancellare i numeri del riepilogo, toccare un doppione.
// `corseSenzaDettagli` è il modo in cui un invio fallito si riprova da solo.

// Percorsi in una variabile: con la stringa scritta, `tsc -b` della build seguirebbe
// l'import fino al codice Deno delle Edge Function (Cannot find name 'Deno').
const PERCORSO_1 = '../../../supabase/functions/apple-attivita/corsa.ts'
const PERCORSO_2 = '../../../supabase/functions/apple-attivita/gestisci.ts'
const { gestisciCorsa, corseSenzaDettagli, CORSE_PER_VOLTA } =
  await import(/* @vite-ignore */ PERCORSO_1)
const { LottoNonValido } =
  await import(/* @vite-ignore */ PERCORSO_2)

const UUID = '5d1a9e3b-7c42-4f08-8b6e-2a9c0e4d7f13'
const ADESSO = '2026-12-03T10:00:00.000Z'

function rettilineo(metri, v = 3) {
  const percorso = [], distanza = [], fc = []
  for (let t = 0; t * v <= metri; t += 2) {
    percorso.push([t, 45.4642 + (t * v) / 111320, 9.19, 120, v])
    distanza.push([t, t * v])
    fc.push([t, 150])
  }
  return { uuid: UUID, inizio: '2026-12-03T07:00:00Z', percorso, distanza, fc, passi: [[60, 170]], pause: [] }
}

/** Finto admin: `riga` è la riga di apple_attivita trovata (null = nessuna). */
function finto(riga, { righe = [] } = {}) {
  const query = []
  const admin = {
    from(tabella) {
      const q = { tabella, op: 'select', filtri: [], valori: null }
      query.push(q)
      const b = {
        select: (c) => { q.colonne = c; return b },
        update: (v) => { q.op = 'update'; q.valori = v; return b },
        eq: (k, v) => { q.filtri.push(['eq', k, v]); return b },
        in: (k, v) => { q.filtri.push(['in', k, v]); return b },
        gte: (k, v) => { q.filtri.push(['gte', k, v]); return b },
        is: (k, v) => { q.filtri.push(['is', k, v]); return b },
        order: (k, o) => { q.ordine = [k, o]; return b },
        limit: (n) => { q.limite = n; return b },
        maybeSingle: () => b,
        then: (ok, ko) => {
          const r = q.op === 'update' ? { error: null }
            : q.filtri.some((f) => f[0] === 'gte') ? { data: righe, error: null }
              : { data: riga, error: null }
          return Promise.resolve(r).then(ok, ko)
        },
      }
      return b
    },
  }
  return { admin, query }
}

const corsa = { tipo: 'RUNNING', dati: { calorie: 300, fc_media: 150 } }

describe('gestisciCorsa', () => {
  it('salva dettagli versione 1 e la velocità, senza coordinate, sulla riga dell\'atleta', async () => {
    const { admin, query } = finto(corsa)
    expect(await gestisciCorsa(admin, 'a1', rettilineo(3000))).toBe('salvata')
    const up = query.find((q) => q.op === 'update')
    expect(up.tabella).toBe('apple_attivita')
    expect(up.filtri).toContainEqual(['eq', 'apple_id', UUID])
    expect(up.filtri).toContainEqual(['eq', 'athlete_id', 'a1'])
    expect(up.valori.dati.dettagli.versione).toBe(1)
    expect(up.valori.dati.dettagli.parziali).toHaveLength(3)
    expect(up.valori.dati.velocita_media_ms).toBeCloseTo(3, 1)
    expect(up.valori.dati.cadenza_media).toBe(170)
    const testo = JSON.stringify(up.valori)
    expect(testo).not.toContain('45.46')
    expect(testo).not.toContain('9.19')
    expect(testo).not.toMatch(/"lat"|"lon"/)
  })

  it('tiene i campi di dati già presenti', async () => {
    const { admin, query } = finto(corsa)
    await gestisciCorsa(admin, 'a1', rettilineo(1000))
    const up = query.find((q) => q.op === 'update')
    expect(up.valori.dati.calorie).toBe(300)
    expect(up.valori.dati.fc_media).toBe(150)
  })

  it('salta: riga di nessuno, doppione, camminata', async () => {
    for (const riga of [null, { tipo: 'RUNNING', dati: { doppioneDi: 'g1' } }, { tipo: 'WALKING', dati: {} }]) {
      const { admin, query } = finto(riga)
      expect(await gestisciCorsa(admin, 'a1', rettilineo(1000))).toBe('saltata')
      expect(query.some((q) => q.op === 'update')).toBe(false)
    }
  })

  it('il tapis roulant non ha forma', async () => {
    const { admin, query } = finto({ tipo: 'TREADMILL_RUNNING', dati: {} })
    const s = rettilineo(2000)
    await gestisciCorsa(admin, 'a1', { ...s, percorso: [] })
    expect(query.find((q) => q.op === 'update').valori.dati.dettagli.forma).toBeNull()
  })

  it('lancia LottoNonValido senza uuid', async () => {
    const { admin } = finto(corsa)
    await expect(gestisciCorsa(admin, 'a1', { inizio: '2026-12-03T07:00:00Z' })).rejects.toBeInstanceOf(LottoNonValido)
  })
})

describe('gestisciCorsa · pacchetto vuoto', () => {
  it('serie tutte vuote (permessi negati): non scrive niente, la corsa si riproporrà', async () => {
    const { admin, query } = finto(corsa)
    const vuota = { uuid: UUID, inizio: '2026-12-03T07:00:00Z', percorso: [], distanza: [], fc: [], passi: [], pause: [] }
    expect(await gestisciCorsa(admin, 'a1', vuota)).toBe('saltata')
    expect(query.some((q) => q.op === 'update')).toBe(false)
  })
})

describe('corseSenzaDettagli', () => {
  it('le corse arrivate negli ultimi 2 giorni senza dettagli né doppione, le più recenti, al massimo 3', async () => {
    const { admin, query } = finto(null, { righe: [{ apple_id: 'x1' }, { apple_id: 'x2' }] })
    expect(await corseSenzaDettagli(admin, 'a1', ADESSO)).toEqual(['x1', 'x2'])
    const q = query[0]
    expect(q.tabella).toBe('apple_attivita')
    expect(q.filtri).toContainEqual(['eq', 'athlete_id', 'a1'])
    // Conta l'arrivo, non la partenza: una corsa arrivata tardi ha i suoi tentativi,
    // e una che non riesce mai smette dopo due giorni.
    expect(q.filtri).toContainEqual(['gte', 'ricevuto_at', '2026-12-01T10:00:00.000Z'])
    expect(q.filtri).toContainEqual(['is', 'dati->dettagli', null])
    expect(q.filtri).toContainEqual(['is', 'dati->doppioneDi', null])
    expect(q.filtri.find((f) => f[0] === 'in')[2]).toContain('RUNNING')
    expect(q.ordine).toEqual(['inizio', { ascending: false }])
    expect(q.limite).toBe(CORSE_PER_VOLTA)
    expect(CORSE_PER_VOLTA).toBe(3)
  })
})
