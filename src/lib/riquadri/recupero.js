// «Recupero» nel report di un atleta: solo calcolo, nessuna lettura.
// Soglie e riferimento sono quelli di `recuperoGarmin.js`, le parole quelle di
// `comeStai.js`: qui si raggruppa per settimana. Un dato che manca è `null`, mai zero.
import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import {
  METRICHE, ORE_SONNO, SCARTO_FC, SCARTO_HRV, riferimentoPrima, segnaliRecupero, valoriPer,
} from '../recuperoGarmin'
import { DOMANDE, parolaRisposta } from '../comeStai'

/** Sotto tre giorni di orologio la media di una settimana è quei giorni, non la settimana. */
export const MINIMO_GIORNI_SETTIMANA = 3
export const MINIMO_RISPOSTE_META = 3
export const CALO_MINIMO = 1

const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
const centesimi = (n) => (n == null ? null : Math.round(n * 100) / 100)
const dentro = (giorno, s) => giorno >= s.da && giorno <= s.a
const base = (s) => ({
  chiave: s.chiave, etichetta: format(parseISO(s.da), 'd MMM', { locale: it }), corrente: !!s.corrente,
})

const valoriIn = (mappa, s) => [...mappa].filter(([giorno]) => dentro(giorno, s)).map(([, v]) => v)
const mediaSeBasta = (valori) => (valori.length >= MINIMO_GIORNI_SETTIMANA ? centesimi(media(valori)) : null)

const puntiMetrica = (mappa, settimane) =>
  settimane.map(s => ({ ...base(s), valore: mediaSeBasta(valoriIn(mappa, s)) }))

/** Dove comincia il «fuori norma»: il sonno ha una soglia fissa, le altre partono dalla sua media. */
function sogliaDi(chiave, abituale) {
  if (chiave === 'sonno') return ORE_SONNO
  if (abituale == null) return null
  return centesimi(chiave === 'hrv' ? abituale * (1 - SCARTO_HRV) : abituale + SCARTO_FC)
}

/**
 * La zona normale. Le soglie esistenti hanno un lato solo (un'HRV alta non è un
 * segnale): dall'altra parte la fascia arriva fino al bordo del grafico.
 */
function fasciaDi(chiave, soglia, valori) {
  if (soglia == null || !valori.length) return null
  const tutti = [...valori, soglia]
  const margine = (Math.max(...tutti) - Math.min(...tutti)) * 0.15 || soglia * 0.05
  return chiave === 'fc'
    ? [Math.min(...tutti) - margine, soglia]
    : [soglia, Math.max(...tutti) + margine]
}

/** Sonno, HRV e battito a riposo: settimana per settimana e contro la sua media di prima. */
export function metricheOrologio(giornate, settimane = []) {
  if (!settimane.length) return []
  const finite = settimane.filter(s => !s.corrente)
  return METRICHE.map(m => {
    const mappa = valoriPer(giornate, m)
    const punti = puntiMetrica(mappa, settimane)
    const abituale = centesimi(riferimentoPrima(mappa, settimane[0].da) ?? null)
    const soglia = sogliaDi(m.chiave, abituale)
    return {
      chiave: m.chiave,
      abituale,
      periodo: mediaSeBasta(finite.flatMap(s => valoriIn(mappa, s))),
      soglia,
      fascia: fasciaDi(m.chiave, soglia, punti.map(p => p.valore).filter(v => v != null)),
      punti,
    }
  })
}

/** I segnali di oggi, solo se il periodo arriva a oggi: altrimenti parlerebbero di altri giorni. */
export function segnaliPeriodo(giornate, settimane = [], oggi = new Date()) {
  const ultima = settimane.at(-1)
  return ultima?.fino && ultima.fino === ultima.oggi ? segnaliRecupero(giornate, oggi) : []
}

const risposteIn = (righe, chiave, settimane) => (righe || [])
  .filter(r => typeof r?.[chiave] === 'number' && settimane.some(s => dentro(r.giorno, s)))
  .map(r => r[chiave])

/** Le quattro domande separate: una cella per settimana, con la parola della media. */
export function risposteComeStai(comeStai, settimane = []) {
  return DOMANDE.map(d => {
    const celle = settimane.map(s => {
      const valori = risposteIn(comeStai, d.chiave, [s])
      const valore = centesimi(media(valori))
      const livello = valore == null ? null : Math.round(valore)
      return { ...base(s), valore, livello, parola: parolaRisposta(d, livello), risposte: valori.length }
    })
    return { chiave: d.chiave, titolo: d.titolo, celle, risposte: celle.reduce((n, c) => n + c.risposte, 0) }
  })
}

/** La domanda che cala di più fra prima e seconda metà delle settimane finite, o `null`. */
export function peggioramento(comeStai, settimane = []) {
  const finite = settimane.filter(s => !s.corrente)
  // Con un numero dispari la settimana di mezzo resta fuori: non è né prima né dopo.
  const meta = Math.floor(finite.length / 2)
  if (!meta) return null
  const cali = DOMANDE.map(d => {
    const prima = risposteIn(comeStai, d.chiave, finite.slice(0, meta))
    const dopo = risposteIn(comeStai, d.chiave, finite.slice(-meta))
    if (Math.min(prima.length, dopo.length) < MINIMO_RISPOSTE_META) return null
    const [a, b] = [media(prima), media(dopo)]
    return {
      chiave: d.chiave, titolo: d.titolo, prima: centesimi(a), dopo: centesimi(b), calo: centesimi(a - b),
      parolaPrima: parolaRisposta(d, Math.round(a)), parolaDopo: parolaRisposta(d, Math.round(b)),
      risposte: [prima.length, dopo.length],
    }
  }).filter(c => c && c.calo >= CALO_MINIMO)
  return cali.reduce((peggio, c) => (!peggio || c.calo > peggio.calo ? c : peggio), null)
}

/** I segnali senza sigle: per «Cosa fare». */
export const TITOLO_SEGNALE = {
  sonno: (n) => `Meno di ${ORE_SONNO} ore di sonno da ${n} notti`,
  hrv: (n) => `Variabilità del battito sotto la sua media da ${n} notti`,
  fc: (n) => `Battito a riposo sopra la sua media da ${n} giorni`,
}
