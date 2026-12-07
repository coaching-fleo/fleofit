import { useCallback, useEffect, useRef, useState } from 'react'
import { menoMovimento } from '../../useNumeroCheSale'

/** Quanto dura `.velo-esce` in src/index.css: solo dopo si smonta. */
export const DURATA_USCITA_MODALE = 240

/**
 * L'uscita animata di una modale: `esci()` mette `uscendo` a true (le classi
 * `.velo-esce` / `.modal-esce`) e chiama `onChiudi` a dissolvenza finita.
 * Una volta sola, anche con due tocchi. Subito con «riduci movimento».
 */
export function useUscita(onChiudi) {
  const [uscendo, setUscendo] = useState(false)
  const chiuso = useRef(false)
  const orologio = useRef(null)
  useEffect(() => () => clearTimeout(orologio.current), [])
  const esci = useCallback(() => {
    if (chiuso.current) return
    chiuso.current = true
    setUscendo(true)
    orologio.current = setTimeout(onChiudi, menoMovimento() ? 0 : DURATA_USCITA_MODALE)
  }, [onChiudi])
  return [uscendo, esci]
}
