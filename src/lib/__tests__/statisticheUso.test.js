import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { EVENTI, PROPRIETA_COMUNI, MODELLI_ROTTE, evento, filtraInvio, modelloRotta } from '../statisticheUso'

describe('evento', () => {
  it('scarta un evento fuori elenco', () => expect(evento('cosa_a_caso', {})).toBeNull())
  it('tiene solo le proprietà dichiarate', () =>
    expect(evento('workout_creato', { categoria: 'Hyrox', da: 'ia', titolo: 'Segreto' }).proprieta)
      .toEqual({ categoria: 'Hyrox', da: 'ia' }))
  it('scarta un valore fuori elenco', () =>
    expect(evento('workout_creato', { categoria: 'Yoga' }).proprieta).toEqual({}))
  it('accetta i booleani e scarta le stringhe al loro posto', () => {
    expect(evento('workout_completato', { con_rpe: true }).proprieta).toEqual({ con_rpe: true })
    expect(evento('workout_completato', { con_rpe: 'sì' }).proprieta).toEqual({})
  })
  it('la percentuale del timer è a decine da 10 a 90', () => {
    expect(evento('timer', { passo: 'chiuso_a_meta', percentuale: 40 }).proprieta.percentuale).toBe(40)
    expect(evento('timer', { passo: 'chiuso_a_meta', percentuale: 45 }).proprieta.percentuale).toBeUndefined()
  })
  it('accesso ha motivo chiuso e metodo', () => {
    expect(evento('accesso', { passo: 'errore', motivo: 'rete' }).proprieta).toEqual({ passo: 'errore', motivo: 'rete' })
    expect(evento('accesso', { passo: 'errore', motivo: 'mario@x.it' }).proprieta).toEqual({ passo: 'errore' })
    expect(evento('accesso', { passo: 'entrato', metodo: 'apple' }).proprieta.metodo).toBe('apple')
    expect(evento('accesso', { passo: 'captcha_mostrato' }).proprieta.passo).toBe('captcha_mostrato')
  })
  it('gli imbuti hanno tutti i loro passi', () => {
    expect(EVENTI.crea_workout.proprieta.passo).toEqual(['aperto', 'primo_blocco', 'salvato', 'abbandonato'])
    expect(EVENTI.completamento.proprieta.passo).toEqual(['aperto', 'rpe_scelto', 'salvato', 'chiuso'])
    expect(EVENTI.assegna.proprieta.passo).toEqual(['foglio_aperto', 'atleti_scelti', 'assegnato', 'chiuso'])
  })
  it('ci sono tutti gli eventi della spec', () => {
    for (const n of ['schermata_vista', 'workout_creato', 'ia_generata', 'workout_assegnato', 'timer_avviato',
      'workout_completato', 'pdf_esportato', 'story_condivisa', 'tv_collegata', 'messaggio_inviato',
      'ricerca_coach', 'modello_salvato', 'come_stai_risposto', 'report_aperto', 'orologio_collegato',
      'tocchi_ripetuti', 'errore_mostrato', 'foglio_chiuso_subito', 'indietro_subito']) {
      expect(EVENTI[n], n).toBeDefined()
    }
  })
  it('le proprietà comuni sono quelle della spec', () =>
    expect(PROPRIETA_COMUNI).toEqual(['ruolo', 'piattaforma', 'desktop', 'versione', 'schermata', 'staff']))
})

describe('filtraInvio', () => {
  // `$process_person_profile: false` esce sempre (test apposito): qui si guarda il resto.
  const filtra = (e) => {
    const u = filtraInvio(e)
    if (u) delete u.properties.$process_person_profile
    return u
  }
  it('toglie impronta e indirizzi', () => {
    const e = filtra({ event: 'timer', properties: { passo: 'avviato', ruolo: 'atleta',
      $current_url: 'https://pushfit.it/workout/1', $screen_height: 800, $timezone: 'Europe/Rome',
      $browser_language: 'it', $device_model: 'iPhone15,2', $os: 'iOS', $os_version: '18.2.1', $set: { a: 1 } } })
    expect(e.properties).toEqual({ passo: 'avviato', ruolo: 'atleta', $os: 'iOS', $os_version: '18' })
  })
  it('toglie una schermata con un indirizzo vero (uuid dentro)', () => {
    const e = filtra({ event: 'schermata_vista', properties: { schermata: '/workout/3f2a6c1e-1b2c-4d5e-8f90-1234567890ab' } })
    expect(e.properties.schermata).toBeUndefined()
  })
  it('foglio_chiuso_subito accetta solo fogli dell\'elenco', () => {
    expect(filtra({ event: 'foglio_chiuso_subito', properties: { foglio: 'rpe' } }).properties.foglio).toBe('rpe')
    expect(filtra({ event: 'foglio_chiuso_subito', properties: { foglio: 'marco_rossi' } }).properties).toEqual({})
    expect(evento('foglio_chiuso_subito', { foglio: 'marco_rossi' }).proprieta).toEqual({})
  })
  it('errore_mostrato non porta più un codice', () =>
    expect(evento('errore_mostrato', { codice: 'rete' }).proprieta).toEqual({}))
  it('le proprietà tecniche: email, testi lunghi e oggetti non passano', () => {
    const p = (properties) => filtra({ event: 'timer', properties }).properties
    expect(p({ distinct_id: 'mario@x.it' })).toEqual({})
    expect(p({ $session_id: 'a@b' })).toEqual({})
    expect(p({ $lib: 'x'.repeat(500) })).toEqual({})
    expect(p({ $lib: { a: 1 } })).toEqual({})
    expect(p({ $lib: 'web', $time: 1.7 })).toEqual({ $lib: 'web', $time: 1.7 })
  })
  it('mai profili persona: $process_person_profile esce sempre falso', () => {
    // posthog-js 1.458 lo mette su ogni evento; tolto, il server crea un profilo per ogni id anonimo.
    const p = (properties) => filtraInvio({ event: 'timer', properties }).properties
    expect(p({ $process_person_profile: false })).toEqual({ $process_person_profile: false })
    expect(p({ $process_person_profile: true })).toEqual({ $process_person_profile: false })
    expect(p({})).toEqual({ $process_person_profile: false })
  })
  it('toglie una proprietà nuova sconosciuta', () =>
    expect(filtra({ event: 'timer', properties: { $nuova_di_posthog: 'x' } }).properties).toEqual({}))
  it('tiene gli id tecnici anche se sono uuid', () => {
    const id = '3f2a6c1e-1b2c-4d5e-8f90-1234567890ab'
    const e = filtra({ event: 'timer', properties: { distinct_id: id, $session_id: id } })
    expect(e.properties).toEqual({ distinct_id: id, $session_id: id })
  })
  it('toglie $set e $set_once e valida i valori comuni', () => {
    const e = filtra({ event: 'timer', $set: { a: 1 }, $set_once: { b: 1 },
      properties: { ruolo: 'pincopallo', piattaforma: 'ios', versione: '1.2.7', desktop: false, staff: 'x' } })
    expect(e.$set).toBeUndefined()
    expect(e.$set_once).toBeUndefined()
    expect(e.properties).toEqual({ piattaforma: 'ios', versione: '1.2.7', desktop: false })
  })
  it('scarta un evento fuori elenco', () =>
    expect(filtra({ event: '$autocapture', properties: {} })).toBeNull())
})

describe('modelloRotta', () => {
  it('riduce gli id ai modelli', () => {
    expect(modelloRotta('/athletes/9b1c0000-0000-4000-8000-000000000000')).toBe('/athletes/:id')
    expect(modelloRotta('/team/1/sfida/2')).toBe('/team/:id/sfida/:sfidaId')
    expect(modelloRotta('/')).toBe('/')
    expect(modelloRotta('/profile')).toBe('/profile/:sezione?')
    expect(modelloRotta('/scheletri/sk-1/riproponi')).toBe('/scheletri/:id/riproponi')
  })
  it('una rotta sconosciuta è «altro»', () => expect(modelloRotta('/boh')).toBe('altro'))
})

describe('le rotte di App.jsx', () => {
  // Una <Route> nuova dimenticata in MODELLI_ROTTE finisce nelle statistiche come
  // «altro», senza errori: questo test lo dice subito.
  it('ogni path di App.jsx (tranne `*`) è in MODELLI_ROTTE', () => {
    const app = readFileSync('src/App.jsx', 'utf8')
    const percorsi = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== '*')
    expect(percorsi.length).toBeGreaterThan(30)
    const mancanti = percorsi.filter((p) => !MODELLI_ROTTE.includes(p))
    expect(mancanti).toEqual([])
  })
})
