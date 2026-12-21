// Il riepilogo della sera per il coach (21/12/2026). Fino a qui ogni allenamento
// fatto o libero suonava sul telefono del coach (65 + 107 push in 30 giorni, aperte
// una su quattro), e la nota di un atleta con un dolore non si distingueva dal resto.
// Ora completamenti e allenamenti liberi restano nella campanella senza push, e la
// sera parte UNA notifica per coach con chi si è allenato. Note, atleti nuovi,
// spostamenti e messaggi suonano subito come prima.
//
// Il riepilogo si costruisce dalle righe di `notifications` che il coach non ha
// ancora letto: chi le ha già guardate nell'app non riceve niente.

import { TITOLO_COMPLETATO, TITOLO_LIBERO, PREFISSO_NOTA, TITOLO_COMPLETATO_VECCHIO, TITOLO_LIBERO_VECCHIO, PREFISSO_NOTA_VECCHIO } from './testi.ts'

export const TITOLO_RIEPILOGO = 'Il riepilogo della giornata'
/** Le azioni di `coach_notification` che non suonano più: vanno nel riepilogo. */
export const AZIONI_NEL_RIEPILOGO = ['completed', 'custom_workout']
/** I titoli che il riepilogo conta come allenamenti. */
export const TITOLI_NEL_RIEPILOGO = [TITOLO_COMPLETATO, TITOLO_LIBERO, TITOLO_COMPLETATO_VECCHIO, TITOLO_LIBERO_VECCHIO]
const LIBERI = [TITOLO_LIBERO, TITOLO_LIBERO_VECCHIO]
/** Le note, coi titoli nuovi e con quelli di prima del 21/12/2026. */
export const PREFISSI_NOTA = [PREFISSO_NOTA, PREFISSO_NOTA_VECCHIO]

export type RigaNotifica = { user_id: string; title: string; message?: string | null; route?: string | null }
export type Riepilogo = { utente: string; title: string; bodyMsg: string; route: string; righe: number }

const SEPARATORI = [' ha completato: ', ' ha aggiunto: ']

/** Il nome dell'atleta dal testo che abbiamo scritto noi («Marco ha completato: …»). */
function nomeDa(message: string | null | undefined): string {
  const m = String(message ?? '')
  for (const s of SEPARATORI) {
    const i = m.indexOf(s)
    if (i > 0) return m.slice(0, i).trim()
  }
  return ''
}

/** Chi è l'atleta: l'id della rotta (`?athlete_id=`), se no il nome. */
function chiDa(r: RigaNotifica): string {
  const id = /[?&]athlete_id=([^&#]+)/.exec(String(r.route ?? ''))?.[1]
  return id ? `id:${id}` : `nome:${nomeDa(r.message)}`
}

/** «Marco», «Marco e Sara», «Marco, Sara e Luca», «Marco, Sara e altri 3 atleti». */
export function elencoNomi(nomi: string[]): string {
  const n = nomi.length
  if (n === 0) return ''
  if (n === 1) return nomi[0]
  if (n === 2) return `${nomi[0]} e ${nomi[1]}`
  if (n === 3) return `${nomi[0]}, ${nomi[1]} e ${nomi[2]}`
  return `${nomi[0]}, ${nomi[1]} e altri ${n - 2} atleti`
}

/**
 * Un riepilogo per coach dalle sue notifiche non lette: allenamenti fatti e
 * liberi, più il conto delle note ancora da leggere. Nessun allenamento = niente
 * riepilogo (le note sono già arrivate subito). `righe` = quante notifiche non
 * lette conta, per tenere il badge allineato alla campanella.
 */
export function riepiloghiCoach(righe: RigaNotifica[]): Riepilogo[] {
  const perCoach = new Map<string, RigaNotifica[]>()
  for (const r of righe ?? []) {
    if (!r?.user_id) continue
    if (!perCoach.has(r.user_id)) perCoach.set(r.user_id, [])
    perCoach.get(r.user_id)!.push(r)
  }
  const fuori: Riepilogo[] = []
  for (const [utente, sue] of perCoach) {
    const allenamenti = sue.filter(r => TITOLI_NEL_RIEPILOGO.includes(r.title))
    if (allenamenti.length === 0) continue
    const note = sue.filter(r => PREFISSI_NOTA.some(p => String(r.title ?? '').startsWith(p))).length
    const liberi = allenamenti.filter(r => LIBERI.includes(r.title)).length

    const visti = new Map<string, string>()
    for (const r of allenamenti) {
      const k = chiDa(r)
      if (!visti.has(k)) visti.set(k, nomeDa(r.message) || 'Un atleta')
    }
    const persone = visti.size
    const chi = elencoNomi([...visti.values()])

    const n = allenamenti.length
    let cosa: string
    if (liberi === n) cosa = n === 1 ? 'un allenamento libero' : `${n} allenamenti liberi`
    else {
      cosa = n === 1 ? 'un allenamento' : `${n} allenamenti`
      if (liberi > 0) cosa += liberi === 1 ? ', di cui uno libero' : `, di cui ${liberi} liberi`
    }
    const coda = note === 0 ? '' : ` Hai ${note === 1 ? 'una nota' : `${note} note`} da leggere.`

    fuori.push({
      utente,
      title: TITOLO_RIEPILOGO,
      bodyMsg: `${chi} ${persone === 1 ? 'ha fatto' : 'hanno fatto'} ${cosa}.${coda}`,
      // Un allenamento solo: la sua scheda. Più di uno: la Home, con la campanella.
      route: n === 1 && allenamenti[0].route ? String(allenamenti[0].route) : '/',
      righe: n + note,
    })
  }
  return fuori
}
