// Gli esercizi scritti in una seduta, Hyrox e Gym nella stessa forma (25/12/2026).
// `movimentiDi` e `storicoEsercizio` non bastano a «Stazioni Hyrox» e «Chili»: non
// leggono `sections.gym`, tengono separati «Burpees Broad Jump» e «…Jumps» e in un
// EMOM contano ogni esercizio in tutti i round invece che nei suoi intervalli.
import { format } from 'date-fns'
import { categoriaDi } from '../categorie'
import { getNormalizedBlocks } from '../timerSequence'
import { giriBlocco, metriDi, calorieDi } from '../stimaWorkout'
import { fasiEmom } from '../stazioniEmom'
import { poiDi } from '../tempoCheResta'
import { conDettaglio, faseDi, serieDi } from '../gym'
import { numero } from '../reportAtleta'

/** «Burpees Broad Jump», «burpee broad-jumps» → la stessa chiave. */
export const chiaveNome = (nome) => String(nome ?? '').toLowerCase()
  .replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u)
  .map(p => p.replace(/([^s])s$/, '$1')).join('')

export const massimo = (valori) => {
  const veri = valori.filter(v => v != null)
  return veri.length ? Math.max(...veri) : null
}

/** Il periodo: `fine` non supera mai oggi; `finito` se si è chiuso prima. */
export function periodoDi(settimane = [], oggi = new Date()) {
  const oggiStr = format(oggi, 'yyyy-MM-dd')
  const ultimo = settimane.at(-1)?.a ?? oggiStr
  const finito = ultimo < oggiStr
  return { da: settimane[0]?.da ?? oggiStr, fine: finito ? ultimo : oggiStr, finito }
}

/** Le sedute chiuse fino a `fine`, dalla più vecchia. Le gare non sono allenamenti. */
export const seduteChiuse = (righe = [], fine) => righe
  .filter(r => r?.status === 'completed' && r.completed_date && r.completed_date <= fine)
  .filter(r => categoriaDi(r.workouts?.sections) !== 'Event' && !r.workouts?.sections?.isEvent)
  .sort((a, b) => a.completed_date.localeCompare(b.completed_date))

function vociBlocco(blocco) {
  const esercizi = (blocco?.exercises || []).filter(Boolean)
  const giri = giriBlocco(blocco)
  const fasi = blocco?.type === 'EMOM' ? fasiEmom(esercizi, giri) : null
  return esercizi.flatMap((ex, k) => {
    const volte = fasi ? fasi.filter((_, i) => i % esercizi.length === k).length : giri
    return [ex, poiDi(ex, blocco.type)].filter(Boolean).map(e => ({ ex: e, volte }))
  }).filter(v => v.volte > 0 && String(v.ex.name || '').trim() && v.ex.name !== 'Rest')
    .map(({ ex, volte }) => {
      const per = (v) => (v == null ? null : v * volte)
      const metri = per(metriDi(ex.meters)), cal = per(calorieDi(ex.meters)), reps = per(numero(ex.reps))
      return {
        nome: ex.name.trim(), chiave: chiaveNome(ex.name), metri, cal, reps, kg: numero(ex.kg),
        // Di un AMRAP si conosce solo il giro scritto; «Max» e i tempi non hanno un numero.
        parziale: blocco.type === 'AMRAP' || (metri == null && cal == null && reps == null),
      }
    })
}

/** Gli esercizi dei blocchi di una seduta; vuoto per corsa, Gym e testo libero. */
export function vociHyrox(riga) {
  const sections = riga?.workouts?.sections
  if (['Running', 'Gym'].includes(categoriaDi(sections))) return []
  return getNormalizedBlocks({ sections }).flatMap(vociBlocco)
}

/** Gli esercizi della parte principale di una scheda Gym, con le serie di lavoro. */
export function vociGym(riga) {
  const gruppi = riga?.workouts?.sections?.gym
  if (!Array.isArray(gruppi)) return []
  return gruppi.filter(g => faseDi(g) === 'principale').flatMap(g => (g.esercizi || []).map(ex => {
    const lavoro = conDettaglio(g) ? ex.dettaglio.filter(s => s?.tipo !== 'riscaldamento') : null
    return {
      nome: String(ex?.name || '').trim(), chiave: chiaveNome(ex?.name),
      serie: lavoro ? lavoro.length : serieDi(g),
      kg: lavoro ? massimo(lavoro.map(s => numero(s?.kg))) : numero(ex?.kg),
    }
  })).filter(v => v.nome)
}
