// La card «Ieri avevi…» della Home atleta (21/12/2026, docs/memoria/home-atleta.md).
//
// Il promemoria della sera chiede UNA volta di segnare l'allenamento di oggi
// (send-reminders/promemoria.ts): se l'atleta lo ignora, il giorno dopo non
// arriva un'altra notifica. C'è questa card in Home, finché lo segna o dice
// «Non l'ho fatto». Solo ieri: più indietro il ricordo non è più affidabile,
// e la card diventerebbe un registro di arretrati.

import { leggiJson, scriviJson } from './offlineQueue'

const MASSIMO_NASCOSTI = 20

/** `yyyy-MM-dd` meno un giorno, senza fusi orari di mezzo. */
const giornoPrima = (giorno) =>
  new Date(Date.parse(`${giorno}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)

/** Gare e challenge non si segnano da qui: la gara non si «fa», la challenge la chiude il suo cronometro. */
const siSegna = (w) => {
  const s = w?.workouts?.sections
  if (!w?.workouts) return false
  if (s?.category === 'Event' || s?.isEvent === true) return false
  return !s?.challenge
}

/** Il primo allenamento di ieri non segnato e non nascosto, o null. */
export function daSegnareIeri(storico, oggiStr, nascosti = []) {
  if (!Array.isArray(storico)) return null
  const ieri = giornoPrima(oggiStr)
  return storico.find(w => w.completed_date === ieri && w.status !== 'completed'
    && siSegna(w) && !nascosti.includes(w.id)) ?? null
}

export const chiaveNascostiIeri = (uid) => `pushfit_ieri_nascosti_${uid}`

/** Le assegnazioni a cui l'atleta ha risposto «Non l'ho fatto», su questo dispositivo. */
export function leggiNascostiIeri(uid, storage) {
  const l = leggiJson(chiaveNascostiIeri(uid), [], storage)
  return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []
}

export function nascondiIeri(uid, awId, storage) {
  const l = leggiNascostiIeri(uid, storage).filter(x => x !== awId)
  l.push(awId)
  scriviJson(chiaveNascostiIeri(uid), l.slice(-MASSIMO_NASCOSTI), storage)
  return l.slice(-MASSIMO_NASCOSTI)
}
