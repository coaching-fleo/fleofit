import { describe, it, expect } from 'vitest'
import { unisciDati } from '../../../supabase/functions/_shared/unisciDati.ts'

// `garmin_attivita.dati` lo scrivono due Push diversi: il riepilogo e i dettagli.
// Uno non deve cancellare quello che ha scritto l'altro.

describe('unisciDati', () => {
  it('il riepilogo rimandato non cancella i dettagli', () => {
    const d = { versione: 1, parziali: [] }
    expect(unisciDati({ fc_media: 150, dettagli: d }, { fc_media: 152 })).toEqual({ fc_media: 152, dettagli: d })
  })
  it('i dettagli si aggiungono al riepilogo', () => {
    expect(unisciDati({ fc_media: 150 }, { dettagli: { versione: 1 } })).toEqual({ fc_media: 150, dettagli: { versione: 1 } })
  })
  it('nessun dato vecchio', () => { expect(unisciDati(null, { a: 1 })).toEqual({ a: 1 }) })
})
