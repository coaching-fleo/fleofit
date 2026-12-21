/**
 * «Invita un atleta» dalla pagina Atleti (21/12/2026): logica pura.
 *
 * Il codice è lo stesso `invitation_codes` di Impostazioni → Codici invito,
 * con lo stesso link `/invito/<codice>` (src/lib/linkInvito.js). Il NOME di chi
 * si invita non ha una colonna nel database (schema congelato, CLAUDE.md
 * §0-bis): sta sul dispositivo, in `pushfit_nomi_inviti_<uid>`, e serve solo a
 * riconoscere le righe «In arrivo». Su un altro telefono la riga mostra il codice.
 */
import { NOME_APP } from './marchio'
import { leggiJson, scriviJson } from './offlineQueue'

export const NOME_MASSIMO = 40
// Oltre questi nomi salvati si buttano i più vecchi: è una memoria di comodo.
const NOMI_MASSIMI = 100

/** Otto caratteri, come «Genera» in Impostazioni. */
export function nuovoCodiceInvito(casuale = Math.random) {
  return [...Array(8)].map(() => casuale().toString(36)[2] || '0').join('').toUpperCase()
}

/** Il testo che l'atleta riceve, senza il link (l'anteprima del foglio). */
export function testoInvito(nome) {
  const pulito = (nome || '').trim()
  return `Ciao${pulito ? ` ${pulito}` : ''}! Ti ho invitato su ${NOME_APP}: apri il link per scaricare l'app e iniziare ad allenarti con me.`
}

/** «Invitato oggi / ieri / 3 giorni fa». Senza data (o data nel futuro): oggi. */
export function quandoInvitato(iso, adesso = new Date()) {
  const t = iso ? new Date(iso).getTime() : NaN
  const giorni = Number.isFinite(t) ? Math.floor((adesso.getTime() - t) / 86400000) : 0
  if (giorni <= 0) return 'Invitato oggi'
  if (giorni === 1) return 'Invitato ieri'
  return `Invitato ${giorni} giorni fa`
}

/** Prima quelli con il nome (sono i tuoi di oggi), poi il resto, nell'ordine ricevuto. */
export function ordinaInviti(inviti, nomi) {
  return [...(inviti || [])]
    .map((x, i) => ({ x, i, n: nomi?.[x.code] ? 0 : 1 }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .map(({ x }) => x)
}

const chiave = (uid) => `pushfit_nomi_inviti_${uid}`

/** `{ codice: nome }` di questo utente su questo dispositivo. */
export function leggiNomiInviti(uid, storage) {
  if (!uid) return {}
  const v = leggiJson(chiave(uid), {}, storage)
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
}

export function salvaNomeInvito(uid, codice, nome, storage) {
  const pulito = (nome || '').trim().slice(0, NOME_MASSIMO)
  if (!uid || !codice || !pulito) return
  const voci = Object.entries(leggiNomiInviti(uid, storage)).filter(([c]) => c !== codice)
  voci.push([codice, pulito])
  scriviJson(chiave(uid), Object.fromEntries(voci.slice(-NOMI_MASSIMI)), storage)
}

/**
 * La seconda riga della fascia «In arrivo»: i primi due nomi che ci sono, poi
 * il numero — «Luca, Sara e altri 18». Senza nomi dice solo quanti sono.
 * ⚠️ Gli inviti arrivano già ordinati da `ordinaInviti` (prima i nominati).
 */
export function riassuntoInviti(inviti, nomi) {
  const tutti = inviti || []
  const conNome = tutti.map(i => nomi?.[i.code]).filter(Boolean)
  if (tutti.length === 1) return conNome[0] || '1 invito non ancora usato'
  const primi = conNome.slice(0, 2)
  if (!primi.length) return `${tutti.length} inviti non ancora usati`
  const resto = tutti.length - primi.length
  if (resto === 0) return primi.join(' e ')
  return `${primi.join(', ')} e ${resto === 1 ? 'un altro' : `altri ${resto}`}`
}

