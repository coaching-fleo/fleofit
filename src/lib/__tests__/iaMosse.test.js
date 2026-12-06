import { describe, it, expect } from 'vitest'
import { HYROX_EXERCISES } from '../esercizi'
import { ESERCIZI_GYM } from '../eserciziGym'
import { promptMosse, mosseDaTesto, richiestaMosseGroq, MASSIMO_MOSSE } from '../../../supabase/functions/ai-workout/regole.ts'
import { ESERCIZI_HYROX_AMMESSI, ESERCIZI_GYM_AMMESSI } from '../../../supabase/functions/ai-workout/eserciziAmmessi.ts'

const settimana = [
  { giorno: 0, categoria: 'Hyrox', contenuto: [{ type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [{ name: 'Sled Push', meters: '50m', kg: '100' }] }] },
  { giorno: 2, seduta: 1, categoria: 'Running', contenuto: [{ type: 'run', duration: '5 km', pace: '4:30 /km' }] },
]

describe('promptMosse', () => {
  const p = promptMosse(settimana, '+10% di intensità, mercoledì la slitta diventa burpees')
  it('porta la frase del coach e la settimana', () => {
    expect(p).toContain('+10% di intensità, mercoledì la slitta diventa burpees')
    expect(p).toContain('"Sled Push"')
    expect(p).toContain('"seduta":1')
  })
  it('descrive le cinque mosse', () => {
    for (const t of ['valore', 'esercizio', 'tipo', 'aggiungi', 'togli']) expect(p).toContain(`"tipo": "${t}"`)
  })
  it('vieta di inventare workout e giorni', () => {
    expect(p).toMatch(/non inventare (nessun )?workout/i)
    expect(p).toMatch(/giorni/i)
  })
  it('sulle percentuali dice di restituire percento e non calcolare', () => {
    expect(p).toContain('percento')
    expect(p).toMatch(/non calcolare/i)
    expect(p).toMatch(/zone|Z1/)
  })
  it('insegna seduta, tratti delle ripetute e il tipo obbligatorio di ciò che si aggiunge', () => {
    expect(p).toContain('seduta')
    expect(p).toMatch(/tratto/i)
    expect(p).toMatch(/scartat/i)
  })
  it('dice di copiare "seduta" dal JSON quando c\'è, e di ometterla quando non c\'è', () => {
    // La riga di "seduta" in «COME CI SI RIFERISCE»: copiarla quando c'è, ometterla quando no.
    const riga = p.match(/- "seduta":[\s\S]*?(?=\n- ")/)?.[0] || ''
    expect(riga).toMatch(/copia[^.]*identic/i)
    expect(riga).toMatch(/JSON/)
    expect(riga).toMatch(/non scriverla|ometti/i)
  })
  it('elenca i nomi di esercizio ammessi', () => {
    expect(p).toContain('Wall Balls')
    expect(p).toContain('Panca piana con bilanciere')
  })
  it('dice che blocco ed esercizio sono posizioni in "contenuto", con le categorie come nel JSON', () => {
    expect(p).toMatch(/"blocco"[^\n]*"contenuto"/)
    expect(p).toMatch(/"esercizio"[^\n]*(exercises|esercizi)/)
    expect(p).toContain('"Running"')
    expect(p).not.toMatch(/in "blocks"|in "steps"|in "gym"/)
  })
  it('chiede solo JSON', () => {
    expect(p).toMatch(/ESCLUSIVAMENTE/)
  })
})

describe('i nomi ammessi seguono il picker', () => {
  it('la copia della Edge Function coincide con le liste dell\'app', () => {
    expect(ESERCIZI_HYROX_AMMESSI).toEqual(HYROX_EXERCISES)
    expect(ESERCIZI_GYM_AMMESSI).toEqual(ESERCIZI_GYM.map(e => e.nome))
  })
})

describe('mosseDaTesto', () => {
  const m = { tipo: 'togli', giorno: 1, blocco: 0 }
  it('legge un oggetto {mosse}', () => expect(mosseDaTesto(JSON.stringify({ mosse: [m] }))).toEqual({ mosse: [m], troncate: 0 }))
  it('legge un array', () => expect(mosseDaTesto(JSON.stringify([m]))).toEqual({ mosse: [m], troncate: 0 }))
  it('toglie i fence markdown', () => expect(mosseDaTesto('```json\n{"mosse":[]}\n```')).toEqual({ mosse: [], troncate: 0 }))
  it('scarta le voci che non sono oggetti', () => {
    expect(mosseDaTesto(JSON.stringify([m, 'ciao', null, 3, [1], m]))).toEqual({ mosse: [m, m], troncate: 0 })
  })
  it('JSON rotto, forma sbagliata o testo vuoto → null', () => {
    expect(mosseDaTesto('{"mosse": [')).toBeNull()
    expect(mosseDaTesto('{"altro": 1}')).toBeNull()
    expect(mosseDaTesto('')).toBeNull()
    expect(mosseDaTesto(undefined)).toBeNull()
  })
  it('80 mosse passano intere', () => {
    expect(MASSIMO_MOSSE).toBe(200)
    const r = mosseDaTesto(JSON.stringify({ mosse: Array.from({ length: 80 }, () => m) }))
    expect(r.mosse).toHaveLength(80)
    expect(r.troncate).toBe(0)
  })
  it('250 mosse → 200 e troncate 50', () => {
    const r = mosseDaTesto(JSON.stringify({ mosse: Array.from({ length: 250 }, () => m) }))
    expect(r.mosse).toHaveLength(200)
    expect(r.troncate).toBe(50)
  })
})

describe('richiestaMosseGroq', () => {
  it('chiede un oggetto JSON con la chiave mosse', () => {
    const r = richiestaMosseGroq('x', 'modello')
    expect(r.response_format).toEqual({ type: 'json_object' })
    expect(r.messages[0].content).toContain('{"mosse": [ ... ]}')
  })
})
