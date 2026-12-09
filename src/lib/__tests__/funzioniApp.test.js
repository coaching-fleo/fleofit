import { describe, it, expect, vi, beforeEach } from 'vitest'

// Gli interruttori delle funzioni (06/11/2026). setup.js li finge sempre accesi:
// qui si prova il modulo vero, con un finto Supabase che risponde come vogliamo.
vi.unmock('../funzioniApp')

const ctrl = vi.hoisted(() => ({ risposta: { data: null, error: null }, lancia: false, letture: 0, sessione: { user: { id: 'u1' } }, ascolti: [] }))
vi.mock('../../supabaseClient', () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: ctrl.sessione }, error: null }),
    onAuthStateChange: (fn) => {
      ctrl.ascolti.push(fn)
      return { data: { subscription: { unsubscribe: () => { ctrl.ascolti = ctrl.ascolti.filter(f => f !== fn) } } } }
    },
  },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => {
    ctrl.letture += 1
    if (ctrl.lancia) throw new Error('rete assente')
    return ctrl.risposta
  } }) }) }),
} }))

const { funzioneVisibile, statoFunzione, statoNoto, funzioneAttiva, impostaRuoloFunzioni, azzeraFunzioni } = await import('../funzioniApp')

beforeEach(() => {
  azzeraFunzioni()
  localStorage.clear()
  ctrl.risposta = { data: null, error: null }
  ctrl.lancia = false
  ctrl.letture = 0
  ctrl.sessione = { user: { id: 'u1' } }
  ctrl.ascolti = []
})

describe('funzioneVisibile', () => {
  it('«tutti» la mostra a ogni ruolo', () => {
    for (const r of ['athlete', 'coach', 'admin', null]) expect(funzioneVisibile('tutti', r)).toBe(true)
  })
  it('«admin» la mostra solo agli admin', () => {
    expect(funzioneVisibile('admin', 'admin')).toBe(true)
    expect(funzioneVisibile('admin', 'coach')).toBe(false)
    expect(funzioneVisibile('admin', 'athlete')).toBe(false)
    expect(funzioneVisibile('admin', null)).toBe(false)
  })
  it('«spenta» e ogni valore sconosciuto la nascondono', () => {
    for (const s of ['spenta', undefined, null, 'TUTTI', 'si']) expect(funzioneVisibile(s, 'admin')).toBe(false)
  })
})

describe('statoFunzione senza sessione (il Login)', () => {
  it('registrazione_aperta si legge subito, senza aspettare l\'accesso', async () => {
    ctrl.sessione = null
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    expect(await statoFunzione('registrazione_aperta')).toBe('tutti')
    expect(ctrl.letture).toBe(1)
    expect(ctrl.ascolti).toHaveLength(0)
  })
  it('le altre funzioni restano chiuse senza accesso: niente lettura, ultima risposta salvata', async () => {
    vi.useFakeTimers()
    ctrl.sessione = null
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    const p = statoFunzione('scarpe')
    await vi.advanceTimersByTimeAsync(10001)
    expect(await p).toBe('spenta')
    expect(ctrl.letture).toBe(0)
    vi.useRealTimers()
  })
})

describe('statoFunzione', () => {
  it('legge la riga e la ricorda per il resto dell\'avvio', async () => {
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    expect(await statoFunzione('scarpe')).toBe('tutti')
    expect(await statoFunzione('scarpe')).toBe('tutti')
    expect(ctrl.letture).toBe(1)
  })
  it('riga assente = spenta', async () => {
    expect(await statoFunzione('scarpe')).toBe('spenta')
  })
  it('uno stato che non conosce = spenta', async () => {
    ctrl.risposta = { data: { stato: 'acceso' }, error: null }
    expect(await statoFunzione('scarpe')).toBe('spenta')
  })
  it('database che non risponde e nessuna risposta salvata = spenta', async () => {
    ctrl.risposta = { data: null, error: { code: 'PGRST205' } }
    expect(await statoFunzione('scarpe')).toBe('spenta')
    azzeraFunzioni(); ctrl.lancia = true
    expect(await statoFunzione('scarpe')).toBe('spenta')
  })
  it('senza rete usa l\'ultima risposta salvata su questo dispositivo', async () => {
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    await statoFunzione('scarpe')
    azzeraFunzioni(); ctrl.lancia = true
    expect(await statoFunzione('scarpe')).toBe('tutti')
  })
  it('una funzione spenta dopo essere stata accesa si spegne anche nella memoria', async () => {
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    await statoFunzione('scarpe')
    azzeraFunzioni(); ctrl.risposta = { data: { stato: 'spenta' }, error: null }
    await statoFunzione('scarpe')
    azzeraFunzioni(); ctrl.lancia = true
    expect(await statoFunzione('scarpe')).toBe('spenta')
  })
})

// 03/12/2026: all'avvio l'app entra con la sessione salvata mentre quella vera
// si carica; una lettura partita in quel momento arrivava SENZA accesso, la
// policy (solo `authenticated`) rispondeva [] e l'app salvava «spenta».
describe('statoFunzione senza accesso', () => {
  it('aspetta l\'accesso prima di leggere', async () => {
    ctrl.sessione = null
    ctrl.risposta = { data: { stato: 'tutti' }, error: null }
    const p = statoFunzione('apple_watch')
    await new Promise(r => setTimeout(r, 0))
    expect(ctrl.letture).toBe(0)
    ctrl.sessione = { user: { id: 'u1' } }
    ctrl.ascolti.forEach(f => f('SIGNED_IN', ctrl.sessione))
    expect(await p).toBe('tutti')
    expect(ctrl.letture).toBe(1)
    expect(ctrl.ascolti).toHaveLength(0)
  })
  it('se l\'accesso non arriva: ultima risposta salvata, niente scritto, e la volta dopo riprova', async () => {
    vi.useFakeTimers()
    try {
      ctrl.sessione = null
      localStorage.setItem('pushfit_funzioni', JSON.stringify({ apple_watch: 'admin' }))
      const p = statoFunzione('apple_watch')
      await vi.advanceTimersByTimeAsync(15000)
      expect(await p).toBe('admin')
      expect(ctrl.letture).toBe(0)
      expect(JSON.parse(localStorage.getItem('pushfit_funzioni'))).toEqual({ apple_watch: 'admin' })
      ctrl.sessione = { user: { id: 'u1' } }
      ctrl.risposta = { data: { stato: 'tutti' }, error: null }
      expect(await statoFunzione('apple_watch')).toBe('tutti')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('funzioneAttiva', () => {
  it('usa il ruolo impostato da chi tiene AuthContext', async () => {
    ctrl.risposta = { data: { stato: 'admin' }, error: null }
    impostaRuoloFunzioni('athlete')
    expect(await funzioneAttiva('scarpe')).toBe(false)
    impostaRuoloFunzioni('admin')
    expect(await funzioneAttiva('scarpe')).toBe(true)
  })
})

describe('statoNoto', () => {
  it('null finché la lettura non è finita, poi lo stato letto', async () => {
    ctrl.risposta = { data: { stato: 'admin' }, error: null }
    expect(statoNoto('scarpe')).toBeNull()
    const p = statoFunzione('scarpe')
    expect(statoNoto('scarpe')).toBeNull()
    await p
    expect(statoNoto('scarpe')).toBe('admin')
  })
})
