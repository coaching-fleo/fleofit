// Il CSV degli atleti del report: valori grezzi (la data, non «3 giorni fa»),
// così il foglio di calcolo li può ordinare e sommare.
import { csvDa, nomeFileAnalisi } from './esportaCsv'

const COLONNE = [
  { titolo: 'Atleta', valore: r => r.nome },
  { titolo: 'In pausa', valore: r => (r.pausa ? 'sì' : '') },
  { titolo: 'Sedute', valore: r => r.sedute },
  { titolo: 'Aderenza %', valore: r => r.aderenza },
  { titolo: 'Ore', valore: r => r.ore },
  { titolo: 'RPE medio', valore: r => r.rpeMedio },
  { titolo: 'RPE vs previsto', valore: r => r.scartoRpe },
  { titolo: 'ACWR', valore: r => r.acwr },
  { titolo: 'Come sta (1-5)', valore: r => r.comeSta },
  { titolo: 'Ultima seduta', valore: r => r.ultima },
]

/** Scarica le righe di `tabellaSquadra`. `settimane`: quante, per il nome del file. */
export function esportaTabella(righe, settimane, nomeAtleta = null) {
  const url = URL.createObjectURL(new Blob([csvDa(COLONNE, righe)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nomeFileAnalisi(settimane, nomeAtleta)
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
