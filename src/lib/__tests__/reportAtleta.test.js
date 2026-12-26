import { describe, it, expect } from 'vitest'
import {
  sessioniDi, movimentiDi, movimentiTrascurati,
  correzioneVolume, GIORNI_TRASCURATO, AUMENTO_MASSIMO,
} from '../reportAtleta'
import { settimanaReport } from '../reportSettimanale'

// Perché questi test esistono
// ────────────────────────────
// Questa pagina non riassume: PROPONE. Un numero sbagliato qui non produce una
// schermata brutta, produce un allenamento sbagliato. I casi presi sono quelli
// in cui il report resterebbe **plausibile e sbagliato**:
//
//  · i giri del blocco non contati sui movimenti — dieci burpees in un For Time
//    da cinque round sono cinquanta, e contarli dieci fa sembrare leggera la
//    seduta più dura della settimana;
//  · «Rest», che è l'unico esercizio a tenere la durata dentro `meters`: contarlo
//    come movimento inventa centinaia di metri che nessuno ha percorso;
//  · «saltato» e «in programma», che nei dati sono la stessa riga e per chi legge
//    sono opposti;
//  · la correzione di volume, che senza tetto propone di triplicare il carico a
//    chi ha appena scaricato.

// Mercoledì 2 settembre 2026. La settimana va da lun 31 ago a dom 6 set.
const MERCOLEDI = new Date('2026-09-02T10:00:00')
const DOMENICA = new Date('2026-09-06T20:00:00')

const hyrox = (blocks, intensity) => ({
  category: 'Hyrox',
  ...(intensity != null ? { intensity: String(intensity) } : {}),
  blocks,
})
const amrap = (minuti = 60, esercizi = []) =>
  [{ type: 'AMRAP', params: { duration: `${minuti} min` }, exercises: esercizi }]

let seme = 0
const ass = (data, { done = false, rpe = null, sections, testo = '', vocale = null, minuti = 60, intensity } = {}) => ({
  id: `aw${++seme}`,
  athlete_id: 'a1',
  completed_date: data,
  status: done ? 'completed' : 'pending',
  notes: rpe != null ? `[RPE: ${rpe}/10]\n${testo}` : (testo || null),
  voice_note_url: vocale,
  workouts: { id: `w${seme}`, title: 'Seduta', sections: sections || hyrox(amrap(minuti), intensity) },
})
const fatto = (data, extra = {}) => ass(data, { done: true, ...extra })

// ── Il diario ─────────────────────────────────────────────────────────────

describe('sessioniDi', () => {
  const settimana = settimanaReport(MERCOLEDI, 0)

  // 🔴 Nei dati «saltato» e «in programma» sono la stessa riga
  // (`status !== 'completed'`) e per chi legge sono opposti: senza la
  // distinzione, il venerdì ancora da fare compare come un buco già scavato.
  it('distingue il saltato da quello che deve ancora arrivare', () => {
    const s = sessioniDi([
      fatto('2026-08-31', { rpe: 7 }),
      ass('2026-09-01'),          // lunedì passato e non chiuso: saltato
      ass('2026-09-04'),          // venerdì: ancora da fare
    ], settimana)

    expect(s.map(x => x.stato)).toEqual(['completato', 'saltato', 'in programma'])
  })

  it('mette lo scarto solo dove esistono entrambi i valori', () => {
    const s = sessioniDi([
      fatto('2026-08-31', { rpe: 9, intensity: 6 }),
      fatto('2026-09-01', { intensity: 6 }),              // nessun RPE dichiarato
    ], settimana)

    expect(s[0].scarto).toBe(3)
    // 🔴 Con `parseNotesAndRpe` qui uscirebbe 5 − 6 = −1, cioè «più facile del
    // previsto» dedotto da un atleta che non ha scritto niente.
    expect(s[1].dichiarato).toBe(null)
    expect(s[1].scarto).toBe(null)
  })

  // 🔴 Alle dieci di mattina l'allenamento di oggi non è saltato: «Saltato» e
  // «Da fare» sono due parole opposte a schermo, e quella sbagliata comparirebbe
  // tutte le mattine su ogni atleta che si allena la sera.
  it('quello di oggi non ancora fatto è «da fare», non «saltato»', () => {
    const s = sessioniDi([ass('2026-09-02')], settimanaReport(MERCOLEDI, 0))
    expect(s[0].stato).toBe('in programma')
  })

  it('ma su una settimana chiusa lo stesso giorno è davvero saltato', () => {
    // Mercoledì 2 settembre guardato dalla domenica: la giornata è finita.
    const s = sessioniDi([ass('2026-09-02')], settimanaReport(DOMENICA, 0))
    expect(s[0].stato).toBe('saltato')
  })

  it('è in ordine di giorno, non di come arrivano le righe', () => {
    const s = sessioniDi([fatto('2026-09-04', { rpe: 7 }), fatto('2026-08-31', { rpe: 7 })], settimana)
    expect(s.map(x => x.data)).toEqual(['2026-08-31', '2026-09-04'])
  })

  it('non porta la nota di una seduta non ancora chiusa', () => {
    const s = sessioniDi([ass('2026-09-01', { testo: 'appunto del coach' })], settimana)
    expect(s[0].testo).toBe('')
  })
})

// ── I movimenti ───────────────────────────────────────────────────────────

const ex = (name, extra = {}) => ({ name, reps: '-', meters: '-', kg: '', ...extra })

describe('movimentiDi', () => {
  const opzioni = { fino: '2026-09-06' }

  // 🔴 Il caso che conta di più. Dieci burpees in un For Time da cinque round
  // sono cinquanta: contarli dieci fa sembrare leggera la seduta più dura
  // della settimana, e nessun errore lo segnala.
  it('moltiplica ripetizioni e metri per i giri del blocco', () => {
    const m = movimentiDi([fatto('2026-09-01', {
      rpe: 7,
      sections: hyrox([{
        type: 'For Time', params: { rounds: '5' },
        exercises: [ex('Burpees', { reps: '10' }), ex('Rowing', { meters: '250m' })],
      }]),
    })], opzioni)

    expect(m.find(x => x.nome === 'Burpees').reps).toBe(50)
    expect(m.find(x => x.nome === 'Rowing').metri).toBe(1250)
  })

  // 🔴 «Rest» è l'unico esercizio che tiene la propria durata dentro `meters`
  // (lo salva così ExercisePicker). Contarlo produce un movimento con
  // centinaia di metri che nessuno ha percorso.
  it('non conta Rest fra i movimenti', () => {
    const m = movimentiDi([fatto('2026-09-01', {
      rpe: 7,
      sections: hyrox(amrap(20, [ex('Rest', { meters: '2:00' }), ex('Wall Balls', { reps: '15' })])),
    })], opzioni)

    expect(m.map(x => x.nome)).toEqual(['Wall Balls'])
  })

  it('tiene l\'ultimo carico della seduta più recente, non dell\'ultima riga letta', () => {
    // Le righe arrivano dal server in ordine di data DECRESCENTE: con un
    // «l'ultimo che passa» ingenuo, «ultimo carico» sarebbe il più vecchio.
    const m = movimentiDi([
      fatto('2026-09-04', { rpe: 7, sections: hyrox(amrap(20, [ex('Wall Balls', { reps: '15', kg: '9' })])) }),
      fatto('2026-08-20', { rpe: 7, sections: hyrox(amrap(20, [ex('Wall Balls', { reps: '15', kg: '6' })])) }),
    ], opzioni)

    expect(m[0].kgUltimo).toBe(9)
    expect(m[0].kgMassimo).toBe(9)
    expect(m[0].sedute).toBe(2)
    expect(m[0].ultima).toBe('2026-09-04')
  })

  it('conta una seduta sola anche se il movimento compare in due blocchi', () => {
    const m = movimentiDi([fatto('2026-09-01', {
      rpe: 7,
      sections: hyrox([
        { type: 'Cash In', params: {}, exercises: [ex('Wall Balls', { reps: '10' })] },
        { type: 'Cash Out', params: {}, exercises: [ex('Wall Balls', { reps: '10' })] },
      ]),
    })], opzioni)

    expect(m[0].sedute).toBe(1)
    expect(m[0].reps).toBe(20)
  })

  it('salta le sedute non completate e quelle di corsa', () => {
    const m = movimentiDi([
      ass('2026-09-01', { sections: hyrox(amrap(20, [ex('Wall Balls', { reps: '15' })])) }),
      fatto('2026-09-02', { rpe: 6, sections: { category: 'Running', steps: [{ type: 'run', duration: '30 min' }] } }),
    ], opzioni)

    expect(m).toEqual([])
  })

  it('non inventa un carico dove il kg non c\'è', () => {
    const m = movimentiDi([fatto('2026-09-01', {
      rpe: 7, sections: hyrox(amrap(20, [ex('Burpees', { reps: '20' })])),
    })], opzioni)

    expect(m[0].kgUltimo).toBe(null)
    expect(m[0].kgMassimo).toBe(null)
  })
})

describe('movimentiTrascurati', () => {
  it('prende solo quelli oltre la soglia, il più vecchio per primo', () => {
    const m = [
      { nome: 'A', giorniDa: 3 },
      { nome: 'B', giorniDa: GIORNI_TRASCURATO },
      { nome: 'C', giorniDa: GIORNI_TRASCURATO + 10 },
    ]
    expect(movimentiTrascurati(m).map(x => x.nome)).toEqual(['C', 'B'])
  })
})

// ── Le cinque settimane ───────────────────────────────────────────────────


// ── La correzione di volume ───────────────────────────────────────────────

describe('correzioneVolume', () => {
  it('toglie quanto serve a tornare sulla media', () => {
    // A 2× la media, per rientrare bisogna togliere metà del volume.
    expect(correzioneVolume(2)).toBe(-50)
  })

  it('nella fascia buona non chiede di cambiare niente', () => {
    expect(correzioneVolume(1)).toBe(0)
  })

  // 🔴 Il caso che il tetto esiste per prendere: chi ha appena scaricato sta a
  // 0,29× della propria media, e «riportarlo a 1» vuol dire +245% in una
  // settimana — un consiglio che, seguito, produce l'infortunio che questa
  // pagina esiste per evitare.
  it('non propone mai un salto oltre il tetto settimanale', () => {
    expect(correzioneVolume(0.29)).toBe(AUMENTO_MASSIMO)
    expect(correzioneVolume(0.75)).toBeLessThanOrEqual(AUMENTO_MASSIMO)
  })

  it('senza rapporto non propone niente', () => {
    expect(correzioneVolume(null)).toBe(null)
    expect(correzioneVolume(0)).toBe(null)
  })
})
