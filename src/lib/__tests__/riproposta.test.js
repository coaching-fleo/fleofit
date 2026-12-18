import { describe, it, expect, beforeEach } from 'vitest'
import {
  meseDaScheletro, chiaveVoce, primoLunediPossibile, lunediValido, nuovaBozza, bozzaScaduta,
  DEPOSITO_RIPROPOSTA, avvisiOccupati, avvisiVisibili, MAX_AVVISI, contoAssegna, segno, aggiungiVoce, togliVoce, spostaVoce, voceFatta, avvisiOccupatiDettagli,
  intervalloSettimana, titoloVoce,
} from '../riproposta'
import { giorniVuoti, MAX_SEDUTE_GIORNO } from '../scheletri'

const seduta = (nome) => ({ nome, sections: { category: 'Hyrox', blocks: [{ type: 'WarmUp', params: {}, exercises: [] }] }, coachNotes: '' })
const sette = () => { const g = giorniVuoti(); g.forEach((x, i) => x.sedute.push(seduta(`S${i}`))); return g }
const scheletro = (giorni = sette()) => ({ id: 'sk1', nome: 'Base', giorni })

describe('meseDaScheletro', () => {
  it('4 settimane x 7 sedute = 28 voci con le date dal lunedì', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-21', 4)
    expect(v).toHaveLength(28)
    expect(v[0]).toMatchObject({ data: '2026-12-21', settimana: 0, giorno: 0, seduta: 0, nome: 'S0' })
    expect(v[6].data).toBe('2026-12-27')
    expect(v[7].data).toBe('2026-12-28')
  })
  it('due sedute nello stesso giorno hanno seduta 0 e 1 nella stessa data', () => {
    const g = sette(); g[2].sedute.push(seduta('Bis'))
    const v = meseDaScheletro(scheletro(g), '2026-12-21', 1).filter(x => x.giorno === 2)
    expect(v.map(x => x.seduta)).toEqual([0, 1])
    expect(v[0].data).toBe(v[1].data)
  })
  it('fine anno', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-28', 2)
    expect(v.at(-1).data).toBe('2027-01-10')
  })
  it('cambio d\'ora', () => {
    const v = meseDaScheletro(scheletro(), '2027-03-22', 2)
    expect(v.at(-1).data).toBe('2027-04-04')
    expect(v.map(x => x.data)).toContain('2027-03-29')
  })
  it('id diversi fra settimane', () => {
    const v = meseDaScheletro(scheletro(), '2026-12-21', 2)
    expect(v[0].sections.blocks[0].id).not.toBe(v[7].sections.blocks[0].id)
  })
  it('id sempre nuovi, anche se lo scheletro ne porta di suoi', () => {
    const g = giorniVuoti()
    g[0].sedute.push({ nome: 'Con id', sections: { category: 'Hyrox', blocks: [{ id: 42, type: 'WarmUp', params: {}, exercises: [] }] }, coachNotes: '' })
    const v = meseDaScheletro(scheletro(g), '2026-12-21', 1)
    expect(v[0].sections.blocks[0].id).not.toBe(42)
  })
  it('chiaveVoce', () => {
    expect(chiaveVoce({ data: '2026-12-21', seduta: 1 })).toBe('2026-12-21|1')
  })
})

describe('lunedì', () => {
  const oggi = new Date(2026, 11, 16) // mercoledì
  it('primo lunedì possibile = lunedì della settimana in corso', () => {
    expect(primoLunediPossibile(oggi)).toBe('2026-12-14')
  })
  it('rifiuta la settimana scorsa, la 13ª e i non lunedì', () => {
    expect(lunediValido('2026-12-07', oggi)).toBe(false)
    expect(lunediValido('2026-12-14', oggi)).toBe(true)
    expect(lunediValido('2027-03-01', oggi)).toBe(true) // 12ª
    expect(lunediValido('2027-03-08', oggi)).toBe(false) // 13ª
    expect(lunediValido('2026-12-15', oggi)).toBe(false)
  })
})

describe('bozza', () => {
  const perChi = { tipo: 'gruppo', id: 'g1', nome: 'Team' }
  it('nuovaBozza e bozzaScaduta', () => {
    const b = nuovaBozza({ scheletro: scheletro(), perChi, lunedi: '2026-12-21', settimane: 2, oggi: new Date(2026, 11, 16) })
    expect(b).toMatchObject({ scheletroId: 'sk1', nomeScheletro: 'Base', perChi, lunedi: '2026-12-21', settimane: 2, fatte: [] })
    expect(b.voci).toHaveLength(14)
    expect(typeof b.creata).toBe('string')
    expect(bozzaScaduta(b, new Date(2026, 11, 27))).toBe(false)
    expect(bozzaScaduta(b, new Date(2026, 11, 28))).toBe(true)
  })
  it('creata è sempre il momento vero, non l\'«oggi» passato', () => {
    const b = nuovaBozza({ scheletro: scheletro(), perChi, lunedi: '2026-12-21', settimane: 1, oggi: new Date(2020, 5, 15, 12) })
    expect(b.creata.startsWith('2020')).toBe(false)
  })
  it('una bozza con il lunedì rovinato o assente è scaduta, senza errori', () => {
    expect(bozzaScaduta({ lunedi: 'boh' }, new Date(2026, 11, 16))).toBe(true)
    expect(bozzaScaduta({}, new Date(2026, 11, 16))).toBe(true)
    expect(bozzaScaduta(null, new Date(2026, 11, 16))).toBe(true)
  })
  beforeEach(() => globalThis.localStorage.clear())
  it('deposito', () => {
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toBeNull()
    DEPOSITO_RIPROPOSTA.salva('sk1', { a: 1 })
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toEqual({ a: 1 })
    expect(globalThis.localStorage.getItem('pushfit_bozza_scheletro_sk1')).toBeTruthy()
    DEPOSITO_RIPROPOSTA.cancella('sk1')
    expect(DEPOSITO_RIPROPOSTA.leggi('sk1')).toBeNull()
  })
})

describe('testi', () => {
  it('avvisiOccupati', () => {
    const voci = [{ data: '2026-12-21' }, { data: '2026-12-21' }, { data: '2026-12-22' }]
    const nomi = new Map([['a', 'Marco'], ['b', 'Sara']])
    const ass = [{ athlete_id: 'a', completed_date: '2026-12-21' }, { athlete_id: 'b', completed_date: '2026-12-30' }]
    expect(avvisiOccupati(voci, ass, nomi)).toEqual(['Lun 21 dic: Marco ha già un workout, si aggiunge.'])
  })
  // Con un gruppo di dieci, una riga per persona per giorno erano decine di
  // righe: una riga per giorno, con i nomi raccolti.
  describe('avvisiOccupati: una riga per giorno', () => {
    const tanti = ['Andrea Conti', 'Alessio Galli', 'Bea Neri', 'Carlo Pini', 'Dario Rota', 'Elisa Sala', 'Franco Tosi', 'Gina Ugo']
    const nomi = new Map(tanti.map((n, i) => [`p${i}`, n]))
    const occupati = (data, quanti) => tanti.slice(0, quanti).map((_, i) => ({ athlete_id: `p${i}`, completed_date: data }))

    it('due persone: «A e B hanno»', () => {
      expect(avvisiOccupati([{ data: '2026-12-21' }], occupati('2026-12-21', 2), nomi))
        .toEqual(['Lun 21 dic: Andrea Conti e Alessio Galli hanno già un workout, si aggiunge.'])
    })
    it('tre persone: tutti e tre per nome', () => {
      expect(avvisiOccupati([{ data: '2026-12-21' }], occupati('2026-12-21', 3), nomi))
        .toEqual(['Lun 21 dic: Andrea Conti, Alessio Galli e Bea Neri hanno già un workout, si aggiunge.'])
    })
    it('otto persone: due nomi e «altri 6»', () => {
      expect(avvisiOccupati([{ data: '2026-12-21' }], occupati('2026-12-21', 8), nomi))
        .toEqual(['Lun 21 dic: Andrea Conti, Alessio Galli e altri 6 hanno già un workout, si aggiunge.'])
    })
    it('i nomi nell\'ordine di chi riceve, una persona contata una volta anche con due workout', () => {
      const ass = [
        { athlete_id: 'p1', completed_date: '2026-12-21' },
        { athlete_id: 'p0', completed_date: '2026-12-21' },
        { athlete_id: 'p0', completed_date: '2026-12-21' },
        { athlete_id: 'x', completed_date: '2026-12-21' }, // non riceve: non conta
      ]
      expect(avvisiOccupati([{ data: '2026-12-21' }], ass, nomi))
        .toEqual(['Lun 21 dic: Andrea Conti e Alessio Galli hanno già un workout, si aggiunge.'])
    })
    it('un giorno per riga, in ordine di data', () => {
      const ass = [...occupati('2026-12-23', 1), ...occupati('2026-12-21', 2)]
      expect(avvisiOccupati([{ data: '2026-12-23' }, { data: '2026-12-21' }], ass, nomi)).toEqual([
        'Lun 21 dic: Andrea Conti e Alessio Galli hanno già un workout, si aggiunge.',
        'Mer 23 dic: Andrea Conti ha già un workout, si aggiunge.',
      ])
    })
  })
  it('avvisiVisibili: al massimo MAX_AVVISI righe, tutte quando si chiede', () => {
    const righe = Array.from({ length: 8 }, (_, i) => `r${i}`)
    expect(MAX_AVVISI).toBe(5)
    expect(avvisiVisibili(righe, false)).toEqual({ righe: righe.slice(0, 5), nascoste: 3 })
    expect(avvisiVisibili(righe, true)).toEqual({ righe, nascoste: 0 })
    expect(avvisiVisibili(righe.slice(0, 5), false)).toEqual({ righe: righe.slice(0, 5), nascoste: 0 })
    expect(avvisiVisibili([], false)).toEqual({ righe: [], nascoste: 0 })
  })
  it('contoAssegna: il conto è voci × persone', () => {
    const v = Array.from({ length: 6 }, () => ({}))
    expect(contoAssegna(v, Array.from({ length: 4 }, () => ({ nome: 'x' })))).toBe('24 workout a 4 persone')
    expect(contoAssegna(v, [{ nome: 'Marco' }])).toBe('6 workout a Marco')
    expect(contoAssegna(v, [])).toBe('Nessuno a cui assegnare')
  })
  it('segno', () => {
    expect(segno({ invio: 'i', data: 'd', seduta: 1, gruppo: 'g' })).toEqual({ invio: 'i', giorno: 'd', seduta: 1, gruppo: 'g' })
  })
})

describe('aggiungiVoce e togliVoce', () => {
  const base = () => nuovaBozza({ scheletro: scheletro(), perChi: { tipo: 'persona', id: 'p', nome: 'Pia' }, lunedi: '2026-12-21', settimane: 2 })

  it('aggiunge IN CODA, con settimana, giorno e una seduta nuova di quel giorno', () => {
    const b = base()
    const prima = b.voci.map(v => v.data)
    const nuova = aggiungiVoce(b, '2026-12-29', 'Running')
    expect(nuova.voci.slice(0, b.voci.length).map(v => v.data)).toEqual(prima)
    const v = nuova.voci.at(-1)
    expect(v).toMatchObject({ data: '2026-12-29', settimana: 1, giorno: 1, seduta: 1, nome: '' })
    expect(v.sections.category).toBe('Running')
    expect(nuova.creata).toBe(b.creata)
  })

  it('una seduta già pronta (da un allenamento tipo) entra com\'è', () => {
    const nuova = aggiungiVoce(base(), '2026-12-22', 'Gym', { nome: 'Forza', sections: { category: 'Gym', gym: [{ fase: 'principale' }] }, coachNotes: 'x' })
    expect(nuova.voci.at(-1)).toMatchObject({ nome: 'Forza', coachNotes: 'x', giorno: 1, settimana: 0 })
  })

  it('al massimo tre sedute in un giorno: oltre, la bozza resta com\'è', () => {
    let b = base()
    b = aggiungiVoce(b, '2026-12-21', 'Hyrox')
    b = aggiungiVoce(b, '2026-12-21', 'Hyrox')
    expect(b.voci.filter(v => v.data === '2026-12-21')).toHaveLength(MAX_SEDUTE_GIORNO)
    expect(aggiungiVoce(b, '2026-12-21', 'Hyrox')).toBe(b)
  })

  it('una data fuori dal mese non si aggiunge', () => {
    const b = base()
    expect(aggiungiVoce(b, '2026-12-20', 'Hyrox')).toBe(b)
    expect(aggiungiVoce(b, '2027-01-04', 'Hyrox')).toBe(b)
  })

  it('togliVoce toglie per chiave, cambia creata e non rinumera le altre', () => {
    let b = aggiungiVoce(base(), '2026-12-21', 'Hyrox') // seduta 1 del 21
    b = { ...b, creata: 'vecchia' }
    const via = togliVoce(b, '2026-12-21|0')
    expect(via.voci).toHaveLength(b.voci.length - 1)
    expect(via.voci.some(v => v.data === '2026-12-21' && v.seduta === 0)).toBe(false)
    expect(via.voci.find(v => v.data === '2026-12-21')).toMatchObject({ seduta: 1 })
    expect(via.creata).not.toBe('vecchia')
    // e una seduta aggiunta dopo non riusa una chiave che c'è già
    const ancora = aggiungiVoce(via, '2026-12-21', 'Gym')
    expect(ancora.voci.filter(v => v.data === '2026-12-21').map(v => v.seduta)).toEqual([1, 2])
  })

  it('togliVoce su una chiave che non c\'è: la bozza resta com\'è', () => {
    const b = base()
    expect(togliVoce(b, '2030-01-01|0')).toBe(b)
  })
})

describe('avvisiOccupatiDettagli con tutti i giorni (18/12/2026)', () => {
  it('conta anche i giorni senza sedute, senza «si aggiunge»', () => {
    const nomi = new Map([['a1', 'Marco']])
    const ass = [{ athlete_id: 'a1', completed_date: '2026-12-21' }, { athlete_id: 'a1', completed_date: '2026-12-23' }]
    const r = avvisiOccupatiDettagli([{ data: '2026-12-21' }], ass, nomi, { giorni: ['2026-12-21', '2026-12-22', '2026-12-23'] })
    expect(r.map(a => a.testo)).toEqual(['Lun 21 dic: Marco ha già un workout, si aggiunge.', 'Mer 23 dic: Marco ha già un workout.'])
    expect(r[1].righe).toHaveLength(1)
  })
})

describe('spostaVoce (18/12/2026)', () => {
  const base = () => nuovaBozza({ scheletro: scheletro(), perChi: { tipo: 'persona', id: 'p', nome: 'Pia' }, lunedi: '2026-12-21', settimane: 2 })

  it('sposta al giorno nuovo, in coda alle sue sedute, con settimana e giorno giusti; cambia creata', () => {
    let b = { ...aggiungiVoce(base(), '2026-12-29', 'Gym'), creata: 'vecchia' }
    const chiave = '2026-12-21|0'
    const nome = b.voci.find(v => `${v.data}|${v.seduta}` === chiave).nome
    const n = b.voci.length
    const dopo = spostaVoce(b, chiave, '2026-12-29')
    expect(dopo.voci).toHaveLength(n)
    const spostata = dopo.voci.find(v => v.nome === nome && v.data === '2026-12-29')
    expect(spostata).toMatchObject({ settimana: 1, giorno: 1 })
    expect(spostata.seduta).toBeGreaterThan(0)
    expect(dopo.voci.some(v => v.data === '2026-12-21' && v.seduta === 0)).toBe(false)
    expect(dopo.creata).not.toBe('vecchia')
  })

  it('non si sposta: stesso giorno, fuori dal mese, giorno pieno, chiave che non c\'è', () => {
    let b = base()
    expect(spostaVoce(b, '2026-12-21|0', '2026-12-21')).toBe(b)
    expect(spostaVoce(b, '2026-12-21|0', '2027-01-04')).toBe(b)
    expect(spostaVoce(b, '2030-01-01|0', '2026-12-22')).toBe(b)
    b = aggiungiVoce(aggiungiVoce(aggiungiVoce(b, '2026-12-23', 'Gym'), '2026-12-23', 'Gym'), '2026-12-23', 'Gym')
    expect(spostaVoce(b, '2026-12-21|0', '2026-12-23')).toBe(b)
  })

  it('una voce già assegnata a qualcuno non si sposta', () => {
    const b = { ...base(), fatte: ['p|2026-12-21|0'] }
    const v = b.voci.find(x => x.data === '2026-12-21' && x.seduta === 0)
    expect(voceFatta(b, v)).toBe(true)
    expect(spostaVoce(b, '2026-12-21|0', '2026-12-22')).toBe(b)
  })
})

describe('etichette del mese', () => {
  it('intervalloSettimana, anche a cavallo dell\'anno; vuoto se la data è rovinata', () => {
    expect(intervalloSettimana('2026-12-21')).toBe('21 – 27 dic')
    expect(intervalloSettimana('2026-12-28')).toBe('28 dic – 3 gen')
    expect(intervalloSettimana('boh')).toBe('')
  })
  it('titoloVoce: il nome, o la categoria', () => {
    expect(titoloVoce({ nome: ' Lungo ', sections: { category: 'Running' } })).toBe('Lungo')
    expect(titoloVoce({ nome: '', sections: { category: 'Running' } })).toBe('Corsa')
  })
})
