// Sentry: gli errori dell'app (web, iOS, Android) arrivano su pushfit.sentry.io.
//
// ⚠️ Si carica in modo PIGRO, dopo il primo fotogramma: l'SDK pesa decine di KB
// e `index` ha un limite di 620 KB (CLAUDE.md §2). Un errore nei primissimi
// istanti si perde: è il prezzo, accettato.
//
// 🔒 Privacy: PUSHFIT tratta note degli atleti, RPE e dati di Salute. Quindi
// niente email né IP (`sendDefaultPii: false`), nessun utente collegato,
// niente Session Replay, niente log della console, e dagli indirizzi delle
// richieste si toglie la parte dopo «?» (lì ci sono gli id degli atleti).

// Il DSN non è un segreto: dice solo DOVE mandare gli errori (regione EU, «de»).
const DSN = 'https://88d8fc38d569a56d9c21f2ece09d42c2@o4512571466776577.ingest.de.sentry.io/4512571483095120'

// Spento in sviluppo, nei test e nell'ambiente di prova (`npm run demo`).
export function sentryAcceso(env = import.meta.env) {
  return Boolean(env.PROD) && env.VITE_DEMO !== '1' && env.MODE !== 'test'
}

// Toglie query e frammento da un indirizzo: `.../athletes?id=eq.<uuid>` → `.../athletes`.
export function senzaQuery(url) {
  if (typeof url !== 'string') return url
  return url.split(/[?#]/)[0]
}

// I testi liberi (note, nomi) non devono uscire dal telefono.
export function pulisciEvento(evento) {
  if (!evento) return evento
  delete evento.user
  if (evento.request) {
    delete evento.request.data
    delete evento.request.cookies
    delete evento.request.headers
    if (evento.request.url) evento.request.url = senzaQuery(evento.request.url)
    delete evento.request.query_string
  }
  return evento
}

export function pulisciBriciola(briciola) {
  if (!briciola) return briciola
  if (briciola.category === 'console') return null
  if (briciola.data) {
    for (const k of ['url', 'from', 'to']) {
      if (briciola.data[k]) briciola.data[k] = senzaQuery(briciola.data[k])
    }
  }
  return briciola
}

let pronto = null

export function avviaSentry() {
  if (!sentryAcceso()) return Promise.resolve(null)
  if (pronto) return pronto
  pronto = Promise.all([import('@sentry/capacitor'), import('@sentry/react')])
    .then(([Sentry, SentryReact]) => {
      Sentry.init(
        {
          dsn: DSN,
          sendDefaultPii: false,
          tracesSampleRate: 0,
          beforeSend: pulisciEvento,
          beforeBreadcrumb: pulisciBriciola,
        },
        SentryReact.init,
      )
      return Sentry
    })
    .catch(() => null)
  return pronto
}

// Per gli errori presi a mano (ErrorBoundary): se Sentry non è partito, niente.
export function segnalaErrore(errore, extra) {
  avviaSentry().then((Sentry) => {
    if (Sentry) Sentry.captureException(errore, extra ? { extra } : undefined)
  })
}
