// ─────────────────────────────────────────────────────────────────────────────
// AMBIENTE DI PROVA — un Supabase finto, tutto in memoria.
//
// Perché esiste: il branch `ios-version` parla con il database di PRODUZIONE,
// condiviso con la web app, e non esiste uno staging (CLAUDE.md §1.1). Provare
// una funzione nuova voleva dire o non provarla, o scrivere sui dati veri degli
// atleti — e assegnare fa anche partire una push a una persona vera.
//
// Qui l'intera app gira su dati inventati: si clicca tutto, si assegna, si
// completa, si crea. Niente esce da questo browser.
//
// 🔴 SI ACCENDE SOLO CON `VITE_DEMO=1`, e il controllo sta in
// `src/supabaseClient.js`. `import.meta.env` è sostituito da Vite in fase di
// build, quindi in una build normale il ramo diventa irraggiungibile e questo
// file non entra nel bundle. Verifica dopo un build:
//     grep -c "AMBIENTE DI PROVA" dist/assets/*.js   → deve dare 0
//
// ⚠️ NON è un clone di Postgres: implementa i metodi che l'app usa davvero
// (censiti il 02/09/2026 — 16 metodi di catena, 8 tabelle, due relazioni).
// Se una pagina inizia a usare `.or()` o una relazione nuova, va aggiunta qui:
// il sintomo è una lista vuota, non un errore.
//
// I dati vivono in `localStorage` sotto `pushfit_demo_db`, così quello che si
// fa sopravvive a un ricaricamento. Si azzera con il bottone in pagina oppure
//     localStorage.removeItem('pushfit_demo_db')
// ─────────────────────────────────────────────────────────────────────────────

import { semi, VERSIONE_SEME, COACH_DEMO, COACH_NUOVO } from './demoSemi'
import { eliminaWorkoutDemo, vociCestinoDemo, ripristinaWorkoutDemo } from './demoCestino'
import { rpcCentro, generaLezioniDemo, chiusuraAggiuntaDemo, chiusuraToltaDemo } from './demoCentro'
import { rpcRegistrazione, mioCoachDemo } from './demoRegistrazione'
import { rpcChallenge } from './demoChallenge'
import { rispostaPiuFinta } from './demoPrepara'
import { chiedeSimulazione, STAZIONI_GARA, PESI_GARA } from './lib/simulazioneHyrox'

const CHIAVE = 'pushfit_demo_db'

/**
 * Le relazioni che l'app chiede nei `select`. `chiave` = colonna della riga che
 * punta all'`id` dell'altra tabella (molti a uno, torna un oggetto o null);
 * `inversa` = colonna dell'ALTRA tabella che punta all'`id` della riga (uno a
 * molti, torna un array, mai null, come PostgREST).
 */
const RELAZIONI = {
  athlete_workouts: {
    workouts: { chiave: 'workout_id', tabella: 'workouts' },
    athletes: { chiave: 'athlete_id', tabella: 'athletes' },
  },
  // Team (06/11/2026)
  team: { team_membri: { inversa: 'team_id', tabella: 'team_membri' } },
  team_membri: { team: { chiave: 'team_id', tabella: 'team' } },
  team_sfide: {
    workouts: { chiave: 'workout_id', tabella: 'workouts' },
    team: { chiave: 'team_id', tabella: 'team' },
    team_risultati: { inversa: 'sfida_id', tabella: 'team_risultati' },
  },
  // Il Centro (05/12/2026)
  centro_membri: { centri: { chiave: 'centro_id', tabella: 'centri' } },
  centro_lezioni: { workouts: { chiave: 'workout_id', tabella: 'workouts' } },
}

const riduci = (riga, campi) => {
  if (campi.length === 0) return { ...riga }
  const ridotta = {}
  for (const c of campi) {
    // Anche dentro una relazione: `workouts(id, categoria:sections->>category)`.
    const json = colonnaJson(c)
    if (json) ridotta[json.nome] = json.leggi(riga)
    else ridotta[c] = riga[c]
  }
  return ridotta
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
    }))

function caricaDb() {
  try {
    const grezzo = localStorage.getItem(CHIAVE)
    if (grezzo) {
      const db = JSON.parse(grezzo)
      // Un seme più recente del salvataggio vince: così, se cambio i dati di
      // prova, non resta appeso un database vecchio senza spiegazione.
      if (db?.__versione === VERSIONE_SEME) return db
    }
  } catch (e) {
    console.warn('[demo] database illeggibile, riparto dal seme', e)
  }
  const fresco = semi()
  salvaDb(fresco)
  segnaVecchiComeLetti(fresco)
  return fresco
}

function salvaDb(db) {
  try { localStorage.setItem(CHIAVE, JSON.stringify(db)) }
  catch (e) { console.warn('[demo] non riesco a salvare', e) }
}

let DB = null
const db = () => (DB ||= caricaDb())
// Un'altra scheda ha scritto (realtime fra schede, più sotto): si rilegge da localStorage.
const riletturaDb = () => { DB = null }

/**
 * Segna come «già letti» i feedback più vecchi di qualche giorno.
 *
 * ⚠️ Non è cosmesi: una nota che contiene solo il marcatore RPE conta come
 * feedback (`feedbackNuovi` in statisticheCoach.js), quindi un seme con
 * quattro settimane di sedute misurate apre la Home con «35 da leggere» — che
 * è il comportamento giusto dell'app ma non somiglia a nessun coach vero. Qui
 * si parte come se l'arretrato fosse stato smaltito, lasciando indietro solo
 * gli ultimi giorni.
 */
function segnaVecchiComeLetti(base) {
  const soglia = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
  const vecchi = (base.athlete_workouts || [])
    .filter(a => a.status === 'completed' && a.completed_date < soglia)
    .map(a => a.id)
  try {
    localStorage.setItem(`pushfit_feedback_visti_${UTENTE.id}`, JSON.stringify(vecchi))
  } catch (e) { console.warn('[demo] non riesco a segnare i feedback letti', e) }
}

/** Azzera tutto e ricomincia dal seme. Usato dal pannello in pagina. */
export function azzeraDemo() {
  localStorage.removeItem(CHIAVE)
  localStorage.removeItem(`pushfit_feedback_visti_${UTENTE.id}`)
  DB = null
}

// ── il mini motore di query ─────────────────────────────────────────────────

/** `id, title, workouts (id, title, sections)` → colonne + relazioni chieste. */
function leggiSelezione(testo) {
  const t = String(testo || '*')
  const relazioni = []
  const piatto = t.replace(/([a-z_]+)\s*\(([^)]*)\)/gi, (_, nome, campi) => {
    relazioni.push({ nome, campi: campi.split(',').map(c => c.trim()).filter(Boolean) })
    return ''
  })
  const colonne = piatto.split(',').map(c => c.trim()).filter(Boolean)
  return { colonne, relazioni }
}

/**
 * Le colonne JSON di PostgREST: `dati->fc_media`, `fc:dati->fc_media`,
 * `dettagli_v:dati->dettagli->versione` (e `->>` per il testo). Senza alias la
 * chiave è l'ultimo passo; un passo che manca dà `null`, come il database.
 */
function colonnaJson(c) {
  const m = /^(?:([a-z_][a-z0-9_]*)\s*:\s*)?([a-z_][a-z0-9_]*)\s*((?:->>?\s*[a-z0-9_]+\s*)+)$/i.exec(c)
  if (!m) return null
  const passi = [...m[3].matchAll(/(->>?)\s*([a-z0-9_]+)/gi)].map(([, op, chiave]) => ({ op, chiave }))
  return {
    nome: m[1] || passi[passi.length - 1].chiave,
    leggi: (riga) => {
      let v = riga[m[2]]
      for (const { chiave } of passi) v = v != null && typeof v === 'object' ? v[chiave] : undefined
      if (v === undefined || v === null) return null
      return passi[passi.length - 1].op === '->>' && typeof v !== 'string' ? JSON.stringify(v) : v
    },
  }
}

/** Come leggere una colonna in un filtro: per nome, o lungo un percorso jsonb. */
function valoreDi(c) {
  const json = colonnaJson(c)
  return json ? json.leggi : (r) => r[c]
}

function proietta(riga, tabella, selezione) {
  if (!riga) return riga
  const { colonne, relazioni } = selezione
  const fuori = {}

  if (colonne.includes('*') || colonne.length === 0) Object.assign(fuori, riga)
  else for (const c of colonne) {
    const json = colonnaJson(c)
    if (json) fuori[json.nome] = json.leggi(riga)
    else if (c in riga) fuori[c] = riga[c]
  }

  for (const rel of relazioni) {
    const def = RELAZIONI[tabella]?.[rel.nome]
    if (!def) { fuori[rel.nome] = null; continue }
    if (def.inversa) {
      fuori[rel.nome] = (db()[def.tabella] || []).filter(r => r[def.inversa] === riga.id).map(r => riduci(r, rel.campi))
      continue
    }
    const collegata = db()[def.tabella]?.find(r => r.id === riga[def.chiave]) || null
    fuori[rel.nome] = collegata ? riduci(collegata, rel.campi) : null
  }
  return fuori
}

const confronta = (a, b) => {
  if (a == null && b == null) return 0
  if (a == null) return -1
  if (b == null) return 1
  return a < b ? -1 : a > b ? 1 : 0
}

const likeInRegex = (motivo) => {
  let fuori = ''
  const p = String(motivo)
  for (let i = 0; i < p.length; i++) {
    const ch = p[i]
    if (ch === '\\' && i + 1 < p.length) fuori += p[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    else if (ch === '%') fuori += '.*'
    else if (ch === '_') fuori += '.'
    else fuori += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return fuori
}

function query(tabella) {
  const filtri = []
  let selezione = leggiSelezione('*')
  let ordinamenti = []
  let limite = null
  let inizio = 0
  let forma = 'lista'        // lista | singolo | forse
  let azione = 'select'
  let dati = null
  let vuoleRisultato = false
  let conflitto = null
  let perId = false

  const righeTabella = () => (db()[tabella] ||= [])

  const filtrate = () => righeTabella().filter(r => filtri.every(f => f(r)))

  function esegui() {
    // `tv_sessions` la scrive l'altra scheda (la TV): si legge sempre fresca.
    if (tabella === 'tv_sessions') riletturaDb()
    const tab = righeTabella()

    if (azione === 'insert' || azione === 'upsert') {
      // I default delle colonne, come li applicherebbe Postgres: la riga passata vince.
      const predefiniti = tabella === 'messaggi_coach'
        ? { creato_at: new Date().toISOString(), fissato: false, modificato_at: null }
        : tabella === 'modelli_blocco' || tabella === 'gruppi_atleti' || tabella === 'scheletri'
          ? { creato_at: new Date().toISOString(), modificato_at: null }
          : tabella === 'pdf_coach'
            ? { aggiornato_at: new Date().toISOString() }
            : tabella === 'centro_chiusure'
              ? { classe_id: null, nota: null, creato_da: UTENTE.id, creato_il: new Date().toISOString() }
              // `workouts.creato_da` ha `default auth.uid()` (multi_coach_2026-10-15.sql):
              // la tappa B del tutorial lo controlla.
              : tabella === 'workouts'
                ? { creato_da: UTENTE.id }
                : {}
      const nuove = (Array.isArray(dati) ? dati : [dati]).map(r => ({ id: uuid(), ...predefiniti, ...r }))
      const inserite = []
      for (const n of nuove) {
        if (azione === 'upsert' && conflitto) {
          // `onConflict` può essere una chiave COMPOSTA («athlete_id,giorno»):
          // si confrontano tutte le colonne, come fa Postgres. Leggerla come
          // un nome solo dava undefined === undefined e sovrascriveva la prima riga.
          const colonne = conflitto.split(',').map(c => c.trim())
          const i = tab.findIndex(r => colonne.every(c => r[c] === n[c]))
          if (i >= 0) { tab[i] = { ...tab[i], ...n, id: tab[i].id }; inserite.push(tab[i]); continue }
        }
        // Il vincolo unico delle chiusure (centro_id, data, classe_id), null compreso.
        if (tabella === 'centro_chiusure' && tab.some(r => r.centro_id === n.centro_id && r.data === n.data
          && (r.classe_id ?? null) === (n.classe_id ?? null))) {
          throw new Error('duplicate key value violates unique constraint')
        }
        tab.push(n); inserite.push(n)
      }
      if (tabella === 'centro_classi') generaLezioniDemo(db(), inserite.map(r => r.id))
      // Il trigger delle chiusure: annulla le lezioni del giorno (demoCentro.js).
      if (tabella === 'centro_chiusure') inserite.forEach(ch => chiusuraAggiuntaDemo(db(), ch))
      salvaDb(db())
      return inserite
    }

    if (azione === 'update') {
      const tocca = filtrate()
      for (const r of tocca) {
        const eraAnnullata = r.annullata
        Object.assign(r, dati)
        // Il trigger centro_lezioni_riattivata: una lezione che torna attiva perde la chiusura.
        if (tabella === 'centro_lezioni' && eraAnnullata && !r.annullata) r.chiusura_id = null
      }
      // Il trigger del database: una classe cambiata rigenera le sue lezioni.
      if (tabella === 'centro_classi') generaLezioniDemo(db(), tocca.map(r => r.id))
      salvaDb(db())
      avvisaModifiche(tabella, 'UPDATE', tocca)
      return tocca
    }

    if (azione === 'delete') {
      const tocca = filtrate()
      const ids = new Set(tocca.map(r => r.id))
      // Il trigger del cestino e le cascate del database vero (demoCestino.js).
      if (tabella === 'workouts') {
        eliminaWorkoutDemo(db(), tocca, { staffIds: new Set([STAFF_ADMIN_ID, COACH_DEMO.id]), utente: UTENTE })
      }
      db()[tabella] = tab.filter(r => !ids.has(r.id))
      // Il trigger delle chiusure, dopo il delete: riattiva o passa le lezioni (demoCentro.js).
      if (tabella === 'centro_chiusure') tocca.forEach(ch => chiusuraToltaDemo(db(), ch))
      salvaDb(db())
      avvisaModifiche(tabella, 'DELETE', tocca)
      return tocca
    }

    let righe = filtrate()
    // Il profilo del coach finto non è un atleta: ProtectedRoute lo legge per id
    // (serve a non finire nell'onboarding), ma dalle rubriche resta fuori, come
    // l'account COACHING_ID in produzione.
    if (tabella === 'athletes' && !perId) righe = righe.filter(r => r.id !== COACH_DEMO.id)
    // Registrazione aperta: il coach appena iscritto c'è per provare il suo flusso, ma NON
    // compare nelle liste atleti (è un coach, come COACH_DEMO qui sopra). L'atleta «libera»
    // (at-libero) invece sì: dal 10/12/2026 l'admin vede tutto, anche chi non ha un coach,
    // e legge i messaggi «tutti» degli admin come ogni atleta.
    if (tabella === 'athletes' && !perId) righe = righe.filter(r => !nascostiAllaDemo().includes(r.id) || r.id === UTENTE.id)
    for (const o of [...ordinamenti].reverse()) {
      righe = righe.sort((a, b) => (o.crescente ? 1 : -1) * confronta(a[o.colonna], b[o.colonna]))
    }
    if (limite != null || inizio) righe = righe.slice(inizio, limite != null ? inizio + limite : undefined)
    return righe
  }

  const q = {
    select(cols) {
      if (azione === 'select') selezione = leggiSelezione(cols)
      else { vuoleRisultato = true; selezione = leggiSelezione(cols) }
      return q
    },
    insert(v) { azione = 'insert'; dati = v; return q },
    update(v) { azione = 'update'; dati = v; return q },
    upsert(v, opts) { azione = 'upsert'; dati = v; conflitto = opts?.onConflict || null; return q },
    delete() { azione = 'delete'; return q },

    // Anche su un percorso jsonb, come PostgREST: `.eq('sections->scheletro->>invio', x)`
    // (le sorelle di un workout di scheletro, src/lib/sorelle.js).
    eq(c, v) { if (c === 'id') perId = true; const val = valoreDi(c); filtri.push(r => String(val(r)) === String(v)); return q },
    neq(c, v) { const val = valoreDi(c); filtri.push(r => String(val(r)) !== String(v)); return q },
    gt(c, v) { filtri.push(r => r[c] != null && r[c] > v); return q },
    gte(c, v) { filtri.push(r => r[c] != null && r[c] >= v); return q },
    lt(c, v) { filtri.push(r => r[c] != null && r[c] < v); return q },
    lte(c, v) { filtri.push(r => r[c] != null && r[c] <= v); return q },
    in(c, vals) { const s = new Set((vals || []).map(String)); filtri.push(r => s.has(String(r[c]))); return q },
    // Anche `is` lungo un percorso jsonb: `.is('sections->scheletro->>invio', null)`,
    // i workout senza il segno degli scheletri (archivio del coach, CollegaTV).
    is(c, v) { const val = valoreDi(c); filtri.push(r => (v === null ? val(r) == null : val(r) === v)); return q },
    // `.not(colonna, operatore, valore)`: il contrario di un filtro, come in
    // supabase-js (`not('utente_id', 'is', null)` in «Ospiti ufficiali»). Si
    // applica il filtro vero su una query a parte e se ne prende l'opposto.
    // `in` arriva nel formato di PostgREST, «(a,b)».
    not(c, op, v) {
      const prova = query(tabella)
      if (typeof prova[op] !== 'function' || op === 'not') throw new Error(`demo: .not('${op}') non supportato`)
      const val = op === 'in' && typeof v === 'string' ? v.replace(/^\(|\)$/g, '').split(',').map(x => x.trim()) : v
      prova[op](c, val)
      const dentro = prova._filtri()
      filtri.push(r => !dentro.every(f => f(r)))
      return q
    },
    _filtri() { return filtri },
    // Il motivo di LIKE: `%` e `_` jolly, `\x` = x per sé; il resto letterale
    // (un «(» cercato dal coach non è un'espressione regolare).
    like(c, p) {
      const re = new RegExp(`^${likeInRegex(p)}$`, 'i')
      filtri.push(r => re.test(String(r[c] ?? '')))
      return q
    },
    ilike(c, p) { return q.like(c, p) },
    // `.or('creato_da.eq.x,centro_id.eq.y')`: solo `eq` e `is.null`, quelli che l'app usa.
    or(espr) {
      const prove = String(espr).split(',').map(p => {
        const [c, op, ...v] = p.trim().split('.')
        const val = v.join('.')
        return op === 'is' && val === 'null' ? (r => r[c] == null) : (r => String(r[c]) === val)
      })
      filtri.push(r => prove.some(f => f(r)))
      return q
    },

    order(c, opts) { ordinamenti.push({ colonna: c, crescente: opts?.ascending !== false }); return q },
    limit(n) { limite = n; return q },
    range(da, a) { inizio = da; limite = a - da + 1; return q },
    single() { forma = 'singolo'; return q },
    maybeSingle() { forma = 'forse'; return q },

    then(ok, ko) {
      try {
        const grezze = esegui()
        const scrittura = azione !== 'select'
        // Una scrittura senza `.select()` non restituisce righe, come il client vero.
        const proiettate = (scrittura && !vuoleRisultato)
          ? null
          : grezze.map(r => proietta(r, tabella, selezione))

        let data = proiettate
        if (proiettate && forma !== 'lista') {
          data = proiettate[0] ?? null
          if (forma === 'singolo' && data == null) {
            return Promise.resolve({ data: null, error: { message: 'Nessuna riga', code: 'PGRST116' }, count: 0 })
              .then(ok, ko)
          }
        }
        return Promise.resolve({ data, error: null, count: grezze.length, status: 200 }).then(ok, ko)
      } catch (e) {
        console.error('[demo] query fallita su', tabella, e)
        return Promise.resolve({ data: null, error: { message: String(e) }, count: null }).then(ok, ko)
      }
    },
  }
  return q
}

// ── auth, storage, functions, realtime: quanto basta perché l'app giri ──────

// ⚠️ L'email dev'essere una di ADMIN_EMAILS (src/App.jsx) o si entra come
// atleta e metà delle schermate coach non esiste.
//
// 🔴 `VITE_DEMO_ATLETA` cambia l'ID della sessione, non l'email — ed è l'unico
// modo di guardare il LATO ATLETA con dei dati dentro. «Anteprima come atleta»
// (Impostazioni) mette `adminRoleOverride` ma la sessione resta quella del
// coach, e il coach è escluso da chi si segue: la sua Home atleta è sempre il
// giorno 1. Con `VITE_DEMO_ATLETA=at-sara npm run demo` più l'anteprima
// attiva, la Home è quella di Sara — storico, settimana, allenamento di oggi.
// L'email resta quella admin, o si perde l'accesso alle schermate coach.
//
// `VITE_DEMO_RUOLO=coach` (npm run demo:coach) entra come il coach finto di
// demoSemi.js (ruolo `coach` in `staff`): l'interfaccia senza le voci da admin.
const COME_COACH = import.meta.env.VITE_DEMO_RUOLO === 'coach'
// `VITE_DEMO_RUOLO=coach-nuovo` (18/12/2026): il coach iscritto da solo, ancora NON abilitato
// all'IA (`abilitato_il` vuoto nei semi): serve a vedere l'avviso «IA disattivata» e i lucchetti.
const COME_NUOVO = import.meta.env.VITE_DEMO_RUOLO === 'coach-nuovo'
const COACH_SESSIONE = COME_NUOVO ? COACH_NUOVO : COACH_DEMO
// `VITE_DEMO_FUORI=1`: nessuna sessione, si parte dalla pagina d'accesso. La
// password giusta è «giusta123»; `sara@esempio.it` è un'email già registrata.
const FUORI = import.meta.env.VITE_DEMO_FUORI === '1'
const EMAIL_REGISTRATE = ['sara@esempio.it']
let senzaSessione = FUORI // diventa false quando si entra: da lì la sessione c'è
const creati = new Map()   // email → password dei profili creati in questa prova
const STAFF_ADMIN_ID = '0118e43f-8791-4fd6-8032-bee028334c99'
// ⚠️ Solo `at-libero` fa eccezione: è un atleta VERO, iscritto da solo (registrazione aperta), con la
// sua email e fuori da `staff` — con quella admin le funzioni risponderebbero «sei staff».
const LIBERO = import.meta.env.VITE_DEMO_ATLETA === 'at-libero'
// 🔴 `/* @__PURE__ */` qui e sul BroadcastChannel qui sotto (15/12/2026): una
// chiamata a livello di modulo il bundler non la butta, e nel sito vero
// restavano l'utente finto e un BroadcastChannel della demo aperto a ogni
// avvio. Con l'annotazione spariscono quando la demo è spenta; nella demo si
// usano e restano. La guardia è `sorveglia-demo` di vite.config.ts.
const isoGiorniFa = (giorni) => new Date(Date.now() - giorni * 86400000).toISOString()
const UTENTE = {
  id: import.meta.env.VITE_DEMO_ATLETA || (COME_COACH || COME_NUOVO ? COACH_SESSIONE.id : STAFF_ADMIN_ID),
  email: LIBERO ? 'lia@esempio.invalid' : COME_COACH || COME_NUOVO ? COACH_SESSIONE.email : 'coaching@federicoleo.it',
  user_metadata: { first_name: LIBERO ? 'Lia' : COME_NUOVO ? 'Nuovo' : COME_COACH ? 'Coach' : 'Federico',
    // L'atleta libero dei semi (VITE_DEMO_ATLETA=at-libero): iscritto da solo, nessun coach.
    ...(LIBERO ? { iscrizione: 'libera' } : {}) },
  // Iscritto da 20 giorni: serve alla regola «dalla tua iscrizione» della
  // bacheca «Dal coach» (i semi hanno un avviso di 30 giorni fa).
  created_at: /* @__PURE__ */ isoGiorniFa(20),
}
// Email → id degli account dello staff della demo (le RPC della registrazione e del centro).
const ACCOUNT_DEMO = () => ({ 'coaching@federicoleo.it': STAFF_ADMIN_ID, [COACH_DEMO.email]: COACH_DEMO.id, [COACH_NUOVO.email]: COACH_NUOVO.id })
// Il coach iscritto da solo: fuori dalle liste atleti, salvo che la sessione sia la sua.
const nascostiAllaDemo = () => [COACH_NUOVO.id]
const SESSIONE = { user: UTENTE, access_token: 'demo', refresh_token: 'demo' }
// Fuori (VITE_DEMO_FUORI): si entra come l'email scritta, non come l'admin finto.
// Lo staff della demo resta sé stesso; `sara@esempio.it` è l'atleta Sara dei semi;
// ogni altra email è un account nuovo, senza profilo (si arriva alla scelta Atleta/Coach/Centro).
// UTENTE si cambia sul posto: tutti lo leggono per riferimento.
const entraCome = (email) => {
  const chi = String(email || '').toLowerCase()
  const id = ACCOUNT_DEMO()[chi] || (chi === 'sara@esempio.it' ? 'at-sara' : `nuovo-${chi.replace(/[^a-z0-9]/g, '-')}`)
  const nuovo = !ACCOUNT_DEMO()[chi] && id !== 'at-sara'
  UTENTE.id = id
  UTENTE.email = chi
  UTENTE.user_metadata = id === 'at-sara' ? { first_name: 'Sara' } : id === STAFF_ADMIN_ID ? UTENTE.user_metadata : {}
  if (nuovo) UTENTE.created_at = new Date().toISOString()
}

// Il realtime fra due SCHEDE dello stesso browser (30/10/2026): telefono in una,
// `/tv` nell'altra, per provare il telecomando TV senza database. `broadcast`
// passa su un BroadcastChannel col nome del canale; `postgres_changes` riceve
// gli update/delete fatti dall'altra scheda (`avvisaModifiche`). Il resto tace.
const BC = typeof BroadcastChannel !== 'undefined'
const modifiche = BC ? /* @__PURE__ */ new BroadcastChannel('pushfit_demo_modifiche') : null
const avvisaModifiche = (tabella, eventType, righe) => {
  for (const r of righe) modifiche?.postMessage({ tabella, eventType, new: eventType === 'DELETE' ? {} : { ...r }, old: { ...r } })
}

// Chi ha chiamato onAuthStateChange: riceve USER_UPDATED da updateUser.
const ascoltatoriAuth = new Set()

const canale = (nome) => {
  const bc = BC ? new BroadcastChannel(`pushfit_demo_${nome}`) : null
  const ascolti = []
  const c = {
    on: (tipo, filtro, cb) => {
      if (tipo === 'broadcast' && bc) {
        const f = (e) => { if (e.data?.event === filtro.event) cb({ payload: e.data.payload }) }
        bc.addEventListener('message', f)
      }
      if (tipo === 'postgres_changes' && modifiche) {
        const [colonna, valore] = (filtro.filter || '').split('=eq.')
        const f = (e) => {
          const m = e.data
          if (m.tabella !== filtro.table) return
          if (colonna && String(m.old?.[colonna]) !== valore) return
          if (m.eventType === 'UPDATE') riletturaDb()
          cb({ eventType: m.eventType, new: m.new, old: m.old })
        }
        modifiche.addEventListener('message', f)
        ascolti.push(f)
      }
      return c
    },
    subscribe: (cb) => { cb?.('SUBSCRIBED'); return c },
    track: async () => {},
    send: async (m) => { bc?.postMessage({ event: m.event, payload: m.payload }) },
    unsubscribe: async () => {},
    presenceState: () => ({}),
    chiudi: () => { bc?.close(); ascolti.forEach(f => modifiche?.removeEventListener('message', f)) },
  }
  return c
}

export function clientDemo() {
  console.info('%c[PUSHFIT] AMBIENTE DI PROVA — dati finti, nessuna scrittura reale',
    'background:#f1c517;color:#000;font-weight:bold;padding:2px 6px;border-radius:4px')
  return {
    __demo: true,
    from: (tabella) => query(tabella),
    auth: {
      getSession: async () => ({ data: { session: senzaSessione ? null : SESSIONE }, error: null }),
      getUser: async () => ({ data: { user: senzaSessione ? null : UTENTE }, error: null }),
      onAuthStateChange: (cb) => {
        // Sincrono come il client vero al primo giro: l'app si aspetta di
        // ricevere la sessione senza attendere un evento.
        if (!senzaSessione) setTimeout(() => cb?.('SIGNED_IN', SESSIONE), 0)
        if (cb) ascoltatoriAuth.add(cb)
        return { data: { subscription: { unsubscribe: () => { ascoltatoriAuth.delete(cb) } } } }
      },
      signInWithPassword: async ({ email, password } = {}) => {
        const giusta = password === 'giusta123' || creati.get(String(email).toLowerCase()) === password
        // Fuori la password si controlla sempre, anche con una sessione già aperta.
        if (FUORI && !giusta) return { data: {}, error: { message: 'Invalid login credentials' } }
        if (FUORI) {
          senzaSessione = false
          entraCome(email)
          setTimeout(() => ascoltatoriAuth.forEach(cb => cb('SIGNED_IN', SESSIONE)), 0)
        }
        return { data: { session: SESSIONE, user: UTENTE }, error: null }
      },
      signInWithOAuth: async () => ({ data: {}, error: null }),
      // Fuori (VITE_DEMO_FUORI): un'email già registrata risponde come Supabase,
      // utente senza identità; le altre «mandano la mail» (nessuna sessione).
      // Le nuove si ricordano: con la loro password «Ho confermato, entra» fa entrare.
      signUp: async ({ email, password } = {}) => {
        if (!senzaSessione) return { data: { session: SESSIONE, user: UTENTE }, error: null }
        const chi = String(email).toLowerCase()
        if (EMAIL_REGISTRATE.includes(chi) || ACCOUNT_DEMO()[chi]) return { data: { user: { identities: [] }, session: null }, error: null }
        creati.set(chi, password)
        return { data: { user: { identities: [{}] }, session: null }, error: null }
      },
      // Fuori (VITE_DEMO_FUORI): uscire chiude davvero la sessione finta, o l'accesso
      // seguente (senza ricaricare) entrerebbe con qualunque password come chi c'era prima.
      signOut: async () => {
        if (FUORI && !senzaSessione) {
          senzaSessione = true
          setTimeout(() => ascoltatoriAuth.forEach(cb => cb('SIGNED_OUT', null)), 0)
        }
        return { error: null }
      },
      // Come il client vero: i metadati nuovi si fondono con quelli di prima (consenso, scelta del
      // profilo…) e chi ascolta riceve USER_UPDATED. UTENTE è l'oggetto condiviso: getUser e
      // getSession lo restituiscono già aggiornato. Non si salva fra un ricaricamento e l'altro.
      updateUser: async ({ data } = {}) => {
        if (data && typeof data === 'object') UTENTE.user_metadata = { ...UTENTE.user_metadata, ...data }
        setTimeout(() => ascoltatoriAuth.forEach(cb => cb('USER_UPDATED', SESSIONE)), 0)
        return { data: { user: UTENTE }, error: null }
      },
      setSession: async () => ({ data: { session: SESSIONE }, error: null }),
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      verifyOtp: async () => ({ data: { session: SESSIONE, user: UTENTE }, error: null }),
    },
    storage: {
      from: () => ({
        upload: async () => ({ data: { path: 'demo' }, error: null }),
        getPublicUrl: (p) => ({ data: { publicUrl: `https://esempio.invalid/${p}` } }),
        remove: async () => ({ data: [], error: null }),
        list: async () => ({ data: [], error: null }),
      }),
    },
    functions: {
      invoke: async (nome, opzioni) => {
        if (nome === 'ricerca-coach') return { data: ricercaFinta(opzioni?.body), error: null }
        // «Prepara workout con IA»: la risposta fissa del modo `piu` (demoPrepara.js).
        if (nome === 'ai-workout' && opzioni?.body?.modo === 'piu') return { data: rispostaPiuFinta(), error: null }
        // «Genera con IA» nella demo: solo la simulazione Hyrox, scritta come la
        // scriverebbe l'IA senza categoria (pesi Open uomo), per provare
        // «Che categoria?» (src/lib/simulazioneHyrox.js). Il resto non risponde.
        if (nome === 'ai-workout' && opzioni?.body?.categoria === 'Hyrox' && chiedeSimulazione(opzioni?.body?.prompt)) {
          const distanze = { SkiErg: '1000m', 'Sled Push': '50m', 'Sled Pull': '50m', 'Burpees Broad Jumps': '80m', Rowing: '1000m', 'Farmers Carry': '200m', 'Sandbag Lunges': '100m' }
          const pesi = PESI_GARA['Open uomo']
          const exercises = STAZIONI_GARA.flatMap(n => [
            { name: 'Run', meters: '1000m', intensity: '7' },
            { name: n, ...(distanze[n] ? { meters: distanze[n] } : { reps: '100' }), ...(pesi[n] ? { kg: pesi[n] } : {}), intensity: n === 'Wall Balls' ? '9' : '8' },
          ])
          return { data: { categoria: 'Hyrox', blocks: [{ type: 'For Time', params: { timecap: '120:00' }, exercises }], modifica: false }, error: null }
        }
        // Gli estratti della demo nascono già nei semi (demoSemi.js): una
        // nota scritta nella demo resta «in analisi», come senza IA.
        // Il calendario HYROX della demo: tre gare finte, date relative a oggi,
        // così la lista non invecchia (la vera viene da hyrox.com).
        if (nome === 'gare-hyrox') return { data: { gare: gareFinte() }, error: null }
        // Le gare di corsa della demo (la vera lista viene dal calendario FIDAL).
        if (nome === 'gare-corsa') return { data: { gare: gareCorsaFinte() }, error: null }
        if (nome === 'risultato-hyrox' && opzioni?.body?.azione === 'gare') return { data: { gare: garePassateFinte() }, error: null }
        if (nome === 'risultato-hyrox' && opzioni?.body?.azione === 'dettaglio') return { data: { stato: 'trovato', dettaglio: dettaglioFinto(opzioni.body) }, error: null }
        if (nome === 'risultato-hyrox') return { data: risultatoFinto(opzioni?.body), error: null }
        // «Messaggio a tutti»: nessuna push vera, ma l'esito è quello del server.
        if (nome === 'send-reminders' && opzioni?.body?.mode === 'broadcast') {
          const atleti = (db().athletes ?? []).filter(a => !a.deleted_at).length
          return { data: { success: true, sent: atleti, saltati: 0 }, error: null }
        }
        // «Prova su di me»: un solo dispositivo finto, il coach.
        if (nome === 'send-reminders' && opzioni?.body?.mode === 'broadcast_prova') return { data: { success: true, sent: 1 }, error: null }
        // «Notifica di prova»: nessuna push vera, la risposta del server.
        if (nome === 'send-reminders' && opzioni?.body?.mode === 'notifica_test') return { data: { success: true }, error: null }
        // Il coach dell'atleta (Home, giorno 1), come la funzione vera: quello
        // della sua riga in `coach_atleti`, o nessuno (l'atleta solo centro).
        if (nome === 'mio-coach') return { data: mioCoachDemo(db(), UTENTE.id), error: null }
        // La mail «nuovo coach» agli admin: nella demo non parte niente.
        if (nome === 'richiesta-staff') return { data: { inviata: false }, error: null }
        if (nome === 'estrai-note') return { data: { estratte: 0, restano: 0, sospesa: false }, error: null }
        console.info('[demo] Edge Function non chiamata:', nome, opzioni?.body)
        return { data: { ok: true }, error: null }
      },
    },
    channel: canale,
    removeChannel: (c) => { c?.chiudi?.() },
    rpc: async (nome, argomenti) => {
      // Il Centro (demoCentro.js): stessi nomi ed errori delle funzioni vere.
      try {
        const account = ACCOUNT_DEMO()
        // Le funzioni della registrazione aperta (demoRegistrazione.js), poi quelle del centro.
        const dati = rpcRegistrazione(db(), nome, argomenti, { utente: UTENTE, account })
        if (dati !== undefined) { salvaDb(db()); return { data: dati, error: null } }
        const data = rpcCentro(db(), nome, argomenti, { utente: UTENTE, account })
        if (data !== undefined) { salvaDb(db()); return { data, error: null } }
        // La PUSHFIT CHALLENGE (demoChallenge.js).
        const sfida = rpcChallenge(db(), nome, argomenti, { utente: UTENTE })
        if (sfida !== undefined) { salvaDb(db()); return { data: sfida, error: null } }
      } catch (e) {
        return { data: null, error: { message: e.message, code: e.code || 'P0001' } }
      }
      // `stato_garmin`: nella demo nessuno ha collegato Garmin.
      if (nome === 'stato_garmin') return { data: [], error: null }
      // `team_scheda` (Team): come la funzione vera (team_2026-11-06.sql §4).
      // Al coach (o all'admin, la sessione di default) tutti i membri; all'atleta
      // invitato o dentro solo chi è invitato o dentro; a chiunque altro null.
      if (nome === 'team_scheda') return { data: schedaTeamFinta(db(), argomenti?.t), error: null }
      // Il cestino dei workout (demoCestino.js): stessi errori della funzione vera.
      if (nome === 'cestino_voci' || nome === 'ripristina_workout') {
        try {
          const data = nome === 'cestino_voci'
            ? vociCestinoDemo(db(), argomenti?.c)
            : ripristinaWorkoutDemo(db(), argomenti?.c, argomenti?.assegnazioni, argomenti?.sfide)
          salvaDb(db())
          return { data, error: null }
        } catch (e) {
          return { data: null, error: { message: e.message, code: 'P0001' } }
        }
      }
      return { data: null, error: null }
    },
  }
}

function schedaTeamFinta(d, id) {
  const x = (d.team ?? []).find(t => t.id === id)
  if (!x) return null
  const coach = !import.meta.env.VITE_DEMO_ATLETA || x.coach_id === UTENTE.id
  const mio = (d.team_membri ?? []).find(m => m.team_id === id && m.atleta_id === UTENTE.id)
  if (!coach && !['invitato', 'dentro'].includes(mio?.stato)) return null
  const atleta = (aid) => (d.athletes ?? []).find(a => a.id === aid) || {}
  const evento = (d.workouts ?? []).find(w => w.id === x.evento_id)
  const c = atleta(x.coach_id)
  return {
    team: { ...x, evento: evento ? { titolo: evento.title, data: evento.date } : null },
    coach: { nome: `${c.name || ''} ${c.surname || ''}`.trim() || 'Il tuo coach' },
    membri: (d.team_membri ?? [])
      .filter(m => m.team_id === id && (coach || ['invitato', 'dentro'].includes(m.stato)))
      .map(m => ({ atleta_id: m.atleta_id, nome: atleta(m.atleta_id).name, cognome: atleta(m.atleta_id).surname,
        foto: atleta(m.atleta_id).photo_url ?? null, stato: m.stato,
        // Le date solo al coach (privacy_funzioni_2026-12-20.sql).
        invitato_il: coach ? m.invitato_il : null, risposto_il: coach ? m.risposto_il : null })),
  }
}

function gareFinte() {
  const giorno = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
  return [
    { id: 'd1', nome: 'HYROX Milano (demo)', codice: 'MIL', dal: giorno(10), al: giorno(13), url: 'https://hyrox.com/find-my-race/', continente: 'europe', citta: 'Milano (demo)', paese: 'IT', paeseNome: 'Italy', immagine: 'https://hyrox.com/wp-content/uploads/2026/10/pexels-giuseppe-di-maria-163888120-28884755-copia-scaled-3-640x960.jpg' },
    { id: 'd2', nome: 'HYROX São Paulo (demo)', codice: 'SPO', dal: giorno(20), al: giorno(21), url: 'https://hyrox.com/find-my-race/', continente: 'south-america', citta: 'São Paulo (demo)', paese: 'BR', paeseNome: 'Brazil', immagine: 'https://hyrox.com/wp-content/uploads/2026/03/Imagem-2-1274x960.jpg' },
    { id: 'd3', nome: 'HYROX Budapest (demo)', codice: 'BUD', dal: giorno(35), al: giorno(35), url: 'https://hyrox.com/find-my-race/', continente: 'europe', citta: 'Budapest (demo)', paese: 'HU', paeseNome: 'Hungary', immagine: '' },
  ]
}

// Quattro gare di corsa finte, date relative a oggi come le HYROX: una maratona
// e una mezza nazionali, una 10 km e un trail regionali.
function gareCorsaFinte() {
  const giorno = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
  const g = (id, nome, n, livello, citta, provincia, regione, distanza) => ({
    id, nome, dal: giorno(n), al: giorno(n), tipo: distanza === 'trail' ? 'trail' : 'strada',
    citta, provincia, regione, distanza, livello, url: 'https://www.fidal.it/calendario.php',
  })
  return [
    g('dc1', 'Maratona di Venezia (demo)', 12, 'nazionale', 'Venezia', 'VE', 'veneto', 'maratona'),
    g('dc2', 'Mezza Maratona di Monza (demo)', 25, 'nazionale', 'Monza', 'MB', 'lombardia', 'mezza'),
    g('dc3', 'Corri Roma 10 km (demo)', 40, 'regionale', 'Roma', 'RM', 'lazio', '10k'),
    g('dc4', 'Trail delle Dolomiti (demo)', 60, 'regionale', 'Trento', 'TN', 'trentino-alto-adige', 'trail'),
  ]
}

// L'elenco delle gare passate della demo: poche gare vere di tre stagioni.
function garePassateFinte() {
  const g = (gruppo, stagione, etichetta) => ({ gruppo, stagione, etichetta, anno: gruppo.slice(0, 4), citta: gruppo.slice(5) })
  return [
    g('2026 Turin', 8, '25/26'), g('2026 Bologna', 8, '25/26'), g('2025 Rome', 8, '25/26'),
    g('2025 Turin', 7, '24/25'), g('2024 Milan', 7, '24/25'), g('2025 Rimini', 7, '24/25'),
    g('2023 Milan', 6, '23/24'), g('2024 Turin', 6, '23/24'),
  ]
}

// Il tempo di gara della demo: una lista per cognome come quella vera (un
// individuale, una coppia di Doubles, un omonimo per prefisso) e il dettaglio
// con gli split di una gara vera (Torino 2026), per provare la scelta.
function risultatoFinto(body = {}) {
  const c = body.cognome || 'Villa'
  const n = body.nome || 'Sara'
  return {
    stato: 'trovato', stagione: body.stagione || 8, gruppo: body.gruppo || `2026 ${body.citta || 'Turin'}`,
    candidati: [
      { idp: 'demo1', evento: 'H_DEMO', corrispondenza: 2, nome: `${c}, ${n} (ITA)`, nazione: 'ITA', divisione: 'HYROX - Saturday', categoriaEta: '30-34', tempo: '01:24:51' },
      { idp: 'demo2', evento: 'HD_DEMO', corrispondenza: 2, nome: `Giulia Neri, ${n} ${c}`, nazione: '', divisione: 'HYROX DOUBLES - Sunday', categoriaEta: '30-39', tempo: '01:16:02' },
      { idp: 'demo3', evento: 'H_DEMO', corrispondenza: 0, nome: `${c}ni, Marco (ITA)`, nazione: 'ITA', divisione: 'HYROX - Sunday', categoriaEta: '45-49', tempo: '01:38:10' },
    ],
  }
}

function dettaglioFinto(body = {}) {
  const split = (t) => t.map((tempo, i) => ({ nome: `Running ${i + 1}`, tempo, posizione: '' }))
  const nomi = ['1000m SkiErg', '50m Sled Push', '50m Sled Pull', '80m Burpee Broad Jump', '1000m Row', '200m Farmers Carry', '100m Sandbag Lunges', 'Wall Balls']
  const st = ['00:04:06', '00:03:12', '00:05:39', '00:04:24', '00:04:40', '00:01:39', '00:04:19', '00:06:59']
  const coppia = body.idp === 'demo2'
  return {
    nome: '', divisione: coppia ? 'HYROX DOUBLES - Sunday' : 'HYROX - Saturday', categoriaEta: coppia ? '30-39' : '30-34',
    tempo: coppia ? '01:16:02' : body.idp === 'demo3' ? '01:38:10' : '01:24:51',
    posizione: coppia ? '88' : '412', posizioneCategoria: coppia ? '14' : '57',
    run: split(['00:03:21', '00:04:05', '00:04:40', '00:04:31', '00:04:36', '00:04:22', '00:04:29', '00:04:48']),
    stazioni: nomi.map((nome, i) => ({ nome, tempo: st[i], posizione: String([212, 140, 388, 501, 266, 97, 310, 455][i]) })),
    roxzone: '00:06:10', totaleCorsa: '00:34:52',
    url: `https://results.hyrox.com/season-${body.stagione || 8}/?content=detail&idp=${body.idp || 'demo1'}&event=${body.evento || 'H_DEMO'}&lang=EN_CAP`,
  }
}

// ── «Cerca con l'IA» senza Gemini ───────────────────────────────────────────
// Un finto modello a parole chiave: sceglie uno strumento come farebbe l'IA
// e, ricevuto il risultato, scrive una frase. Serve a provare il foglio
// (src/components/RicercaCoach.jsx) dal browser, non a imitare Gemini.
function ricercaFinta(body = {}) {
  if (body.audioBase64) return { testo: 'Chi non si allena da 5 giorni?' }
  const ultima = (body.contents || []).at(-1)
  const risposta = ultima?.parts?.find(p => p.functionResponse)?.functionResponse?.response
  if (risposta) {
    const testo = risposta.errore
      ? `Non ci sono riuscito: ${risposta.errore}`
      : risposta.totale != null
        ? `Ho trovato ${risposta.totale} risultati (ambiente di prova).`
        : `Ecco i numeri di ${risposta.atleta || "quell'atleta"} (ambiente di prova).`
    return { contenuto: { role: 'model', parts: [{ text: testo }] } }
  }
  const d = String(ultima?.parts?.[0]?.text || '').toLowerCase()
  const numero = parseInt((d.match(/\d+/) || [])[0], 10)
  const chiama = (name, args) => ({ contenuto: { role: 'model', parts: [{ functionCall: { name, args } }] } })
  if (/apri|crea|programma un/.test(d)) return chiama('apri', { schermata: 'crea_workout' })
  if (/fermo|non si allena|inattiv/.test(d)) return chiama('cercaAtleti', { inattivi_da_giorni: numero || 5 })
  if (/gara/.test(d)) return chiama('cercaAtleti', { gara_entro_giorni: 30 })
  if (/rpe/.test(d)) return chiama('cercaAtleti', { rpe_minimo: numero || 8 })
  if (/in programma/.test(d)) return chiama('cercaAtleti', { senza_programma_giorni: numero || 3 })
  if (/note|scritto|dolor/.test(d)) return chiama('cercaNelleNote', { parole: ['dolor', 'male', 'fastidio', 'stanc'] })
  if (/numeri|statistic|media/.test(d)) return chiama('statisticheAtleta', { atleta: d.split(' ').at(-1) })
  const args = {}
  if (/non completat|scadut/.test(d)) args.stato = 'scaduto'
  if (/emom/.test(d)) args.tipo_blocco = 'EMOM'
  if (/wall/.test(d)) args.esercizio = ['wall ball']
  return chiama('cercaWorkout', args)
}
