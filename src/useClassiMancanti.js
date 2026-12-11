// useClassiMancanti.js — rilegge le classi quando una lezione ne nomina una che
// non si conosce (orario guidato, 12/12/2026).
//
// Una lezione singola nasce con una classe «singola» tutta sua: chi l'ha creata,
// e ogni altro dispositivo che la riceve col tempo reale (staff e atleti),
// la chiamerebbe «Lezione» finché non rilegge le classi. Qui si chiede UNA
// rilettura per ogni insieme nuovo di classi sconosciute: se la classe resta
// illeggibile, l'insieme non cambia e non si rilegge più (niente giri).
// `classi` null = non ancora lette: si aspetta.

import { useEffect, useMemo, useRef } from 'react'
import { classiSconosciute } from './lib/centroSettimana'

export function useClassiMancanti(lezioni, classi, rileggi) {
  const chiesto = useRef('')
  const chiave = useMemo(() => classiSconosciute(lezioni, classi).join(','), [lezioni, classi])
  useEffect(() => {
    // Tutte note: si dimentica l'ultima richiesta (una classe sparita e ricomparsa si richiede).
    if (!chiave) { chiesto.current = ''; return }
    if (chiave === chiesto.current || !rileggi) return
    chiesto.current = chiave
    rileggi()
  }, [chiave, rileggi])
}
