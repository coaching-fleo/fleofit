import { describe, it, expect } from 'vitest'
import {
  FUNZIONE_CORSA, TOLLERANZA_S, dettagliCorsa, numeriCorsa, righeParziali,
  confrontoGiri, tracciaForma, formattaPasso, serieDisegnabile,
} from '../corsaGarmin'

describe('costanti', () => {
  it('interruttore e tolleranza', () => {
    expect(FUNZIONE_CORSA).toBe('corsa_garmin')
    expect(TOLLERANZA_S).toBe(5)
  })
})

describe('dettagliCorsa', () => {
  it('torna i dettagli di versione 1 di una corsa', () => {
    const d = { versione: 1, parziali: [] }
    expect(dettagliCorsa({ tipo: 'TRAIL_RUNNING', dati: { dettagli: d } })).toBe(d)
  })
  it('senza dettagli o di versione ignota → null', () => {
    expect(dettagliCorsa({ tipo: 'RUNNING', dati: {} })).toBeNull()
    expect(dettagliCorsa({ tipo: 'RUNNING', dati: { dettagli: { versione: 2 } } })).toBeNull()
    expect(dettagliCorsa({ tipo: 'CYCLING', dati: { dettagli: { versione: 1 } } })).toBeNull()
    expect(dettagliCorsa(null)).toBeNull()
  })
})

describe('numeriCorsa', () => {
  it('quattro numeri nell\'ordine', () => {
    const n = numeriCorsa({ tipo: 'RUNNING', distanza_m: 8400, dati: { velocita_media_ms: 3.11, fc_media: 152, cadenza_media: 168 } })
    expect(n).toEqual([
      { chiave: 'distanza', valore: '8,4', unita: 'km', etichetta: 'Distanza' },
      { chiave: 'passo', valore: '5:22', unita: '/km', etichetta: 'Passo medio' },
      { chiave: 'fc', valore: '152', unita: 'bpm', etichetta: 'FC media' },
      { chiave: 'cadenza', valore: '168', unita: 'spm', etichetta: 'Cadenza' },
    ])
  })
  it('salta la cadenza che manca e non mostra zeri', () => {
    const n = numeriCorsa({ tipo: 'RUNNING', distanza_m: 8400, dati: { velocita_media_ms: 3.11, fc_media: 0 } })
    expect(n.map(x => x.chiave)).toEqual(['distanza', 'passo'])
  })
})

describe('formattaPasso', () => {
  it('formatta e rifiuta i dati assenti', () => {
    expect(formattaPasso(307)).toBe('5:07')
    expect(formattaPasso(245)).toBe('4:05')
    expect(formattaPasso(null)).toBeNull()
    expect(formattaPasso(0)).toBeNull()
  })
})

describe('righeParziali', () => {
  const dettagli = { parziali: [
    { km: 1, tempo_s: 320, passo_s: 320, fc: 150.4, salita_m: 10, discesa_m: 2, cadenza: 168 },
    { km: 2, tempo_s: 300, passo_s: 300, fc: null, salita_m: null, discesa_m: null, cadenza: null },
    { km: 0.2, tempo_s: 50, passo_s: 250, fc: 160, salita_m: 0, discesa_m: 0, cadenza: null },
  ] }
  it('km, passo, fc, dislivello', () => {
    const r = righeParziali(dettagli)
    expect(r.map(x => x.km)).toEqual(['1', '2', '0,2'])
    expect(r[0]).toMatchObject({ passo: '5:20', fc: '150', dislivello: '+10 −2' })
    expect(r[1]).toMatchObject({ fc: null, dislivello: null })
    expect(r[2].dislivello).toBeNull()
  })
  it('il più veloce è un parziale intero, mai lo spezzone', () => {
    expect(righeParziali(dettagli).map(x => x.piuVeloce)).toEqual([false, true, false])
  })
  it('senza parziali → lista vuota', () => {
    expect(righeParziali(null)).toEqual([])
  })
})

describe('confrontoGiri', () => {
  const mk = (passo_s, obiettivo, extra = {}) => ({
    dettagli: { giri: [{ n: 1, passo_s }], programma: [{ tipo: 'corsa', obiettivo, ...extra }] },
  })
  it('senza programma → null', () => {
    expect(confrontoGiri({ giri: [{ n: 1, passo_s: 250 }] })).toBeNull()
  })
  it('4:13 con chiesto 4:00–4:10 è dentro (±5), 4:16 è fuori, Z2 senza esito', () => {
    const q = { veloce_s: 240, lento_s: 250 }
    const a = confrontoGiri(mk(253, 'passo', q).dettagli)[0]
    expect(a).toEqual({ n: 1, tipo: 'Corsa', chiesto: '4:00–4:10 /km', fatto: '4:13 /km', esito: 'dentro' })
    expect(confrontoGiri(mk(256, 'passo', q).dettagli)[0].esito).toBe('fuori')
    expect(confrontoGiri(mk(235, 'passo', q).dettagli)[0].esito).toBe('dentro')
    expect(confrontoGiri(mk(234, 'passo', q).dettagli)[0].esito).toBe('fuori')
    const z = confrontoGiri(mk(330, 'zona', { zona: 2 }).dettagli)[0]
    expect(z).toMatchObject({ chiesto: 'Z2', esito: null })
    expect(confrontoGiri(mk(330, 'libero').dettagli)[0]).toMatchObject({ chiesto: 'Libero', esito: null })
  })
  it('passo del giro nullo → «—» e nessun esito', () => {
    const r = confrontoGiri(mk(null, 'passo', { veloce_s: 240, lento_s: 250 }).dettagli)[0]
    expect(r).toMatchObject({ fatto: '—', esito: null })
  })
  it('i tipi in italiano', () => {
    const d = { giri: [1, 2, 3, 4].map(n => ({ n, passo_s: 300 })), programma: ['riscaldamento', 'corsa', 'recupero', 'defaticamento'].map(tipo => ({ tipo, obiettivo: 'libero' })) }
    expect(confrontoGiri(d).map(x => x.tipo)).toEqual(['Riscaldamento', 'Corsa', 'Recupero', 'Defaticamento'])
  })
})

describe('tracciaForma', () => {
  it('raggruppa per fascia consecutiva, in un quadrato con 8 px di margine', () => {
    const forma = { punti: [[0, 0, 1], [0.5, 0, 1], [1, 1, 3], [1, 0, 1]] }
    const t = tracciaForma(forma, 116)
    expect(t.map(x => x.fascia)).toEqual([1, 3, 1])
    expect(t[0].d).toBe('M 8 8 L 58 8')
    expect(t[1].d).toBe('M 58 8 L 108 108')
    expect(t[2].d).toBe('M 108 108 L 108 8')
  })
  it('senza forma → lista vuota', () => {
    expect(tracciaForma(null, 100)).toEqual([])
    expect(tracciaForma({ punti: [[0, 0, 1]] }, 100)).toEqual([])
  })
})

describe('serieDisegnabile', () => {
  const serie = { km: [0, 1, 2], passo_s: [300, 310, 305], fc: [140, 150, 155], alt: [10, 12, 11] }
  it('vero con almeno due punti consecutivi di una serie mostrata', () => {
    expect(serieDisegnabile(serie, ['passo', 'fc'])).toBe(true)
    expect(serieDisegnabile({ km: [0, 1, 2], passo_s: [null, 300, 310] }, ['passo'])).toBe(true)
  })
  it('falso con meno di due km validi, o con km tutti uguali', () => {
    expect(serieDisegnabile({ ...serie, km: [0, null, null] }, ['passo'])).toBe(false)
    expect(serieDisegnabile({ ...serie, km: [1, 1, 1] }, ['passo'])).toBe(false)
    expect(serieDisegnabile(null, ['passo'])).toBe(false)
  })
  it('falso se le sole serie mostrate non hanno due punti di fila (zeri e buchi non contano)', () => {
    expect(serieDisegnabile({ km: [0, 1, 2], passo_s: [300, null, 0], fc: [], alt: [10, 12, 11] }, ['passo', 'fc'])).toBe(false)
    // L'altitudine c'è, ma non è fra quelle mostrate.
    expect(serieDisegnabile({ km: [0, 1, 2], alt: [10, 12, 11] }, ['passo', 'fc'])).toBe(false)
    expect(serieDisegnabile({ km: [0, 1, 2], alt: [10, 12, 11] }, ['alt'])).toBe(true)
  })
})
