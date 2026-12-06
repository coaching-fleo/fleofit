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
  it('elenca i nomi di esercizio ammessi', () => {
    expect(p).toContain('Wall Balls')
    expect(p).toContain('Panca piana con bilanciere')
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
  it('legge un oggetto {mosse}', () => expect(mosseDaTesto(JSON.stringify({ mosse: [m] }))).toEqual([m]))
  it('legge un array', () => expect(mosseDaTesto(JSON.stringify([m]))).toEqual([m]))
  it('toglie i fence markdown', () => expect(mosseDaTesto('```json\n{"mosse":[]}\n```')).toEqual([]))
  it('scarta le voci che non sono oggetti', () => {
    expect(mosseDaTesto(JSON.stringify([m, 'ciao', null, 3, [1], m]))).toEqual([m, m])
  })
  it('JSON rotto, forma sbagliata o testo vuoto → null', () => {
    expect(mosseDaTesto('{"mosse": [')).toBeNull()
    expect(mosseDaTesto('{"altro": 1}')).toBeNull()
    expect(mosseDaTesto('')).toBeNull()
    expect(mosseDaTesto(undefined)).toBeNull()
  })
  it('tronca a MASSIMO_MOSSE', () => {
    expect(MASSIMO_MOSSE).toBe(60)
    expect(mosseDaTesto(JSON.stringify({ mosse: Array.from({ length: 80 }, () => m) }))).toHaveLength(60)
  })
})

describe('richiestaMosseGroq', () => {
  it('chiede un oggetto JSON con la chiave mosse', () => {
    const r = richiestaMosseGroq('x', 'modello')
    expect(r.response_format).toEqual({ type: 'json_object' })
    expect(r.messages[0].content).toContain('{"mosse": [ ... ]}')
  })
})
