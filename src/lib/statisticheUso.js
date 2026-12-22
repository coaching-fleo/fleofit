// Statistiche d'uso anonime (PostHog): l'elenco chiuso degli eventi e il filtro
// che decide cosa può uscire dal dispositivo. Logica PURA, senza posthog-js.
// Spec: docs/superpowers/specs/2026-12-09-posthog-design.md (§5, §6).
//
// 🔒 Si lavora per ELENCO AMMESSO, mai per elenco vietato: una proprietà che non
// è qui dichiarata non esce, anche se PostHog domani ne inventa una nuova.
// Mai stringhe scritte dall'utente: solo categorie, numeri piccoli, sì/no.

import { matchPath } from 'react-router-dom'

const SI_NO = 'booleano'
const CATEGORIE = ['Hyrox', 'Running', 'Gym', 'Custom', 'Event']
const ESITO = ['ok', 'errore']
// I fogli che `foglio_chiuso_subito` sa nominare: quelli dei quattro imbuti e i più
// comuni. Elenco CHIUSO: chi aggiunge un foglio da misurare lo aggiunge qui.
const FOGLI = ['crea_workout_ia', 'aggiungi_blocco', 'assegna', 'rpe', 'come_stai',
  'menu_workout', 'collega_tv', 'pdf', 'modello', 'notifiche']

// Ogni evento dichiara le sue proprietà: un elenco di valori ammessi, 'numero',
// 'booleano', oppure una RegExp per un nome scritto dal codice.
export const EVENTI = {
  // 5.1 uso delle funzioni
  schermata_vista: { proprieta: {} },
  workout_creato: { proprieta: { categoria: CATEGORIE, da: ['zero', 'ia', 'modello', 'testo_scritto', 'duplica'] } },
  ia_generata: { proprieta: { categoria: CATEGORIE, esito: ESITO } },
  workout_assegnato: { proprieta: { quanti_atleti: ['1', '2-5', '6+'], con_gruppo: SI_NO } },
  scheletro_assegnato: { proprieta: { persone: ['1', '2-5', '6+'], settimane: ['1', '2-4', '5+'] } },
  timer_avviato: { proprieta: { categoria: CATEGORIE } },
  workout_completato: { proprieta: { categoria: CATEGORIE, con_rpe: SI_NO, con_nota_vocale: SI_NO } },
  pdf_esportato: { proprieta: {} },
  story_condivisa: { proprieta: {} },
  tv_collegata: { proprieta: { come: ['qr', 'codice'] } },
  messaggio_inviato: { proprieta: {} },
  ricerca_coach: { proprieta: { esito: ESITO } },
  modello_salvato: { proprieta: { categoria: CATEGORIE } },
  come_stai_risposto: { proprieta: { saltato: SI_NO } },
  report_aperto: { proprieta: { tipo: ['settimanale', 'atleta', 'analisi'] } },
  orologio_collegato: { proprieta: { tipo: ['garmin', 'apple_watch'] } },

  // 5.2 imbuti: stesso nome base e proprietà `passo`
  crea_workout: { proprieta: { passo: ['aperto', 'primo_blocco', 'salvato', 'abbandonato'] } },
  timer: { proprieta: {
    passo: ['avviato', 'finito', 'chiuso_a_meta'],
    percentuale: [10, 20, 30, 40, 50, 60, 70, 80, 90],
  } },
  completamento: { proprieta: { passo: ['aperto', 'rpe_scelto', 'salvato', 'chiuso'] } },
  // 5.4: l'imbuto d'accesso parte anche prima del login (ruolo «ospite»)
  accesso: { proprieta: {
    passo: ['aperto', 'codice_inserito', 'captcha_mostrato', 'entrato', 'errore'],
    motivo: ['codice_non_valido', 'rete', 'captcha', 'altro'],
    metodo: ['email', 'apple', 'google', 'registrazione'],
  } },
  assegna: { proprieta: { passo: ['foglio_aperto', 'atleti_scelti', 'assegnato', 'chiuso'] } },

  // 5.3 segnali di attrito
  tocchi_ripetuti: { proprieta: {} },
  // niente `codice`: del contesto resta solo la `schermata` (proprietà comune)
  errore_mostrato: { proprieta: {} },
  foglio_chiuso_subito: { proprieta: { foglio: FOGLI } },
  indietro_subito: { proprieta: {} },
}

export const PROPRIETA_COMUNI = ['ruolo', 'piattaforma', 'desktop', 'versione', 'schermata', 'staff']

// Proprietà tecniche di PostHog che servono a far funzionare gli imbuti.
// Verificate su posthog-js 1.458.0 (build slim): `token` serve al server per
// riconoscere il progetto, `distinct_id` e `$session_id`/`$window_id` legano i passi
// di un imbuto dentro un'apertura. `$time` e `uuid` (proprietà) questa versione non
// li manda più, restano innocui. Il resto (`$is_identified`, `$config_defaults`,
// `$sdk_debug_*`, `$device_id`…) non serve e non esce.
export const PROPRIETA_TECNICHE_AMMESSE = [
  'distinct_id', '$session_id', '$window_id', '$lib', '$lib_version', '$insert_id',
  '$os', '$os_version', 'token', '$time', 'uuid',
]

// Le rotte di `App.jsx`, senza `*`. ⚠️ Chi aggiunge una <Route> la aggiunge anche qui,
// altrimenti la sua schermata compare come «altro» (lo controlla statisticheUso.test.js).
export const MODELLI_ROTTE = [
  '/login', '/tv', '/invito/:codice', '/conferma', '/benvenuto', '/registrati', '/',
  '/calendar', '/create', '/athletes', '/athletes/:id', '/athletes/:id/programma', '/athletes/esempio/come-atleta', '/profile/:sezione?',
  '/workout/:id', '/archive', '/storico', '/collega-tv/:codice',
  '/report', '/report/:id', '/analisi', '/settings',
  '/messaggi', '/messaggi/nuovo', '/modelli', '/scheletri', '/scheletri/nuovo', '/scheletri/:id/riproponi', '/scheletri/:id', '/extra', '/libreria', '/cestino',
  '/centro', '/mio-centro', '/entra-centro/:codice', '/centro/:id',
  '/centro/:id/atleta/:atletaId', '/centro/:id/lezione/:lezioneId',
  '/scarpe', '/scarpe/modello/:id', '/scarpe/:id',
  '/gruppi', '/gruppi/:id',
  '/team', '/team/invito/:id', '/team/:id', '/team/:id/sfida/:sfidaId',
  '/challenge', '/challenge/staff',
]

// `/athletes/9b1c…` → `/athletes/:id`. Mai l'indirizzo vero: dentro ci sono gli id.
export function modelloRotta(pathname) {
  if (typeof pathname !== 'string') return 'altro'
  for (const modello of MODELLI_ROTTE) {
    if (matchPath({ path: modello, end: true }, pathname)) return modello
  }
  return 'altro'
}

const RE_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

// Valori ammessi per le proprietà comuni.
const COMUNI_VALIDE = {
  // Niente «admin»: esce come coach (avvioStatistiche.js), e qui si scarta comunque.
  ruolo: (v) => ['ospite', 'coach', 'atleta'].includes(v),
  piattaforma: (v) => ['web', 'ios', 'android'].includes(v),
  desktop: (v) => typeof v === 'boolean',
  staff: (v) => typeof v === 'boolean',
  versione: (v) => typeof v === 'string' && /^\d+\.\d+(\.\d+)?$|^web$/.test(v),
  schermata: (v) => typeof v === 'string' && (v === 'altro' || MODELLI_ROTTE.includes(v)),
}

function valoreAmmesso(regola, v) {
  if (regola === 'booleano') return typeof v === 'boolean'
  if (regola === 'numero') return typeof v === 'number' && Number.isFinite(v)
  if (regola instanceof RegExp) return typeof v === 'string' && regola.test(v)
  if (Array.isArray(regola)) return regola.includes(v)
  return false
}

function ammessa(nome, valore, dichiarate) {
  if (COMUNI_VALIDE[nome]) return COMUNI_VALIDE[nome](valore)
  if (Object.prototype.hasOwnProperty.call(dichiarate, nome)) return valoreAmmesso(dichiarate[nome], valore)
  return false
}

// Il verbo di ingresso: scarta un evento fuori elenco e le proprietà non dichiarate.
// Le comuni (ruolo, piattaforma…) le aggiunge e le valida `filtraInvio`.
export function evento(nome, proprieta = {}) {
  if (!Object.prototype.hasOwnProperty.call(EVENTI, nome)) return null
  const dichiarate = EVENTI[nome].proprieta
  const tenute = {}
  for (const [k, v] of Object.entries(proprieta || {})) {
    if (Object.prototype.hasOwnProperty.call(dichiarate, k) && valoreAmmesso(dichiarate[k], v)) tenute[k] = v
  }
  return { nome, proprieta: tenute }
}

// Il `before_send` di PostHog: ultima porta prima della rete. Per elenco ammesso.
export function filtraInvio(eventoPostHog) {
  if (!eventoPostHog || typeof eventoPostHog !== 'object') return null
  const nome = eventoPostHog.event
  if (!Object.prototype.hasOwnProperty.call(EVENTI, nome)) return null
  const dichiarate = EVENTI[nome].proprieta
  const origine = eventoPostHog.properties || {}
  const properties = {}
  for (const [k, v] of Object.entries(origine)) {
    if (PROPRIETA_TECNICHE_AMMESSE.includes(k)) {
      // Gli id tecnici di PostHog SONO uuid: qui non si cercano uuid, ma il tipo e la
      // lunghezza sì, e negli id niente «@» (un'email non deve passare di qui).
      if (!tecnicaValida(k, v)) continue
      properties[k] = k === '$os_version' ? versionePrincipale(v) : v
      continue
    }
    if (!ammessa(k, v, dichiarate)) continue
    if (typeof v === 'string' && RE_UUID.test(v)) continue
    properties[k] = v
  }
  // 🔒 Mai profili persona: posthog-js mette `$process_person_profile` su ogni evento
  // (falso finché non c'è un identify, che qui non c'è mai). Tolto, il server
  // creerebbe un profilo per ogni id anonimo: quindi esce sempre, e sempre falso.
  properties.$process_person_profile = false
  const uscita = { ...eventoPostHog, properties }
  delete uscita.$set
  delete uscita.$set_once
  return uscita
}

const ID_SENZA_CHIOCCIOLA = ['distinct_id', '$session_id', '$window_id', 'uuid']

function tecnicaValida(nome, v) {
  if (typeof v === 'number') return Number.isFinite(v)
  if (typeof v !== 'string' || v.length > 100) return false
  if (ID_SENZA_CHIOCCIOLA.includes(nome) && v.includes('@')) return false
  return true
}

// '18.2.1' → '18': la versione intera, con il modello, farebbe impronta.
function versionePrincipale(v) {
  return String(v ?? '').split('.')[0]
}
