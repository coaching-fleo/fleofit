import { describe, it, expect } from 'vitest'
import { CATEGORIE_IA, promptPiu, piuDaTesto, richiestaPiuGroq, MASSIMO_WORKOUT_PIU, LUNGHEZZA_MASSIMA_FRASE } from '../../../supabase/functions/ai-workout/regole.ts'

describe('promptPiu', () => {
  const p = promptPiu('martedì SkiErg 1000 m', '2026-12-08')
  it('porta la frase', () => {
    expect(p).toContain('martedì SkiErg 1000 m')
  })
  it('scrive la data di oggi col giorno della settimana giusto', () => {
    expect(promptPiu('x', '2026-12-08')).toContain('Oggi è martedì 2026-12-08')
    expect(promptPiu('x', '2026-12-13')).toContain('Oggi è domenica 2026-12-13')
  })
  it('nella riga del formato ci sono tutte le categorie (5-bis)', () => {
    const riga = p.split('\n').find(l => l.startsWith('{"workout"'))
    const elenco = riga.match(/"categoria":"([^"]*)"/)[1].split('|')
    expect(elenco).toEqual(Object.keys(CATEGORIE_IA))
    for (const c of Object.values(CATEGORIE_IA)) expect(riga).toContain(c.chiave)
  })
  it('include le istruzioni di OGNI categoria (regola 5-bis)', () => {
    for (const [nome, c] of Object.entries(CATEGORIE_IA)) {
      expect(p, nome).toContain(c.istruzioni)
    }
  })
  it('dice le regole e il formato', () => {
    expect(p).toContain('aggiunte')
    expect(p).toContain('giornoDaIA')
    expect(p).toContain('nonCapito')
    expect(p).toContain(String(MASSIMO_WORKOUT_PIU))
  })
  it('le istruzioni di formato di ogni categoria valgono solo per "contenuto"', () => {
    // Le istruzioni di categoria dicono «restituisci un array»: senza questa
    // riga l'IA rispondeva con l'array nudo invece dell'oggetto {workout}.
    expect(p).toMatch(/valgono solo per il campo "contenuto"/)
  })
  it('senza giorno: date dal giorno dopo oggi, su giorni diversi', () => {
    expect(p).toMatch(/dal giorno dopo oggi, distribuite su giorni diversi/)
  })
  it('espone i limiti', () => {
    expect(MASSIMO_WORKOUT_PIU).toBe(7)
    expect(LUNGHEZZA_MASSIMA_FRASE).toBe(4000)
  })
})

describe('piuDaTesto', () => {
  it('tronca a 7 e dice quanti', () => {
    const w = Array.from({ length: 9 }, (_, i) => ({ data: '2026-12-09', categoria: 'Gym', titolo: `w${i}` }))
    const r = piuDaTesto(JSON.stringify({ workout: w, nonCapito: ['x'] }))
    expect(r.workout).toHaveLength(7)
    expect(r.troncati).toBe(2)
    expect(r.nonCapito).toEqual(['x'])
  })
  it('JSON non valido o senza array workout → null', () => {
    expect(piuDaTesto('non json')).toBeNull()
    expect(piuDaTesto('{"workout":"x"}')).toBeNull()
  })
  it('le voci che non sono oggetti non spariscono: finiscono in nonCapito', () => {
    const r = piuDaTesto(JSON.stringify({ workout: [{ data: '2026-12-09', categoria: 'Gym' }, 'martedì corsa', null, 3], nonCapito: ['x'] }))
    expect(r.workout).toHaveLength(1)
    expect(r.nonCapito).toEqual(['x', '3 workout illeggibili'])
  })
  it('una sola voce illeggibile: al singolare', () => {
    expect(piuDaTesto(JSON.stringify({ workout: [[]] })).nonCapito).toEqual(['1 workout illeggibile'])
  })
  it('senza nonCapito → []', () => {
    expect(piuDaTesto('{"workout":[]}').nonCapito).toEqual([])
  })
})

describe('richiestaPiuGroq', () => {
  it('usa il modello e la modalità JSON', () => {
    const r = richiestaPiuGroq('p', 'm')
    expect(r.model).toBe('m')
    expect(r.response_format).toEqual({ type: 'json_object' })
  })
})
