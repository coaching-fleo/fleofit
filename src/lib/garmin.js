import { Capacitor } from '@capacitor/core'
import { format, isValid, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { leggiJson, scriviJson } from './offlineQueue'
import { NOME_APP } from './marchio'
import { SCHEMI_RE } from './schema'

/**
 * Il collegamento Garmin Connect, lato app (Fase 0: collegare e scollegare).
 * docs/superpowers/specs/2026-10-27-garmin-design.md §2.
 *
 * L'app non vede mai i token: legge lo stato con la funzione SQL
 * `stato_garmin` e chiede a `garmin-auth` di iniziare o scollegare.
 *
 * ⚠️ Le regole del server stanno in `supabase/functions/_shared/garminRegole.ts`.
 * Quel file NON si importa da qui (finirebbe nel bundle): i permessi noti sono
 * ricopiati sotto, e il test `garmin.test.js` controlla che ogni motivo
 * d'errore del server abbia un messaggio in `MESSAGGI_ESITO`.
 */

/**
 * La tile ufficiale di Garmin Connect. Le linee guida chiedono nome intero e
 * tile dove si mostra il collegamento, alta almeno 88px, mai ritoccata.
 *
 * ⚠️ È una COPIA IDENTICA servita da noi (dal 09/11/2026), non l'indirizzo
 * dinamico di Garmin: caricarla da `static.garmincdn.com` mandava a Garmin l'IP
 * dell'atleta prima di qualunque consenso. Il file è `gc-app-tile_@240.png`
 * (xhdpi, 240×240) scaricato da lì senza ritocchi; se Garmin cambia la tile, va
 * sostituito a mano (docs/memoria/garmin.md).
 */
export const TILE_GARMIN_CONNECT = '/garmin/garmin-connect-tile.png'

/** Cambia solo se cambia ciò che l'atleta accetta con la casella. */
export const VERSIONE_CONSENSO_GARMIN = 1

/** Il testo esatto della casella del consenso. */
export const TESTO_CONSENSO_GARMIN =
  `Acconsento che ${NOME_APP} riceva i dati del mio account Garmin e li usi, anche con l'IA, come descritto nell'informativa`

// Nello stesso ordine di `PERMESSI_NOTI` del server.
const ETICHETTE_PERMESSI = [
  ['ACTIVITY_EXPORT', 'attività'],
  ['HEALTH_EXPORT', 'salute e recupero'],
  ['WORKOUT_IMPORT', 'workout all\'orologio'],
]

const NON_DISPONIBILE = { disponibile: false, stato: null, dal: null, permessi: [], inviaWorkout: false }

/**
 * Lo stato del collegamento di un atleta.
 *
 * 🔴 `disponibile: false` quando la funzione SQL manca (`PGRST202`, prima della
 * migrazione) o la lettura fallisce: chi lo usa nasconde la riga, invece di
 * mostrare un errore che l'atleta non può risolvere.
 * `stato: null` = non collegato (la funzione non torna righe).
 */
export async function leggiStatoGarmin(supabase, atletaId) {
  try {
    const { data, error } = await supabase.rpc('stato_garmin', { atleta: atletaId })
    if (error) return NON_DISPONIBILE
    const riga = Array.isArray(data) ? data[0] : data
    if (!riga) return { disponibile: true, stato: null, dal: null, permessi: [], inviaWorkout: false }
    return {
      disponibile: true,
      stato: riga.stato ?? null,
      dal: riga.collegato_at ?? null,
      permessi: Array.isArray(riga.permessi) ? riga.permessi : [],
      // Acceso salvo che la colonna dica falso (default del database: vero).
      inviaWorkout: riga.invia_workout !== false,
    }
  } catch {
    return NON_DISPONIBILE
  }
}

/** Le etichette dei permessi concessi, nell'ordine dei noti; gli sconosciuti si ignorano. */
export function etichettePermessi(permessi) {
  const dati = Array.isArray(permessi) ? permessi : []
  return ETICHETTE_PERMESSI.filter(([p]) => dati.includes(p)).map(([, e]) => e)
}

/** Le etichette dei permessi noti che l'atleta NON ha concesso. */
export function permessiMancanti(permessi) {
  const dati = Array.isArray(permessi) ? permessi : []
  return ETICHETTE_PERMESSI.filter(([p]) => !dati.includes(p)).map(([, e]) => e)
}

/** Dove `garmin-auth` deve rimandare: `'app'` (deep link) sul nativo, l'origine sul web. */
export function ritornoGarmin() {
  return Capacitor.isNativePlatform() ? 'app' : window.location.origin
}

/**
 * `fleofit://garmin?esito=ok&motivo=x` → `/settings?garmin=ok&motivo=x`.
 * Qualunque altro indirizzo → `null`: tocca al resto di `DeeplinkHandler`.
 */
//
// 🔴 Si legge la STRINGA, non `new URL(...)`: Chromium prima della M130 (una
// System WebView Android non aggiornata) leggeva `fleofit://garmin?…` come un
// percorso opaco, con hostname vuoto. Con il parser il ritorno da Garmin
// finiva nel ramo del login (Review Focus 1).
const DEEP_LINK_GARMIN = new RegExp(`^${SCHEMI_RE}://garmin(?:[/?#]|$)`, 'i')

export function rottaDaDeepLinkGarmin(url) {
  if (typeof url !== 'string' || !DEEP_LINK_GARMIN.test(url)) return null
  const senzaHash = url.split('#')[0]
  const inizio = senzaHash.indexOf('?')
  const letti = new URLSearchParams(inizio === -1 ? '' : senzaHash.slice(inizio + 1))
  const parametri = new URLSearchParams()
  parametri.set('garmin', letti.get('esito') === 'ok' ? 'ok' : 'errore')
  const motivo = letti.get('motivo')
  if (motivo) parametri.set('motivo', motivo)
  return `/settings?${parametri.toString()}`
}

/** I testi dell'esito del ritorno da Garmin. Un motivo per ogni `MOTIVI_ERRORE` del server. */
export const MESSAGGI_ESITO = {
  ok: {
    titolo: 'Garmin collegato',
    testo: `I dati del tuo Garmin arriveranno a ${NOME_APP} dalla prossima sincronizzazione.`,
  },
  errore: {
    titolo: 'Garmin non collegato',
    testo: 'Il collegamento con Garmin non è riuscito: riprova.',
  },
  motivi: {
    annullato: 'Hai annullato il collegamento: il tuo account Garmin non è stato collegato.',
    scaduto: 'Il collegamento è rimasto aperto troppo a lungo: riprova.',
    altro_account: 'Questo account Garmin è già collegato a un altro atleta.',
    garmin: 'Garmin non ha risposto: riprova fra qualche minuto.',
  },
}

/**
 * Prima che Garmin approvi l'app in produzione, `garmin-auth` lascia collegare
 * solo gli atleti di prova (GARMIN_ATLETI_PROVA) e agli altri risponde 403
 * `non_ancora`. Non è un errore: la funzione arriva, e si dice così.
 */
export const GARMIN_IN_ARRIVO = {
  titolo: 'Garmin in arrivo',
  testo: 'Il collegamento con Garmin sarà disponibile a breve.',
}

/** L'esito come `alertInfo` di `CustomAlert`. */
export function messaggioEsito(esito, motivo) {
  if (esito === 'ok') {
    return { title: MESSAGGI_ESITO.ok.titolo, message: MESSAGGI_ESITO.ok.testo, type: 'success' }
  }
  const testo = Object.hasOwn(MESSAGGI_ESITO.motivi, motivo ?? '') ? MESSAGGI_ESITO.motivi[motivo] : MESSAGGI_ESITO.errore.testo
  return { title: MESSAGGI_ESITO.errore.titolo, message: testo, type: 'error' }
}

/** «3 nov 2026», come `dataConsenso`; `null` se manca o non si legge. */
export function dataCollegamento(iso) {
  if (!iso) return null
  const data = parseISO(iso)
  return isValid(data) ? format(data, 'd MMM yyyy', { locale: it }) : null
}

// ── Il recupero delle attività (04/11/2026) ─────────────────────────────────
// Garmin manda le attività al server da solo, app aperta o no, login o no.
// Ma un Push perso (server giù, collegamento da rinnovare) non torna più: al
// login e alla prima apertura del giorno si chiede a `garmin-auth` di farsi
// rimandare gli ultimi 7 giorni. Il webhook non duplica niente (`garmin_id`).

const chiaveRecupero = (uid) => `pushfit_garmin_recupero_${uid}`

/**
 * Se chiedere il recupero: la prima volta, un giorno nuovo, o un login nuovo
 * (`accesso` = `last_sign_in_at` dell'utente, che cambia a ogni accesso).
 */
export function serveRecupero(memo, oggi, accesso) {
  return !memo || memo.giorno !== oggi || memo.accesso !== accesso
}

/**
 * Chiede il recupero se serve. Vero se l'ha chiesto ed è andato. Non lancia
 * mai: è un di più, e senza un collegamento attivo il server risponde ok e basta.
 * Si segna solo se è andato: un errore riprova alla prossima apertura.
 */
export async function recuperaAttivitaGarmin(supabase, utente, adesso = new Date(), storage) {
  if (!supabase || !utente?.id) return false
  const oggi = format(adesso, 'yyyy-MM-dd')
  const accesso = utente.last_sign_in_at ?? null
  if (!serveRecupero(leggiJson(chiaveRecupero(utente.id), null, storage), oggi, accesso)) return false
  try {
    const { error } = await supabase.functions.invoke('garmin-auth', { body: { azione: 'sincronizza' } })
    // 403 = staff senza profilo atleta: non avrà mai Garmin, si segna come
    // fatto per non richiederlo a ogni ritorno sull'app.
    if (error && error.context?.status !== 403) return false
  } catch {
    return false
  }
  scriviJson(chiaveRecupero(utente.id), { giorno: oggi, accesso }, storage)
  return true
}

/**
 * Chi vede «Garmin Connect» in Impostazioni (18/11/2026). L'atleta vero sì;
 * l'admin in «Simula atleta» no (l'interruttore resta dell'atleta vero). Lo
 * staff — il coach che si allena anche lui — solo se ha una riga in `athletes`,
 * perché collegamento e attività sono legati a quell'id.
 */
export function puoCollegareGarmin({ role, simulando, haProfilo }) {
  if (role === 'athlete') return !simulando
  if (role === 'coach' || role === 'admin') return !simulando && !!haProfilo
  return false
}

/**
 * Per quali ruoli App.jsx chiede il recupero giornaliero delle attività. Dal
 * 18/11/2026 anche lo staff: il coach che si allena può avere Garmin. Chi non
 * ce l'ha riceve 403 (o ok senza collegamento) e il giorno si segna fatto.
 */
export function recuperoPerRuolo(role) {
  return role === 'athlete' || role === 'coach' || role === 'admin'
}

/**
 * Il foglio Garmin dice «Gli allenamenti» (non solo «Le corse») solo se la riga
 * `garmin_hyrox` è a «tutti». Lo stato grezzo, non `funzioneVisibile`: con «admin»
 * un admin vedrebbe la funzione, ma il server (`hyroxAcceso`) l'Hyrox non lo manda.
 */
export function hyroxPerTutti(stato) {
  return stato === 'tutti'
}
