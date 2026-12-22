import { describe, it, expect, vi } from 'vitest'
import { periodoSquadra, leggiCorseSquadra, righeSquadra, nomiBrevi, nomiConfronto, troppeSenzaFc, MASSIMO_LETTURE } from '../corsaSquadra'

// Perché questi test esistono (Task 6 dell'analisi della corsa)
// ─────────────────────────────────────────────────────────────
//  · con molti atleti le letture partono a gruppi, mai tutte insieme;
//  · la lista è ordinata per Forma, e chi non ha una Forma sta in fondo:
//    trattarlo come zero lo metterebbe in mezzo, con uno stato inventato;
//  · una lettura fallita non è un atleta che non corre.

const OGGI = new Date('2026-10-14T10:00:00')
const DA = '2026-08-24'
const A = '2026-10-18'

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const corsa = (giorno, { km = 10, passo = 300, fc = 150 } = {}) => ({
  id: `g-${giorno}`, fonte: 'garmin', giorno, tipo: 'RUNNING',
  durata_s: (km || 10) * passo, distanza_m: km ? km * 1000 : null, fc_media: fc, fc_max: fc ? fc + 45 : null,
  parziali: fc && km ? Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc })) : null,
  giri: null, programma: null, athlete_workout_id: null,
})
const corseFra = (da, a, passoGiorni, opzioni) => {
  const lista = []
  for (let g = da; g <= a; g = aggiungi(g, passoGiorni)) lista.push(corsa(g, opzioni))
  return lista
}
const atleta = (id, name, surname = 'Rossi') => ({ id, name, surname, photo_url: null })
const esito = (corse, guasto = false) => ({ corse, guasto })
const periodo = periodoSquadra(DA, A, OGGI)

describe('periodoSquadra', () => {
  it('finisce oggi, legge da 84 giorni prima e confronta con gli stessi giorni subito prima', () => {
    expect(periodo).toEqual({ da: DA, a: A, fine: '2026-10-14', dal: '2026-06-01', prima: { da: '2026-07-03', a: '2026-08-23' } })
  })

  it('un periodo già finito finisce alla sua fine', () => {
    expect(periodoSquadra('2026-08-01', '2026-08-31', OGGI).fine).toBe('2026-08-31')
  })

  it('oltre le 12 settimane il periodo prima non è letto per intero: niente confronto', () => {
    expect(periodoSquadra('2026-04-20', A, OGGI).prima).toBeNull()
  })
})

describe('leggiCorseSquadra', () => {
  it('legge al massimo tre atleti insieme (sei richieste: Garmin e Apple), e li legge tutti', async () => {
    let aperte = 0
    let piuAlte = 0
    const ids = Array.from({ length: 15 }, (_, i) => `a${i}`)
    const leggi = vi.fn(async (id) => {
      aperte++
      piuAlte = Math.max(piuAlte, aperte)
      await new Promise(r => setTimeout(r, 1))
      aperte--
      return esito([{ id: `corsa-${id}` }])
    })
    const letti = await leggiCorseSquadra(ids, leggi)
    expect(MASSIMO_LETTURE).toBe(3)
    expect(piuAlte).toBe(3)
    expect(Object.keys(letti)).toHaveLength(15)
    expect(letti.a14.corse[0].id).toBe('corsa-a14')
  })

  it('una lettura che lancia è un guasto di quell\'atleta, le altre restano', async () => {
    const letti = await leggiCorseSquadra(['a', 'b'], async (id) => {
      if (id === 'a') throw new Error('rete')
      return esito([1])
    })
    expect(letti).toEqual({ a: { corse: [], guasto: true }, b: { corse: [1], guasto: false } })
  })

  it('quando non serve più smette di chiedere', async () => {
    let vivo = true
    const leggi = vi.fn(async () => { vivo = false; return esito([]) })
    await leggiCorseSquadra(['a', 'b', 'c'], leggi, { massimo: 1, vivo: () => vivo })
    expect(leggi).toHaveBeenCalledTimes(1)
  })
})

describe('righeSquadra', () => {
  // Marta corre sempre uguale; Sara ha aggiunto molto negli ultimi giorni.
  const costante = corseFra('2026-06-01', '2026-10-13', 3)
  const carica = [...costante, ...corseFra('2026-10-06', '2026-10-14', 1, { km: 18 })]
  const atleti = [atleta('m', 'Marta'), atleta('l', 'Luca'), atleta('s', 'Sara'), atleta('f', 'Fermo'), atleta('g', 'Gina')]
  const esiti = {
    m: esito(costante),
    l: esito(corseFra('2026-09-01', '2026-10-10', 5, { fc: null })), // senza fascia: nessuna Forma
    s: esito(carica),
    f: esito(corseFra('2026-06-10', '2026-08-10', 5)), // corse solo prima del periodo
    g: esito([corsa('2026-10-01')], true),
  }

  it('prima chi è più carico, in fondo chi non ha una Forma; fuori chi non ha corse; i guasti a parte', () => {
    const { righe, senzaCorse, guasti } = righeSquadra(atleti, esiti, periodo)
    expect(righe.map(r => r.id)).toEqual(['s', 'm', 'l'])
    expect(righe[0].forma).toBeLessThan(righe[1].forma)
    expect(righe[0].stato).toBe('troppo')
    expect(righe[2]).toMatchObject({ forma: null, stato: null })
    expect(senzaCorse).toBe(1)
    expect(guasti.map(a => a.id)).toEqual(['g'])
  })

  it('i numeri sono solo quelli del periodo, la variazione sui giorni subito prima', () => {
    const corse = [corsa('2026-06-20', { km: 40 }), corsa('2026-08-01', { km: 10 }), corsa('2026-09-10', { km: 15 })]
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito(corse) }, periodo)
    expect(r).toMatchObject({ nome: 'Ada Rossi', km: 15, corse: 1, passo_s: 300 })
    expect(r.variazioneKm).toBeCloseTo(0.5)
  })

  it('senza distanza i km sono null, non zero', () => {
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito([corsa('2026-09-10', { km: null })]) }, periodo)
    expect(r).toMatchObject({ km: null, passo_s: null, variazioneKm: null })
  })

  it('senza un periodo prima letto per intero la variazione è null', () => {
    const lungo = periodoSquadra('2026-04-20', A, OGGI)
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito(corseFra('2026-02-01', '2026-10-10', 7)) }, lungo)
    expect(r.variazioneKm).toBeNull()
  })

  it('un periodo passato stima le soglie dalle sue settimane, non da oggi', () => {
    const passato = periodoSquadra('2026-03-01', '2026-04-30', OGGI)
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito(corseFra('2025-12-10', '2026-04-28', 3)) }, passato)
    expect(r.forma).not.toBeNull()
  })

  it('meno di quattro settimane di corse: niente Forma, e da quando ci sarà', () => {
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito(corseFra('2026-09-20', '2026-10-13', 3)) }, periodo)
    expect(r).toMatchObject({ forma: null, stato: null, formaDal: '2026-10-18' })
    // Sei settimane di corse bastano, anche se il periodo ne mostra otto.
    expect(righeSquadra([atleta('x', 'Ada')], { x: esito(corseFra('2026-09-01', '2026-10-13', 3)) }, periodo).righe[0]).toMatchObject({ formaDal: null, forma: expect.any(Number) })
  })

  it('un periodo prima conosciuto solo in parte: nessuna variazione', () => {
    const { righe: [r] } = righeSquadra([atleta('x', 'Ada')], { x: esito(corseFra('2026-08-10', '2026-10-13', 3)) }, periodo)
    expect(r.variazioneKm).toBeNull()
  })
})

describe('le soglie scritte dal coach', () => {
  it('ogni atleta usa le sue: cambiano la sua Forma e non quella degli altri', () => {
    const corse = corseFra('2026-06-01', '2026-10-13', 3)
    const atleti = [atleta('x', 'Ada'), atleta('m', 'Marta')]
    const esiti = { x: esito(corse), m: esito(corse) }
    const senza = righeSquadra(atleti, esiti, periodo).righe
    // Soglia del coach alta: le stesse corse diventano facili e il carico scende.
    const { righe } = righeSquadra(atleti, esiti, periodo, { x: { fcMax: 220, fcSoglia: 200, passoSoglia_s: null } })
    const forma = (elenco, id) => elenco.find(r => r.id === id).forma
    expect(forma(righe, 'm')).toBeCloseTo(forma(senza, 'm'), 6)
    expect(Math.abs(forma(righe, 'x') - forma(senza, 'x'))).toBeGreaterThan(0.5)
  })
})

describe('corse senza frequenza cardiaca', () => {
  const FINE = '2026-10-14'
  const conFc = (n) => Array.from({ length: n }, (_, i) => corsa(aggiungi(FINE, -i * 2)))
  const senza = (n) => Array.from({ length: n }, (_, i) => corsa(aggiungi(FINE, -i * 2 - 1), { fc: null }))

  it('un quarto esatto conta ancora, oltre no', () => {
    expect(troppeSenzaFc([...conFc(6), ...senza(2)], FINE)).toBe(false)
    expect(troppeSenzaFc([...conFc(6), ...senza(3)], FINE)).toBe(true)
  })

  it('guarda solo i 42 giorni che finiscono col periodo', () => {
    expect(troppeSenzaFc([corsa(FINE), corsa(aggiungi(FINE, -41), { fc: null })], FINE)).toBe(true)
    expect(troppeSenzaFc([corsa(FINE), corsa(aggiungi(FINE, -42), { fc: null })], FINE)).toBe(false)
    expect(troppeSenzaFc([corsa(FINE), corsa(aggiungi(FINE, 1), { fc: null })], FINE)).toBe(false)
    expect(troppeSenzaFc([], FINE)).toBe(false)
  })

  it('la FC dei soli parziali basta', () => {
    expect(troppeSenzaFc([{ ...corsa(FINE), fc_media: null }], FINE)).toBe(false)
  })

  it('18 km al giorno senza fascia non sono un atleta «Fresco»: niente Forma né stato, in fondo', () => {
    const scarico = [...corseFra('2026-06-01', '2026-09-27', 3), ...corseFra('2026-09-28', FINE, 1, { km: 18, fc: null })]
    const { righe } = righeSquadra([atleta('x', 'Ada'), atleta('m', 'Marta')],
      { x: esito(scarico), m: esito(corseFra('2026-06-01', '2026-10-13', 3)) }, periodo)
    expect(righe.map(r => r.id)).toEqual(['m', 'x'])
    expect(righe[1]).toMatchObject({ forma: null, stato: null, senzaFc: 17 })
    expect(righe[0].senzaFc).toBe(0)
  })
})

describe('nomiConfronto', () => {
  it('nomiBrevi: i due nomi separati, per la testata «Sara vs Marco»', () => {
    expect(nomiBrevi(atleta('a', 'Sara'), atleta('b', 'Marco'))).toEqual(['Sara', 'Marco'])
    expect(nomiBrevi(atleta('a', 'Sara', 'Villa'), atleta('b', 'Sara', 'Bianchi'))).toEqual(['Sara Villa', 'Sara Bianchi'])
  })

  it('i nomi, e col cognome solo se il nome è lo stesso', () => {
    expect(nomiConfronto(atleta('a', 'Sara'), atleta('b', 'Marco'))).toBe('Sara e Marco')
    expect(nomiConfronto(atleta('a', 'Sara', 'Villa'), atleta('b', 'Sara', 'Bianchi'))).toBe('Sara Villa e Sara Bianchi')
  })
})
