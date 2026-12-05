// ─────────────────────────────────────────────────────────────────────────────
// AMBIENTE DI PROVA — il Centro (piano 2, docs/superpowers/plans/2026-12-05-centro-2-coach.md).
//
// Nel database vero le lezioni le genera `centro_genera_lezioni` (trigger sulle
// classi e cron), e assegnazioni, coach e nomi passano da funzioni SQL
// (supabase/schema/centro_2026-12-05.sql, centro_coach_2026-12-05.sql).
// La demo non ha né trigger né funzioni: questo file fa le stesse cose sui
// semi, SEMPLIFICATE (nessun permesso: nella demo si entra da titolare).
// Lo importano solo supabaseDemo.js e demoSemi.js: non entra nell'app pubblicata.
// ─────────────────────────────────────────────────────────────────────────────

import { oggiRoma, statoAbbonamento } from './lib/centro'

export const CENTRO_DEMO = 'centro-demo'
const GIORNO_MS = 86400000

const sposta = (g, n) => new Date(Date.parse(`${g}T12:00:00Z`) + n * GIORNO_MS).toISOString().slice(0, 10)
const isodow = (g) => ((new Date(`${g}T12:00:00Z`).getUTCDay() + 6) % 7) + 1
const ora8 = (o) => (String(o).length === 5 ? `${o}:00` : String(o))

/** Le lezioni di una classe fra due giorni compresi (senza toccare quelle che ci sono). */
function lezioniDi(k, dal, al) {
  const fuori = []
  for (let g = dal; g <= al; g = sposta(g, 1)) {
    if (!k.giorni.includes(isodow(g))) continue
    fuori.push({
      id: `lez-${k.id}-${g}`, classe_id: k.id, centro_id: k.centro_id, data: g, ora: ora8(k.ora),
      durata_min: k.durata_min, posti: k.posti, workout_id: null, annullata: false, spostata: false,
    })
  }
  return fuori
}

/**
 * I semi del centro: l'utente della demo (`coach`) è titolare, il coach finto
 * è coach, quattro atleti dei semi sono iscritti (uno scaduto, uno sospeso).
 */
export function centroSemi({ coach, coachDemo, sezioniWod, creatoIl }) {
  const oggi = oggiRoma()
  const centri = [{ id: CENTRO_DEMO, nome: 'CrossFit Demo', titolare_id: coach, creato_il: creatoIl, segnaposto_id: 'w-seg-centro' }]
  const workouts = [
    { id: 'w-seg-centro', title: 'Allenamento al CrossFit Demo', date: sposta(oggi, -30), coach_notes: '',
      sections: { category: 'Custom', isAutonomous: true, segnapostoCentro: true }, centro_id: CENTRO_DEMO, creato_da: null },
    { id: 'w-centro-wod', title: 'WOD del centro · EM 20′ @7', date: oggi, coach_notes: '',
      sections: sezioniWod, centro_id: CENTRO_DEMO, creato_da: coach },
  ]
  const centro_membri = [
    { centro_id: CENTRO_DEMO, utente_id: coach, ruolo: 'titolare', scadenza: null, creato_il: creatoIl },
    { centro_id: CENTRO_DEMO, utente_id: coachDemo, ruolo: 'coach', scadenza: null, creato_il: creatoIl },
    { centro_id: CENTRO_DEMO, utente_id: 'at-marco', ruolo: 'atleta', scadenza: null, creato_il: creatoIl },
    { centro_id: CENTRO_DEMO, utente_id: 'at-chiara', ruolo: 'atleta', scadenza: sposta(oggi, 30), creato_il: creatoIl },
    { centro_id: CENTRO_DEMO, utente_id: 'at-andrea', ruolo: 'atleta', scadenza: sposta(oggi, -2), creato_il: creatoIl },
    { centro_id: CENTRO_DEMO, utente_id: 'at-paolo', ruolo: 'atleta', scadenza: sposta(oggi, -5), creato_il: creatoIl },
  ]
  const centro_classi = [
    { id: 'k-wod-07', centro_id: CENTRO_DEMO, nome: 'WOD', giorni: [1, 2, 3, 4, 5], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true },
    { id: 'k-wod-1830', centro_id: CENTRO_DEMO, nome: 'WOD', giorni: [1, 2, 3, 4, 5], ora: '18:30:00', durata_min: 60, posti: 12, attiva: true },
    { id: 'k-hyrox', centro_id: CENTRO_DEMO, nome: 'Hyrox', giorni: [2, 4], ora: '19:30:00', durata_min: 75, posti: 8, attiva: true },
  ]
  // Una settimana indietro (da guardare) e 28 giorni avanti, come il cron.
  const centro_lezioni = centro_classi.flatMap(k => lezioniDi(k, sposta(oggi, -7), sposta(oggi, 28)))
  // Il WOD dei primi due giorni feriali da oggi ha già il workout (nel fine
  // settimana il WOD non c'è: si guarda avanti).
  const primaFeriale = (da) => { let g = da; while (isodow(g) > 5) g = sposta(g, 1); return g }
  const feriale1 = primaFeriale(oggi)
  const feriale2 = primaFeriale(sposta(feriale1, 1))
  for (const l of centro_lezioni) {
    if (l.classe_id.startsWith('k-wod') && (l.data === feriale1 || l.data === feriale2)) l.workout_id = 'w-centro-wod'
  }
  const prenota = (classe, data, atleti) => {
    const l = centro_lezioni.find(x => x.classe_id === classe && x.data === data)
    return l ? atleti.map(a => ({ lezione_id: l.id, atleta_id: a, creato_il: creatoIl })) : []
  }
  const centro_prenotazioni = [
    ...prenota('k-wod-1830', feriale1, ['at-marco', 'at-chiara']),
    ...prenota('k-wod-07', feriale2, ['at-marco', 'at-chiara', 'at-andrea']),
  ]
  return { centri, workouts, centro_membri, centro_classi, centro_lezioni, centro_prenotazioni, centro_inviti: [] }
}

/** Come `centro_genera_lezioni`: le lezioni future seguono la classe, se nessuno è prenotato. */
export function generaLezioniDemo(d, classeIds = null) {
  const oggi = oggiRoma()
  d.centro_lezioni ||= []
  const prenotate = new Set((d.centro_prenotazioni || []).map(p => p.lezione_id))
  const classi = (d.centro_classi || []).filter(k => !classeIds || classeIds.includes(k.id))
  for (const k of classi) {
    d.centro_lezioni = d.centro_lezioni.filter(l => !(l.classe_id === k.id && l.data >= oggi && !prenotate.has(l.id)
      && (!k.attiva || !k.giorni.includes(isodow(l.data)))))
    for (const l of d.centro_lezioni) {
      if (l.classe_id !== k.id || l.data < oggi || prenotate.has(l.id)) continue
      if (!l.spostata) l.ora = ora8(k.ora)
      l.durata_min = k.durata_min; l.posti = k.posti
    }
    if (!k.attiva) continue
    const ci = new Set(d.centro_lezioni.filter(l => l.classe_id === k.id).map(l => l.data))
    d.centro_lezioni.push(...lezioniDi(k, oggi, sposta(oggi, 28)).filter(l => !ci.has(l.data)))
  }
}

const nome = (d, id) => (d.athletes || []).find(a => a.id === id) || {}
const errore = (m) => { throw new Error(m) }

/**
 * Le funzioni SQL del centro. `contesto`: { utente, account } dove `account`
 * è la mappa email → id degli account che la demo conosce.
 * Torna `undefined` se `nome` non è del centro.
 */
export function rpcCentro(d, nomeRpc, a = {}, { utente, account }) {
  const emailDi = (id) => Object.entries(account).find(([, v]) => v === id)?.[0] ?? null
  switch (nomeRpc) {
    case 'centro_occupati': {
      const lez = (d.centro_lezioni || []).filter(l => l.centro_id === a.p_centro && l.data >= a.p_dal && l.data <= a.p_al)
      return lez.map(l => ({ lezione_id: l.id, prenotati: (d.centro_prenotazioni || []).filter(p => p.lezione_id === l.id).length }))
    }
    case 'centro_prenotati':
      return (d.centro_prenotazioni || []).filter(p => p.lezione_id === a.p_lezione)
        .map(p => ({ atleta_id: p.atleta_id, nome: nome(d, p.atleta_id).name ?? null, cognome: nome(d, p.atleta_id).surname ?? null }))
    case 'centro_atleti':
      return (d.centro_membri || []).filter(m => m.centro_id === a.p_centro && m.ruolo === 'atleta')
        .map(m => ({ utente_id: m.utente_id, nome: nome(d, m.utente_id).name ?? null, cognome: nome(d, m.utente_id).surname ?? null,
          scadenza: m.scadenza, stato: statoAbbonamento(m.scadenza, oggiRoma()) }))
    case 'centro_coach': {
      // L'email solo al titolare o a un admin (centro_coach_2026-12-05.sql).
      const io = utente?.id
      const titolare = (d.centro_membri || []).some(m => m.centro_id === a.p_centro && m.utente_id === io && m.ruolo === 'titolare')
        || (d.staff || []).some(s => s.ruolo === 'admin' && s.email === emailDi(io))
      return (d.centro_membri || []).filter(m => m.centro_id === a.p_centro && m.ruolo !== 'atleta')
        .sort((x, y) => (x.ruolo === 'titolare' ? -1 : y.ruolo === 'titolare' ? 1 : 0))
        .map(m => ({ utente_id: m.utente_id, ruolo: m.ruolo, nome: nome(d, m.utente_id).name ?? null,
          cognome: nome(d, m.utente_id).surname ?? null, email: titolare ? emailDi(m.utente_id) : null }))
    }
    case 'centro_assegna': {
      const ids = a.p_lezioni || []
      const lez = (d.centro_lezioni || []).filter(l => ids.includes(l.id))
      if (lez.some(l => l.data < oggiRoma())) errore('lezione passata')
      if (new Set(lez.map(l => l.centro_id)).size > 1) errore('lezioni di centri diversi')
      let w = a.p_workout
      if (w) {
        const orig = (d.workouts || []).find(x => x.id === w) || errore('workout non trovato')
        if (orig.centro_id !== lez[0]?.centro_id) {
          const copia = { ...orig, id: `w-copia-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            centro_id: lez[0].centro_id, creato_da: utente.id }
          d.workouts.push(copia)
          w = copia.id
        }
      }
      let n = 0
      for (const l of lez) if (l.workout_id !== w) { l.workout_id = w; n++ }
      return n
    }
    case 'centro_crea': {
      const t = account[String(a.p_email_titolare || '').trim().toLowerCase()] || errore('account non trovato')
      const id = `centro-${Date.now().toString(36)}`
      const seg = `w-seg-${id}`
      d.workouts.push({ id: seg, title: `Allenamento al ${a.p_nome}`, date: oggiRoma(), coach_notes: '',
        sections: { category: 'Custom', isAutonomous: true, segnapostoCentro: true }, centro_id: id, creato_da: null })
      ;(d.centri ||= []).push({ id, nome: a.p_nome, titolare_id: t, creato_il: new Date().toISOString(), segnaposto_id: seg })
      ;(d.centro_membri ||= []).push({ centro_id: id, utente_id: t, ruolo: 'titolare', scadenza: null, creato_il: new Date().toISOString() })
      return id
    }
    case 'centro_aggiungi_coach': {
      const u = account[String(a.p_email || '').trim().toLowerCase()]
      if (!u) return false
      d.centro_membri ||= []
      if (!d.centro_membri.some(m => m.centro_id === a.p_centro && m.utente_id === u)) {
        d.centro_membri.push({ centro_id: a.p_centro, utente_id: u, ruolo: 'coach', scadenza: null, creato_il: new Date().toISOString() })
      }
      return true
    }
    case 'centro_togli_membro': {
      const m = (d.centro_membri || []).find(x => x.centro_id === a.p_centro && x.utente_id === a.p_utente)
      if (m?.ruolo === 'titolare') errore('il titolare non si toglie')
      d.centro_membri = (d.centro_membri || []).filter(x => x !== m)
      return null
    }
    default:
      return undefined
  }
}
