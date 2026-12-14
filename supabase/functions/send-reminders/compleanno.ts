// Compleanni e resoconto dell'anno (14/12/2026): logica pura, provata da Vitest.
// Spec: docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md
//
// Tutto su stringhe `yyyy-MM-dd`: niente Date locali, così il fuso del server
// non sposta il giorno. «Oggi» lo dà `oggiRoma()` di centro.ts.

export type TestoNotifica = { title: string; bodyMsg: string }

const DATA = /^(\d{4})-(\d{2})-(\d{2})/

function parti(giorno: string | null | undefined): [number, number, number] | null {
  const m = typeof giorno === 'string' ? DATA.exec(giorno) : null
  if (!m) return null
  const [a, me, g] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (me < 1 || me > 12 || g < 1 || g > 31) return null
  return [a, me, g]
}

const bisestile = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0

/** Compie gli anni `giorno`? Chi è nato il 29/02 festeggia il 28/02 negli anni non bisestili. */
export function compieOggi(birthDate: string | null | undefined, giorno: string): boolean {
  const n = parti(birthDate)
  const o = parti(giorno)
  if (!n || !o) return false
  if (n[1] === 2 && n[2] === 29 && !bisestile(o[0])) return o[1] === 2 && o[2] === 28
  return n[1] === o[1] && n[2] === o[2]
}

/** Anni compiuti a `giorno`; null se la data non è plausibile (età fuori 5–100). */
export function etaA(birthDate: string, giorno: string): number | null {
  const n = parti(birthDate)
  const o = parti(giorno)
  if (!n || !o) return null
  let eta = o[0] - n[0]
  if (o[1] < n[1] || (o[1] === n[1] && o[2] < n[2])) eta--
  return eta >= 5 && eta <= 100 ? eta : null
}

/** `yyyy-MM-dd` più un giorno. */
export function giornoDopo(giorno: string): string {
  return new Date(Date.parse(`${giorno}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)
}

export function testoAuguri(nome: string | null | undefined, firma: string | null | undefined): TestoNotifica {
  const n = (nome ?? '').trim()
  const f = (firma ?? '').trim() || 'PUSHFIT'
  return { title: n ? `Buon compleanno, ${n}!` : 'Buon compleanno!', bodyMsg: `Oggi si festeggia. — ${f}` }
}

const elenco = (nomi: string[]) =>
  nomi.length <= 1 ? (nomi[0] ?? '') : `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}`

/** Una notifica al coach per tutti i suoi atleti che compiono gli anni domani. */
export function testoAvvisoCoach(atleti: { nome: string; eta: number | null }[]): TestoNotifica {
  const title = 'Compleanni di domani'
  if (atleti.length === 1) {
    const { nome, eta } = atleti[0]
    return { title, bodyMsg: eta != null ? `Domani ${nome} compie ${eta} anni` : `Domani ${nome} compie gli anni` }
  }
  return { title, bodyMsg: `Domani compiono gli anni: ${elenco(atleti.map(a => a.nome))}` }
}

/** La push del 31/12 che apre il resoconto. */
export function testoAnno(anno: number): TestoNotifica & { route: string } {
  return { title: `Il tuo ${anno} con PUSHFIT è pronto`, bodyMsg: "Guarda com'è andato il tuo anno e condividilo.", route: `/?anno=${anno}` }
}

/** Almeno tanti allenamenti completati nell'anno per avere il resoconto (uguale a `MINIMO_ANNO` dell'app). */
export const MINIMO_ANNO = 5

// ── Chi riceve cosa (revisione del 14/12/2026): pure, così si provano ──────────

type RigaAnno = { athlete_id: string; workouts?: { sections?: any } | null }

/** I completati dell'anno per atleta, senza le gare: la stessa regola di `resocontoAnno` dell'app. */
export function contaPerAnno(righe: RigaAnno[]): Map<string, number> {
  const conta = new Map<string, number>()
  for (const r of righe) {
    if (r?.workouts?.sections?.category === 'Event') continue
    conta.set(r.athlete_id, (conta.get(r.athlete_id) ?? 0) + 1)
  }
  return conta
}

/** Chi riceve la push del 31/12: almeno `MINIMO_ANNO`, non cancellato (`vivi`), non staff. */
export function chiRiceveAnno(righe: RigaAnno[], vivi: Set<string>, staffIds: string[]): string[] {
  return [...contaPerAnno(righe).entries()]
    .filter(([id, n]) => n >= MINIMO_ANNO && vivi.has(id) && !staffIds.includes(id))
    .map(([id]) => id)
}

type Festeggiato = { id: string; name?: string | null; surname?: string | null; birth_date: string }

/** Una notifica per coach (solo chi è ancora staff) con i suoi atleti che compiono gli anni `giorno`. */
export function avvisiCoachDomani(
  legami: { coach_id: string; athlete_id: string }[],
  festeggiati: Festeggiato[],
  staffIds: string[],
  giorno: string,
): { utente: string; title: string; bodyMsg: string; route: string }[] {
  const perCoach = new Map<string, Festeggiato[]>()
  for (const l of legami) {
    if (!staffIds.includes(l.coach_id)) continue
    const atleta = festeggiati.find(a => a.id === l.athlete_id)
    if (!atleta) continue
    const lista = perCoach.get(l.coach_id) ?? []
    if (!lista.includes(atleta)) lista.push(atleta)
    perCoach.set(l.coach_id, lista)
  }
  const nome = (a: Festeggiato) => `${(a.name ?? '').trim()} ${(a.surname ?? '').trim()}`.trim() || 'Un atleta'
  return [...perCoach.entries()].map(([coach, atleti]) => ({
    utente: coach,
    ...testoAvvisoCoach(atleti.map(a => ({ nome: nome(a), eta: etaA(a.birth_date, giorno) }))),
    route: atleti.length === 1 ? `/athletes/${atleti[0].id}` : '/athletes',
  }))
}
