// «Nel tempo che resta»: due esercizi sulla stessa riga di un EMOM o di un
// ON/OFF. «20 burpees, e nel tempo che resta del minuto wall ball».
//
// Il dato è `poi`, dentro l'esercizio: `{ name, reps | meters | exTime, kg… }`.
// La riga resta UN intervallo (o i suoi `intervals` nell'EMOM): timer, durata
// e numerazione delle stazioni non cambiano. Le app vecchie ignorano il campo
// e vedono solo il primo esercizio, con i tempi giusti.
//
// ⚠️ `poi` non ha `id`: i Modelli di blocco tolgono gli id e li ridanno solo
// agli oggetti dentro un array (src/lib/modelliBlocco.js).

import { specificheEsercizio } from './rigaBlocco'

/** I blocchi in cui ha senso «il tempo che resta»: quelli a intervalli fissi. */
export const TIPI_CON_POI = ['EMOM', 'ON/OFF']

const pieno = (v) => v != null && String(v).trim() !== '' && v !== '-'
const CAMPI = ['reps', 'meters', 'exTime', 'kg', 'ergoPace', 'speed', 'box']

/** Il secondo esercizio ripulito: solo il nome e le misure piene; senza quantità vale «Max». */
export const poiValido = (poi) => {
  const nome = typeof poi?.name === 'string' ? poi.name.trim() : ''
  // Un Rest non riempie il tempo che resta: il tempo che resta È già riposo.
  if (!nome || nome === 'Rest') return null
  const fuori = { name: nome }
  CAMPI.forEach(c => { if (pieno(poi[c])) fuori[c] = String(poi[c]).trim() })
  if (!fuori.reps && !fuori.meters && !fuori.exTime) fuori.reps = 'Max'
  return fuori
}

/** Il secondo esercizio di una riga, se il blocco lo ammette; sennò null. */
export const poiDi = (ex, tipo) => (TIPI_CON_POI.includes(tipo) && ex?.name !== 'Rest' ? poiValido(ex?.poi) : null)

/** La quantità in breve: il tempo, sennò i metri, sennò le ripetizioni («20», «Max»). */
export const quantitaBreve = (ex) => {
  if (pieno(ex?.exTime)) return String(ex.exTime)
  if (pieno(ex?.meters)) return String(ex.meters)
  if (pieno(ex?.reps)) return String(ex.reps)
  return ''
}

const conQuantita = (ex) => [quantitaBreve(ex), ex.name].filter(Boolean).join(' ')

/** Il nome della riga: «20 Burpees + Max Wall Balls», o il solo nome. */
export const nomeRiga = (ex, tipo) => {
  const poi = poiDi(ex, tipo)
  if (!poi) return ex?.name || ''
  return `${conQuantita(ex)} + ${conQuantita(poi)}`
}

/** Le specifiche sotto il nome; con il secondo esercizio la misura è già nel nome. */
export const specificheRiga = (ex, tipo, isErgo = () => false) => {
  const poi = poiDi(ex, tipo)
  if (!poi) return specificheEsercizio(ex, isErgo)
  const delPoi = specificheEsercizio(poi, isErgo, { senzaMisura: true })
  return [
    specificheEsercizio(ex, isErgo, { senzaMisura: true }),
    delPoi ? `${poi.name} ${delPoi}` : '',
  ].filter(Boolean).join(' · ')
}

/** Una copia dell'esercizio senza il secondo. */
export const senzaPoi = (ex) => {
  const copia = { ...(ex || {}) }
  delete copia.poi
  return copia
}
