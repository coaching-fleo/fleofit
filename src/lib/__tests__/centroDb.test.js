import { describe, it, expect, vi, beforeEach } from 'vitest'

// Accesso ai dati del Centro (05/12/2026): la migrazione assente non è un
// errore, le RPC ricevono i parametri giusti, gli errori veri risalgono.
// Spec: docs/superpowers/specs/2026-12-05-centro-design.md.

const ctrl = await vi.hoisted(async () => ({ tabelle: {}, guasti: [], codice: undefined }))
const finti = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const crea = (codiceErrore) => fintoSupabase(() => ctrl.tabelle, { erroreSu: () => ctrl.guasti, codiceErrore })
  // `colonna`: la prima lettura (le tabelle di ctrl.guasti) dice «colonna assente», la seconda riesce.
  const colonna = fintoSupabase(() => ctrl.tabelle, { erroreSu: () => { const g = ctrl.guasti; ctrl.guasti = []; return g }, codiceErrore: '42703' })
  return { generico: crea(undefined), assente: crea('PGRST205'), vietato: crea('42501'), colonna }
})
const attivo = () => finti[ctrl.codice || 'generico']
vi.mock('../../supabaseClient', () => ({ supabase: {
  from: (t) => attivo().supabase.from(t),
  rpc: (...a) => attivo().supabase.rpc(...a),
  auth: { getUser: () => attivo().supabase.auth.getUser() },
  functions: { invoke: (...a) => attivo().supabase.functions.invoke(...a) },
} }))

const db = await import('../centroDb')

beforeEach(() => {
  // La memoria «colonna assente» dura la sessione: ogni prova riparte da zero.
  db.azzeraRipieghi()
  ctrl.tabelle = {}
  ctrl.guasti = []
  ctrl.codice = undefined
  for (const f of Object.values(finti)) {
    f.chiamate.length = 0
    f.supabase.rpc.mockClear()
  }
})

describe('centroDb', () => {
  it('migrazione assente: i miei centri non ci sono, senza errore', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_membri']
    await expect(db.leggiMieiCentri()).resolves.toEqual({ disponibile: false, centri: [] })
  })

  it('un errore che non è «tabella assente» risale', async () => {
    ctrl.codice = 'vietato'
    ctrl.guasti = ['centro_membri']
    await expect(db.leggiMieiCentri()).rejects.toMatchObject({ code: '42501' })
  })

  it('i miei centri: nome, ruolo e scadenza in una riga sola', async () => {
    ctrl.tabelle = { centro_membri: [
      { ruolo: 'atleta', scadenza: '2026-12-31', centri: { id: 'c1', nome: 'CrossFit Torino' } },
    ] }
    const r = await db.leggiMieiCentri()
    expect(r).toEqual({ disponibile: true, centri: [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'atleta', scadenza: '2026-12-31' }] })
    expect(finti.generico.chiamateA('centro_membri', 'eq')[0].args).toEqual(['utente_id', 'u1'])
  })

  it('prenota passa il risultato della RPC così com\'è', async () => {
    ctrl.tabelle = { 'rpc:prenota': 'piena' }
    await expect(db.prenota('l1')).resolves.toBe('piena')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('prenota', { p_lezione: 'l1' })
  })

  it('togliere il workout a più lezioni è una sola chiamata con null', async () => {
    ctrl.tabelle = { 'rpc:centro_assegna': 2 }
    await expect(db.assegna(['l1', 'l2'], null)).resolves.toBe(2)
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('centro_assegna', { p_lezioni: ['l1', 'l2'], p_workout: null })
  })

  it('gli atleti del centro arrivano nell\'ordine di «Scadenze»', async () => {
    ctrl.tabelle = { 'rpc:centro_atleti': [
      { utente_id: 'a', nome: 'Anna', cognome: 'Bianchi', scadenza: null, stato: 'attivo' },
      { utente_id: 'b', nome: 'Marco', cognome: 'Rossi', scadenza: '2026-11-20', stato: 'sospeso' },
    ] }
    const r = await db.leggiAtletiCentro('c1')
    expect(r.disponibile).toBe(true)
    expect(r.atleti.map(a => a.utente_id)).toEqual(['b', 'a'])
  })

  it('il codice dell\'invito si pulisce prima di riscattarlo', async () => {
    ctrl.tabelle = { 'rpc:riscatta_invito_centro': 'c1' }
    await expect(db.riscattaInvito(' abcd2345 ')).resolves.toBe('c1')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('riscatta_invito_centro', { p_codice: 'ABCD2345' })
  })

  it('un invito sconosciuto non dà informazioni', async () => {
    ctrl.tabelle = { 'rpc:info_invito_centro': [] }
    await expect(db.infoInvito('XXXXXXXX')).resolves.toBeNull()
  })

  it('le lezioni portano i posti occupati, anche quelli degli altri', async () => {
    ctrl.tabelle = {
      centro_lezioni: [
        { id: 'l1', data: '2026-12-06', ora: '09:00:00', posti: 12, annullata: false, workouts: { id: 'w1', title: 'Fran' } },
        { id: 'l2', data: '2026-12-06', ora: '10:00:00', posti: 12, annullata: false, workouts: null },
      ],
      centro_prenotazioni: [{ lezione_id: 'l2' }],
      'rpc:centro_occupati': [{ lezione_id: 'l1', prenotati: 5 }, { lezione_id: 'l2', prenotati: 12 }],
    }
    const r = await db.leggiLezioni('c1', '2026-12-06', '2026-12-12')
    expect(r.disponibile).toBe(true)
    expect(r.lezioni).toEqual([
      expect.objectContaining({ id: 'l1', prenotati: 5, prenotato: false, workout: { id: 'w1', title: 'Fran' } }),
      expect.objectContaining({ id: 'l2', prenotati: 12, prenotato: true, workout: null }),
    ])
  })

  // Il mese piccolo (11/12/2026): per i pallini bastano giorno, ora, annullata e
  // se c'è il workout. Niente prenotazioni né posti occupati.
  it('le lezioni del mese: solo i campi dei pallini, senza prenotazioni né posti', async () => {
    ctrl.tabelle = {
      centro_lezioni: [
        { id: 'l1', data: '2026-12-15', ora: '18:00:00', annullata: false, workout_id: 'w1' },
        { id: 'l2', data: '2026-12-16', ora: '07:00:00', annullata: true, workout_id: null },
      ],
    }
    const r = await db.leggiLezioniMese('c1', '2026-11-30', '2027-01-03')
    expect(r).toEqual({ disponibile: true, lezioni: [
      { id: 'l1', data: '2026-12-15', ora: '18:00:00', annullata: false, workout: { id: 'w1' } },
      { id: 'l2', data: '2026-12-16', ora: '07:00:00', annullata: true, workout: null },
    ] })
    expect(finti.generico.chiamateA('centro_lezioni', 'select')[0].args[0]).toBe('id, data, ora, annullata, workout_id')
    expect(finti.generico.chiamateA('centro_lezioni', 'gte')[0].args).toEqual(['data', '2026-11-30'])
    expect(finti.generico.chiamateA('centro_lezioni', 'lte')[0].args).toEqual(['data', '2027-01-03'])
    expect(finti.generico.chiamateA('centro_prenotazioni', 'select')).toEqual([])
    expect(finti.generico.supabase.rpc).not.toHaveBeenCalled()
  })

  it('le lezioni del mese con la migrazione assente: niente, senza errore', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_lezioni']
    await expect(db.leggiLezioniMese('c1', '2026-11-30', '2027-01-03')).resolves.toEqual({ disponibile: false, lezioni: [] })
  })

  it('migrazione assente: niente lezioni, senza errore', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_lezioni']
    await expect(db.leggiLezioni('c1', '2026-12-06', '2026-12-12')).resolves.toEqual({ disponibile: false, lezioni: [] })
  })

  it('una RPC che manca (PGRST202) su una scrittura risale: il chiamante deve saperlo', async () => {
    ctrl.tabelle = { 'rpc:prenota': { error: { code: 'PGRST202', message: 'manca' } } }
    await expect(db.prenota('l1')).rejects.toMatchObject({ code: 'PGRST202' })
  })
})

describe('centroDb — le letture e le scritture del coach (piano 2)', () => {
  it('leggiCentro: il centro, o non disponibile', async () => {
    ctrl.tabelle = { centri: [{ id: 'c1', nome: 'CrossFit Torino', titolare_id: 'u1' }] }
    await expect(db.leggiCentro('c1')).resolves.toEqual({ disponibile: true, centro: { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'u1' } })
    ctrl.codice = 'assente'; ctrl.guasti = ['centri']
    await expect(db.leggiCentro('c1')).resolves.toEqual({ disponibile: false, centro: null })
  })

  it('leggiCentriAdmin: tutti i centri per nome', async () => {
    ctrl.tabelle = { centri: [{ id: 'c1', nome: 'A', titolare_id: null }] }
    await expect(db.leggiCentriAdmin()).resolves.toEqual({ disponibile: true, centri: [{ id: 'c1', nome: 'A', titolare_id: null }] })
    ctrl.codice = 'assente'; ctrl.guasti = ['centri']
    await expect(db.leggiCentriAdmin()).resolves.toEqual({ disponibile: false, centri: [] })
  })

  it('aggiornaLezione: spostare l\'ora la segna come spostata', async () => {
    ctrl.tabelle = { centro_lezioni: [] }
    await db.aggiornaLezione('l1', { ora: '19:00' })
    const [u] = attivo().chiamateA('centro_lezioni', 'update')
    expect(u.args[0]).toEqual({ ora: '19:00', spostata: true })
    await db.aggiornaLezione('l1', { annullata: true })
    expect(attivo().chiamateA('centro_lezioni', 'update')[1].args[0]).toEqual({ annullata: true })
  })

  it('aggiornaLezione: l\'errore risale', async () => {
    ctrl.codice = 'vietato'; ctrl.guasti = ['centro_lezioni']
    await expect(db.aggiornaLezione('l1', { annullata: true })).rejects.toMatchObject({ code: '42501' })
  })

  it('workoutDaScegliere: i miei e quelli del centro, mai il segnaposto', async () => {
    ctrl.tabelle = { workouts: [
      { id: 'w1', title: 'Fran', sections: { category: 'Hyrox' }, centro_id: null },
      { id: 's', title: 'Allenamento al CrossFit Torino', sections: { category: 'Custom', segnapostoCentro: true }, centro_id: 'c1' },
    ] }
    const r = await db.workoutDaScegliere('c1', 'fra')
    expect(r.map(w => w.id)).toEqual(['w1'])
    const filtri = attivo().chiamateA('workouts').map(c => c.metodo)
    expect(filtri).toContain('or')
    expect(filtri).toContain('ilike')
    expect(filtri).toContain('limit')
  })
})

describe('centroDb — i coach del centro', () => {
  it('leggiCoachCentro: le righe della funzione', async () => {
    const righe = [{ utente_id: 'u1', ruolo: 'titolare', nome: 'Ale', cognome: 'P', email: 'a@b.it' }]
    ctrl.tabelle = { 'rpc:centro_coach': righe }
    await expect(db.leggiCoachCentro('c1')).resolves.toEqual({ disponibile: true, coach: righe })
    expect(attivo().supabase.rpc).toHaveBeenCalledWith('centro_coach', { p_centro: 'c1' })
  })
  it('leggiCoachCentro: funzione non ancora applicata = non disponibile', async () => {
    ctrl.tabelle = { 'rpc:centro_coach': { error: { code: 'PGRST202', message: 'x' } } }
    await expect(db.leggiCoachCentro('c1')).resolves.toEqual({ disponibile: false, coach: [] })
  })
})

describe('centroDb — inviti (piano 4)', () => {
  it('leggiInviti: quelli non usati del centro, i più recenti prima', async () => {
    const righe = [{ codice: 'ABCD2345', nome_atleta: 'Luca', scadenza: null, creato_il: '2026-12-05' }]
    ctrl.tabelle = { centro_inviti: righe }
    await expect(db.leggiInviti('c1')).resolves.toEqual({ disponibile: true, inviti: righe })
    const c = attivo().chiamateA('centro_inviti')
    expect(c.find(x => x.metodo === 'eq').args).toEqual(['centro_id', 'c1'])
    expect(c.find(x => x.metodo === 'is').args).toEqual(['usato_da', null])
    expect(c.find(x => x.metodo === 'order').args).toEqual(['creato_il', { ascending: false }])
  })
  it('leggiInviti: tabella assente = non disponibile', async () => {
    ctrl.codice = 'assente'; ctrl.guasti = ['centro_inviti']
    await expect(db.leggiInviti('c1')).resolves.toEqual({ disponibile: false, inviti: [] })
  })
  it('eliminaInvito che non trova la riga (già usato, o la policy dice no): errore, non un finto successo', async () => {
    ctrl.tabelle = { centro_inviti: [] }
    await expect(db.eliminaInvito('ABCD2345')).rejects.toThrow()
  })
  it('eliminaInvito: cancella per codice, l\'errore risale', async () => {
    ctrl.tabelle = { centro_inviti: [{ codice: 'ABCD2345' }] }
    await db.eliminaInvito('ABCD2345')
    const c = attivo().chiamateA('centro_inviti')
    expect(c.map(x => x.metodo)).toContain('delete')
    expect(c.find(x => x.metodo === 'eq').args).toEqual(['codice', 'ABCD2345'])
    ctrl.codice = 'vietato'; ctrl.guasti = ['centro_inviti']
    await expect(db.eliminaInvito('ABCD2345')).rejects.toMatchObject({ code: '42501' })
  })
})

describe('centroDb: orario guidato', () => {
  it('leggiClassi senza la colonna singola: rilegge e riempie false', async () => {
    ctrl.codice = 'colonna'
    ctrl.guasti = ['centro_classi']
    ctrl.tabelle = { centro_classi: [{ id: 'k1', nome: 'WOD' }] }
    const r = await db.leggiClassi('c1')
    expect(r.classi).toEqual([{ id: 'k1', nome: 'WOD', singola: false }])
    expect(finti.colonna.chiamateA('centro_classi', 'select')).toHaveLength(2)
  })

  // Con il database vecchio la lettura nuova fallisce SEMPRE: rifarla ogni volta
  // raddoppiava ogni lettura di classi e lezioni (un 400 a ogni giro, anche la
  // card del centro nella Home dell'atleta). Si ricorda per la sessione.
  it('colonna assente una volta: le letture dopo vanno dritte alla select vecchia', async () => {
    ctrl.codice = 'colonna'
    ctrl.tabelle = { centro_classi: [{ id: 'k1', nome: 'WOD' }], centro_lezioni: [{ id: 'l1', data: '2026-12-10', ora: '18:00' }] }
    // Il finto database dice «colonna assente» una volta sola: una per tabella.
    ctrl.guasti = ['centro_classi']
    await db.leggiClassi('c1')
    ctrl.guasti = ['centro_lezioni']
    await db.leggiLezioni('c1', '2026-12-07', '2026-12-13')
    finti.colonna.chiamate.length = 0
    const r = await db.leggiClassi('c1')
    expect(r.classi).toEqual([{ id: 'k1', nome: 'WOD', singola: false }])
    const classi = finti.colonna.chiamateA('centro_classi', 'select')
    expect(classi).toHaveLength(1)
    expect(classi[0].args[0]).not.toContain('singola')
    const l = await db.leggiLezioni('c1', '2026-12-07', '2026-12-13')
    expect(l.lezioni[0]).toMatchObject({ id: 'l1', chiusura_id: null })
    const lezioni = finti.colonna.chiamateA('centro_lezioni', 'select')
    expect(lezioni).toHaveLength(1)
    expect(lezioni[0].args[0]).not.toContain('chiusura_id')
    // Azzerata la memoria (i test, o una sessione nuova), si riprova la nuova.
    db.azzeraRipieghi()
    finti.colonna.chiamate.length = 0
    await db.leggiClassi('c1')
    expect(finti.colonna.chiamateA('centro_classi', 'select')[0].args[0]).toContain('singola')
  })

  it('le classi senza colonna nuova non spengono la lettura nuova delle lezioni', async () => {
    ctrl.codice = 'colonna'
    ctrl.guasti = ['centro_classi']
    ctrl.tabelle = { centro_classi: [{ id: 'k1', nome: 'WOD' }], centro_lezioni: [] }
    await db.leggiClassi('c1')
    await db.leggiLezioni('c1', '2026-12-07', '2026-12-13')
    expect(finti.colonna.chiamateA('centro_lezioni', 'select')[0].args[0]).toContain('chiusura_id')
  })

  it('leggiLezioni senza chiusura_id: rilegge e riempie null', async () => {
    ctrl.codice = 'colonna'
    ctrl.guasti = ['centro_lezioni']
    ctrl.tabelle = { centro_lezioni: [{ id: 'l1', data: '2026-12-10', ora: '18:00' }] }
    const r = await db.leggiLezioni('c1', '2026-12-07', '2026-12-13')
    expect(r.lezioni[0]).toMatchObject({ id: 'l1', chiusura_id: null })
  })

  it('leggiAvvioGuidato: colonna assente = non disponibile; presente = fatto', async () => {
    ctrl.codice = 'colonna'
    ctrl.guasti = ['centri']
    await expect(db.leggiAvvioGuidato('c1')).resolves.toEqual({ disponibile: false, fatto: false })
    ctrl.codice = undefined
    ctrl.tabelle = { centri: [{ avvio_guidato_fatto: true }] }
    await expect(db.leggiAvvioGuidato('c1')).resolves.toEqual({ disponibile: true, fatto: true })
  })

  it('chiudiGiorno: una riga per classe, o una sola per tutto il box; torna le lezioni annullate', async () => {
    ctrl.tabelle = { centro_chiusure: [{ id: 'x1' }, { id: 'x2' }], centro_lezioni: [{ id: 'l1' }, { id: 'l2' }] }
    const ids = await db.chiudiGiorno({ centroId: 'c1', data: '2026-12-24', classeIds: ['k1', 'k2'] })
    expect(ids).toEqual(['l1', 'l2'])
    const righe = finti.generico.chiamateA('centro_chiusure', 'insert')[0].args[0]
    expect(righe.map(r => r.classe_id)).toEqual(['k1', 'k2'])
    expect(righe[0]).not.toHaveProperty('creato_da')
    await db.chiudiGiorno({ centroId: 'c1', data: '2026-12-24', classeIds: null })
    const tutto = finti.generico.chiamateA('centro_chiusure', 'insert')[1].args[0]
    expect(tutto).toEqual([{ centro_id: 'c1', data: '2026-12-24', classe_id: null, nota: null }])
  })

  it('chiudiGiorno: un elenco di classi vuoto lancia e non scrive (mai tutto il box)', async () => {
    ctrl.tabelle = { centro_chiusure: [{ id: 'x1' }] }
    await expect(db.chiudiGiorno({ centroId: 'c1', data: '2026-12-24', classeIds: [] })).rejects.toThrow()
    expect(finti.generico.chiamateA('centro_chiusure', 'insert')).toHaveLength(0)
  })

  it('riapriGiorno lancia se non toglie nessuna riga', async () => {
    ctrl.tabelle = { centro_chiusure: [] }
    await expect(db.riapriGiorno(['x'])).rejects.toThrow()
    ctrl.tabelle = { centro_chiusure: [{ id: 'x' }] }
    await expect(db.riapriGiorno(['x'])).resolves.toBeUndefined()
  })

  it('creaLezioneSingola e segnaAvvioFatto chiamano le RPC giuste', async () => {
    ctrl.tabelle = { 'rpc:centro_lezione_singola': 'l9' }
    await expect(db.creaLezioneSingola({ centroId: 'c1', data: '2026-12-20', ora: '10:00', nome: 'Open', durata_min: 60, posti: 10 })).resolves.toBe('l9')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('centro_lezione_singola', { p_centro: 'c1', p_data: '2026-12-20', p_ora: '10:00', p_nome: 'Open', p_durata: 60, p_posti: 10 })
    await db.segnaAvvioFatto('c1')
    expect(finti.generico.supabase.rpc).toHaveBeenCalledWith('centro_avvio_fatto', { p_centro: 'c1' })
  })

  it('avvisaAnnullate non lancia mai, nemmeno se invoke rifiuta', async () => {
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    finti.generico.supabase.functions.invoke.mockRejectedValueOnce(new Error('giù'))
    await expect(db.avvisaAnnullate('c1', ['l1'])).resolves.toBeUndefined()
    await db.avvisaAnnullate('c1', ['l1'])
    expect(finti.generico.supabase.functions.invoke).toHaveBeenLastCalledWith('send-reminders', { body: { mode: 'lezioni_annullate', centro_id: 'c1', lezione_ids: ['l1'] } })
    avviso.mockRestore()
  })
})
