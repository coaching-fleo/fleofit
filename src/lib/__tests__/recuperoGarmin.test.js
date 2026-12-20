import { describe, it, expect, vi } from 'vitest'
import {
  serieRecupero, segnaliRecupero, segnaliTeam, leggiGiornate, leggiGiornateFra, METRICHE, unisciGiornate, nomeFonti, rimontaSegnali,
} from '../recuperoGarmin'
import { riepilogoRecupero, etichettaGiorno, GIORNI_LETTURA } from '../riepilogoRecupero'
import { fintoSupabase } from '../../test/fintoSupabase'

const OGGI = new Date('2026-10-29T10:00:00Z')
const giorno = (indietro) => {
  const d = new Date(Date.UTC(2026, 9, 29 - indietro))
  return d.toISOString().slice(0, 10)
}
// valori[0] = il più vecchio; l'ultimo cade `fineIndietro` giorni fa (1 = ieri)
function righe(chiave, valori, fineIndietro = 1, athlete_id = 'a1') {
  return valori.map((v, i) => {
    const g = giorno(fineIndietro + (valori.length - 1 - i))
    if (chiave === 'hrv') return { athlete_id, giorno: g, hrv: { media_notte: v } }
    if (chiave === 'fc') return { athlete_id, giorno: g, giornata: { fc_riposo: v } }
    return { athlete_id, giorno: g, sonno: { ore: v } }
  })
}
const ripeti = (v, n) => Array(n).fill(v)
const tipi = (r) => segnaliRecupero(r, OGGI).map(s => s.tipo)

describe('segnaliRecupero', () => {
  it('HRV: tre notti a 53 dopo 28 a 60 -> segnale; a 54,5 no', () => {
    const s = segnaliRecupero(righe('hrv', [...ripeti(60, 28), 53, 53, 53]), OGGI)
    expect(s).toEqual([{ tipo: 'hrv', giorni: 3, testo: 'HRV sotto la sua media da 3 notti' }])
    expect(tipi(righe('hrv', [...ripeti(60, 28), 54.5, 54.5, 54.5]))).toEqual([])
  })
  it('FC: oltre 5 sopra la media, non 5 esatti', () => {
    const s = segnaliRecupero(righe('fc', [...ripeti(50, 28), 56, 56, 56]), OGGI)
    expect(s[0]).toMatchObject({ tipo: 'fc', giorni: 3, testo: 'FC a riposo sopra la sua media da 3 giorni' })
    expect(tipi(righe('fc', [...ripeti(50, 28), 55, 55, 55]))).toEqual([])
  })
  it('con 10 giorni di dati niente HRV/FC e media null, ma i punti ci sono', () => {
    const r = righe('hrv', [...ripeti(60, 7), 40, 40, 40])
    expect(tipi(r)).toEqual([])
    const serie = serieRecupero(r, OGGI)
    expect(serie.hrv.media).toBeNull()
    expect(serie.hrv.punti).toHaveLength(28)
    expect(serie.hrv.punti.filter(p => p.valore != null)).toHaveLength(10)
    expect(serie.hrv.punti[27]).toEqual({ giorno: giorno(0), valore: null })
    expect(serie.hrv.punti[26]).toEqual({ giorno: giorno(1), valore: 40 })
  })
  it('sonno sotto 6 ore per 3 notti senza storico -> segnale; 5,5/7/5,5 no', () => {
    expect(segnaliRecupero(righe('sonno', [5.5, 5.5, 5.5]), OGGI)[0])
      .toMatchObject({ tipo: 'sonno', giorni: 3, testo: 'Dorme meno di 6 ore da 3 notti' })
    expect(tipi(righe('sonno', [5.5, 7, 5.5]))).toEqual([])
    expect(tipi(righe('sonno', [5.5, 5.5, 6]))).toEqual([])
  })
  it('una fila che finisce l\'altro ieri non conta; oggi sì', () => {
    expect(tipi(righe('sonno', [5, 5, 5], 2))).toEqual([])
    expect(tipi(righe('sonno', [5, 5, 5], 0))).toEqual(['sonno'])
  })
  it('una fila di 5 dice 5', () => {
    const s = segnaliRecupero(righe('sonno', [7, 5, 5, 5, 5, 5]), OGGI)
    expect(s[0].giorni).toBe(5)
    expect(s[0].testo).toBe('Dorme meno di 6 ore da 5 notti')
  })
  it('la fila è al massimo 14', () => {
    expect(segnaliRecupero(righe('sonno', ripeti(5, 20)), OGGI)[0].giorni).toBe(14)
  })
  it('il riferimento esclude la fila: 6 notti basse dopo 28 normali', () => {
    const r = righe('hrv', [...ripeti(60, 28), ...ripeti(53, 6)])
    expect(segnaliRecupero(r, OGGI)[0].giorni).toBe(6)
  })
  it('il riferimento non include i giorni della fila (14 normali, poi 14 bassi)', () => {
    const r = righe('hrv', [...ripeti(60, 14), ...ripeti(50, 14)])
    expect(segnaliRecupero(r, OGGI)[0].giorni).toBe(14)
  })
  it('un giorno mancante rompe la fila', () => {
    const r = righe('sonno', [5, 5, 5])
    expect(tipi(r.filter((_, i) => i !== 1))).toEqual([])
  })
})

describe('segnaliTeam', () => {
  it('le righe degli altri atleti non si mescolano', () => {
    const r = [
      ...righe('sonno', [5, 5, 5], 1, 'a1'),
      ...righe('sonno', [5, 7, 5], 1, 'a2'),
    ]
    const atleti = [
      { id: 'a1', name: 'Anna', surname: 'Rossi', photo_url: 'x.jpg' },
      { id: 'a2', name: 'Bruno' },
    ]
    const out = segnaliTeam(atleti, r, OGGI)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: 'a1', nome: 'Anna Rossi', foto: 'x.jpg' })
    expect(out[0].segnali[0].tipo).toBe('sonno')
  })
})

describe('METRICHE', () => {
  it('leggono i campi giusti e tollerano righe vuote', () => {
    const r = { sonno: { ore: 7 }, hrv: { media_notte: 50 }, giornata: { fc_riposo: 48 } }
    expect(METRICHE.map(m => m.leggi(r))).toEqual([7, 50, 48])
    expect(METRICHE.map(m => m.leggi({}))).toEqual([undefined, undefined, undefined])
  })
})

describe('letture', () => {
  it('leggiGiornate torna le righe e interroga garmin_giornate', async () => {
    const f = fintoSupabase({ garmin_giornate: [{ athlete_id: 'a1', giorno: '2026-10-28' }] })
    const out = await leggiGiornate(f.supabase, 'a1', '2026-10-01', '2026-10-29')
    expect(out).toHaveLength(1)
    expect(f.chiamateA('garmin_giornate', 'eq')[0].args).toEqual(['athlete_id', 'a1'])
    expect(f.chiamateA('garmin_giornate', 'select')[0].args[0]).toBe('athlete_id, giorno, giornata, sonno, hrv')
    expect(await leggiGiornateFra(f.supabase, '2026-10-01', '2026-10-29')).toHaveLength(1)
  })
  // 20/12/2026: la Home coach scaricava un mese di giornate intere di tutti gli
  // atleti (passi, stress, Body Battery, fasi del sonno) per tre valori.
  it('leggiGiornateFra chiede solo i tre valori dei segnali, e li rimette nella forma di sempre', async () => {
    const f = fintoSupabase({ garmin_giornate: [
      { athlete_id: 'a1', giorno: '2026-10-28', fc_riposo: 52, ore: 7.5, media_notte: 61 },
      { athlete_id: 'a1', giorno: '2026-10-29', fc_riposo: null, ore: null, media_notte: null },
    ] })
    const out = await leggiGiornateFra(f.supabase, '2026-10-01', '2026-10-29')
    expect(f.chiamateA('garmin_giornate', 'select')[0].args[0])
      .toBe('athlete_id, giorno, fc_riposo:giornata->fc_riposo, ore:sonno->ore, media_notte:hrv->media_notte')
    expect(out[0]).toMatchObject({ giornata: { fc_riposo: 52 }, sonno: { ore: 7.5 }, hrv: { media_notte: 61 } })
    expect(out[1]).toMatchObject({ giornata: null, sonno: null, hrv: null })
    expect(METRICHE.map(m => m.leggi(out[0]))).toEqual([7.5, 61, 52])
  })
  it('rimontaSegnali lascia com\'è una riga intera (ambiente di prova)', () => {
    const intera = { athlete_id: 'a1', giorno: 'g', giornata: { passi: 1, fc_riposo: 50 }, sonno: null, hrv: null }
    expect(rimontaSegnali(intera)).toBe(intera)
  })
  it('errore o tabella assente -> []', async () => {
    const f = fintoSupabase({}, { erroreSu: ['garmin_giornate'], codiceErrore: 'PGRST205' })
    expect(await leggiGiornateFra(f.supabase, 'a', 'b')).toEqual([])
    const g = fintoSupabase({}, { erroreSu: ['garmin_giornate'] })
    const spia = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await leggiGiornate(g.supabase, 'a1', 'a', 'b')).toEqual([])
    expect(spia).toHaveBeenCalled()
    spia.mockRestore()
  })
  it('legge a pagine da mille', async () => {
    // Giorni tutti diversi: la fusione con le giornate Apple tiene una riga per atleta e giorno.
    const riga = (i) => ({ athlete_id: 'a', giorno: `g${String(i).padStart(5, '0')}` })
    const pagine = [Array.from({ length: 1000 }, (_, i) => riga(i)), Array.from({ length: 5 }, (_, i) => riga(1000 + i))]
    const ranges = []
    let n = 0
    const catena = { select: () => catena, gte: () => catena, lte: () => catena, order: () => catena,
      range: (da, a) => { ranges.push([da, a]); return Promise.resolve({ data: pagine[n++], error: null }) } }
    const vuota = { select: () => vuota, gte: () => vuota, lte: () => vuota, order: () => vuota,
      range: () => Promise.resolve({ data: [], error: null }) }
    const out = await leggiGiornateFra({ from: (t) => (t === 'garmin_giornate' ? catena : vuota) }, 'a', 'b')
    expect(out).toHaveLength(1005)
    expect(ranges).toEqual([[0, 999], [1000, 1999]])
  })
})

describe('bordi: mezzanotte italiana e finestre', () => {
  const hrvAl = (giorni, v) => giorni.map(i => ({ athlete_id: 'a1', giorno: giorno(i), hrv: { media_notte: v } }))
  const intervallo = (da, a) => Array.from({ length: a - da + 1 }, (_, i) => da + i)

  it('alle 23:30 UTC del 28 a Roma è già il 29: la serie finisce il 29 e il 27 non è «ieri»', () => {
    const mezzanotte = new Date('2026-10-28T23:30:00Z')
    const serie = serieRecupero(righe('sonno', [7]), mezzanotte)
    expect(serie.sonno.punti[27].giorno).toBe('2026-10-29')
    expect(serie.sonno.punti[0].giorno).toBe('2026-10-02')
    // tre notti storte che finiscono il 27: per Roma è l'altro ieri, nessun segnale
    expect(segnaliRecupero(righe('sonno', [5, 5, 5], 2), mezzanotte)).toEqual([])
    // se finiscono il 28 (ieri per Roma) sì
    expect(segnaliRecupero(righe('sonno', [5, 5, 5], 1), mezzanotte)).toHaveLength(1)
  })

  it('la serie copre esattamente 28 giorni: il 28° giorno fa sì, il 29° no', () => {
    const punti = serieRecupero(hrvAl([27, 28], 60), OGGI).hrv.punti
    expect(punti).toHaveLength(28)
    expect(punti[0]).toEqual({ giorno: giorno(27), valore: 60 })
    expect(punti.some(p => p.giorno === giorno(28))).toBe(false)
  })

  it('la media nasce a 14 valori, non a 13 (un 14° fuori finestra non conta)', () => {
    expect(serieRecupero(hrvAl(intervallo(1, 14), 60), OGGI).hrv.media).toBe(60)
    expect(serieRecupero(hrvAl(intervallo(1, 13), 60), OGGI).hrv.media).toBeNull()
    expect(serieRecupero(hrvAl([...intervallo(1, 13), 28], 60), OGGI).hrv.media).toBeNull()
  })

  it('il riferimento del segnale guarda i 28 giorni prima della fila: 14 valori bastano, 13 no, il 29° giorno non conta', () => {
    const fila = hrvAl([1, 2, 3], 40)
    // la fila va dal giorno(3) al giorno(1): il riferimento è giorno(4)…giorno(31)
    expect(tipi([...fila, ...hrvAl(intervallo(18, 31), 60)])).toEqual(['hrv'])
    expect(tipi([...fila, ...hrvAl(intervallo(19, 31), 60)])).toEqual([])
    expect(tipi([...fila, ...hrvAl([...intervallo(19, 31), 32], 60)])).toEqual([])
    expect(tipi([...fila, ...hrvAl(intervallo(32, 45), 60)])).toEqual([])
  })
})

// ── La sezione «Recupero» della scheda atleta (26/11/2026) ──────────────────
// Una giornata completa: `indietro` giorni fa, storta o no.
function giornataCompleta(indietro, storta = false, extra = {}) {
  return {
    athlete_id: 'a1', giorno: giorno(indietro),
    hrv: { media_notte: storta ? 51 : 60 },
    giornata: { fc_riposo: storta ? 58 : 52, body_battery_carica: extra.bb ?? 62, stress_medio: 30 },
    sonno: { ore: storta ? 5.5 : 7.4, punteggio: storta ? 57 : 80 },
  }
}
// 28 notti normali (da 30 a 3 giorni fa) e 3 storte (2, 1, oggi).
const storto = (extra) => [
  ...Array.from({ length: 28 }, (_, i) => giornataCompleta(30 - i)),
  ...[2, 1, 0].map(i => giornataCompleta(i, true, extra)),
]
const normali = (n) => Array.from({ length: n }, (_, i) => giornataCompleta(n - 1 - i))
const tessera = (r, chiave) => r.tessere.find(t => t.chiave === chiave)

describe('riepilogoRecupero', () => {
  it('legge 42 giorni', () => { expect(GIORNI_LETTURA).toBe(42) })

  it('righe vuote o senza dati → null', () => {
    expect(riepilogoRecupero([], { oggi: OGGI })).toBeNull()
    expect(riepilogoRecupero([{ athlete_id: 'a1', giorno: giorno(0) }], { oggi: OGGI })).toBeNull()
  })

  it('28 notti normali + 3 storte → segnali, frase completa', () => {
    const r = riepilogoRecupero(storto(), { oggi: OGGI })
    expect(r.stato).toBe('segnali')
    expect(r.titolo).toBe('Da guardare')
    expect(r.giorni).toBe(3)
    expect(r.frase.forte).toBe('Dorme poco e recupera meno del solito:')
    expect(r.frase.testo).toBe('HRV −15%, FC a riposo +6, sotto le 6 ore di sonno.')
    const hrv = tessera(r, 'hrv')
    expect(hrv).toMatchObject({ fuori: true, media: 60, scarto: -15, valore: 51, giorno: giorno(0) })
    expect(hrv.notti).toHaveLength(7)
    expect(hrv.notti.map(n => n.fila)).toEqual([false, false, false, false, true, true, true])
    expect(tessera(r, 'fc')).toMatchObject({ fuori: true, media: 52, scarto: 6 })
    expect(r.sonno).toMatchObject({ fuori: true, ore: 5.5, punteggio: 57, mediaPunteggio: 80 })
    expect(r.sonno.mediaOre).toBeCloseTo(7.4)
    expect(r.tessere.map(t => t.chiave)).toEqual(['hrv', 'fc', 'bb', 'stress'])
  })

  it('bb e stress non sono mai fuori', () => {
    const r = riepilogoRecupero(storto({ bb: 30 }), { oggi: OGGI })
    const bb = tessera(r, 'bb')
    // Senza segnale la media è sui 28 giorni prima di oggi: comprende le due notti basse.
    expect(bb).toMatchObject({ fuori: false, valore: 30, scarto: -30 })
    expect(bb.media).toBeCloseTo((26 * 62 + 2 * 30) / 28)
    expect(bb.notti.every(n => n.fila === false)).toBe(true)
    expect(tessera(r, 'stress').fuori).toBe(false)
  })

  it('5 notti → pochi', () => {
    const r = riepilogoRecupero(normali(5), { oggi: OGGI })
    expect(r.stato).toBe('pochi')
    expect(r.giorni).toBeNull()
    expect(r.frase).toEqual({ forte: null, testo: 'Servono 15 notti per conoscere la sua media: ne ha 5.', nota: null })
    for (const t of r.tessere) expect(t).toMatchObject({ media: null, scarto: null })
    expect(r.sonno).toMatchObject({ mediaOre: null, mediaPunteggio: null })
  })

  it('20 notti normali → norma', () => {
    const r = riepilogoRecupero(normali(20), { oggi: OGGI })
    expect(r.stato).toBe('norma')
    expect(r.giorni).toBeNull()
    expect(r.frase.testo).toBe('Tutto nella sua norma nelle ultime notti.')
    expect(tessera(r, 'hrv')).toMatchObject({ media: 60, scarto: 0, fuori: false })
  })

  it('proprio: seconda persona', () => {
    expect(riepilogoRecupero(storto(), { oggi: OGGI, proprio: true }).frase.forte).toBe('Dormi poco e recuperi meno del solito:')
    expect(riepilogoRecupero(normali(5), { oggi: OGGI, proprio: true }).frase.testo)
      .toBe('Servono 15 notti per conoscere la tua media: ne hai 5.')
    expect(riepilogoRecupero(normali(20), { oggi: OGGI, proprio: true }).frase.testo).toBe('Tutto nella tua norma nelle ultime notti.')
    expect(riepilogoRecupero(normali(20), { oggi: OGGI, proprio: true, comeStai: { sonno: 2, energia: 4, dolori: 4, stress: 4 } }).frase.nota)
      .toBe('Stamattina hai detto: sonno «Scarso».')
  })

  it('solo HRV o solo sonno: la frase forte cambia', () => {
    const soloHrv = storto().map(r => ({ ...r, giornata: { ...r.giornata, fc_riposo: 52 }, sonno: { ore: 7.4 } }))
    expect(riepilogoRecupero(soloHrv, { oggi: OGGI }).frase).toMatchObject({ forte: 'Recupera meno del solito:', testo: 'HRV −15%.' })
    const soloSonno = storto().map(r => ({ ...r, hrv: { media_notte: 60 }, giornata: { ...r.giornata, fc_riposo: 52 } }))
    expect(riepilogoRecupero(soloSonno, { oggi: OGGI }).frase).toMatchObject({ forte: 'Dorme poco:', testo: 'Sotto le 6 ore di sonno.' })
  })

  it('come stai: nota solo con risposte ≤ 2', () => {
    const conMale = { sonno: 1, energia: 2, dolori: 3, stress: 4 }
    const r = riepilogoRecupero(storto(), { oggi: OGGI, comeStai: conMale })
    expect(r.frase.nota).toBe('Stamattina ha detto: sonno «Pessimo», energia «Poca».')
    expect(r.comeStai).toBe(conMale)
    expect(riepilogoRecupero(storto(), { oggi: OGGI, comeStai: { sonno: 3, energia: 3, dolori: 3, stress: 3 } }).frase.nota).toBeNull()
    expect(riepilogoRecupero(storto(), { oggi: OGGI }).comeStai).toBeNull()
  })

  it('una notte senza dato è valore null nelle colonnine', () => {
    const r = riepilogoRecupero(normali(20).filter(x => x.giorno !== giorno(2)), { oggi: OGGI })
    const notti = tessera(r, 'hrv').notti
    expect(notti.map(n => n.giorno)).toEqual([6, 5, 4, 3, 2, 1, 0].map(giorno))
    expect(notti[4].valore).toBeNull()
    expect(notti[3].valore).toBe(60)
  })

  it('una metrica senza nessun valore non ha tessera; senza sonno, sonno è null', () => {
    const r = riepilogoRecupero(normali(20).map(x => ({ athlete_id: 'a1', giorno: x.giorno, hrv: x.hrv })), { oggi: OGGI })
    expect(r.tessere.map(t => t.chiave)).toEqual(['hrv'])
    expect(r.sonno).toBeNull()
  })

  it('fasi e punteggio del sonno', () => {
    const conFasi = [{ athlete_id: 'a1', giorno: giorno(0), sonno: { ore: 5.3, punteggio: 57, profondo_min: 45, rem_min: 50, leggero_min: 220, sveglio_min: 25 } }]
    expect(riepilogoRecupero(conFasi, { oggi: OGGI }).sonno.fasi).toEqual({ profondo: 45, rem: 50, leggero: 220, sveglio: 25 })
    const senza = [{ athlete_id: 'a1', giorno: giorno(0), sonno: { ore: 5.3 } }]
    expect(riepilogoRecupero(senza, { oggi: OGGI }).sonno).toMatchObject({ fasi: {}, punteggio: null })
  })
})

describe('riepilogoRecupero, dopo la revisione', () => {
  it('pochi conta i valori che servono alla media, non i giorni', () => {
    const soloHrv = Array.from({ length: 14 }, (_, i) => ({ athlete_id: 'a1', giorno: giorno(13 - i), hrv: { media_notte: 60 } }))
    expect(riepilogoRecupero(soloHrv, { oggi: OGGI }).frase.testo).toBe('Servono 15 notti per conoscere la sua media: ne ha 14.')
    const alterni = Array.from({ length: 16 }, (_, i) => (i % 2
      ? { athlete_id: 'a1', giorno: giorno(i), hrv: { media_notte: 60 } }
      : { athlete_id: 'a1', giorno: giorno(i), giornata: { fc_riposo: 52 } }))
    expect(riepilogoRecupero(alterni, { oggi: OGGI }).frase.testo).toBe('Servono 15 notti per conoscere la sua media: ne ha 8.')
  })

  it('dati fermi da giorni: lo dice, non «nella norma»', () => {
    const vecchi = Array.from({ length: 20 }, (_, i) => giornataCompleta(29 - i))
    const r = riepilogoRecupero(vecchi, { oggi: OGGI })
    expect(r.stato).toBe('fermo')
    expect(r.titolo).toBe('Dati fermi')
    expect(r.giorni).toBeNull()
    expect(r.frase).toEqual({ forte: null, testo: 'Nessun dato dall\'orologio dopo lun 19.', nota: null })
  })

  it('zero ore di sonno e Body Battery a zero sono dati che mancano', () => {
    const r = riepilogoRecupero(normali(20).map((x, i) => (i === 19
      ? { ...x, sonno: { ore: 0, profondo_min: 0 }, giornata: { ...x.giornata, body_battery_carica: 0 } } : x)), { oggi: OGGI })
    expect(r.sonno.giorno).toBe(giorno(1))
    expect(tessera(r, 'bb').giorno).toBe(giorno(1))
    const soloZero = [{ athlete_id: 'a1', giorno: giorno(0), sonno: { ore: 0 }, giornata: { body_battery_carica: 0 } }]
    expect(riepilogoRecupero(soloZero, { oggi: OGGI })).toBeNull()
        expect(segnaliRecupero([0, 1, 2].map(i => ({ athlete_id: 'a1', giorno: giorno(i), sonno: { ore: 0 } })), OGGI)).toEqual([])
  })

  it('un HRV più vecchio di una settimana non ha tessera (07/12/2026)', () => {
    const conHrv = (indietro) => [
      { athlete_id: 'a1', giorno: giorno(indietro), hrv: { media_notte: 28 } },
      { athlete_id: 'a1', giorno: giorno(4), giornata: { fc_riposo: 59 } },
    ]
    expect(tessera(riepilogoRecupero(conHrv(7), { oggi: OGGI }), 'hrv').giorno).toBe(giorno(7))
    const vecchio = riepilogoRecupero(conHrv(8), { oggi: OGGI })
    expect(tessera(vecchio, 'hrv')).toBeUndefined()
    expect(tessera(vecchio, 'fc').giorno).toBe(giorno(4))
    // Solo un HRV vecchio: niente da mostrare, la sezione sparisce.
    expect(riepilogoRecupero(conHrv(8).slice(0, 1), { oggi: OGGI })).toBeNull()
  })

  it('una fase a zero non è nelle fasi', () => {
    const r = riepilogoRecupero([{ athlete_id: 'a1', giorno: giorno(0), sonno: { ore: 6, profondo_min: 0, rem_min: 50 } }], { oggi: OGGI })
    expect(r.sonno.fasi).toEqual({ rem: 50 })
  })
})

describe('etichettaGiorno', () => {
  it('oggi e ieri sono «stanotte», prima il giorno', () => {
    expect(etichettaGiorno(giorno(0), OGGI)).toBe('stanotte')
    expect(etichettaGiorno(giorno(1), OGGI)).toBe('stanotte')
    expect(etichettaGiorno(giorno(3), OGGI)).toBe('lun 26')
  })
})

// Apple Watch, tappa 3: le giornate di Apple accanto a quelle di Garmin.
describe('unisciGiornate', () => {
  it('stesso giorno con le due fonti: vince Garmin, Apple riempie ciò che Garmin non ha', () => {
    const g = [{ athlete_id: 'a1', giorno: '2026-10-28', giornata: { fc_riposo: 50 }, sonno: null, hrv: { media_notte: 60 } }]
    const a = [{ athlete_id: 'a1', giorno: '2026-10-28', giornata: { fc_riposo: 55, passi: 9000 }, sonno: { ore: 7.2 }, hrv: { media_notte: 40 } }]
    const [r] = unisciGiornate(g, a)
    expect(r.giornata).toEqual({ fc_riposo: 50, passi: 9000 })
    expect(r.sonno).toEqual({ ore: 7.2 })
    expect(r.hrv).toEqual({ media_notte: 60 })
  })

  it('HRV: se l\'ultimo giorno è di Apple, le HRV Garmin dei giorni prima spariscono', () => {
    const g = [{ athlete_id: 'a1', giorno: '2026-10-20', hrv: { media_notte: 60 }, giornata: { fc_riposo: 50 } }]
    const a = [{ athlete_id: 'a1', giorno: '2026-10-28', hrv: { media_notte: 40 } }]
    const out = unisciGiornate(g, a)
    expect(out.find(r => r.giorno === '2026-10-20').hrv).toBeNull()
    expect(out.find(r => r.giorno === '2026-10-20').giornata).toEqual({ fc_riposo: 50 })
    expect(out.find(r => r.giorno === '2026-10-28').hrv).toEqual({ media_notte: 40 })
  })

  it('chi cambia orologio non riceve un falso «HRV sotto la media»', () => {
    const garmin = righe('hrv', ripeti(60, 20), 4)
    const apple = righe('hrv', ripeti(40, 3), 1)
    expect(tipi(unisciGiornate(garmin, apple))).not.toContain('hrv')
    // Senza la regola della fonte unica il segnale scatterebbe: la prova che il test morde.
    expect(tipi([...garmin, ...apple])).toContain('hrv')
  })

  it('sonno e FC a riposo si mescolano fra le fonti', () => {
    const garmin = righe('sonno', ripeti(5, 2), 2)
    const apple = righe('sonno', [5], 1)
    expect(segnaliRecupero(unisciGiornate(garmin, apple), OGGI)).toContainEqual(expect.objectContaining({ tipo: 'sonno', giorni: 3 }))
  })

  it('atleti diversi non si toccano, ordine per giorno poi atleta', () => {
    const out = unisciGiornate(
      [{ athlete_id: 'b', giorno: '2026-10-27', hrv: { media_notte: 60 } }],
      [{ athlete_id: 'a', giorno: '2026-10-28', hrv: { media_notte: 40 } }, { athlete_id: 'a', giorno: '2026-10-27', sonno: { ore: 7 } }],
    )
    expect(out.map(r => `${r.giorno}/${r.athlete_id}`)).toEqual(['2026-10-27/a', '2026-10-27/b', '2026-10-28/a'])
    expect(out.find(r => r.athlete_id === 'b').hrv).toEqual({ media_notte: 60 })
  })

  it('leggiGiornate legge anche apple_giornate; se non c\'è restano le Garmin', async () => {
    const f = fintoSupabase({
      garmin_giornate: [{ athlete_id: 'a1', giorno: '2026-10-27', sonno: { ore: 6 } }],
      apple_giornate: [{ athlete_id: 'a1', giorno: '2026-10-28', sonno: { ore: 7 } }],
    })
    expect(await leggiGiornate(f.supabase, 'a1', '2026-10-01', '2026-10-29')).toHaveLength(2)
    expect(f.chiamateA('apple_giornate', 'eq')[0].args).toEqual(['athlete_id', 'a1'])
    const g = fintoSupabase({ garmin_giornate: [{ athlete_id: 'a1', giorno: '2026-10-27' }] }, { erroreSu: ['apple_giornate'], codiceErrore: 'PGRST205' })
    expect(await leggiGiornateFra(g.supabase, 'a', 'b')).toHaveLength(1)
  })

  it('ogni riga dice da quali orologi viene, e nomeFonti lo dice in italiano', () => {
    const out = unisciGiornate(
      [{ athlete_id: 'a', giorno: '2026-10-27', sonno: { ore: 7 } }, { athlete_id: 'a', giorno: '2026-10-28', sonno: { ore: 7 } }],
      [{ athlete_id: 'a', giorno: '2026-10-28', sonno: { ore: 6 } }, { athlete_id: 'a', giorno: '2026-10-29', sonno: { ore: 6 } }],
    )
    expect(out.map(r => r.fonti)).toEqual([['garmin'], ['garmin', 'apple'], ['apple']])
    expect(nomeFonti(out)).toBe('Garmin e Apple Watch')
    expect(nomeFonti(out.slice(2))).toBe('Apple Watch')
    expect(nomeFonti(out.slice(0, 1))).toBe('Garmin')
    expect(nomeFonti([{ giorno: 'x' }])).toBe('Garmin')
  })

  it('segnaliTeam porta la fonte di ogni atleta', () => {
    const apple = unisciGiornate([], righe('sonno', ripeti(5, 3), 1, 'a1'))
    const [a] = segnaliTeam([{ id: 'a1', nome: 'Bea' }], apple, OGGI)
    expect(a.fonte).toBe('Apple Watch')
  })

  it('lo 0 ore di Garmin (orologio non al polso) non copre il sonno vero di Apple', () => {
    const [r] = unisciGiornate(
      [{ athlete_id: 'a', giorno: '2026-10-28', sonno: { ore: 0, profondo_min: 0 }, giornata: { passi: 0, fc_riposo: 50 } }],
      [{ athlete_id: 'a', giorno: '2026-10-28', sonno: { ore: 7, profondo_min: 60 }, giornata: { passi: 9000 } }],
    )
    expect(r.sonno).toEqual({ ore: 7, profondo_min: 60 })
    expect(r.giornata).toEqual({ passi: 9000, fc_riposo: 50 })
  })
})
