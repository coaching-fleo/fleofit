import { describe, it, expect, vi, beforeEach } from 'vitest'

// Accesso ai dati della PUSHFIT CHALLENGE: tabelle assenti = funzione spenta,
// rete giù allo STOP = il tempo resta in coda, errori del database = mai in
// coda, e un tentativo = un risultato (coda senza doppioni).

const ctrl = vi.hoisted(() => ({ rpc: {}, tabelle: {}, chiamate: [], invoke: vi.fn() }))
vi.mock('../../supabaseClient', () => {
  const catena = (tabella) => {
    const risp = ctrl.tabelle[tabella] ?? { data: [], error: null }
    const p = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') return (ok, ko) => Promise.resolve(risp).then(ok, ko)
        return (...args) => { ctrl.chiamate.push({ tabella, metodo: String(prop), args }); return p }
      },
    })
    return p
  }
  return { supabase: {
    from: (t) => catena(t),
    rpc: vi.fn((nome, args) => {
      ctrl.chiamate.push({ rpc: nome, args })
      const r = ctrl.rpc[nome]
      if (typeof r === 'function') return r(args)
      return Promise.resolve(r ?? { data: [], error: null })
    }),
    functions: { invoke: (...a) => ctrl.invoke(...a) },
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
  } }
})

const {
  leggiClassifica, leggiMiaScelta, salvaMiaScelta, iniziaChallenge, salvaRisultato,
  riprovaInAttesa, leggiSospetti, nascondi, segnaOspite, aggiungiManuale, togliManuale,
  leggiOspiti, iniziaPer, collegaRisultato, segnaConduce, leggiConduttori, leggiSenzaAccount,
  leggiEliminabili, eliminaTempo, leggiParzialiPrimo, idRisultatoDellaRiga, leggiMioRecord,
  leggiNomiClassifica, salvaNomeClassifica, leggiMioNome,
} = await import('../challengeDb')
const { md5 } = await import('../md5')

const CODA = 'pushfit_challenge_attesa'
const rete = { error: { message: 'Failed to fetch' } }
const coda = () => JSON.parse(localStorage.getItem(CODA) || '[]')

beforeEach(() => {
  ctrl.rpc = {}
  ctrl.tabelle = {}
  ctrl.chiamate.length = 0
  ctrl.invoke = vi.fn(() => Promise.resolve({ data: null, error: null }))
  localStorage.clear()
})

describe('letture', () => {
  it('funzione assente: disponibile false e nessuna eccezione', async () => {
    ctrl.rpc.challenge_classifica = Promise.resolve({ data: null, error: { code: 'PGRST202' } })
    expect(await leggiClassifica('uomo')).toEqual({ disponibile: false, righe: [] })
  })
  it('classifica: le righe della RPC', async () => {
    ctrl.rpc.challenge_classifica = Promise.resolve({ data: [{ posizione: 1, chiave: 'a', nome: 'Mario R.', tempo_ms: 400000, ospite: false, mio: true }], error: null })
    const r = await leggiClassifica('uomo')
    expect(r.disponibile).toBe(true)
    expect(r.righe).toHaveLength(1)
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_classifica', args: { p_sesso: 'uomo' } })
  })
  it('mia scelta: tabella assente = non disponibile; altrimenti i campi', async () => {
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42P01' } }
    expect((await leggiMiaScelta()).disponibile).toBe(false)
    ctrl.tabelle.challenge_persone = { data: [{ mostra: 'iniziali', fuori_classifica: true, ospite: false }], error: null }
    expect(await leggiMiaScelta()).toEqual({ disponibile: true, mostra: 'iniziali', fuori: true, ospite: false, conduce: false, conduceDisponibile: true })
    ctrl.tabelle.challenge_persone = { data: [], error: null }
    expect(await leggiMiaScelta()).toEqual({ disponibile: true, mostra: 'nome', fuori: false, ospite: false, conduce: false, conduceDisponibile: true })
  })
  // Rete giù NON è «tabelle assenti»: la pagina mostrerebbe la Home invece di «Riprova».
  it('rete giù: le letture lanciano, non dicono «non disponibile»', async () => {
    ctrl.rpc.challenge_classifica = Promise.resolve(rete)
    await expect(leggiClassifica('uomo')).rejects.toBeTruthy()
    ctrl.rpc.challenge_classifica = () => Promise.reject(new TypeError('Failed to fetch'))
    await expect(leggiClassifica('uomo')).rejects.toBeTruthy()
    ctrl.tabelle.challenge_persone = rete
    await expect(leggiMiaScelta()).rejects.toBeTruthy()
  })
  it('salvaMiaScelta chiama la RPC', async () => {
    await salvaMiaScelta({ mostra: 'iniziali', fuori: false })
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_mia_scelta', args: { p_mostra: 'iniziali', p_fuori: false } })
  })
})

describe('iniziaChallenge', () => {
  it('prima rimanda i tempi in coda di chi comincia: il server ha il risultato e non ripropone quel tentativo', async () => {
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', athleteWorkoutId: 'aw0', tempoMs: 400000, parziali: [] }]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r0', sospetto: false, nuovo: true }], error: null })
    ctrl.rpc.challenge_inizia = Promise.resolve({ data: [{ workout_id: 'w', athlete_workout_id: 'aw' }], error: null })
    expect(await iniziaChallenge('uomo', 'u1')).toEqual({ workoutId: 'w', athleteWorkoutId: 'aw' })
    expect(ctrl.chiamate.map(c => c.rpc)).toEqual(['challenge_salva', 'challenge_inizia'])
    expect(coda()).toEqual([])
  })
  it('torna gli id', async () => {
    ctrl.rpc.challenge_inizia = Promise.resolve({ data: [{ workout_id: 'w', athlete_workout_id: 'aw' }], error: null })
    expect(await iniziaChallenge('donna')).toEqual({ workoutId: 'w', athleteWorkoutId: 'aw' })
  })
  it('senza profilo atleta e challenge spenta sono errori leggibili', async () => {
    ctrl.rpc.challenge_inizia = Promise.resolve({ data: null, error: { code: 'P0001', message: 'senza_profilo_atleta' } })
    expect(await iniziaChallenge('uomo')).toEqual({ errore: 'senza_profilo_atleta' })
    ctrl.rpc.challenge_inizia = Promise.resolve({ data: null, error: { code: '42501', message: 'challenge_spenta' } })
    expect(await iniziaChallenge('uomo')).toEqual({ errore: 'challenge_spenta' })
  })
})

describe('salvaRisultato', () => {
  const base = { uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 400000, parziali: [1, 2] }
  it('ok non sospetto: nessuna notifica', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r1', sospetto: false, nuovo: true }], error: null })
    expect(await salvaRisultato(base)).toEqual({ risultatoId: 'r1', sospetto: false, nuovo: true, chiave: null })
    expect(ctrl.invoke).not.toHaveBeenCalled()
    expect(coda()).toEqual([])
  })
  it('sospetto e nuovo: una chiamata a send-reminders', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r2', sospetto: true, nuovo: true }], error: null })
    await salvaRisultato(base)
    expect(ctrl.invoke).toHaveBeenCalledTimes(1)
    expect(ctrl.invoke).toHaveBeenCalledWith('send-reminders', { body: { mode: 'challenge_sospetto', risultato_id: 'r2' } })
  })
  // La risposta del primo salvataggio può perdersi (rete che cade dopo il
  // commit): il secondo torna `nuovo: false` e la notifica non partirebbe mai.
  // La si chiede sempre; il server la manda una volta sola (avvisato_il).
  it('sospetto ma non nuovo: la notifica si chiede lo stesso', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r2', sospetto: true, nuovo: false }], error: null })
    await salvaRisultato(base)
    expect(ctrl.invoke).toHaveBeenCalledWith('send-reminders', { body: { mode: 'challenge_sospetto', risultato_id: 'r2' } })
  })
  it('la notifica che fallisce non rompe il salvataggio', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r2', sospetto: true, nuovo: true }], error: null })
    ctrl.invoke = vi.fn(() => Promise.reject(new Error('giù')))
    const r = await salvaRisultato(base)
    expect(r.risultatoId).toBe('r2')
  })
  it('rete giù: inAttesa e voce in coda, con chi l\'ha fatto; ripetuto = una voce sola', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve(rete)
    expect(await salvaRisultato(base)).toEqual({ inAttesa: true })
    await salvaRisultato(base)
    expect(coda()).toHaveLength(1)
    expect(coda()[0]).toMatchObject({ chiave: 'aw1', uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 400000 })
  })
  // Il server tiene il PRIMO tempo di un tentativo (challenge_salva è
  // idempotente): la coda deve fare lo stesso, o un secondo STOP vincerebbe
  // sul telefono e perderebbe sul server.
  it('un secondo STOP dello stesso tentativo non sostituisce il tempo in coda', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve(rete)
    await salvaRisultato(base)
    await salvaRisultato({ ...base, tempoMs: 390000 })
    expect(coda()).toEqual([{ chiave: 'aw1', uid: 'u1', athleteWorkoutId: 'aw1', workoutId: null, tempoMs: 400000, parziali: [1, 2] }])
  })
  it('eccezione di rete (fetch che lancia): in coda', async () => {
    ctrl.rpc.challenge_salva = () => Promise.reject(new TypeError('Failed to fetch'))
    expect(await salvaRisultato(base)).toEqual({ inAttesa: true })
    expect(coda()).toHaveLength(1)
  })
  it('mentre la RPC è in corso il tempo è già in coda (app chiusa a metà: non si perde)', async () => {
    let rispondi
    ctrl.rpc.challenge_salva = () => new Promise(r => { rispondi = r })
    const salvataggio = salvaRisultato(base)
    await vi.waitFor(() => expect(rispondi).toBeTypeOf('function'))
    expect(coda()).toEqual([{ chiave: 'aw1', uid: 'u1', athleteWorkoutId: 'aw1', workoutId: null, tempoMs: 400000, parziali: [1, 2] }])
    rispondi({ data: [{ risultato_id: 'r1', sospetto: false, nuovo: true }], error: null })
    expect(await salvataggio).toEqual({ risultatoId: 'r1', sospetto: false, nuovo: true, chiave: null })
    expect(coda()).toEqual([])
  })
  it('al successo toglie solo la sua voce, non quelle degli altri tentativi', async () => {
    localStorage.setItem(CODA, JSON.stringify([{ athleteWorkoutId: 'altro', tempoMs: 1, parziali: [] }, { athleteWorkoutId: 'aw1', tempoMs: 5, parziali: [] }]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r1', sospetto: false, nuovo: true }], error: null })
    await salvaRisultato(base)
    expect(coda()).toEqual([{ athleteWorkoutId: 'altro', tempoMs: 1, parziali: [] }])
  })
  it('errore del database (challenge_spenta, 22023): non in coda, errore restituito', async () => {
    ctrl.rpc.challenge_salva = Promise.resolve({ data: null, error: { code: '42501', message: 'challenge_spenta' } })
    expect(await salvaRisultato(base)).toEqual({ errore: 'challenge_spenta' })
    ctrl.rpc.challenge_salva = Promise.resolve({ data: null, error: { code: '22023', message: 'parziali non validi' } })
    expect(await salvaRisultato(base)).toEqual({ errore: 'parziali non validi' })
    expect(coda()).toEqual([])
  })
})

describe('prova condotta', () => {
  const condotta = { uid: 'u1', workoutId: 'w9', tempoMs: 90000, parziali: [] }
  it('leggiMiaScelta: conduce dalla colonna', async () => {
    ctrl.tabelle.challenge_persone = { data: [{ mostra: 'nome', fuori_classifica: false, ospite: false, conduce: true }], error: null }
    expect((await leggiMiaScelta()).conduce).toBe(true)
  })
  it('leggiMiaScelta: colonna conduce assente (42703) = riprova senza, conduce false', async () => {
    const risposte = [{ data: null, error: { code: '42703' } }, { data: [{ mostra: 'nome', fuori_classifica: false, ospite: true }], error: null }]
    ctrl.tabelle.challenge_persone = { then: (ok, ko) => Promise.resolve(risposte.shift()).then(ok, ko) }
    const r = await leggiMiaScelta()
    expect(r).toEqual({ disponibile: true, mostra: 'nome', fuori: false, ospite: true, conduce: false, conduceDisponibile: false })
  })
  it('salvaRisultato con workoutId chiama challenge_salva_per e porta la chiave', async () => {
    ctrl.rpc.challenge_salva_per = Promise.resolve({ data: [{ risultato_id: 'r9', sospetto: false, nuovo: true, chiave: 'm:r9' }], error: null })
    expect(await salvaRisultato(condotta)).toEqual({ risultatoId: 'r9', sospetto: false, nuovo: true, chiave: 'm:r9' })
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_salva_per', args: { p_workout: 'w9', p_tempo_ms: 90000, p_parziali: [] } })
    expect(coda()).toEqual([])
  })
  it('condotta sospetta: la notifica si chiede', async () => {
    ctrl.rpc.challenge_salva_per = Promise.resolve({ data: [{ risultato_id: 'r9', sospetto: true, nuovo: true, chiave: 'm:r9' }], error: null })
    await salvaRisultato(condotta)
    expect(ctrl.invoke).toHaveBeenCalledWith('send-reminders', { body: { mode: 'challenge_sospetto', risultato_id: 'r9' } })
  })
  it('condotta con rete giù: in coda con chiave w:, e non si scontra con un tentativo normale', async () => {
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 1, parziali: [] }]))
    ctrl.rpc.challenge_salva_per = Promise.resolve(rete)
    expect(await salvaRisultato(condotta)).toEqual({ inAttesa: true })
    expect(coda().map(v => v.chiave ?? v.athleteWorkoutId)).toEqual(['aw1', 'w:w9'])
    expect(coda()[1]).toMatchObject({ chiave: 'w:w9', workoutId: 'w9' })
  })
  it('riprovaInAttesa: la condotta con salva_per, la normale con salva', async () => {
    localStorage.setItem(CODA, JSON.stringify([
      { chiave: 'w:w9', uid: 'u1', workoutId: 'w9', tempoMs: 90000, parziali: [] },
      { chiave: 'aw1', uid: 'u1', athleteWorkoutId: 'aw1', tempoMs: 400000, parziali: [] },
    ]))
    ctrl.rpc.challenge_salva_per = Promise.resolve({ data: [{ risultato_id: 'r9', sospetto: false, nuovo: true, chiave: 'x' }], error: null })
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r1', sospetto: false, nuovo: true }], error: null })
    expect(await riprovaInAttesa('u1')).toBe(2)
    expect(ctrl.chiamate.map(c => c.rpc)).toEqual(['challenge_salva_per', 'challenge_salva'])
    expect(coda()).toEqual([])
  })
  it('condotta in coda rifiutata con 42501 (conduttore revocato): la voce cade', async () => {
    localStorage.setItem(CODA, JSON.stringify([{ chiave: 'w:w9', uid: 'u1', workoutId: 'w9', tempoMs: 90000, parziali: [] }]))
    ctrl.rpc.challenge_salva_per = Promise.resolve({ data: null, error: { code: '42501', message: 'non autorizzato' } })
    expect(await riprovaInAttesa('u1')).toBe(0)
    expect(coda()).toEqual([])
  })
  it('iniziaPer chiama challenge_inizia_per e torna il workout', async () => {
    ctrl.rpc.challenge_inizia_per = Promise.resolve({ data: [{ workout_id: 'w9' }], error: null })
    expect(await iniziaPer({ sesso: 'uomo', nome: 'Mario', ospite: true })).toEqual({ workoutId: 'w9' })
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_inizia_per', args: { p_sesso: 'uomo', p_utente: null, p_nome: 'Mario', p_ospite: true } })
    await iniziaPer({ sesso: 'donna', utenteId: 'a1', ospite: false })
    expect(ctrl.chiamate[1].args).toEqual({ p_sesso: 'donna', p_utente: 'a1', p_nome: null, p_ospite: false })
  })
  it('iniziaPer: errori leggibili', async () => {
    const err = (code, message) => { ctrl.rpc.challenge_inizia_per = Promise.resolve({ data: null, error: { code, message } }) }
    err('PGRST202', 'x'); expect(await iniziaPer({ sesso: 'uomo', nome: 'a', ospite: true })).toEqual({ errore: 'non_disponibile' })
    err('42883', 'x'); expect(await iniziaPer({ sesso: 'uomo', nome: 'a', ospite: true })).toEqual({ errore: 'non_disponibile' })
    err('42501', 'non autorizzato'); expect(await iniziaPer({ sesso: 'uomo', nome: 'a', ospite: true })).toEqual({ errore: 'non_autorizzato' })
    err('22023', 'nome non valido'); expect(await iniziaPer({ sesso: 'uomo', nome: 'a', ospite: true })).toEqual({ errore: 'nome_non_valido' })
    err('P0002', 'senza_profilo_atleta'); expect(await iniziaPer({ sesso: 'uomo', utenteId: 'a', ospite: false })).toEqual({ errore: 'senza_profilo_atleta' })
    err('42501', 'challenge_spenta'); expect(await iniziaPer({ sesso: 'uomo', nome: 'a', ospite: true })).toEqual({ errore: 'challenge_spenta' })
  })
  it('collegaRisultato', async () => {
    expect(await collegaRisultato('r1', 'u2')).toEqual({ ok: true })
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_collega', args: { p_risultato: 'r1', p_utente: 'u2' } })
    ctrl.rpc.challenge_collega = Promise.resolve({ data: null, error: { code: '22023', message: 'già collegato' } })
    expect(await collegaRisultato('r1', 'u2')).toEqual({ errore: 'già collegato' })
  })
  it('leggiEliminabili: gli id da challenge_eliminabili', async () => {
    ctrl.rpc.challenge_eliminabili = Promise.resolve({ data: [{ risultato_id: 'r1' }, { risultato_id: 'r2' }], error: null })
    const r = await leggiEliminabili()
    expect(r.disponibile).toBe(true)
    expect([...r.ids]).toEqual(['r1', 'r2'])
  })
  it('leggiEliminabili: funzione assente = non disponibile; la rete giù lancia', async () => {
    for (const code of ['PGRST202', '42883']) {
      ctrl.rpc.challenge_eliminabili = Promise.resolve({ data: null, error: { code, message: 'x' } })
      const r = await leggiEliminabili()
      expect(r.disponibile).toBe(false)
      expect(r.ids.size).toBe(0)
    }
    ctrl.rpc.challenge_eliminabili = Promise.resolve(rete)
    await expect(leggiEliminabili()).rejects.toBeTruthy()
  })
  it('eliminaTempo', async () => {
    expect(await eliminaTempo('r1')).toEqual({ ok: true })
    expect(ctrl.chiamate[0]).toEqual({ rpc: 'challenge_elimina', args: { p_risultato: 'r1' } })
    ctrl.rpc.challenge_elimina = Promise.resolve({ data: null, error: { code: '42501', message: 'non_eliminabile' } })
    expect(await eliminaTempo('r1')).toEqual({ errore: 'non_eliminabile' })
  })
  it('segnaConduce: upsert su challenge_persone', async () => {
    await segnaConduce('u1', true)
    expect(ctrl.chiamate).toContainEqual({ tabella: 'challenge_persone', metodo: 'upsert', args: [{ utente_id: 'u1', conduce: true }, { onConflict: 'utente_id' }] })
  })
  it('leggiConduttori: nome da athletes', async () => {
    ctrl.tabelle.challenge_persone = { data: [{ utente_id: 'u1' }], error: null }
    ctrl.tabelle.athletes = { data: [{ id: 'u1', name: 'Anna', surname: 'Bianchi' }], error: null }
    expect(await leggiConduttori()).toEqual({ disponibile: true, conduttori: [{ utenteId: 'u1', nome: 'Anna Bianchi' }] })
  })
  it('leggiConduttori: colonna (42703) o tabella (42P01) assente = non disponibile', async () => {
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42703' } }
    expect(await leggiConduttori()).toEqual({ disponibile: false, conduttori: [] })
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42P01' } }
    expect(await leggiConduttori()).toEqual({ disponibile: false, conduttori: [] })
  })
  it('leggiSenzaAccount: le righe con utente_id null, manuali e condotte', async () => {
    ctrl.tabelle.challenge_risultati = { data: [{ id: 'm1', nome_libero: 'Luca', sesso: 'uomo', tempo_ms: 420000, fonte: 'condotta', giorno: '2026-12-14', ospite_manuale: true, nascosto: true }], error: null }
    expect(await leggiSenzaAccount()).toEqual([{ id: 'm1', nome: 'Luca', sesso: 'uomo', tempo_ms: 420000, fonte: 'condotta', giorno: '2026-12-14', ospite: true, nascosto: true }])
    const sel = ctrl.chiamate.find(c => c.tabella === 'challenge_risultati' && c.metodo === 'select')
    expect(sel.args[0]).toContain('nascosto')
    expect(ctrl.chiamate.some(c => c.metodo === 'is' && c.args[0] === 'utente_id' && c.args[1] === null)).toBe(true)
  })
})

describe('riprovaInAttesa', () => {
  const voce = (id, uid = 'u1') => ({ uid, athleteWorkoutId: id, tempoMs: 300001, parziali: [] })
  it('svuota la coda quando la RPC va, e conta', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a'), voce('b')]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r', sospetto: false, nuovo: true }], error: null })
    expect(await riprovaInAttesa('u1')).toBe(2)
    expect(coda()).toEqual([])
  })
  // La coda è del telefono, non della persona: chi entra dopo sullo stesso
  // telefono non deve mandare (e far cadere con «non autorizzato») i tempi
  // di un altro.
  it('rimanda solo i tempi di chi è entrato; quelli degli altri restano', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a', 'u1'), voce('b', 'u2')]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r', sospetto: false, nuovo: true }], error: null })
    expect(await riprovaInAttesa('u1')).toBe(1)
    expect(ctrl.chiamate.filter(c => c.rpc === 'challenge_salva').map(c => c.args.p_athlete_workout)).toEqual(['a'])
    expect(coda()).toEqual([voce('b', 'u2')])
  })
  it('senza utente non rimanda niente', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a')]))
    expect(await riprovaInAttesa()).toBe(0)
    expect(ctrl.chiamate).toEqual([])
    expect(coda()).toHaveLength(1)
  })
  it('un tempo sospetto rimandato chiede la notifica', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a')]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: [{ risultato_id: 'r9', sospetto: true, nuovo: false }], error: null })
    await riprovaInAttesa('u1')
    expect(ctrl.invoke).toHaveBeenCalledWith('send-reminders', { body: { mode: 'challenge_sospetto', risultato_id: 'r9' } })
  })
  it('rete ancora giù: la voce resta', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a')]))
    ctrl.rpc.challenge_salva = Promise.resolve(rete)
    expect(await riprovaInAttesa('u1')).toBe(0)
    expect(coda()).toHaveLength(1)
  })
  it('errore del database: la voce cade, niente giri infiniti', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a')]))
    ctrl.rpc.challenge_salva = Promise.resolve({ data: null, error: { code: '42501', message: 'challenge_spenta' } })
    expect(await riprovaInAttesa('u1')).toBe(0)
    expect(coda()).toEqual([])
  })
  it('una voce salvata intanto da salvaRisultato non torna in coda se il riprova fallisce per la rete', async () => {
    const E = voce('aw1')
    localStorage.setItem(CODA, JSON.stringify([E]))
    let rispondiRiprova
    let chiamata = 0
    ctrl.rpc.challenge_salva = () => {
      chiamata++
      if (chiamata === 1) return new Promise(r => { rispondiRiprova = r })
      return Promise.resolve({ data: [{ risultato_id: 'r', sospetto: false, nuovo: true }], error: null })
    }
    const riprova = riprovaInAttesa('u1')
    await vi.waitFor(() => expect(rispondiRiprova).toBeTypeOf('function'))
    // Lo STOP dello stesso tentativo va a buon fine e toglie la voce...
    await salvaRisultato(E)
    expect(coda()).toEqual([])
    // ...poi il riprova, partito prima, torna con la rete giù.
    rispondiRiprova(rete)
    expect(await riprova).toBe(0)
    expect(coda()).toEqual([])
  })
  it('a fine riprova restano le voci arrivate intanto, e via quelle salvate', async () => {
    localStorage.setItem(CODA, JSON.stringify([voce('a')]))
    let rispondi
    ctrl.rpc.challenge_salva = () => new Promise(r => { rispondi = r })
    const riprova = riprovaInAttesa('u1')
    await vi.waitFor(() => expect(rispondi).toBeTypeOf('function'))
    localStorage.setItem(CODA, JSON.stringify([voce('a'), voce('b')]))
    rispondi({ data: [{ risultato_id: 'r', sospetto: false, nuovo: true }], error: null })
    expect(await riprova).toBe(1)
    expect(coda()).toEqual([voce('b')])
  })
  it('coda vuota: 0 e nessuna RPC', async () => {
    expect(await riprovaInAttesa('u1')).toBe(0)
    expect(ctrl.chiamate).toEqual([])
  })
})

describe('admin', () => {
  it('leggiSospetti unisce il nome dall\'anagrafica', async () => {
    ctrl.tabelle.challenge_risultati = { data: [{ id: 'r1', utente_id: 'u1', nome_libero: null, tempo_ms: 250000 }, { id: 'r2', utente_id: null, nome_libero: 'Ospite', tempo_ms: 200000 }], error: null }
    ctrl.tabelle.athletes = { data: [{ id: 'u1', name: 'Mario', surname: 'Rossi' }], error: null }
    const r = await leggiSospetti()
    expect(r.map(x => x.nome)).toEqual(['Mario Rossi', 'Ospite'])
    expect(ctrl.chiamate.some(c => c.tabella === 'challenge_risultati' && c.metodo === 'eq' && c.args[0] === 'sospetto')).toBe(true)
  })
  it('nascondi, segnaOspite, togliManuale scrivono sulla riga giusta', async () => {
    await nascondi('r1', true)
    expect(ctrl.chiamate).toContainEqual({ tabella: 'challenge_risultati', metodo: 'update', args: [{ nascosto: true }] })
    await segnaOspite('u1', true)
    expect(ctrl.chiamate).toContainEqual({ tabella: 'challenge_persone', metodo: 'upsert', args: [{ utente_id: 'u1', ospite: true }, { onConflict: 'utente_id' }] })
    await togliManuale('r9')
    expect(ctrl.chiamate.some(c => c.metodo === 'delete')).toBe(true)
  })
  it('aggiungiManuale legge la challenge attiva e inserisce la riga manuale', async () => {
    ctrl.tabelle.challenge = { data: [{ id: 'ch1' }], error: null }
    await aggiungiManuale({ nome: 'Luca', sesso: 'uomo', tempoMs: 420000 })
    const ins = ctrl.chiamate.find(c => c.metodo === 'insert')
    expect(ins.args[0]).toMatchObject({ challenge_id: 'ch1', nome_libero: 'Luca', sesso: 'uomo', tempo_ms: 420000, parziali: [], fonte: 'manuale', ospite_manuale: true })
  })
  it('leggiOspiti: gli ospiti segnati e chi ha già fatto la challenge e può essere segnato', async () => {
    ctrl.tabelle.challenge_persone = { data: [{ utente_id: 'u1' }], error: null }
    ctrl.tabelle.challenge_risultati = { data: [{ utente_id: 'u1' }, { utente_id: 'u2' }, { utente_id: 'u2' }], error: null }
    ctrl.tabelle.athletes = { data: [{ id: 'u1', name: 'Mario', surname: 'Rossi' }, { id: 'u2', name: 'Anna', surname: 'Bianchi' }], error: null }
    const r = await leggiOspiti()
    expect(r.ospiti).toEqual([{ utenteId: 'u1', nome: 'Mario Rossi' }])
    expect(r.candidati).toEqual([{ utenteId: 'u2', nome: 'Anna Bianchi' }])
    expect(ctrl.chiamate.some(c => c.tabella === 'challenge_persone' && c.metodo === 'eq' && c.args[0] === 'ospite' && c.args[1] === true)).toBe(true)
  })
  it('leggiOspiti: tabelle assenti = vuoto', async () => {
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42P01' } }
    expect(await leggiOspiti()).toEqual({ ospiti: [], candidati: [] })
  })
  // Il nome d'arte in classifica (challenge_nome_2026-12-15.sql).
  it('leggiNomiClassifica: chi ha un tempo con l\'account, il nome scelto o null, in ordine di nome', async () => {
    ctrl.tabelle.challenge_persone = { data: [{ utente_id: 'u2', nome_classifica: ' SESPO ' }, { utente_id: 'u1', nome_classifica: null }], error: null }
    ctrl.tabelle.challenge_risultati = { data: [{ utente_id: 'u1' }, { utente_id: 'u2' }, { utente_id: 'u2' }], error: null }
    ctrl.tabelle.athletes = { data: [{ id: 'u1', name: 'Mario', surname: 'Rossi' }, { id: 'u2', name: 'Edoardo', surname: 'Esposito' }], error: null }
    expect(await leggiNomiClassifica()).toEqual({ disponibile: true, persone: [
      { utenteId: 'u2', nome: 'Edoardo Esposito', nomeClassifica: 'SESPO' },
      { utenteId: 'u1', nome: 'Mario Rossi', nomeClassifica: null },
    ] })
  })
  it('leggiNomiClassifica: colonna assente = non disponibile; un altro errore lancia', async () => {
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42703' } }
    expect(await leggiNomiClassifica()).toEqual({ disponibile: false, persone: [] })
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42501', message: 'no' } }
    await expect(leggiNomiClassifica()).rejects.toMatchObject({ code: '42501' })
  })
  it('salvaNomeClassifica scrive il nome pulito, o null se vuoto', async () => {
    await salvaNomeClassifica('u2', '  SESPO ')
    expect(ctrl.chiamate).toContainEqual({ tabella: 'challenge_persone', metodo: 'upsert', args: [{ utente_id: 'u2', nome_classifica: 'SESPO' }, { onConflict: 'utente_id' }] })
    await salvaNomeClassifica('u2', '   ')
    expect(ctrl.chiamate).toContainEqual({ tabella: 'challenge_persone', metodo: 'upsert', args: [{ utente_id: 'u2', nome_classifica: null }, { onConflict: 'utente_id' }] })
  })
})

describe('i parziali del primo in classifica (fucsia, 15/12/2026)', () => {
  it('restituisce i parziali del primo; assente, rete giù, vuota o senza parziali = null', async () => {
    ctrl.rpc.challenge_parziali_primo = { data: [{ tempo_ms: 492000, parziali: [105000, 252000, 95000, 40000] }], error: null }
    expect(await leggiParzialiPrimo('uomo')).toEqual([105000, 252000, 95000, 40000])
    expect(ctrl.chiamate.at(-1)).toEqual({ rpc: 'challenge_parziali_primo', args: { p_sesso: 'uomo' } })
    ctrl.rpc.challenge_parziali_primo = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }
    expect(await leggiParzialiPrimo('uomo')).toBeNull()
    ctrl.rpc.challenge_parziali_primo = rete
    expect(await leggiParzialiPrimo('uomo')).toBeNull()
    ctrl.rpc.challenge_parziali_primo = { data: [], error: null }
    expect(await leggiParzialiPrimo('donna')).toBeNull()
    ctrl.rpc.challenge_parziali_primo = { data: [{ tempo_ms: 492000, parziali: [] }], error: null }
    expect(await leggiParzialiPrimo('uomo')).toBeNull()
    ctrl.rpc.challenge_parziali_primo = () => Promise.reject(new Error('rete'))
    expect(await leggiParzialiPrimo('uomo')).toBeNull()
  })
})


describe('il mio record (verde e giallo, 15/12/2026)', () => {
  const righe = [
    { tempo_ms: 600000, parziali: [1, 2, 3, 4], athlete_workout_id: 'a1', creato_il: '2026-12-01T10:00:00Z' },
    { tempo_ms: 500000, parziali: [5, 6, 7, 8], athlete_workout_id: 'a2', creato_il: '2026-12-05T10:00:00Z' },
    { tempo_ms: 400000, parziali: [9, 9, 9, 9], athlete_workout_id: 'a3', creato_il: '2026-12-10T10:00:00Z' },
  ]
  it('il migliore, filtrato per me, sesso e non nascosti', async () => {
    ctrl.tabelle.challenge_risultati = { data: righe, error: null }
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1' })).toEqual([9, 9, 9, 9])
    const filtri = ctrl.chiamate.filter(c => c.metodo === 'eq').map(c => c.args)
    expect(filtri).toEqual([['utente_id', 'u1'], ['sesso', 'uomo'], ['nascosto', false]])
  })
  it('primaDi: solo i tentativi fatti prima di quello', async () => {
    ctrl.tabelle.challenge_risultati = { data: righe, error: null }
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1', primaDi: 'a2' })).toEqual([1, 2, 3, 4])
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1', primaDi: 'a1' })).toBeNull()
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1', primaDi: 'zz' })).toBeNull()
  })
  it('senza parziali, errore o rete giù: null', async () => {
    ctrl.tabelle.challenge_risultati = { data: [{ ...righe[0], parziali: [] }], error: null }
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1' })).toBeNull()
    ctrl.tabelle.challenge_risultati = { data: null, error: { code: '42P01' } }
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: 'u1' })).toBeNull()
    expect(await leggiMioRecord({ sesso: 'uomo', utenteId: null })).toBeNull()
  })
})

// Nascondere dalla classifica (15/12/2026): la riga dà solo la chiave, l'admin
// ritrova il risultato di quella persona.
describe('idRisultatoDellaRiga', () => {
  it('una riga manuale: l\'id è nella chiave, senza leggere niente', async () => {
    expect(await idRisultatoDellaRiga({ chiave: 'm:r9', tempo_ms: 1 }, 'uomo')).toBe('r9')
    expect(ctrl.chiamate).toHaveLength(0)
  })

  it('una persona: il suo risultato a quel tempo, il primo salvato; non quello di un altro allo stesso tempo', async () => {
    ctrl.tabelle.challenge_risultati = { data: [
      { id: 'altro', utente_id: 'u-b', tempo_ms: 400000, creato_il: '2026-12-15T08:00:00Z' },
      { id: 'dopo', utente_id: 'u-a', tempo_ms: 400000, creato_il: '2026-12-15T10:00:00Z' },
      { id: 'primo', utente_id: 'u-a', tempo_ms: 400000, creato_il: '2026-12-15T09:00:00Z' },
    ], error: null }
    expect(await idRisultatoDellaRiga({ chiave: md5('u-a'), tempo_ms: 400000 }, 'uomo')).toBe('primo')
    const filtri = ctrl.chiamate.filter(c => c.metodo === 'eq').map(c => c.args)
    expect(filtri).toEqual(expect.arrayContaining([['sesso', 'uomo'], ['nascosto', false], ['tempo_ms', 400000]]))
  })

  it('nessuno con quella chiave: null', async () => {
    ctrl.tabelle.challenge_risultati = { data: [{ id: 'x', utente_id: 'u-b', tempo_ms: 1, creato_il: '' }], error: null }
    expect(await idRisultatoDellaRiga({ chiave: md5('u-a'), tempo_ms: 1 }, 'uomo')).toBeNull()
  })
})

describe('leggiMioNome (anteprima di «Come compari», 15/12/2026)', () => {
  it('nome, cognome e nome scelto; un errore dà null, mai un\'eccezione', async () => {
    ctrl.tabelle.athletes = { data: [{ name: ' Edoardo ', surname: 'Esposito' }], error: null }
    ctrl.tabelle.challenge_persone = { data: [{ nome_classifica: 'SESPO' }], error: null }
    expect(await leggiMioNome()).toEqual({ nome: 'Edoardo', cognome: 'Esposito', nomeClassifica: 'SESPO' })
    ctrl.tabelle.challenge_persone = { data: null, error: { code: '42703' } }
    expect(await leggiMioNome()).toEqual({ nome: 'Edoardo', cognome: 'Esposito', nomeClassifica: null })
    ctrl.tabelle.athletes = { data: null, error: { message: 'Failed to fetch' } }
    expect(await leggiMioNome()).toBeNull()
  })
})
