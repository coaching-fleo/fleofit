// «Hyrox e forza» nel report di un atleta (25/12/2026): le otto
// stazioni, i chili nel tempo, la palestra. Logica pura. Volumi e chili sono
// quelli PRESCRITTI nelle sedute chiuse, non misurati.
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { STAZIONI_HYROX } from '../esercizi'
import { GIORNI_TRASCURATO } from '../reportAtleta'
import { categoriaDi } from '../categorie'
import { chiaveNome, massimo, periodoDi, seduteChiuse, vociGym, vociHyrox } from './forzaLettura'

export { chiaveNome }

const giorniFra = (fine, data) => differenceInCalendarDays(parseISO(fine), parseISO(data))

/** La somma dei numeri che ci sono; `null` se non ce n'è nessuno. */
const somma = (valori) => {
  const veri = valori.filter(v => v != null)
  return veri.length ? Math.round(veri.reduce((t, v) => t + v, 0)) : null
}

/** Le sedute (già lette) che contengono l'esercizio, ognuna con le sole sue voci. */
const conEsercizio = (sedute, chiave) => sedute
  .map(s => ({ ...s, voci: s.voci.filter(v => v.chiave === chiave) }))
  .filter(s => s.voci.length)

function stazione(nome, sedute, { da, fine, soglia }) {
  const fatte = conEsercizio(sedute, chiaveNome(nome))
  const dentro = fatte.filter(s => s.data >= da)
  const voci = dentro.flatMap(s => s.voci)
  const ultima = fatte.at(-1) ?? null
  const giorniDa = ultima ? giorniFra(fine, ultima.data) : null
  const stato = !dentro.length ? 'assente' : giorniDa >= soglia ? 'trascurata' : 'ok'
  return {
    nome, stato, sedute: dentro.length,
    metri: somma(voci.map(v => v.metri)), reps: somma(voci.map(v => v.reps)), cal: somma(voci.map(v => v.cal)),
    parziale: voci.some(v => v.parziale),
    ultima: ultima?.data ?? null, giorniDa,
    kgUltimo: ultima ? massimo(ultima.voci.map(v => v.kg)) : null,
  }
}

/**
 * Le otto stazioni nell'ordine di gara, anche quelle mai fatte. Il volume è del
 * periodo; «da quanti giorni» e i chili guardano anche prima. `giorniDa: null` =
 * mai nelle sedute lette. Senza sedute Hyrox nel periodo `daRiprendere` è vuoto:
 * non è una stazione che manca, è tutto l'Hyrox.
 */
export function stazioniDi(righe = [], { settimane = [], oggi = new Date(), soglia = GIORNI_TRASCURATO } = {}) {
  const { da, fine, finito } = periodoDi(settimane, oggi)
  const sedute = seduteChiuse(righe, fine)
    .map(r => ({ data: r.completed_date, voci: vociHyrox(r) })).filter(s => s.voci.length)
  const seduteHyrox = sedute.filter(s => s.data >= da).length
  const ultima = sedute.at(-1)?.data ?? null
  const stazioni = STAZIONI_HYROX.map(nome => stazione(nome, sedute, { da, fine, soglia }))
  const attesa = (s) => s.giorniDa ?? Infinity
  return {
    fine, finito, soglia, seduteHyrox, stazioni,
    ultimaHyrox: ultima ? { data: ultima, giorniDa: giorniFra(fine, ultima) } : null,
    daRiprendere: seduteHyrox
      ? stazioni.filter(s => s.stato !== 'ok').sort((a, b) => (attesa(a) === attesa(b) ? 0 : attesa(b) - attesa(a)))
      : [],
  }
}

/** Gli esercizi con i chili scritti in almeno due sedute del periodo, i più frequenti prima. */
export function eserciziConChili(righe = [], { settimane = [], oggi = new Date() } = {}) {
  const { da, fine } = periodoDi(settimane, oggi)
  const mappa = new Map()
  for (const r of seduteChiuse(righe, fine).filter(s => s.completed_date >= da)) {
    const categoria = categoriaDi(r.workouts?.sections) === 'Gym' ? 'Gym' : 'Hyrox'
    const voci = [...vociHyrox(r), ...vociGym(r)].filter(v => v.kg != null)
    for (const chiave of new Set(voci.map(v => v.chiave))) {
      const sue = voci.filter(v => v.chiave === chiave)
      const prima = mappa.get(chiave)
      mappa.set(chiave, {
        chiave, categoria,
        nome: prima?.nome ?? STAZIONI_HYROX.find(s => chiaveNome(s) === chiave) ?? sue[0].nome,
        punti: [...(prima?.punti ?? []), { id: r.id, data: r.completed_date, kg: massimo(sue.map(v => v.kg)) }],
      })
    }
  }
  return [...mappa.values()].filter(e => e.punti.length >= 2).sort((a, b) =>
    b.punti.length - a.punti.length || b.punti.at(-1).data.localeCompare(a.punti.at(-1).data) || a.nome.localeCompare(b.nome))
}

