// Ciò che serve alla lista degli atleti del report e alle due pagine che ci stanno accanto.
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { nomeCombacia } from '../../lib/cercaNome'

/** Fin qui gli atleti si trovano a occhio: la ricerca sarebbe solo una casella in più. */
export const SENZA_RICERCA = 8

/** Le parole una per una: «rossi marco» trova Marco Rossi, e gli accenti non contano. */
export const cercaAtleti = (atleti, testo) => {
  const parole = testo.trim().split(/\s+/)
  return atleti.filter(a => parole.every(p => nomeCombacia(a.nome, p)))
}

/** Quante settimane indietro si guarda: la stessa per la squadra e per ogni atleta aperto dalla lista. */
export function useScartoReport() {
  const mio = useState(0)
  return useOutletContext()?.scarto ?? mio
}
