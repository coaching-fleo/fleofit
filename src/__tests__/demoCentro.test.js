import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../supabaseDemo'
import { oggiRoma } from '../lib/centro'
import { rpcCentro, righeLezioniDemo, generaLezioniDemo } from '../demoCentro'
import { semi } from '../demoSemi'
import { tipoAtleta } from '../lib/centro'

// Il Centro nell'ambiente di prova (piano 2, Task 9). La demo non ha trigger
// né funzioni SQL: demoCentro.js fa quello che fa il database
// (centro_2026-12-05.sql) sui semi, così `npm run demo` mostra il centro vero.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const dopo = (n) => new Date(Date.parse(`${oggiRoma()}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

describe('demo: il centro', () => {
  // Dal 14/12/2026 l'interruttore della demo è spento come in produzione (decisione del
  // committente): i dati del centro restano, per quando si riaccende.
  it('l\'utente della demo è titolare di «CrossFit Demo», con l\'interruttore spento', async () => {
    const db = clientDemo()
    const { data: miei } = await db.from('centro_membri').select('ruolo, scadenza, centri(id, nome)').eq('utente_id', '0118e43f-8791-4fd6-8032-bee028334c99')
    expect(miei).toEqual([expect.objectContaining({ ruolo: 'titolare', centri: expect.objectContaining({ nome: 'CrossFit Demo' }) })])
    const { data: f } = await db.from('funzioni_app').select('nome, stato').eq('nome', 'centro')
    expect(f[0].stato).toBe('spenta')
  })

  it('le lezioni dei prossimi 28 giorni, col workout e la sua categoria', async () => {
    const db = clientDemo()
    const { data: lez } = await db.from('centro_lezioni')
      .select('id, data, ora, workouts(id, title, categoria:sections->>category)')
      .gte('data', oggiRoma()).lte('data', dopo(28))
    expect(lez.length).toBeGreaterThan(20)
    const conWorkout = lez.find(l => l.workouts)
    expect(conWorkout.workouts.categoria).toBe('Hyrox')
  })

  it('centro_occupati conta le prenotazioni per lezione', async () => {
    const db = clientDemo()
    const { data: pren } = await db.from('centro_prenotazioni').select('lezione_id')
    expect(pren.length).toBeGreaterThan(0)
    const { data: occ } = await db.rpc('centro_occupati', { p_centro: 'centro-demo', p_dal: oggiRoma(), p_al: dopo(28) })
    const l = pren[0].lezione_id
    expect(occ.find(r => r.lezione_id === l).prenotati).toBe(pren.filter(p => p.lezione_id === l).length)
  })

  it('centro_prenotati e centro_atleti danno i nomi', async () => {
    const db = clientDemo()
    const { data: pren } = await db.from('centro_prenotazioni').select('lezione_id')
    const { data: nomi } = await db.rpc('centro_prenotati', { p_lezione: pren[0].lezione_id })
    expect(nomi[0]).toEqual(expect.objectContaining({ atleta_id: expect.any(String), nome: expect.any(String) }))
    const { data: atl } = await db.rpc('centro_atleti', { p_centro: 'centro-demo' })
    expect(atl.map(a => a.stato).sort()).toEqual(['attivo', 'attivo', 'attivo', 'attivo', 'attivo', 'attivo', 'scaduto', 'sospeso'])
  })

  it('centro_coach: titolare e coach, il titolare prima', async () => {
    const db = clientDemo()
    const { data } = await db.rpc('centro_coach', { p_centro: 'centro-demo' })
    expect(data.map(c => c.ruolo)).toEqual(['titolare', 'coach'])
  })

  it('centro_coach: l\'email la vede solo il titolare', () => {
    const d = { athletes: [], staff: [], centro_membri: [
      { centro_id: 'c', utente_id: 't', ruolo: 'titolare' },
      { centro_id: 'c', utente_id: 'k', ruolo: 'coach' },
    ] }
    const account = { 't@x.it': 't', 'k@x.it': 'k' }
    const per = (id) => rpcCentro(d, 'centro_coach', { p_centro: 'c' }, { utente: { id }, account })
    expect(per('t').map(r => r.email)).toEqual(['t@x.it', 'k@x.it'])
    expect(per('k').map(r => r.email)).toEqual([null, null])
  })

  it('centro_assegna: copia un workout non del centro; rifiuta il passato', async () => {
    const db = clientDemo()
    const { data: lez } = await db.from('centro_lezioni').select('id, data').gte('data', dopo(1)).limit(1)
    const { data: r } = await db.rpc('centro_assegna', { p_lezioni: [lez[0].id], p_workout: 'w-medio' })
    expect(r).toBe(1)
    const { data: [aggiornata] } = await db.from('centro_lezioni').select('workout_id').eq('id', lez[0].id)
    expect(aggiornata.workout_id).not.toBe('w-medio')
    const { data: [copia] } = await db.from('workouts').select('centro_id, title').eq('id', aggiornata.workout_id)
    expect(copia.centro_id).toBe('centro-demo')
    const { data: ieri } = await db.from('centro_lezioni').select('id').lt('data', oggiRoma()).limit(1)
    const { error } = await db.rpc('centro_assegna', { p_lezioni: [ieri[0].id], p_workout: 'w-medio' })
    expect(error.message).toBe('lezione passata')
  })

  it('una classe nuova genera le sue lezioni', async () => {
    const db = clientDemo()
    const { data: [k] } = await db.from('centro_classi')
      .insert({ centro_id: 'centro-demo', nome: 'Yoga', giorni: [1, 2, 3, 4, 5, 6, 7], ora: '12:00', durata_min: 60, posti: 10, attiva: true })
      .select()
    const { data: lez } = await db.from('centro_lezioni').select('id').eq('classe_id', k.id)
    expect(lez.length).toBe(29)
  })

  it('aggiungere e togliere un coach, creare un centro', async () => {
    const db = clientDemo()
    expect((await db.rpc('centro_aggiungi_coach', { p_centro: 'centro-demo', p_email: 'nessuno@prova.it' })).data).toBe(false)
    const { data: c } = await db.rpc('centro_crea', { p_nome: 'Studio Due', p_email_titolare: 'coach.demo@fleofit.it' })
    const { data: centri } = await db.from('centri').select('id, nome')
    expect(centri.map(x => x.nome)).toContain('Studio Due')
    expect(c).toBeTruthy()
    await db.rpc('centro_togli_membro', { p_centro: 'centro-demo', p_utente: 'coach-demo' })
    const { data } = await db.rpc('centro_coach', { p_centro: 'centro-demo' })
    expect(data.map(x => x.ruolo)).toEqual(['titolare'])
  })

  it('.or() sui workout: i miei o quelli del centro', async () => {
    const db = clientDemo()
    const { data } = await db.from('workouts').select('id, centro_id').or('creato_da.eq.nessuno,centro_id.eq.centro-demo')
    expect(data.length).toBeGreaterThan(0)
    expect(data.every(w => w.centro_id === 'centro-demo')).toBe(true)
  })
})

// L'atleta nella demo (piano 3, Task 9): Elisa solo centro, Sara centro +
// personal; `prenota` e `cancella_prenotazione` con gli esiti del SQL; le righe
// delle lezioni come i trigger (centro_prenotazioni_righe, centro_lezione_workout_cambiato).
describe('demo: l\'atleta del centro', () => {
  const tipoDi = (d, id) => tipoAtleta({
    haCoach: d.coach_atleti.some(r => r.athlete_id === id),
    centri: d.centro_membri.filter(m => m.utente_id === id && m.ruolo === 'atleta').length,
  })

  it('Elisa è solo centro, Sara centro + personal, Marco resta col suo coach', () => {
    const d = semi()
    expect(d.athletes.find(a => a.id === 'at-elisa')).toEqual(expect.objectContaining({ name: 'Elisa', surname: 'Conti' }))
    expect(tipoDi(d, 'at-elisa')).toBe('solo-centro')
    expect(tipoDi(d, 'at-sara')).toBe('entrambi')
    expect(tipoDi(d, 'at-marco')).toBe('entrambi')
    expect(d.athlete_workouts.filter(r => r.athlete_id === 'at-elisa' && !r.lezione_id)).toEqual([])
  })

  it('Elisa è prenotata a un WOD col workout: ha la riga della lezione', () => {
    const d = semi()
    const futura = d.athlete_workouts.find(r => r.athlete_id === 'at-elisa' && r.lezione_id && r.completed_date >= oggiRoma())
    expect(futura).toEqual(expect.objectContaining({ workout_id: 'w-seg-centro', workout_lezione: 'w-centro-wod', status: 'pending' }))
    const fatta = d.athlete_workouts.find(r => r.athlete_id === 'at-elisa' && r.lezione_id && r.completed_date < oggiRoma())
    expect(fatta.status).toBe('completed')
  })

  // Un centro piccolo, per gli esiti.
  const piccolo = (extra = {}) => ({
    athletes: [], workouts: [], athlete_workouts: [], staff: [],
    centri: [{ id: 'c', nome: 'Box', segnaposto_id: 'seg' }],
    centro_membri: [
      { centro_id: 'c', utente_id: 'a', ruolo: 'atleta', scadenza: null },
      { centro_id: 'c', utente_id: 'b', ruolo: 'atleta', scadenza: null },
      { centro_id: 'c', utente_id: 's', ruolo: 'atleta', scadenza: dopo(-10) },
    ],
    centro_lezioni: [{ id: 'l', centro_id: 'c', classe_id: 'k', data: dopo(2), ora: '18:30:00', posti: 1, workout_id: 'w', annullata: false }],
    centro_prenotazioni: [],
    ...extra,
  })
  const come = (d, id, nome, l = 'l') => rpcCentro(d, nome, { p_lezione: l }, { utente: { id }, account: {} })

  it('prenota l\'ultimo posto: «ok», poi «piena» per un altro', () => {
    const d = piccolo()
    expect(come(d, 'a', 'prenota')).toBe('ok')
    expect(come(d, 'a', 'prenota')).toBe('ok')
    expect(come(d, 'b', 'prenota')).toBe('piena')
    expect(d.centro_prenotazioni).toHaveLength(1)
  })

  it('un sospeso: «non_attivo»; una lezione cominciata: «chiusa»', () => {
    expect(come(piccolo(), 's', 'prenota')).toBe('non_attivo')
    const d = piccolo()
    d.centro_lezioni[0].data = dopo(-1)
    expect(come(d, 'a', 'prenota')).toBe('chiusa')
    expect(come(d, 'a', 'cancella_prenotazione')).toBe('chiusa')
  })

  it('prenotare crea la riga, cancellare la toglie', () => {
    const d = piccolo()
    come(d, 'a', 'prenota')
    expect(d.athlete_workouts).toEqual([expect.objectContaining({
      athlete_id: 'a', lezione_id: 'l', workout_id: 'seg', workout_lezione: 'w', status: 'pending', completed_date: dopo(2),
    })])
    expect(come(d, 'a', 'cancella_prenotazione')).toBe('ok')
    expect(d.centro_prenotazioni).toEqual([])
    expect(d.athlete_workouts).toEqual([])
  })

  it('una lezione senza workout non dà righe; il workout tolto porta via solo le righe non fatte', () => {
    const d = piccolo()
    d.centro_lezioni[0].workout_id = null
    come(d, 'a', 'prenota')
    expect(d.athlete_workouts).toEqual([])
    d.centro_lezioni[0].workout_id = 'w'
    righeLezioniDemo(d)
    expect(d.athlete_workouts).toHaveLength(1)
    d.athlete_workouts[0].status = 'completed'
    d.centro_lezioni[0].workout_id = null
    righeLezioniDemo(d)
    expect(d.athlete_workouts).toHaveLength(1)
  })
})

describe('demo: mio-coach', () => {
  // Come la funzione vera: il coach della riga in coach_atleti, o nessuno.
  // Prima rispondeva sempre «Federico Leo», e l'atleta solo centro aveva un coach.
  it('chi non ha una riga in coach_atleti non ha un coach', async () => {
    const { data } = await clientDemo().functions.invoke('mio-coach', { body: {} })
    expect(data.nome).toBeNull()
  })
})

describe('demo: inviti e rinnovo (piano 4)', () => {
  const titolare = '0118e43f-8791-4fd6-8032-bee028334c99'
  const ctx = (id) => ({ utente: { id }, account: {} })

  it('un invito in attesa nei semi', () => {
    const d = semi()
    expect(d.centro_inviti).toEqual([expect.objectContaining({ centro_id: 'centro-demo', nome_atleta: 'Luca', usato_da: null })])
  })

  it('crea → info → riscatta: monouso, lo stesso utente può ripassare', () => {
    const d = semi()
    const codice = rpcCentro(d, 'crea_invito_centro', { p_centro: 'centro-demo', p_nome: 'Ugo', p_scadenza: dopo(30) }, ctx(titolare))
    expect(codice).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/)
    expect(rpcCentro(d, 'info_invito_centro', { p_codice: codice }, ctx(titolare))).toEqual([{ centro: 'CrossFit Demo', valido: true }])
    expect(rpcCentro(d, 'riscatta_invito_centro', { p_codice: codice }, ctx('at-x'))).toBe('centro-demo')
    expect(d.centro_membri.find(m => m.utente_id === 'at-x')).toEqual(expect.objectContaining({ ruolo: 'atleta', scadenza: dopo(30) }))
    expect(rpcCentro(d, 'info_invito_centro', { p_codice: codice }, ctx(titolare))).toEqual([{ centro: 'CrossFit Demo', valido: false }])
    expect(rpcCentro(d, 'riscatta_invito_centro', { p_codice: codice }, ctx('at-y'))).toBeNull()
    expect(rpcCentro(d, 'riscatta_invito_centro', { p_codice: codice }, ctx('at-x'))).toBe('centro-demo')
    expect(rpcCentro(d, 'info_invito_centro', { p_codice: 'ZZZZZZZZ' }, ctx(titolare))).toEqual([])
  })

  it('centro_rinnova: il titolare sì, un coach del centro no', () => {
    const d = semi()
    rpcCentro(d, 'centro_rinnova', { p_centro: 'centro-demo', p_atleta: 'at-paolo', p_scadenza: dopo(30) }, ctx(titolare))
    expect(d.centro_membri.find(m => m.utente_id === 'at-paolo').scadenza).toBe(dopo(30))
    const coach = d.centro_membri.find(m => m.ruolo === 'coach').utente_id
    expect(() => rpcCentro(d, 'centro_rinnova', { p_centro: 'centro-demo', p_atleta: 'at-paolo', p_scadenza: dopo(60) }, ctx(coach))).toThrow()
  })
})

// La presenza (11/12/2026, centro_presenza_2026-12-11.sql): lo staff segna chi
// c'è a una lezione iniziata, e il workout dell'iscritto risulta fatto.
describe('demo: la presenza', () => {
  const rigaDi = (d, lez, a) => d.athlete_workouts.find(r => r.lezione_id === lez && r.athlete_id === a)
  const contesto = { utente: { id: 'u-coach' }, account: {} }
  const base = (extra = {}) => {
    const d = {
      centri: [{ id: 'c1', segnaposto_id: 'seg' }],
      centro_membri: [{ centro_id: 'c1', utente_id: 'u-coach', ruolo: 'coach' }],
      centro_lezioni: [{ id: 'l1', centro_id: 'c1', data: dopo(-1), ora: '18:30:00', workout_id: 'w1', annullata: false, ...extra }],
      centro_prenotazioni: [{ lezione_id: 'l1', atleta_id: 'a1' }],
      athlete_workouts: [],
    }
    righeLezioniDemo(d)
    rigaDi(d, 'l1', 'a1').notes = '[RPE: 8/10] dura'
    return d
  }

  it('segna fatto e poi toglie, senza toccare le note', () => {
    const d = base()
    expect(rpcCentro(d, 'centro_presenza', { p_lezione: 'l1', p_atleta: 'a1', p_presente: true }, contesto)).toBe('ok')
    expect(rigaDi(d, 'l1', 'a1')).toMatchObject({ status: 'completed', completed_date: dopo(-1), notes: '[RPE: 8/10] dura' })
    rpcCentro(d, 'centro_presenza', { p_lezione: 'l1', p_atleta: 'a1', p_presente: false }, contesto)
    expect(rigaDi(d, 'l1', 'a1').status).toBe('pending')
  })

  it('una lezione che deve ancora iniziare, o annullata, non si segna', () => {
    expect(() => rpcCentro(base({ data: dopo(1) }), 'centro_presenza', { p_lezione: 'l1', p_atleta: 'a1', p_presente: true }, contesto)).toThrow(/non ancora aperte/)
    expect(() => rpcCentro(base({ annullata: true }), 'centro_presenza', { p_lezione: 'l1', p_atleta: 'a1', p_presente: true }, contesto)).toThrow(/annullata/)
  })

  it('chi non è staff del box non segna', () => {
    expect(() => rpcCentro(base(), 'centro_presenza', { p_lezione: 'l1', p_atleta: 'a1', p_presente: true },
      { utente: { id: 'estraneo' }, account: {} })).toThrow(/staff/)
  })
})

// L'orario guidato (11/12/2026, centro_orario_2026-12-11.sql): lezioni singole,
// chiusure con i loro trigger, avvio guidato. La demo li simula sui semi.
describe('demo: lezioni singole, chiusure, avvio guidato', () => {
  const titolare = '0118e43f-8791-4fd6-8032-bee028334c99'
  // Un giorno feriale fra qualche giorno: ha i WOD e l'Hyrox (mar/gio) o solo i WOD.
  const feriale = (() => { let n = 3; while ([0, 6].includes(new Date(`${dopo(n)}T12:00:00Z`).getUTCDay())) n++; return dopo(n) })()
  const delGiorno = async (db, g) => (await db.from('centro_lezioni').select('id, classe_id, annullata, chiusura_id').eq('data', g)).data

  it('il centro della demo ha già fatto l\'avvio guidato, e nessuna chiusura', async () => {
    const db = clientDemo()
    const { data } = await db.from('centri').select('avvio_guidato_fatto').eq('id', 'centro-demo').maybeSingle()
    expect(data.avvio_guidato_fatto).toBe(true)
    expect((await db.from('centro_chiusure').select('id')).data).toEqual([])
  })

  it('centro_lezione_singola: la lezione compare nella settimana, il generatore non la tocca', async () => {
    const db = clientDemo()
    const { data: id, error } = await db.rpc('centro_lezione_singola',
      { p_centro: 'centro-demo', p_data: dopo(2), p_ora: '20:00', p_nome: 'Open gym', p_durata: 90, p_posti: 15 })
    expect(error).toBeNull()
    const { data: lez } = await db.from('centro_lezioni').select('id, data, ora, durata_min, posti, classe_id')
      .eq('centro_id', 'centro-demo').gte('data', oggiRoma()).lte('data', dopo(7))
    const l = lez.find(x => x.id === id)
    expect(l).toEqual(expect.objectContaining({ data: dopo(2), ora: '20:00:00', durata_min: 90, posti: 15 }))
    const { data: [k] } = await db.from('centro_classi').select('nome, giorni, singola').eq('id', l.classe_id)
    expect(k).toEqual({ nome: 'Open gym', giorni: [], singola: true })
    // Un'altra classe che cambia rigenera tutto: la singola resta.
    await db.from('centro_classi').update({ posti: 10 }).eq('id', 'k-hyrox')
    expect((await db.from('centro_lezioni').select('id').eq('classe_id', l.classe_id)).data).toHaveLength(1)
  })

  it('il generatore senza classe indicata (il cron) non cancella la lezione singola', () => {
    const d = semi()
    const id = rpcCentro(d, 'centro_lezione_singola',
      { p_centro: 'centro-demo', p_data: dopo(2), p_ora: '20:00', p_nome: 'Open gym', p_durata: 90, p_posti: 15 },
      { utente: { id: titolare }, account: {} })
    generaLezioniDemo(d)
    expect(d.centro_lezioni.filter(l => l.id === id)).toHaveLength(1)
  })

  it('centro_lezione_singola: mai nel passato', async () => {
    const { error } = await clientDemo().rpc('centro_lezione_singola',
      { p_centro: 'centro-demo', p_data: dopo(-1), p_ora: '20:00', p_nome: 'Open gym', p_durata: 60, p_posti: 10 })
    expect(error.message).toBe('lezione passata')
  })

  it('chiudere il box annulla le lezioni del giorno; riaprire riattiva solo quelle', async () => {
    const db = clientDemo()
    const prima = await delGiorno(db, feriale)
    expect(prima.length).toBeGreaterThan(1)
    // Una annullata a mano prima della chiusura: riaprendo resta annullata.
    await db.from('centro_lezioni').update({ annullata: true }).eq('id', prima[0].id)
    const { data: [ch] } = await db.from('centro_chiusure').insert({ centro_id: 'centro-demo', data: feriale, classe_id: null, nota: 'Ponte' }).select('id')
    const chiuse = await delGiorno(db, feriale)
    expect(chiuse.every(l => l.annullata)).toBe(true)
    expect(chiuse.find(l => l.id === prima[0].id).chiusura_id).toBeNull()
    expect(chiuse.filter(l => l.chiusura_id === ch.id)).toHaveLength(prima.length - 1)
    await db.from('centro_chiusure').delete().in('id', [ch.id]).select('id')
    const riaperte = await delGiorno(db, feriale)
    expect(riaperte.filter(l => l.annullata).map(l => l.id)).toEqual([prima[0].id])
    expect(riaperte.every(l => l.chiusura_id == null)).toBe(true)
  })

  it('una chiusura di una classe tocca solo quella; ripristinare a mano toglie la chiusura', async () => {
    const db = clientDemo()
    await db.from('centro_chiusure').insert({ centro_id: 'centro-demo', data: feriale, classe_id: 'k-wod-07', nota: null })
    const lez = await delGiorno(db, feriale)
    expect(lez.filter(l => l.annullata).map(l => l.classe_id)).toEqual(['k-wod-07'])
    const l07 = lez.find(l => l.classe_id === 'k-wod-07')
    await db.from('centro_lezioni').update({ annullata: false }).eq('id', l07.id)
    expect((await delGiorno(db, feriale)).find(l => l.id === l07.id).chiusura_id).toBeNull()
  })

  it('il box chiuso resta chiuso se si toglie la chiusura di una classe', async () => {
    const db = clientDemo()
    const { data: [kc] } = await db.from('centro_chiusure').insert({ centro_id: 'centro-demo', data: feriale, classe_id: 'k-wod-07' }).select('id')
    const { data: [box] } = await db.from('centro_chiusure').insert({ centro_id: 'centro-demo', data: feriale, classe_id: null }).select('id')
    await db.from('centro_chiusure').delete().in('id', [kc.id])
    const lez = await delGiorno(db, feriale)
    expect(lez.every(l => l.annullata && l.chiusura_id === box.id)).toBe(true)
  })

  it('il generatore salta i giorni chiusi; riaprire crea le lezioni mancanti', async () => {
    const db = clientDemo()
    const { data: [ch] } = await db.from('centro_chiusure').insert({ centro_id: 'centro-demo', data: feriale, classe_id: null }).select('id')
    const { data: [k] } = await db.from('centro_classi')
      .insert({ centro_id: 'centro-demo', nome: 'Yoga', giorni: [1, 2, 3, 4, 5, 6, 7], ora: '12:00', durata_min: 60, posti: 10, attiva: true })
      .select()
    const yoga = async () => (await db.from('centro_lezioni').select('data').eq('classe_id', k.id)).data.map(l => l.data)
    expect(await yoga()).not.toContain(feriale)
    expect(await yoga()).toHaveLength(28)
    await db.from('centro_chiusure').delete().in('id', [ch.id])
    expect(await yoga()).toContain(feriale)
  })

  it('centro_avvio_fatto: il titolare sì, un coach del centro no; un centro nuovo parte da «non fatto»', () => {
    const d = semi()
    const ctx = (id) => ({ utente: { id }, account: { 'coaching@federicoleo.it': titolare } })
    d.centri[0].avvio_guidato_fatto = false
    rpcCentro(d, 'centro_avvio_fatto', { p_centro: 'centro-demo' }, ctx(titolare))
    expect(d.centri[0].avvio_guidato_fatto).toBe(true)
    const coach = d.centro_membri.find(m => m.ruolo === 'coach').utente_id
    expect(() => rpcCentro(d, 'centro_avvio_fatto', { p_centro: 'centro-demo' }, ctx(coach))).toThrow(/non autorizzato/)
    const id = rpcCentro(d, 'centro_crea', { p_nome: 'Box Due', p_email_titolare: 'coaching@federicoleo.it' }, ctx(titolare))
    expect(d.centri.find(c => c.id === id).avvio_guidato_fatto).toBe(false)
  })
})
