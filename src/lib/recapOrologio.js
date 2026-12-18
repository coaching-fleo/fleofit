// Il recap del report atleta: cosa ha fatto davvero, con i numeri dell'orologio
// (Garmin o Apple Watch) quando ci sono, su una scelta del coach — la settimana
// intera, alcuni giorni, o alcuni allenamenti.
//
// ⚠️ PROPOSTA (copia di prova, 16/12/2026): logica pura, niente rete.
//
// Le regole che tengono onesto il recap sono le stesse del report:
// - l'orologio vince sulla stima: dove c'è, il tempo è quello vero;
// - dove non c'è, il tempo è la stima del workout e il totale porta il «≈»;
// - una media si fa solo sulle sedute che hanno il dato, e dice su quante;
// - nessun numero inventato: senza dato la cella non c'è, o dice «—».

import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { eCorsa, positivo, nomeTipoAttivita, fonteVisibile, idAttivita, righeDaGarmin } from './attivitaGarmin'
import { METRICHE, valoriPer, riferimentoPrima, aggiungiGiorni } from './recuperoGarmin'

// Che corsia prende un'attività dell'orologio senza workout dietro.
const CATEGORIA_TIPO = {
  HYROX: 'Hyrox', STRENGTH_TRAINING: 'Gym', HIIT: 'Hyrox', INDOOR_CARDIO: 'Hyrox', INDOOR_ROWING: 'Hyrox',
}
export const categoriaAttivita = (tipo) => (eCorsa(tipo) ? 'Running' : CATEGORIA_TIPO[tipo] || 'Custom')

const giornoBreve = (data) => format(parseISO(data), 'EEE d', { locale: it })

/**
 * Le voci del recap: ogni seduta FATTA della settimana, con la sua attività
 * dell'orologio se l'ha, più le attività dell'orologio senza workout
 * («fuori programma»). Le sedute saltate o da fare non sono un recap: si contano a parte.
 */
/**
 * I giorni da leggere dall'orologio per il recap di `settimana`: anche 14
 * giorni prima e dopo. Una seduta resta nella settimana in cui era
 * programmata (come aderenza e carico), ma può essere stata fatta qualche
 * giorno prima o dopo: senza margine la sua attività non si leggeva, e la
 * seduta compariva senza orologio (revisione del 16/12/2026). Le attività
 * libere restano solo quelle dentro la settimana (`vociRecap`).
 */
export const MARGINE_ATTIVITA = 14
export function finestraAttivita(settimana) {
  const sposta = (giorno, n) => {
    const d = new Date(`${giorno}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
  }
  return { da: sposta(settimana.da, -MARGINE_ATTIVITA), a: sposta(settimana.a, MARGINE_ATTIVITA) }
}

export function vociRecap(sessioni = [], attivita = [], settimana) {
  const fatte = sessioni.filter(s => s.stato === 'completato')
  const perAssegnazione = new Map()
  // Una seduta, un'attività: la prima trovata (le Garmin arrivano prima, come nel resto dell'app).
  for (const a of attivita) if (a?.athlete_workout_id && !perAssegnazione.has(a.athlete_workout_id)) perAssegnazione.set(a.athlete_workout_id, a)

  const voci = fatte.map(s => {
    const a = perAssegnazione.get(s.id) || null
    return {
      chiave: `s-${s.id}`, data: s.data, giorno: s.giorno, titolo: s.titolo, categoria: s.categoria,
      previstoMin: s.minuti || null, rpe: s.dichiarato, orologio: a, libera: false,
      assegnazioneId: s.id, workoutId: s.workoutId,
      // Il giorno in cui l'ha fatta davvero, se non è quello programmato.
      fattoIl: a?.giorno && a.giorno !== s.data ? a.giorno : null,
      fattoIlGiorno: a?.giorno && a.giorno !== s.data ? giornoBreve(a.giorno) : null,
    }
  })

  for (const a of attivita) {
    if (!a?.giorno || a.giorno < settimana.da || a.giorno > settimana.a) continue
    // Abbinata a un workout: è di quella seduta, anche se la seduta non è in
    // questa lista (saltata, o fatta in un'altra settimana). Mai «fuori programma».
    if (a.athlete_workout_id) continue
    voci.push({
      chiave: `a-${idAttivita(a)}`, data: a.giorno, giorno: giornoBreve(a.giorno),
      titolo: nomeTipoAttivita(a.tipo), categoria: categoriaAttivita(a.tipo),
      previstoMin: null, rpe: null, orologio: a, libera: true,
    })
  }
  return voci.sort((x, y) => x.data.localeCompare(y.data) || Number(x.libera) - Number(y.libera))
}

const minutiOrologio = (v) => (positivo(v.orologio?.durata_s) ? v.orologio.durata_s / 60 : null)

/** Le fonti delle voci, per la riga «da …» accanto al titolo (linee guida Garmin). */
export function fontiRecap(voci = []) {
  const nomi = []
  for (const v of voci) {
    if (!v.orologio) continue
    const n = fonteVisibile(v.orologio)
    if (!nomi.includes(n)) nomi.push(n)
  }
  return nomi
}

/**
 * I totali di un insieme di voci. Ogni media porta su quante voci è fatta.
 */
export function riepilogoRecap(voci = []) {
  const r = {
    sedute: voci.length, conOrologio: 0, libere: 0,
    minutiVeri: 0, minutiStimati: 0,
    km: 0, secondiCorsa: 0, metriCorsa: 0, metriPasso: 0, corse: 0,
    fcMedia: null, fcConteggio: 0, fcMax: null,
    calorie: 0, calorieConteggio: 0, dislivello: 0,
    rpeMedio: null, rpeConteggio: 0,
    previstoConfronto: 0, veroConfronto: 0, confronti: 0,
  }
  let fcPeso = 0
  let fcSomma = 0
  let rpeSomma = 0

  for (const v of voci) {
    if (v.libera) r.libere++
    const vero = minutiOrologio(v)
    const a = v.orologio
    const d = a?.dati || {}
    if (vero != null) {
      r.conOrologio++
      r.minutiVeri += vero
      if (positivo(v.previstoMin)) {
        r.previstoConfronto += v.previstoMin
        r.veroConfronto += vero
        r.confronti++
      }
    } else if (positivo(v.previstoMin)) {
      r.minutiStimati += v.previstoMin
    }
    if (a && eCorsa(a.tipo) && positivo(a.distanza_m)) {
      r.corse++
      r.metriCorsa += a.distanza_m
      // Il passo solo dalle corse che hanno ANCHE la durata.
      if (positivo(a.durata_s)) { r.secondiCorsa += a.durata_s; r.metriPasso += a.distanza_m }
    }
    if (positivo(d.fc_media) && vero != null) {
      fcSomma += d.fc_media * vero
      fcPeso += vero
      r.fcConteggio++
    }
    if (positivo(d.fc_max)) r.fcMax = Math.max(r.fcMax ?? 0, d.fc_max)
    if (positivo(d.calorie)) { r.calorie += d.calorie; r.calorieConteggio++ }
    if (positivo(d.dislivello_m)) r.dislivello += d.dislivello_m
    if (v.rpe != null) { rpeSomma += v.rpe; r.rpeConteggio++ }
  }

  r.km = r.metriCorsa / 1000
  r.fcMedia = fcPeso > 0 ? Math.round(fcSomma / fcPeso) : null
  r.rpeMedio = r.rpeConteggio > 0 ? Math.round((rpeSomma / r.rpeConteggio) * 10) / 10 : null
  // Né tempo vero né stimato: non è zero minuti, è un dato che manca.
  r.minutiTotali = r.minutiVeri + r.minutiStimati > 0 ? Math.round(r.minutiVeri + r.minutiStimati) : null
  r.stimato = r.minutiStimati > 0
  // Passo medio delle corse: tempo totale / km totali, solo corse con entrambi.
  r.passoSec = r.metriPasso > 0 && r.secondiCorsa > 0 ? r.secondiCorsa / (r.metriPasso / 1000) : null
  // Programma e realtà: solo sulle sedute che hanno ENTRAMBI i numeri.
  r.scartoPrevisto = r.confronti > 0 && r.previstoConfronto > 0
    ? Math.round(((r.veroConfronto - r.previstoConfronto) / r.previstoConfronto) * 100)
    : null
  return r
}

/** I sette giorni della settimana, con i minuti (veri e stimati) e la corsia di ognuno. */
export function giorniRecap(voci = [], settimana) {
  const giorni = []
  for (let i = 0; i < 7; i++) {
    const data = aggiungiGiorni(settimana.da, i)
    const delGiorno = voci.filter(v => v.data === data)
    let veri = 0
    let stimati = 0
    const pezzi = []
    for (const v of delGiorno) {
      const m = minutiOrologio(v)
      if (m != null) veri += m
      else if (positivo(v.previstoMin)) stimati += v.previstoMin
      pezzi.push({ categoria: v.categoria, minuti: m ?? v.previstoMin ?? 0, vero: m != null })
    }
    giorni.push({
      data,
      lettera: format(parseISO(data), 'EEEEE', { locale: it }).toUpperCase(),
      numero: format(parseISO(data), 'd'),
      futuro: !settimana.fino || data > settimana.fino,
      minuti: Math.round(veri + stimati),
      veri: Math.round(veri),
      pezzi,
      voci: delGiorno.length,
    })
  }
  return giorni
}

/**
 * Il recupero dei giorni scelti: la media di sonno, HRV e FC a riposo, e il
 * riferimento personale (i 28 giorni prima del primo giorno scelto, se ha
 * almeno 14 valori). Senza giornate dell'orologio torna `null`.
 */
export function recuperoRecap(giornate = [], giorni = []) {
  if (!giornate.length || !giorni.length) return null
  const scelti = new Set(giorni)
  const primo = [...giorni].sort()[0]
  const metriche = METRICHE.map(m => {
    const valori = valoriPer(giornate, m)
    const dentro = [...valori.entries()].filter(([g]) => scelti.has(g)).map(([, v]) => v)
    const media = dentro.length ? dentro.reduce((x, y) => x + y, 0) / dentro.length : null
    const rif = riferimentoPrima(valori, primo)
    return { chiave: m.chiave, etichetta: m.etichetta, unita: m.unita, media, riferimento: rif ?? null, giorni: dentro.length }
  })
  if (metriche.every(m => m.media == null)) return null
  const fonti = new Set()
  for (const r of giornate) if (scelti.has(r.giorno)) for (const f of (r.fonti || ['garmin'])) fonti.add(f)
  return { metriche, fonti: [...fonti] }
}

/** Il passo da secondi al km: «5:12». */
export function passoDaSecondi(s) {
  if (!positivo(s)) return null
  const t = Math.round(s)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

/** «1h 05′» o «48′»: la durata del recap, col primo apice come nella card «Da Garmin». */
export function durataRecap(minuti) {
  const m = Math.max(0, Math.round(minuti || 0))
  if (m < 60) return `${m}′`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}′`
}

/**
 * Tutti i numeri di UN allenamento dall'orologio: quelli della scheda workout
 * (`righeDaGarmin`) più la cadenza, in passi al minuto nella corsa e in giri
 * al minuto negli altri sport. Un numero che manca non c'è: mai uno zero.
 */
export function righeRecap(attivita) {
  if (!attivita) return []
  const righe = righeDaGarmin(attivita)
  const cadenza = attivita.dati?.cadenza_media
  if (positivo(cadenza)) {
    const riga = { etichetta: 'Cadenza', valore: `${Math.round(cadenza)} ${eCorsa(attivita.tipo) ? 'spm' : 'rpm'}` }
    const dopoFc = righe.findIndex(r => r.etichetta === 'FC max')
    righe.splice(dopoFc >= 0 ? dopoFc + 1 : righe.length, 0, riga)
  }
  return righe
}
