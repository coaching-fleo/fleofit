// I testi della notifica al coach, in una funzione pura (provata da Vitest).
// ⚠️ I testi esistenti devono restare identici byte per byte: la web app e le app
// negli Store leggono queste stesse notifiche.

export const SUFFISSO_DA_GARMIN = ' · da Garmin'

/** Le sole fonti ammesse nei testi: ogni altro valore si tratta come assente. */
export const FONTI_AMMESSE = ['Garmin', 'Apple Watch'] as const
export type Fonte = typeof FONTI_AMMESSE[number]
export function fonteAmmessa(v: unknown): Fonte | null {
  return FONTI_AMMESSE.find(f => f === v) ?? null
}

export type TestoNotifica = { title: string; bodyMsg: string }

export const TITOLO_REGISTRATO = 'Nuovo atleta'
// Il titolo fino al 14/12/2026, con l'emoji: serve solo al controllo dei doppioni,
// perché le notifiche già mandate lo portano ancora.
export const TITOLO_REGISTRATO_VECCHIO = '👋 Nuovo atleta'
// Come `registered` (spec §6): per il coach è un atleta nuovo, cambia solo il testo.
export const TITOLO_COLLEGATO = TITOLO_REGISTRATO

/** Titolo e corpo della notifica al coach per una `action`. `daGarmin` vale solo per `completed`. */
// I titoli che il riepilogo della sera rilegge (riepilogoCoach.ts). Dal 21/12/2026
// senza emoji né maiuscole all'inglese; i VECCHI restano qui perché nella
// campanella ci sono ancora righe scritte prima, e il riepilogo le deve contare.
export const TITOLO_COMPLETATO = 'Allenamento completato'
export const TITOLO_LIBERO = 'Nuovo allenamento libero'
export const TITOLO_LIBERO_PROGRAMMATO = 'Allenamento libero programmato'
export const PREFISSO_NOTA = 'Nota da '
export const TITOLO_COMPLETATO_VECCHIO = `✅ Workout completato!`
export const TITOLO_LIBERO_VECCHIO = `🏃‍♂️ Nuovo allenamento libero`
export const PREFISSO_NOTA_VECCHIO = `📝 Nota da `

export function testoNotificaCoach(body: Record<string, any>): TestoNotifica {
  let title = 'Aggiornamento atleta'
  let bodyMsg = ''
  if (body.action === 'note') {
    title = `${PREFISSO_NOTA}${body.athleteName}`
    bodyMsg = `${body.workoutTitle}: «${body.noteText}»`
  } else if (body.action === 'completed') {
    title = TITOLO_COMPLETATO
    // Con `fonte` valida il suffisso è «· da <fonte>»; `daGarmin` senza fonte resta «· da Garmin» (app vecchie).
    const fonte = fonteAmmessa(body.fonte)
    const suffisso = fonte ? ` · da ${fonte}` : (body.daGarmin === true ? SUFFISSO_DA_GARMIN : '')
    bodyMsg = `${body.athleteName} ha completato: ${body.workoutTitle}${suffisso}`
  } else if (body.action === 'custom_workout' && body.programmato === true) {
    // Un libero con una data futura (21/12/2026): non è fatto, è in programma.
    // `quando` arriva già scritto per esteso («mer 28 ott»), come per `moved`.
    title = TITOLO_LIBERO_PROGRAMMATO
    bodyMsg = `${body.athleteName} ha programmato: ${body.workoutTitle}${body.quando ? ` per ${body.quando}` : ''}`
  } else if (body.action === 'custom_workout') {
    title = TITOLO_LIBERO
    bodyMsg = `${body.athleteName} ha aggiunto: ${body.workoutTitle}`
  } else if (body.action === 'registered') {
    // Un atleta nuovo, entrato con il codice invito del coach (11/11/2026).
    // «tra i tuoi atleti» e non «iscritto/iscritta»: il genere non lo sappiamo.
    title = TITOLO_REGISTRATO
    bodyMsg = `${body.athleteName} ha usato il tuo codice invito: da oggi è tra i tuoi atleti.`
  } else if (body.action === 'collegato') {
    // Un atleta già registrato si è collegato a un coach col suo codice (registrazione aperta, 09/12/2026).
    title = TITOLO_COLLEGATO
    bodyMsg = `${body.athleteName} si è collegato a te con il tuo codice: da oggi è tra i tuoi atleti.`
  } else if (body.action === 'moved') {
    // `newDate` arriva già scritta per esteso («mer 28 ott»): qui non si formatta.
    title = 'Allenamento spostato'
    bodyMsg = `${body.athleteName} ha spostato ${body.workoutTitle}${body.newDate ? ` a ${body.newDate}` : ''}`
  }
  return { title, bodyMsg }
}

export const TITOLO_GARMIN_REGISTRATO = 'Allenamento registrato'

/**
 * La push all'atleta quando Garmin ha registrato il suo allenamento: i
 * complimenti, come Strava e Runna (30/10/2026). «registrato da Garmin» resta:
 * è la fonte del completamento (linee guida di marchio Garmin). Il link apre
 * la scheda, il «Com'è andata?» e poi il recap (`?rpe=1`, WorkoutDetail).
 */
export function testoGarminRegistrato(workoutTitle: string, workoutId: string, athleteId: string, fonte: string = 'Garmin') {
  return {
    title: TITOLO_GARMIN_REGISTRATO,
    bodyMsg: `Complimenti, ${workoutTitle} è registrato da ${fonteAmmessa(fonte) ?? 'Garmin'}. Com'è andata?`,
    route: `/workout/${workoutId}?athlete_id=${athleteId}&rpe=1`,
  }
}

const GIORNI_BREVI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** 'yyyy-MM-dd' → «ven 4 dic» (come `dataBreve` dell'app); '' se non è una data. */
export function dataSpostamento(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''))
  if (!m) return ''
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  if (isNaN(d.getTime())) return ''
  return `${GIORNI_BREVI[d.getUTCDay()]} ${d.getUTCDate()} ${MESI_BREVI[d.getUTCMonth()]}`
}

/** Gli id delle assegnazioni dal corpo: solo stringhe, al massimo 200. */
export function idsSpostamento(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return ids.filter((x): x is string => typeof x === 'string').slice(0, 200)
}

/**
 * La push all'atleta quando il coach gli sposta un allenamento (26/11/2026,
 * modo `athlete_moved`). ⚠️ La data viene dalla riga (`completed_date`), MAI
 * dal corpo della chiamata: un testo libero arrivava così in una push a molti
 * atleti (revisione finale, 26/11/2026).
 */
export function testoSpostatoDalCoach({ workoutTitle, completedDate }: { workoutTitle: string; completedDate: string }): TestoNotifica {
  const data = dataSpostamento(completedDate)
  return { title: 'Allenamento spostato', bodyMsg: data ? `Il coach ha spostato ${workoutTitle} a ${data}.` : `Il coach ha cambiato la data di ${workoutTitle}.` }
}

/**
 * «Modalità programmazione» (18/12/2026, `riepilogo: true`): una notifica sola
 * per atleta, qualunque sia il numero di allenamenti spostati. Con uno solo
 * resta il testo di sempre, che dice quale e quando.
 */
export function testoProgrammaAggiornato({ quanti }: { quanti: number }): TestoNotifica {
  return {
    title: 'Programma aggiornato',
    bodyMsg: `Il coach ha spostato ${quanti} allenamenti. Le date nuove sono nel calendario.`,
  }
}

// ── Più allenamenti assegnati in un giro (21/12/2026) ────────────────────────
// Una notifica per atleta con il conto e il periodo, al posto di una per
// allenamento (11 in un giorno a un atleta il 13/12/2026) o di una sola col
// titolo del primo. Modo `immediate` con `record_ids`, docs/memoria/database.md.

const MESI_LUNGHI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']

const eGara = (w: any) => w?.sections?.isEvent === true || w?.sections?.category === 'Event'

/** Il testo per UNA assegnazione (riscritto il 21/12/2026: niente emoji né maiuscole all'inglese). */
export function testoNuovoSingolo(w: { title?: string, sections?: any } | null): TestoNotifica {
  return eGara(w)
    ? { title: 'Nuova gara in calendario', bodyMsg: `Il coach ha aggiunto ${w?.title} al tuo calendario.` }
    : { title: 'Nuovo allenamento', bodyMsg: `Il coach ti ha assegnato ${w?.title}.` }
}

/** «dal 14 al 20 dicembre», «dal 28 dicembre al 3 gennaio», «per il 14 dicembre»; '' senza date. */
export function periodoNuovi(date: string[]): string {
  const valide = date.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''))).sort()
  if (valide.length === 0) return ''
  const parti = (d: string) => ({ g: Number(d.slice(8, 10)), m: MESI_LUNGHI[Number(d.slice(5, 7)) - 1] })
  const a = parti(valide[0]), b = parti(valide[valide.length - 1])
  if (valide[0] === valide[valide.length - 1]) return `per il ${a.g} ${a.m}`
  if (valide[0].slice(0, 7) === valide[valide.length - 1].slice(0, 7)) return `dal ${a.g} al ${b.g} ${b.m}`
  return `dal ${a.g} ${a.m} al ${b.g} ${b.m}`
}

/** Il riepilogo di più assegnazioni allo stesso atleta. Nessuna emoji. */
export function testoNuoviAllenamenti(righe: { completed_date: string, workouts: any }[]): TestoNotifica {
  const gare = righe.filter(r => eGara(r.workouts)).length
  const allenamenti = righe.length - gare
  const periodo = periodoNuovi(righe.map(r => r.completed_date))
  const coda = periodo ? `, ${periodo}.` : '.'
  const nGare = gare === 1 ? 'una gara' : `${gare} gare`
  if (allenamenti === 0) {
    return { title: 'Nuove gare in calendario', bodyMsg: `Il coach ha aggiunto ${nGare} al tuo calendario${coda}` }
  }
  const nAll = allenamenti === 1 ? 'un allenamento' : `${allenamenti} allenamenti`
  return {
    title: 'Nuovi allenamenti',
    bodyMsg: `Il coach ti ha caricato ${nAll}${gare > 0 ? ` e ${nGare}` : ''}${coda}`,
  }
}

/** Le righe raggruppate per atleta, nell'ordine in cui arrivano. */
export function perAtleta<T extends { athlete_id: string }>(righe: T[]): T[][] {
  const gruppi = new Map<string, T[]>()
  for (const r of righe) {
    if (!gruppi.has(r.athlete_id)) gruppi.set(r.athlete_id, [])
    gruppi.get(r.athlete_id)!.push(r)
  }
  return [...gruppi.values()]
}

/**
 * Chi avvisare fra le assegnazioni spostate: mai chi l'ha già svolto (è una
 * correzione, non un avviso); un coach solo i suoi atleti, un admin (o il
 * servizio) tutti, nessun altro nessuno.
 */
export function daAvvisareSpostamento<T extends { athlete_id: string; status: string }>(
  righe: T[],
  { ruoloStaff, servizio = false, mieiAtleti }: { ruoloStaff: 'admin' | 'coach' | null; servizio?: boolean; mieiAtleti: string[] },
): T[] {
  const daFare = righe.filter(r => r.status !== 'completed')
  if (servizio || ruoloStaff === 'admin') return daFare
  if (ruoloStaff === 'coach') return daFare.filter(r => mieiAtleti.includes(r.athlete_id))
  return []
}
