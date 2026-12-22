// La lista di chi corre nel Report di squadra (spec 2026-12-21-analisi-corsa-design,
// «La lista di squadra»): quanto leggere, le letture a gruppi e le righe ordinate.
// Logica pura: i numeri di una corsa stanno in `analisiCorsa.js`, la lettura in
// `analisiCorsaDb.js`, il disegno in `components/corsa/analisi/ListaCorsaSquadra.jsx`.
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { numeriPeriodo, serieForma, soglieValide, statoForma, stimaSoglie, variazione } from './analisiCorsa'
import { nomeAtleta } from './rigaAtleta'

/** Quanti atleti si leggono insieme: ognuno fa due richieste (Garmin e Apple), quindi sei al massimo. */
export const MASSIMO_LETTURE = 3
// 12 settimane prima del periodo: servono alle soglie stimate e alla Forma.
const GIORNI_STORICO = 84
// Le corse che pesano sulla Forma di oggi, e la quota senza FC oltre cui non le si crede.
const GIORNI_FORMA = 42
const QUOTA_SENZA_FC = 0.25

const data = (giorno) => new Date(`${giorno}T12:00:00`)
const iso = (d) => format(d, 'yyyy-MM-dd')
const sposta = (giorno, n) => iso(addDays(data(giorno), n))
const fra = (corse, da, a) => corse.filter(c => c.giorno >= da && c.giorno <= a)

/**
 * Le date della lista per il periodo `da`–`a` (yyyy-MM-dd): `fine` è oggi se il
 * periodo non è ancora finito (i giorni futuri non sono zeri), `dal` da dove si
 * legge, `prima` lo stesso numero di giorni subito prima. `prima` è `null` se
 * comincia prima di `dal`: con le corse lette a metà la variazione sarebbe falsa.
 */
export function periodoSquadra(da, a, oggi) {
  const adesso = iso(oggi)
  const fine = a < adesso ? a : adesso
  const dal = sposta(da, -GIORNI_STORICO)
  const giorni = differenceInCalendarDays(data(fine), data(da)) + 1
  const prima = { da: sposta(da, -giorni), a: sposta(da, -1) }
  return { da, a, fine, dal, prima: prima.da >= dal ? prima : null }
}

const haFc = (c) => c.fc_media > 0 || (Array.isArray(c.parziali) && c.parziali.some(p => p.fc > 0))

/**
 * Vero se nei 42 giorni che finiscono con `fine` più di un quarto delle corse è
 * senza frequenza cardiaca (un quarto esatto va bene). Quelle corse non contano
 * nella Forma: con troppe, chi si allena molto sembrerebbe riposato. In quel
 * caso la Forma non si mostra. Vale per la lista e per il report dell'atleta.
 */
export function troppeSenzaFc(corse, fine) {
  const recenti = fra(corse, sposta(fine, 1 - GIORNI_FORMA), fine)
  return recenti.filter(c => !haFc(c)).length > recenti.length * QUOTA_SENZA_FC
}

/**
 * `leggi(id)` per ogni atleta, al massimo `massimo` insieme. Torna
 * `{ [id]: { corse, guasto } }`; appena `vivo()` è falso non chiede più niente.
 */
export async function leggiCorseSquadra(ids, leggi, { massimo = MASSIMO_LETTURE, vivo = () => true } = {}) {
  const esiti = {}
  const coda = [...ids]
  const lavora = async () => {
    while (coda.length > 0 && vivo()) {
      const id = coda.shift()
      try {
        esiti[id] = await leggi(id)
      } catch {
        esiti[id] = { corse: [], guasto: true }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(massimo, coda.length) }, lavora))
  return esiti
}

/** Una riga della lista, o `null` se l'atleta non ha corse nel periodo. */
function rigaSquadra(atleta, corse, { da, fine, prima }, soglieCoach) {
  const delPeriodo = fra(corse, da, fine)
  if (delPeriodo.length === 0) return null
  const conDistanza = delPeriodo.some(c => c.distanza_m > 0)
  const numeri = numeriPeriodo(delPeriodo)
  const km = conDistanza ? numeri.km : null
  // Il periodo prima deve essere conosciuto dall'inizio (una settimana di margine), o l'aumento sarebbe falso.
  const conosciuto = prima && corse.some(c => c.giorno <= sposta(prima.da, 6))
  const soglie = soglieValide(stimaSoglie(corse, data(fine), soglieCoach), soglieCoach)
  const serie = serieForma(corse, soglie, da, fine)
  const forma = troppeSenzaFc(corse, fine) ? null : serie.punti?.at(-1)?.forma ?? null
  return {
    id: atleta.id,
    atleta,
    nome: nomeAtleta(atleta),
    km,
    corse: numeri.corse,
    passo_s: numeri.passoMedio_s,
    variazioneKm: conosciuto ? variazione(km, numeriPeriodo(fra(corse, prima.da, prima.a)).km) : null,
    forma,
    stato: statoForma(forma),
    // Meno di quattro settimane di corse: da quando la Forma si potrà dire.
    formaDal: serie.motivo === 'storicoCorto' ? serie.disponibileDal : null,
    senzaFc: serie.senzaFc, // corse del periodo che nella Forma non contano
  }
}

/** Forma crescente; chi non ne ha una sta in fondo, per nome. */
const primaIlPiuCarico = (x, y) => {
  if (x.forma === null || y.forma === null) {
    if (x.forma !== y.forma) return x.forma === null ? 1 : -1
    return x.nome.localeCompare(y.nome)
  }
  return x.forma - y.forma || x.nome.localeCompare(y.nome)
}

/**
 * Le righe di chi ha corso nel periodo, quanti non hanno corse e gli atleti la
 * cui lettura è fallita (di loro non si sa: non sono «senza corse»).
 * `soglie`: quelle scritte dai coach, per id (`leggiSoglieSquadra`).
 */
export function righeSquadra(atleti, esiti, periodo, soglie = {}) {
  const righe = []
  const guasti = []
  let senzaCorse = 0
  for (const atleta of atleti) {
    const esito = esiti[atleta.id]
    if (!esito) continue
    if (esito.guasto) { guasti.push(atleta); continue }
    const riga = rigaSquadra(atleta, esito.corse, periodo, soglie[atleta.id] ?? null)
    if (riga) righe.push(riga)
    else senzaCorse++
  }
  return { righe: righe.sort(primaIlPiuCarico), senzaCorse, guasti }
}

/** I due nomi di un confronto, ['Sara', 'Marco']; col cognome se sono uguali. */
export function nomiBrevi(a, b) {
  const breve = (x) => (x?.name || '').trim() || nomeAtleta(x)
  return breve(a) === breve(b) ? [nomeAtleta(a), nomeAtleta(b)] : [breve(a), breve(b)]
}

/** «Sara e Marco». */
export const nomiConfronto = (a, b) => nomiBrevi(a, b).join(' e ')
