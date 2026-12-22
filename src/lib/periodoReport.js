// Il periodo del Report (17/12/2026, «zoom nel tempo»): la settimana, o le
// ultime 4–26 settimane con i grafici che erano di Analisi. Vive nell'URL
// (`?periodo=8`), così il browser torna indietro e il link si manda.
// Spec: docs/superpowers/specs/2026-12-17-report-e-analisi-insieme-design.md
//
// Dal 22/12/2026 anche date libere (`?da=&a=`, «Dal… al…») e il confronto
// (`?con=`): docs/superpowers/specs/2026-12-21-analisi-corsa-design.md
import { addDays, differenceInCalendarDays, differenceInCalendarWeeks, format, isValid, parseISO, subYears } from 'date-fns'
import { it } from 'date-fns/locale'
import { PERIODI } from './analisi'
import { settimanaReport } from './reportSettimanale'

export const SETTIMANA = 'settimana'
export const PERIODI_REPORT = [SETTIMANA, ...PERIODI]
/** Il periodo con cui `/analisi` e il bottone della Home aprono il report. */
export const PERIODO_ANALISI = 8

/** Il periodo scritto nell'URL; uno che non esiste apre la settimana. */
export function leggiPeriodo(params) {
  const n = Number(params.get('periodo'))
  return PERIODI.includes(n) ? n : SETTIMANA
}

// ⚠️ Le date restano giorni del telefono: `parseISO('yyyy-MM-dd')` è mezzanotte
// locale e `format` la riscrive locale. Mai `toISOString()`, che sposta il giorno.
const iso = (d) => format(d, 'yyyy-MM-dd')

/** Un giorno vero scritto 'yyyy-MM-dd', come Date locale; se no `null`. */
function giornoDi(testo) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(testo || '')) return null
  const d = parseISO(testo)
  return isValid(d) ? d : null
}

/** Un periodo libero copre al massimo 52 settimane, primo e ultimo giorno compresi. */
const GIORNI_MASSIMI = 52 * 7

/**
 * Due date ('yyyy-MM-dd') → il periodo che il report mostra davvero. Invertite
 * si scambiano, dopo oggi si tagliano a oggi, e oltre 52 settimane è l'inizio
 * che viene avanti. `settimane` conta anche l'ultima, se è solo cominciata.
 * `null` se una manca o non è un giorno vero.
 * ⚠️ La usano l'URL e il foglio «Dal… al…»: una regola sola, o il coach
 * sceglierebbe una data e ne vedrebbe un'altra.
 */
export function intervalloLibero(prima, seconda, oggi = new Date()) {
  const date = [giornoDi(prima), giornoDi(seconda)]
  if (!date[0] || !date[1]) return null
  const limite = iso(oggi)
  const [da, a] = date.map(iso).sort().map(g => parseISO(g > limite ? limite : g))
  const giorni = Math.min(differenceInCalendarDays(a, da) + 1, GIORNI_MASSIMI)
  return { da: iso(addDays(a, 1 - giorni)), a: iso(a), settimane: Math.ceil(giorni / 7) }
}

/** Le date libere dell'URL (`?da=&a=`); con `null` vale `leggiPeriodo`. */
export function leggiIntervallo(params, oggi = new Date()) {
  return intervalloLibero(params.get('da'), params.get('a'), oggi)
}

/** «1 set – 15 ott»: l'anno solo se non è quello in corso, e una volta se è uno. */
export function testoIntervallo({ da, a }, oggi = new Date()) {
  const [dal, al] = [parseISO(da), parseISO(a)]
  const dueAnni = dal.getFullYear() !== al.getFullYear()
  const scrivi = (d, conAnno) => format(d, conAnno ? 'd MMM yyyy' : 'd MMM', { locale: it })
  return `${scrivi(dal, dueAnni)} – ${scrivi(al, dueAnni || al.getFullYear() !== oggi.getFullYear())}`
}

/**
 * Le settimane (lunedì–domenica) toccate da un periodo libero, nella forma di
 * `settimaneDelPeriodo`: la prima e l'ultima sono tagliate alle date scelte, così
 * nessun numero conta un giorno fuori. `inizio` e `chiave` restano il lunedì,
 * `intera` è la settimana senza tagli.
 * ⚠️ 364 giorni che non partono di lunedì ne toccano 53.
 */
export function settimaneIntervallo({ da, a }, oggi = new Date()) {
  const indietro = (giorno) => differenceInCalendarWeeks(oggi, parseISO(giorno), { weekStartsOn: 1 })
  const settimane = []
  for (let i = indietro(da); i >= indietro(a); i--) {
    const s = settimanaReport(oggi, -i)
    settimane.push({
      ...s, chiave: s.da, intera: s,
      da: s.da < da ? da : s.da,
      a: s.a > a ? a : s.a,
      fino: s.fino && s.fino > a ? a : s.fino,
    })
  }
  return settimane
}

/**
 * L'altro intervallo di un confronto: `'prima'` = altrettanti giorni, finiti il
 * giorno prima; `'anno'` = le stesse date un anno prima (29 febbraio → 28).
 */
export function intervalloConfronto(intervallo, modo) {
  const da = giornoDi(intervallo?.da)
  const a = giornoDi(intervallo?.a)
  if (!da || !a) return null
  if (modo === 'prima') {
    const giorni = differenceInCalendarDays(a, da) + 1
    return { da: iso(addDays(da, -giorni)), a: iso(addDays(da, -1)) }
  }
  if (modo === 'anno') return { da: iso(subYears(da, 1)), a: iso(subYears(a, 1)) }
  return null
}

/**
 * `/report` o `/report/:id`, col periodo e la categoria se servono. Con `da` e
 * `a` validi il periodo non si scrive. `con` (il confronto) vale solo nel report
 * di un atleta e su un periodo lungo.
 */
export function percorsoReport({ atletaId = null, periodo = SETTIMANA, categoria = null, da = null, a = null, con = null } = {}) {
  const base = atletaId ? `/report/${atletaId}` : '/report'
  const libero = giornoDi(da) && giornoDi(a)
  if (!libero && (periodo === SETTIMANA || !PERIODI.includes(Number(periodo)))) return base
  const q = new URLSearchParams(libero ? { da, a } : { periodo: String(periodo) })
  if (categoria) q.set('categoria', categoria)
  if (con && atletaId) q.set('con', con)
  return `${base}?${q}`
}

/** Dove porta un vecchio link `/analisi?...`: stesso atleta, periodo, categoria. */
export function percorsoDaAnalisi(search = '') {
  const q = new URLSearchParams(search)
  const n = Number(q.get('periodo'))
  return percorsoReport({
    atletaId: q.get('atleta'),
    periodo: PERIODI.includes(n) ? n : PERIODO_ANALISI,
    categoria: q.get('categoria'),
  })
}
