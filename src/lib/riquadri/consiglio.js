// Cosa fare con l'atleta: una cosa sola, la più urgente, col numero da cui esce.
// Le soglie e gli interruttori sono le Regole del coach (`regoleReport.js`):
// un'indicazione spenta non si propone, ma nemmeno si loda la settimana.
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { decimale } from '../reportSettimanale'
import { numeriPeriodo } from '../analisi'
import { REGOLE_PREDEFINITE, attiva } from '../regoleReport'
import { correzioneVolume, movimentiDi, movimentiTrascurati } from '../reportAtleta'
import { riepilogoCarico } from './carico'
import { peggioramento, segnaliPeriodo, TITOLO_SEGNALE } from './recupero'
import { stazioniDi } from './forza'
import { abitudiniDi, giorniAllaPari } from './abitudini'

const SEDUTE_MINIME = 3
const QUOTA_SENZA_RPE = 0.5
const quante = (n, una, tante) => `${n} ${n === 1 ? una : tante}`
const elenco = (nomi) => (nomi.length < 2 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`)
const eGara = (r) => r?.workouts?.sections?.category === 'Event' || !!r?.workouts?.sections?.isEvent

/** Le stazioni Hyrox ferme; se ci sono tutte, gli esercizi che faceva e non fa più. */
function trascurati({ forza, movimenti, regole }) {
  if (forza.seduteHyrox >= SEDUTE_MINIME && forza.daRiprendere.length) {
    const n = forza.daRiprendere.length
    return { titolo: `Rimetti ${elenco(forza.daRiprendere.slice(0, 2).map(s => s.nome))}`,
      motivo: `${quante(n, 'stazione è ferma', 'stazioni sono ferme')} da almeno ${forza.soglia} giorni o ${n === 1 ? 'assente' : 'assenti'} nel periodo.` }
  }
  // Un esercizio provato una volta sola non è una cosa che «faceva».
  const fermi = movimentiTrascurati(movimenti.filter(m => m.sedute > 1), regole.giorniTrascurato)
  return fermi.length ? { titolo: `Rimetti ${elenco(fermi.slice(0, 2).map(m => m.nome))}`, motivo: `${fermi[0].nome}: ultima volta ${quante(fermi[0].giorniDa, 'giorno', 'giorni')} fa.` } : null
}

function delGiorno({ critico, giorni }) {
  if (!critico) return null
  const nomi = giorniAllaPari(giorni, critico).map(g => g.nome)
  return { titolo: `Sposta le sedute: ${elenco(nomi)}`, motivo: `Ne salta ${critico.saltate} su ${critico.totale}${nomi.length > 1 ? ' in ognuno dei giorni' : ''}: chiedi quale altro giorno funziona meglio.` }
}

/** Tutto ciò che scatta, dal più urgente. `regola`: l'interruttore che lo spegne, se c'è. */
function scattate({ carico, segnali, calo, forza, movimenti, abitudini, aderenza, sedute, regole }) {
  const { ultima, sforzo } = carico
  const correzione = correzioneVolume(ultima?.rapporto, regole)
  const senzaRpe = carico.settimane.filter(s => !s.inCorso).reduce((n, s) => n + s.senzaRpe, 0)
  const chiuse = carico.settimane.filter(s => !s.inCorso).reduce((n, s) => n + s.sedute, 0)
  const scarto = sforzo.sedute >= SEDUTE_MINIME ? sforzo.valore : null
  const basta = sedute >= SEDUTE_MINIME && aderenza != null
  const media = `Nell’ultima settimana finita il carico era ${decimale(ultima?.rapporto ?? 0)} volte la sua media`
  const fermi = trascurati({ forza, movimenti, regole })
  const giorno = delGiorno(abitudini)
  return [
    segnali.length && { titolo: 'Senti come sta prima di aumentare', motivo: `${segnali.map(s => TITOLO_SEGNALE[s.tipo](s.giorni)).join('. ')}.` },
    correzione < 0 && { regola: 'scarica', titolo: `Togli circa il ${-correzione}% di volume`, motivo: `${media}.` },
    calo && { titolo: 'Chiedi cosa è cambiato', motivo: `Le risposte su «${calo.titolo}» peggiorano da settimane, non da un giorno.` },
    scarto != null && scarto >= regole.scartoRpe && { regola: 'piuLeggero', titolo: 'Abbassa un po’ l’intensità', motivo: `Sente le sedute più dure di quanto avevi previsto: ${decimale(scarto)} punti di sforzo in più.` },
    basta && aderenza < regole.aderenzaBassa && { regola: 'meno', titolo: 'Assegna meno sedute', motivo: `Nelle settimane finite ne ha chiuse il ${aderenza}%.` },
    fermi && { regola: 'trascurati', ...fermi },
    giorno,
    chiuse > 0 && senzaRpe / chiuse > QUOTA_SENZA_RPE && { regola: 'rpe', titolo: 'Chiedigli di segnare l’RPE', motivo: `Manca in ${senzaRpe} sedute su ${chiuse}: senza, il carico non si può misurare.` },
    correzione > 0 && basta && aderenza >= regole.aderenzaAlta && { regola: 'carica', titolo: `Puoi aggiungere fino al ${correzione}% di volume`, motivo: `${media}, e segue il programma.` },
    scarto != null && scarto <= -regole.scartoRpe && { regola: 'piuDuro', titolo: 'Puoi alzare l’intensità', motivo: `Sente le sedute più facili di quanto avevi previsto: ${decimale(-scarto)} punti di sforzo in meno.` },
  ].filter(Boolean)
}

/** La cosa da fare: { titolo, motivo }, o `null` se nessun dato chiede niente. */
export function consiglioDi({ atleta, righe = [], settimane = [], precedenti = [], intera, comeStai = [], giornate, regole = REGOLE_PREDEFINITE, oggi = new Date() }) {
  const finite = settimane.filter(s => !s.corrente)
  const allenamenti = righe.filter(r => !eGara(r))
  const numeri = finite.length ? numeriPeriodo([atleta], allenamenti, finite) : null
  const fino = [settimane.at(-1)?.a, format(oggi, 'yyyy-MM-dd')].sort()[0]
  const voci = scattate({
    regole,
    aderenza: numeri?.aderenza ?? null,
    sedute: finite.length ? allenamenti.filter(r => r.completed_date >= finite[0].da && r.completed_date <= finite.at(-1).a).length : 0,
    carico: riepilogoCarico({ atleta, righe, settimane, precedenti, intera, regole }),
    segnali: segnaliPeriodo(giornate || [], settimane, oggi),
    calo: peggioramento(comeStai, settimane),
    forza: stazioniDi(righe, { settimane, oggi, soglia: regole.giorniTrascurato }),
    movimenti: movimentiDi(allenamenti.filter(r => r.completed_date >= settimane[0]?.da), { fino }),
    abitudini: abitudiniDi({ atleta, righe, settimane }),
  })
  const prima = voci.find(v => !v.regola || attiva(regole, v.regola))
  if (prima) return { titolo: prima.titolo, motivo: prima.motivo }
  return voci.length ? { titolo: 'Nessuna indicazione accesa', motivo: 'Ne scatterebbe una che hai spento nelle tue regole: guarda i riquadri qui sotto.' } : null
}

/** La prossima gara fra le righe future: { titolo, data, giorni, settimane } o `null`. */
export function garaProssima(righe = [], oggi = new Date()) {
  const da = format(oggi, 'yyyy-MM-dd')
  const r = righe.filter(x => eGara(x) && x.completed_date >= da && x.status !== 'completed')
    .sort((a, b) => a.completed_date.localeCompare(b.completed_date))[0]
  if (!r) return null
  const giorni = differenceInCalendarDays(parseISO(r.completed_date), parseISO(da))
  return { titolo: r.workouts.title, data: r.completed_date, giorni, settimane: Math.floor(giorni / 7) }
}

/** Fin dove cercare la gara: un anno. */
export const fineRicercaGara = (oggi) => format(addDays(oggi, 365), 'yyyy-MM-dd')
