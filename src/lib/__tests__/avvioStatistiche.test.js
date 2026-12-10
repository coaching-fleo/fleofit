import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  avviaStatistiche, traccia, impostaUtenteStatistiche, ruoloPerStatistiche, azzeraStatistiche,
  _impostaCaricatore, _impostaPerTest, _codaStatistiche, ACCESSO_MISURATO, CHIAVE_PROGETTO, misuraAccesso,
  impostaRifiutoStatistiche, statisticheRifiutate, rifiutoDalBrowser, ritornoDaOAuth,
  segnaAttesaGoogle, togliAttesaGoogle, consumaRitornoGoogle,
} from '../avvioStatistiche'
import { filtraInvio } from '../statisticheUso'

// L'interruttore `analisi_uso`: lo stato lo decide ogni test (default 'tutti').
// `funzioneVisibile` resta quella vera.
vi.mock('../funzioniApp', async (importOriginal) => {
  const vero = await importOriginal()
  return { ...vero, statoFunzione: async () => globalThis.statoAnalisi ?? 'tutti' }
})

const PROD = { PROD: true, MODE: 'production', VITE_DEMO: undefined }

// Un PostHog finto: registra init, capture, identify.
function fintoPostHog() {
  const ph = { init: vi.fn(), capture: vi.fn(), identify: vi.fn(), alias: vi.fn(), group: vi.fn(), reset: vi.fn() }
  return ph
}

let ph
let caricatore
const attendi = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  azzeraStatistiche()
  localStorage.removeItem('pushfit_statistiche_no')
  // Su una rotta fuori misura: qui si contano gli eventi chiamati dal test, non la
  // `schermata_vista` che `impostaUtenteStatistiche` manda per la schermata di
  // adesso (quella ha i suoi test in src/__tests__/SchermataVistaPrima.test.jsx).
  window.history.pushState({}, '', '/tv')
  globalThis.statoAnalisi = undefined
  ph = fintoPostHog()
  caricatore = vi.fn(async () => ({ default: ph }))
  _impostaCaricatore(caricatore)
  _impostaPerTest({ env: PROD, chiave: 'phc_prova', accessoMisurato: false })
})

const atleta = { ruolo: 'atleta', ruoloReale: 'athlete', email: 'a@x.it' }

describe('avviaStatistiche', () => {
  it('le costanti di partenza: chiave del progetto e accesso non misurato', () => {
    expect(CHIAVE_PROGETTO).toMatch(/^phc_\w+$/)
    expect(ACCESSO_MISURATO).toBe(false)
  })

  it('spento nei test: null, nessun import', async () => {
    _impostaPerTest({ env: { PROD: false, MODE: 'test' } })
    impostaUtenteStatistiche(atleta)
    expect(await avviaStatistiche()).toBeNull()
    await attendi()
    expect(caricatore).not.toHaveBeenCalled()
  })

  it('spento nell\'ambiente di prova (demo): null, nessun import', async () => {
    _impostaPerTest({ env: { ...PROD, VITE_DEMO: '1' } })
    impostaUtenteStatistiche(atleta)
    expect(await avviaStatistiche()).toBeNull()
    await attendi()
    expect(caricatore).not.toHaveBeenCalled()
  })

  it('senza chiave di progetto: null, nessun import', async () => {
    _impostaPerTest({ chiave: '' })
    impostaUtenteStatistiche(atleta)
    expect(await avviaStatistiche()).toBeNull()
    await attendi()
    expect(caricatore).not.toHaveBeenCalled()
  })

  it('la init è anonima e senza raccolta automatica; identify mai', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    expect(await avviaStatistiche()).toBe(ph)
    expect(ph.init).toHaveBeenCalledTimes(1)
    const [chiave, opzioni] = ph.init.mock.calls[0]
    expect(chiave).toBe('phc_prova')
    expect(opzioni).toMatchObject({
      api_host: 'https://eu.i.posthog.com',
      persistence: 'memory',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
    })
    expect(opzioni.before_send).toBe(filtraInvio)
    traccia('timer', { passo: 'avviato' })
    expect(ph.capture).toHaveBeenCalledTimes(1)
    expect(ph.identify).not.toHaveBeenCalled()
    expect(ph.alias).not.toHaveBeenCalled()
    expect(ph.group).not.toHaveBeenCalled()
  })

  it('una sola init anche chiamata più volte', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await Promise.all([avviaStatistiche(), avviaStatistiche()])
    expect(caricatore).toHaveBeenCalledTimes(1)
    expect(ph.init).toHaveBeenCalledTimes(1)
  })

  it('PostHog che non si carica: null, e traccia non lancia', async () => {
    _impostaCaricatore(async () => { throw new Error('rete') })
    impostaUtenteStatistiche(atleta)
    await attendi()
    expect(await avviaStatistiche()).toBeNull()
    expect(() => traccia('timer', { passo: 'avviato' })).not.toThrow()
  })

  it('una capture che lancia non rompe traccia', async () => {
    ph.capture.mockImplementation(() => { throw new Error('rotto') })
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    expect(() => traccia('timer', { passo: 'avviato' })).not.toThrow()
  })

  it('una capture che lancia nella coda non ferma le altre', async () => {
    ph.capture.mockImplementationOnce(() => { throw new Error('rotto') })
    impostaUtenteStatistiche(atleta)
    traccia('timer', { passo: 'avviato' })
    traccia('timer', { passo: 'finito' })
    await attendi()
    expect(await avviaStatistiche()).toBe(ph)
    expect(ph.capture).toHaveBeenCalledTimes(2)
    expect(_codaStatistiche()).toBe(0)
  })
})

describe('traccia', () => {
  it('interruttore spento: nessuna capture, la coda si svuota, PostHog non si scarica', async () => {
    globalThis.statoAnalisi = 'spenta'
    impostaUtenteStatistiche(atleta)
    traccia('timer', { passo: 'avviato' })
    avviaStatistiche()
    await attendi()
    traccia('timer', { passo: 'finito' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(_codaStatistiche()).toBe(0)
    expect(caricatore).not.toHaveBeenCalled()
  })

  it('interruttore a admin: decide il ruolo VERO (admin che simula l\'atleta)', async () => {
    globalThis.statoAnalisi = 'admin'
    impostaUtenteStatistiche({ ruolo: 'atleta', ruoloReale: 'admin', email: 'boss@x.it' })
    await attendi()
    await avviaStatistiche()
    traccia('timer', { passo: 'avviato' })
    expect(ph.capture).toHaveBeenCalledTimes(1)
    const [nome, proprieta] = ph.capture.mock.calls[0]
    expect(nome).toBe('timer')
    expect(proprieta).toMatchObject({ passo: 'avviato', ruolo: 'atleta', staff: true })
  })

  it('interruttore a admin: conta anche un coach dello staff (spec §5)', async () => {
    globalThis.statoAnalisi = 'admin'
    impostaUtenteStatistiche({ ruolo: 'coach', ruoloReale: 'coach', email: 'c@x.it' })
    await attendi()
    await avviaStatistiche()
    traccia('timer', { passo: 'avviato' })
    expect(ph.capture).toHaveBeenCalledTimes(1)
  })

  it('interruttore a admin: un atleta vero non parte', async () => {
    globalThis.statoAnalisi = 'admin'
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    traccia('timer', { passo: 'avviato' })
    expect(ph.capture).not.toHaveBeenCalled()
    expect(caricatore).not.toHaveBeenCalled()
  })

  it('le proprietà comuni ci sono tutte', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    window.history.pushState({}, '', '/workout/3f2a6c1e-1b2c-4d5e-8f90-1234567890ab')
    traccia('timer', { passo: 'avviato', segreto: 'Mario' })
    window.history.pushState({}, '', '/')
    const proprieta = ph.capture.mock.calls[0][1]
    expect(proprieta).toEqual({
      passo: 'avviato', ruolo: 'atleta', staff: false, piattaforma: 'web',
      desktop: false, versione: 'web', schermata: '/workout/:id',
    })
  })

  it('il percorso passato a traccia decide la schermata (quella appena lasciata), sempre come modello', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    window.history.pushState({}, '', '/calendar')
    traccia('indietro_subito', {}, '/athletes/3f2a6c1e-1b2c-4d5e-8f90-1234567890ab')
    traccia('indietro_subito', {}, null)
    window.history.pushState({}, '', '/')
    expect(ph.capture.mock.calls[0][1].schermata).toBe('/athletes/:id')
    expect(ph.capture.mock.calls[1][1].schermata).toBe('/calendar')
  })

  it('desktop solo con lo schermo largo E un ruolo staff', async () => {
    const vero = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true }))
    try {
      impostaUtenteStatistiche({ ruolo: 'coach', ruoloReale: 'coach', email: 'c@x.it' })
      await attendi()
      await avviaStatistiche()
      traccia('timer', { passo: 'avviato' })
      expect(ph.capture.mock.calls[0][1].desktop).toBe(true)
      impostaUtenteStatistiche({ ruolo: 'atleta', ruoloReale: 'admin', email: 'boss@x.it' })
      await attendi()
      traccia('timer', { passo: 'avviato' })
      expect(ph.capture.mock.calls[1][1].desktop).toBe(false)
    } finally {
      window.matchMedia = vero
    }
  })

  it('desktop mai sul nativo, anche con lo schermo largo (iPad, come useDesktop)', async () => {
    const vero = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true }))
    const { Capacitor } = await import('@capacitor/core')
    try {
      impostaUtenteStatistiche({ ruolo: 'coach', ruoloReale: 'coach', email: 'c@x.it' })
      await attendi()
      await avviaStatistiche()
      const nativo = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
      traccia('timer', { passo: 'avviato' })
      nativo.mockRestore()
      expect(ph.capture.mock.calls[0][1].desktop).toBe(false)
    } finally {
      window.matchMedia = vero
    }
  })

  it('demo@fleofit.it non manda mai niente, anche con «tutti»', async () => {
    // Prima un altro account, così PostHog è pronto e l'interruttore letto:
    // a fermare demo deve essere traccia, non la mancanza di PostHog.
    impostaUtenteStatistiche({ ruolo: 'admin', ruoloReale: 'admin', email: 'boss@x.it' })
    await attendi()
    await avviaStatistiche()
    impostaUtenteStatistiche({ ruolo: 'admin', ruoloReale: 'admin', email: 'demo@fleofit.it' })
    await attendi()
    traccia('timer', { passo: 'avviato' })
    traccia('accesso', { passo: 'aperto' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
  })

  it('misuraAccesso dice se l\'imbuto d\'accesso è misurato (per il segno di Google)', () => {
    expect(misuraAccesso()).toBe(false)
    _impostaPerTest({ accessoMisurato: true })
    expect(misuraAccesso()).toBe(true)
  })

  it('accesso con ACCESSO_MISURATO falso: niente', async () => {
    await avviaStatistiche()
    traccia('accesso', { passo: 'aperto' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(_codaStatistiche()).toBe(0)
  })

  it('accesso con ACCESSO_MISURATO vero e nessun utente: parte come ospite', async () => {
    _impostaPerTest({ accessoMisurato: true })
    traccia('accesso', { passo: 'aperto' })
    await avviaStatistiche()
    expect(ph.capture).toHaveBeenCalledTimes(1)
    const [nome, proprieta] = ph.capture.mock.calls[0]
    expect(nome).toBe('accesso')
    expect(proprieta).toMatchObject({ passo: 'aperto', ruolo: 'ospite', staff: false })
  })

  it('60 eventi prima dell\'avvio: ne partono 50, gli ultimi', async () => {
    impostaUtenteStatistiche(atleta)
    for (let i = 0; i < 60; i++) traccia('timer', { passo: 'avviato', percentuale: (i % 9 + 1) * 10 })
    expect(_codaStatistiche()).toBe(50)
    avviaStatistiche()
    await vi.waitFor(() => expect(ph.capture).toHaveBeenCalledTimes(50))
    const percentuali = ph.capture.mock.calls.map(([, p]) => p.percentuale)
    const attese = Array.from({ length: 50 }, (_, k) => ((k + 10) % 9 + 1) * 10)
    expect(percentuali).toEqual(attese)
    expect(_codaStatistiche()).toBe(0)
  })

  it('dopo il logout traccia non parte', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    impostaUtenteStatistiche({ ruolo: 'ospite', ruoloReale: null, email: null })
    traccia('timer', { passo: 'avviato' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
    // id anonimo nuovo: chi entra dopo non è legato a chi è uscito
    expect(ph.reset).toHaveBeenCalled()
  })

  it('nessun utente impostato: traccia non parte', async () => {
    await avviaStatistiche()
    traccia('timer', { passo: 'avviato' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(_codaStatistiche()).toBe(0)
  })

  it('un evento fuori elenco non parte', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    traccia('evento_inventato', { a: 1 })
    expect(ph.capture).not.toHaveBeenCalled()
  })
})

// Perché questi test esistono (10/12/2026)
// ───────────────────────────────────────
// Il banner non serve finché le statistiche restano minime (linee guida del
// Garante 2021): niente scritto sul dispositivo per misurare, nessun gruppo così
// piccolo da riconoscere la persona, e la possibilità di opporsi (art. 21 GDPR).
describe('🔒 privacy: opporsi, admin come coach, niente sul dispositivo', () => {
  it('un admin esce come «coach»', async () => {
    impostaUtenteStatistiche({ ruolo: 'admin', ruoloReale: 'admin', email: 'boss@x.it' })
    await attendi()
    await avviaStatistiche()
    traccia('pdf_esportato')
    await attendi()
    expect(ph.capture).toHaveBeenCalledWith('pdf_esportato', expect.objectContaining({ ruolo: 'coach' }))
  })

  it('con il no in Impostazioni PostHog non si scarica e niente resta in coda', async () => {
    impostaRifiutoStatistiche(true)
    expect(statisticheRifiutate()).toBe(true)
    impostaUtenteStatistiche(atleta)
    await attendi()
    expect(await avviaStatistiche()).toBeNull()
    traccia('timer', { passo: 'avviato' })
    await attendi()
    expect(caricatore).not.toHaveBeenCalled()
    expect(_codaStatistiche()).toBe(0)
  })

  it('il no dato a metà apertura ferma gli invii e PostHog dimentica l\'id', async () => {
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    impostaRifiutoStatistiche(true)
    traccia('timer', { passo: 'avviato' })
    await attendi()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(ph.reset).toHaveBeenCalled()
  })

  it('tolto il no, si riparte', async () => {
    impostaRifiutoStatistiche(true)
    impostaUtenteStatistiche(atleta)
    await attendi()
    await avviaStatistiche()
    impostaRifiutoStatistiche(false)
    await attendi()
    await attendi()
    traccia('timer', { passo: 'avviato' })
    await attendi()
    expect(ph.capture).toHaveBeenCalledWith('timer', expect.objectContaining({ passo: 'avviato' }))
  })

  it('il segnale del browser (GPC, Do Not Track) vale come no', () => {
    expect(rifiutoDalBrowser({ globalPrivacyControl: true })).toBe(true)
    expect(rifiutoDalBrowser({ doNotTrack: '1' })).toBe(true)
    expect(rifiutoDalBrowser({ doNotTrack: '0' })).toBe(false)
    expect(rifiutoDalBrowser({})).toBe(false)
    expect(rifiutoDalBrowser(undefined)).toBe(false)
  })

  it('il ritorno da Google si riconosce dall\'hash con provider_token, non da conferma email o recupero', () => {
    expect(ritornoDaOAuth('#access_token=a&expires_in=3600&provider_token=b&refresh_token=c&token_type=bearer')).toBe(true)
    expect(ritornoDaOAuth('#access_token=a&refresh_token=c&type=recovery')).toBe(false)
    expect(ritornoDaOAuth('#access_token=a&refresh_token=c&type=signup')).toBe(false)
    expect(ritornoDaOAuth('')).toBe(false)
    expect(ritornoDaOAuth(undefined)).toBe(false)
  })

  it('l\'attesa di Google vale una volta sola, e solo con l\'imbuto misurato', () => {
    segnaAttesaGoogle()
    expect(consumaRitornoGoogle()).toBe(false)
    _impostaPerTest({ accessoMisurato: true })
    segnaAttesaGoogle()
    expect(consumaRitornoGoogle()).toBe(true)
    expect(consumaRitornoGoogle()).toBe(false)
    segnaAttesaGoogle()
    togliAttesaGoogle()
    expect(consumaRitornoGoogle()).toBe(false)
  })

  it('🔴 nel codice dell\'app nessuno scrive in sessionStorage per le statistiche', () => {
    const sorgente = readFileSync(join(__dirname, '../../pages/Login.jsx'), 'utf8')
    expect(sorgente).not.toMatch(/sessionStorage\.setItem/)
    expect(sorgente).not.toContain('pushfit_accesso_google')
  })
})

describe('ruoloPerStatistiche', () => {
  it('traduce i ruoli dell\'app', () => {
    expect(ruoloPerStatistiche('athlete')).toBe('atleta')
    expect(ruoloPerStatistiche('coach')).toBe('coach')
    expect(ruoloPerStatistiche('admin')).toBe('coach')
    expect(ruoloPerStatistiche(null)).toBe('ospite')
    expect(ruoloPerStatistiche('boh')).toBe('ospite')
  })
})

describe('peso di index', () => {
  // `avvioStatistiche` sta in index (lo importano main.jsx e App.jsx): posthog-js e
  // l'elenco degli eventi devono restare nei chunk pigri, o index passa i 620 KB.
  it('avvioStatistiche non importa in testa posthog-js né il motore', () => {
    const testa = readFileSync('src/lib/avvioStatistiche.js', 'utf8')
      .split('\n').filter((r) => /^\s*import\s/.test(r)).join('\n')
    expect(testa).not.toMatch(/posthog-js|statisticheUso|motoreStatistiche/)
  })

  it('nessun altro file importa posthog-js', () => {
    const file = []
    const giro = (d) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n)
        if (statSync(p).isDirectory()) { if (n !== '__tests__') giro(p) }
        else if (/\.(js|jsx|ts|tsx)$/.test(n)) file.push(p)
      }
    }
    giro('src')
    const chi = file.filter((p) => readFileSync(p, 'utf8').includes("'posthog-js"))
    expect(chi).toEqual([join('src', 'lib', 'avvioStatistiche.js')])
  })
})

describe('modo a secco', () => {
  let info
  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {})
    localStorage.setItem('pushfit_statistiche_secco', '1')
  })
  afterEach(() => { info.mockRestore(); localStorage.removeItem('pushfit_statistiche_secco') })

  const DEV = { PROD: false, DEV: true, MODE: 'development' }

  it('in sviluppo, senza chiave: console.info dell\'evento filtrato, PostHog mai caricato', async () => {
    _impostaPerTest({ env: DEV, chiave: '' })
    impostaUtenteStatistiche(atleta)
    traccia('timer', { passo: 'avviato', segreto: 'x' })
    await new Promise((r) => setTimeout(r, 20))
    expect(caricatore).not.toHaveBeenCalled()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(info).toHaveBeenCalledTimes(1)
    const [, nome, props] = info.mock.calls[0]
    expect(nome).toBe('timer')
    expect(props.ruolo).toBe('atleta')
    expect(props.$process_person_profile).toBe(false)
    expect(JSON.stringify(props)).not.toContain('segreto')
  })

  it('un evento fuori elenco non stampa niente', async () => {
    _impostaPerTest({ env: DEV, chiave: '' })
    impostaUtenteStatistiche(atleta)
    traccia('evento_inventato', {})
    await new Promise((r) => setTimeout(r, 20))
    expect(info).not.toHaveBeenCalled()
  })

  it('demo@fleofit.it non stampa', async () => {
    _impostaPerTest({ env: DEV, chiave: '' })
    impostaUtenteStatistiche({ ruolo: 'atleta', ruoloReale: 'athlete', email: 'demo@fleofit.it' })
    traccia('timer', { passo: 'avviato' })
    await new Promise((r) => setTimeout(r, 20))
    expect(info).not.toHaveBeenCalled()
  })

  it('in produzione la chiave locale non fa niente', async () => {
    _impostaPerTest({ env: { ...PROD, DEV: false }, chiave: '' })
    impostaUtenteStatistiche(atleta)
    traccia('timer', { passo: 'avviato' })
    await new Promise((r) => setTimeout(r, 20))
    expect(info).not.toHaveBeenCalled()
  })
})
