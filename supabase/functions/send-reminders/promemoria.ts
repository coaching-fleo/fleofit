// I promemoria del mattino e della sera agli atleti (21/12/2026,
// docs/memoria/database.md, «Promemoria che chiedono di segnare»).
//
// Prima partivano due push al giorno a ogni atleta, tutti i giorni, anche per
// dire «Giorno di Rest». E un allenamento su tre restava non segnato (misura
// del 21/12/2026: 87 su 252 negli ultimi 60 giorni). Adesso:
// - il mattino parte solo se oggi c'è un allenamento da fare;
// - la sera, se l'allenamento di oggi non è segnato, chiede di segnarlo e apre
//   la scheda già pronta (`&segna=1`); se è segnato parla di domani, come prima;
//   senza niente da dire non parte.
// Una notifica sola per giro: mai due insieme.
// Pura e senza Deno: la provano i test dell'app (promemoriaSera.test.js).

export interface RigaPromemoria {
  id: string
  athlete_id: string
  workout_id: string
  status: string
  completed_date: string
  workouts: { title?: string, sections?: any } | null
}

export interface PushPromemoria { title: string, bodyMsg: string, route: string }

/** L'ora italiana a cui il cron manda i due giri (vedi `oraGiusta`). */
export const ORA_MATTINA = 7
export const ORA_SERA = 21

const titolo = (r: RigaPromemoria) => r.workouts?.title ?? 'il tuo allenamento'
const daFare = (r: RigaPromemoria) => r.status !== 'completed'

/**
 * Un allenamento da far segnare la sera: non segnato, e non una gara (non si
 * «fa») né la challenge (la chiude solo lo STOP del suo cronometro).
 */
export function contaDaSegnare(r: RigaPromemoria): boolean {
  const s = r.workouts?.sections
  if (!r.workouts) return false
  if (s?.category === 'Event' || s?.isEvent === true) return false
  if (s?.challenge) return false
  return daFare(r)
}

/** La scheda dell'allenamento di cui parla la notifica: chi la tocca vuole quello, non la Home. */
const scheda = (r: RigaPromemoria, uid: string) => `/workout/${r.workout_id}?athlete_id=${uid}&aw=${r.id}`

/** Il mattino: il testo di sempre, ma solo se oggi c'è qualcosa da fare. Con più allenamenti, la Home. */
export function promemoriaMattina(oggi: RigaPromemoria[], nome: string, uid: string): PushPromemoria | null {
  const daFareOggi = oggi.filter(daFare)
  const primo = daFareOggi[0]
  if (!primo) return null
  return {
    title: `Buongiorno, ${nome}`,
    bodyMsg: daFareOggi.length === 1
      ? `Oggi ti aspetta ${titolo(primo)}. Buon allenamento!`
      : `Oggi ti aspettano ${daFareOggi.length} allenamenti. Buon allenamento!`,
    route: daFareOggi.length === 1 ? scheda(primo, uid) : '/',
  }
}

/**
 * La sera. `conCoach`: chi non ha un coach non si sente dire che «al tuo coach
 * serve». Le gare di domani restano nel testo su domani, come prima.
 */
export function promemoriaSera(
  oggi: RigaPromemoria[],
  domani: RigaPromemoria[],
  { uid, conCoach }: { uid: string, conCoach: boolean },
): PushPromemoria | null {
  const daSegnare = oggi.filter(contaDaSegnare)
  const prossimo = domani.find(daFare)
  const coda = prossimo ? ` Domani ti aspetta ${titolo(prossimo)}.` : ''

  if (daSegnare.length === 1) {
    const r = daSegnare[0]
    return {
      title: "Hai fatto l'allenamento di oggi?",
      bodyMsg: `Se hai fatto ${titolo(r)}, segnalo in un attimo${conCoach ? ': al tuo coach serve per preparare i prossimi' : ''}.${coda}`,
      route: `${scheda(r, uid)}&segna=1`,
    }
  }
  if (daSegnare.length > 1) {
    return {
      title: 'Hai fatto gli allenamenti di oggi?',
      bodyMsg: `Ne hai ${daSegnare.length} ancora da segnare${conCoach ? ': al tuo coach servono per preparare i prossimi' : ''}.${coda}`,
      route: '/',
    }
  }
  if (prossimo) {
    return {
      title: 'Domani si riparte',
      bodyMsg: `Domani ti aspetta ${titolo(prossimo)}. Riposa bene.`,
      route: domani.filter(daFare).length === 1 ? scheda(prossimo, uid) : '/',
    }
  }
  return null
}

/**
 * Il cron gira in UTC: per tenere fisse le 7 e le 21 italiane chiama due volte
 * (5 e 6 UTC, 19 e 20 UTC, `tools/promemoria-ora-italiana.sql`) con `ora`, e
 * passa solo la chiamata dell'ora giusta. Senza `ora` (le prove da Impostazioni,
 * il cron di prima) vale sempre.
 */
export function oraGiusta(ora: unknown, adesso: Date = new Date()): boolean {
  if (typeof ora !== 'number' || !Number.isInteger(ora)) return true
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(adesso))
  return h === ora
}
