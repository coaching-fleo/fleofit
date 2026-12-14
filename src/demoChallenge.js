// ─────────────────────────────────────────────────────────────────────────────
// AMBIENTE DI PROVA — la PUSHFIT CHALLENGE (14/12/2026, docs/memoria/challenge.md).
//
// Nel database vero la classifica e il tentativo li fanno le funzioni di
// supabase/schema/challenge_2026-12-14.sql. La demo non ha funzioni: questo file
// ne è lo specchio SEMPLIFICATO, con dati INVENTATI (nomi dei sette atleti finti,
// due ospiti ufficiali, uno senza account scritto a mano da un admin).
//   · `challengeSemi()` riempie le tre tabelle;
//   · `rpcChallenge()` risponde a challenge_classifica / _inizia / _salva /
//     _mia_scelta, o torna `undefined` se la funzione non è sua.
// Lo importano solo demoSemi.js e supabaseDemo.js: non entra mai nell'app pubblicata.
// ─────────────────────────────────────────────────────────────────────────────

import { STAZIONI_CHALLENGE, sectionsChallenge } from './lib/challenge'

export const CHALLENGE_DEMO_ID = 'ch-demo'

const SOGLIA_S = 300

const nuovoId = (p) => `${p}-${Math.random().toString(36).slice(2, 10)}`

/** Le tabelle della demo. `fa(giorni)` e `giorno(scarto)` sono gli aiuti di demoSemi.js. */
export function challengeSemi(fa, giorno) {
  const r = (id, utente, sesso, min, sec, extra = {}) => ({
    id, challenge_id: CHALLENGE_DEMO_ID, utente_id: utente, nome_libero: null, sesso,
    tempo_ms: (min * 60 + sec) * 1000, parziali: [], fonte: 'app', tempo_orologio_ms: null,
    fonte_orologio: null, athlete_workout_id: null, giorno: giorno(-3), sospetto: false,
    nascosto: false, ospite_manuale: false, creato_il: fa(3), ...extra,
  })
  return {
    challenge: [{
      id: CHALLENGE_DEMO_ID, nome: 'PUSHFIT CHALLENGE', stazioni: {}, soglia_sospetto_s: SOGLIA_S, attiva: true,
    }],
    challenge_persone: [
      { utente_id: 'at-luca', ospite: true, mostra: 'nome', fuori_classifica: false },
      { utente_id: 'at-paolo', ospite: false, mostra: 'iniziali', fuori_classifica: false },
    ],
    challenge_risultati: [
      // Uomini
      r('cr-1', 'at-marco', 'uomo', 9, 42, { parziali: [118000, 301000, 112000, 51000] }),
      r('cr-2', 'at-luca', 'uomo', 8, 55, { creato_il: fa(5) }),
      r('cr-3', 'at-paolo', 'uomo', 11, 20, { creato_il: fa(2) }),
      r('cr-4', 'at-marco', 'uomo', 10, 31, { creato_il: fa(9) }),
      r('cr-5', null, 'uomo', 8, 12, { nome_libero: 'Ospite Hyrox', fonte: 'manuale', ospite_manuale: true, giorno: giorno(-6), creato_il: fa(6) }),
      // Un tempo sospetto (sotto i 5:00) già nascosto dallo staff: sta solo nella schermata dei sospetti.
      r('cr-6', 'at-paolo', 'uomo', 4, 30, { sospetto: true, nascosto: true, creato_il: fa(1), giorno: giorno(-1) }),
      // Donne
      r('cr-7', 'at-sara', 'donna', 12, 5, { parziali: [135000, 340000, 128000, 122000] }),
      r('cr-8', 'at-sofia', 'donna', 10, 48),
      r('cr-9', 'at-giulia', 'donna', 13, 30, { creato_il: fa(1) }),
      r('cr-10', null, 'donna', 9, 40, { nome_libero: 'Giulia (ospite)', fonte: 'manuale', ospite_manuale: true, giorno: giorno(-6), creato_il: fa(6) }),
    ],
  }
}

const nomeDi = (d, id) => {
  const a = (d.athletes ?? []).find((x) => x.id === id)
  return a ? `${a.name || ''} ${a.surname || ''}`.trim() || '—' : '—'
}
const inizialiDi = (d, id) => {
  const a = (d.athletes ?? []).find((x) => x.id === id)
  const i = (t) => (t || '').trim().charAt(0).toUpperCase()
  return a && (i(a.name) || i(a.surname)) ? [i(a.name), i(a.surname)].filter(Boolean).map((x) => `${x}.`).join(' ') : '—'
}

function classifica(d, sesso, utenteId) {
  const persone = new Map((d.challenge_persone ?? []).map((p) => [p.utente_id, p]))
  const migliori = new Map()
  for (const x of (d.challenge_risultati ?? [])
    .filter((x) => x.sesso === sesso && !x.nascosto && !persone.get(x.utente_id)?.fuori_classifica)
    .sort((a, b) => a.tempo_ms - b.tempo_ms)) {
    const chiave = x.utente_id || `m:${x.id}`
    if (!migliori.has(chiave)) migliori.set(chiave, x)
  }
  return [...migliori.entries()].sort((a, b) => a[1].tempo_ms - b[1].tempo_ms).map(([chiave, x], i) => {
    const p = persone.get(x.utente_id)
    return {
      posizione: i + 1,
      chiave,
      nome: x.utente_id ? (p?.mostra === 'iniziali' ? inizialiDi(d, x.utente_id) : nomeDi(d, x.utente_id)) : x.nome_libero,
      tempo_ms: x.tempo_ms,
      ospite: x.utente_id ? !!p?.ospite : !!x.ospite_manuale,
      mio: !!x.utente_id && x.utente_id === utenteId,
    }
  })
}

/** Risponde a una funzione della challenge, o `undefined` se non è sua. Muta `d`. */
export function rpcChallenge(d, nome, args, { utente }) {
  if (nome === 'challenge_classifica') return classifica(d, args?.p_sesso, utente?.id)
  if (nome === 'challenge_mia_scelta') {
    d.challenge_persone ||= []
    const riga = d.challenge_persone.find((p) => p.utente_id === utente.id)
    if (riga) Object.assign(riga, { mostra: args.p_mostra, fuori_classifica: !!args.p_fuori })
    else d.challenge_persone.push({ utente_id: utente.id, ospite: false, mostra: args.p_mostra, fuori_classifica: !!args.p_fuori })
    return null
  }
  if (nome === 'challenge_inizia') {
    const sesso = args?.p_sesso
    if (!STAZIONI_CHALLENGE[sesso]) throw Object.assign(new Error('sesso non valido'), { code: '22023' })
    const oggi = new Date().toISOString().slice(0, 10)
    // Come la RPC: il tentativo di oggi ancora da fare (stesso sesso, senza risultato) si riusa.
    const riuso = (d.athlete_workouts ?? []).find((a) => {
      const w0 = (d.workouts ?? []).find((x) => x.id === a.workout_id)
      return a.athlete_id === utente.id && w0?.creato_da === utente.id && a.status === 'pending'
        && a.completed_date === oggi && w0.sections?.challenge === CHALLENGE_DEMO_ID && w0.sections?.sesso === sesso
        && !(d.challenge_risultati ?? []).some((x) => x.athlete_workout_id === a.id)
    })
    if (riuso) return [{ workout_id: riuso.workout_id, athlete_workout_id: riuso.id }]
    const w = { id: nuovoId('w-ch'), title: 'PUSHFIT CHALLENGE · 15′ @9', date: oggi, sections: sectionsChallenge(CHALLENGE_DEMO_ID, sesso), creato_da: utente.id, coach_notes: '' }
    const aw = { id: nuovoId('aw-ch'), athlete_id: utente.id, workout_id: w.id, status: 'pending', completed_date: oggi }
    ;(d.workouts ||= []).push(w)
    ;(d.athlete_workouts ||= []).push(aw)
    if (!(d.challenge_persone ||= []).some((p) => p.utente_id === utente.id)) {
      d.challenge_persone.push({ utente_id: utente.id, ospite: false, mostra: 'nome', fuori_classifica: false })
    }
    return [{ workout_id: w.id, athlete_workout_id: aw.id }]
  }
  if (nome === 'challenge_salva') {
    const aw = (d.athlete_workouts ?? []).find((a) => a.id === args.p_athlete_workout)
    if (!aw || aw.athlete_id !== utente.id) throw Object.assign(new Error('non autorizzato'), { code: '42501' })
    const w = (d.workouts ?? []).find((x) => x.id === aw.workout_id)
    // Solo sul workout creato da challenge_inizia per chi salva (non assegnato né duplicato da un coach).
    if (w?.creato_da !== utente.id) throw Object.assign(new Error('non autorizzato'), { code: '42501' })
    const gia = (d.challenge_risultati ?? []).find((x) => x.athlete_workout_id === aw.id)
    if (gia) return [{ risultato_id: gia.id, sospetto: gia.sospetto, nuovo: false }]
    const oggi = new Date().toISOString().slice(0, 10)
    const x = {
      id: nuovoId('cr'), challenge_id: CHALLENGE_DEMO_ID, utente_id: utente.id, nome_libero: null,
      sesso: w?.sections?.sesso || 'uomo', tempo_ms: args.p_tempo_ms, parziali: args.p_parziali ?? [], fonte: 'app',
      tempo_orologio_ms: null, fonte_orologio: null, athlete_workout_id: aw.id, giorno: oggi,
      sospetto: args.p_tempo_ms < SOGLIA_S * 1000, nascosto: false, ospite_manuale: false, creato_il: new Date().toISOString(),
    }
    ;(d.challenge_risultati ||= []).push(x)
    aw.status = 'completed'
    aw.completed_date = oggi
    return [{ risultato_id: x.id, sospetto: x.sospetto, nuovo: true }]
  }
  return undefined
}
