import { addDays, addWeeks, format, isValid, parseISO, startOfDay } from 'date-fns'
import { it } from 'date-fns/locale'
import { iaDellaCategoria, haGiaContenuto } from './iaCategorie'
import { INTENSITA_PREDEFINITA } from './blocchiIA'
import { mancantiNelWorkout } from './controlloFrase'

// «Prepara workout con IA» (08/12/2026): dalla risposta del modo `piu` di
// `ai-workout` alle voci della bozza (forma `Voce` in `bozzaWorkout.js`).
// I workout escono come quelli di «Genera con IA» del builder: stessi `prepara`
// di `IA_PER_CATEGORIA`, stessa intensità di partenza.

const SETTIMANE_MASSIME = 12
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']

const senzaAccenti = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const GIORNO_PER_NOME = new Map(GIORNI.map((g, i) => [senzaAccenti(g), i]))
const CHIAVE_DATA = 'yyyy-MM-dd'

/**
 * La data di «lunedì»…«domenica» (il PROSSIMO, oggi escluso), «oggi», «domani»,
 * «dopodomani». Un nome che non è un giorno → `null`.
 */
export function dataDelGiorno(nome, oggi) {
  const n = senzaAccenti(nome).trim()
  const base = startOfDay(oggi)
  if (n === 'oggi') return format(base, CHIAVE_DATA)
  if (n === 'domani') return format(addDays(base, 1), CHIAVE_DATA)
  if (n === 'dopodomani') return format(addDays(base, 2), CHIAVE_DATA)
  if (!GIORNO_PER_NOME.has(n)) return null
  const avanti = ((GIORNO_PER_NOME.get(n) - base.getDay() + 7) % 7) || 7
  return format(addDays(base, avanti), CHIAVE_DATA)
}

/** Il PRIMO giorno nominato in una frase, come l'ha scritto il coach, o `null`. */
function primoGiornoNominato(frase) {
  for (const parola of String(frase ?? '').split(/[^\p{L}]+/u)) {
    if (parola && dataDelGiorno(parola, new Date(2026, 0, 1))) return parola
  }
  return null
}

/** Il contenuto preparato dall'IA, o `null` se non c'è. */
function contenutoPreparato(ia, categoria, contenuto) {
  if (categoria === 'Custom') {
    const testo = typeof contenuto === 'string' ? contenuto : contenuto?.testo
    const t = ia.prepara(testo)
    return haGiaContenuto(t) ? t : null
  }
  if (!Array.isArray(contenuto)) return null
  const p = ia.prepara(contenuto)
  return haGiaContenuto(p) ? p : null
}

/**
 * Le voci della bozza da `{ workout, nonCapito, troncati }`.
 * → { voci, scartate: [{ frase, motivo }], avvisi }
 */
export function vociDaRisposta(risposta, oggi) {
  const voci = []
  const scartate = []
  const avvisi = []
  const adesso = startOfDay(oggi)
  const limite = addWeeks(adesso, SETTIMANE_MASSIME)

  for (const w of Array.isArray(risposta?.workout) ? risposta.workout : []) {
    const frase = typeof w?.frase === 'string' ? w.frase : ''
    const scarta = (motivo) => scartate.push({ frase, motivo })

    const categoria = w?.categoria
    const ia = iaDellaCategoria(categoria)
    if (!ia) { scarta(`Categoria non preparabile: ${categoria}`); continue }

    const preparato = contenutoPreparato(ia, categoria, w.contenuto)
    if (preparato === null) { scarta("L'IA non ha scritto il contenuto"); continue }

    // Il giorno che il coach ha NOMINATO vince su quello scelto dall'IA.
    const nominato = primoGiornoNominato(frase)
    let data = w.data
    if (nominato) {
      const corretta = dataDelGiorno(nominato, oggi)
      if (corretta !== w.data) {
        data = corretta
        avvisi.push(`Data corretta: ${nominato} ${format(parseISO(corretta), 'd MMM', { locale: it })}`)
      }
    }
    const giorno = typeof data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data) ? parseISO(data) : null
    if (!giorno || !isValid(giorno)) { scarta('Data non valida'); continue }
    if (giorno < adesso) { scarta('Data nel passato'); continue }
    if (giorno > limite) { scarta(`Data oltre ${SETTIMANE_MASSIME} settimane`); continue }

    const sections = categoria === 'Custom'
      ? { category: 'Custom', isAutonomous: true, intensity: INTENSITA_PREDEFINITA }
      : { category: categoria, intensity: INTENSITA_PREDEFINITA, [ia.chiave]: preparato }
    const coachNotes = categoria === 'Custom' ? preparato : ''

    voci.push({
      data,
      nome: typeof w.titolo === 'string' ? w.titolo.trim() : '',
      sections,
      coachNotes,
      frase,
      aggiunte: Array.isArray(w.aggiunte) ? w.aggiunte.filter(a => typeof a === 'string') : [],
      mancanti: mancantiNelWorkout(frase, sections, coachNotes),
      giornoDaIA: w.giornoDaIA === true && !nominato,
    })
  }

  voci.sort((a, b) => a.data.localeCompare(b.data))
  if (risposta?.troncati > 0) avvisi.push(`${risposta.troncati} workout non preparati: massimo 7 per volta`)
  for (const riga of Array.isArray(risposta?.nonCapito) ? risposta.nonCapito : []) avvisi.push(`Non ho capito: ${riga}`)
  return { voci, scartate, avvisi }
}
