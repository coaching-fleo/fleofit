import { useEffect, useRef } from 'react'

/** Di quanto si muove il dito prima di decidere il verso, in px: meno dei 10 da cui iOS comincia a scorrere. */
export const SOGLIA_VERSO = 6

/**
 * Il dito che scorre in orizzontale su un grafico (23/12/2026).
 *
 * `touch-action: pan-y` da solo non basta: se il dito va un po' in diagonale il
 * telefono comincia a scorrere la pagina e il gesto si interrompe. Qui
 * il verso si decide una volta, all'inizio: in orizzontale il gesto è del
 * grafico fino alla fine e la pagina sta ferma, in verticale scorre la pagina e
 * il grafico non si muove. Un tocco fermo sceglie il punto.
 *
 * ⚠️ `touchmove` è registrato a mano con `passive: false`: con `onTouchMove` di
 * React `preventDefault` non ferma lo scorrimento.
 *
 * @param {{ current: Element | null }} ref l'elemento del grafico
 * @param {(clientX: number) => void} onPunto
 */
export function useCursoreTocco(ref, onPunto) {
  const punto = useRef(onPunto)
  useEffect(() => { punto.current = onPunto })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let da = null, verso = null
    const inizia = (e) => {
      // Un secondo dito annulla il gesto.
      const t = e.touches.length === 1 ? e.touches[0] : null
      da = t && { x: t.clientX, y: t.clientY }
      verso = null
    }
    const muovi = (e) => {
      if (!da) return
      const t = e.touches[0]
      const dx = Math.abs(t.clientX - da.x), dy = Math.abs(t.clientY - da.y)
      if (!verso && Math.max(dx, dy) >= SOGLIA_VERSO) verso = dx >= dy ? 'x' : 'y'
      if (verso !== 'x') return
      if (e.cancelable) e.preventDefault()
      punto.current(t.clientX)
    }
    const finisci = () => {
      if (da && !verso) punto.current(da.x)
      da = null
    }
    const annulla = () => { da = null }
    el.addEventListener('touchstart', inizia, { passive: true })
    el.addEventListener('touchmove', muovi, { passive: false })
    el.addEventListener('touchend', finisci)
    el.addEventListener('touchcancel', annulla)
    return () => {
      el.removeEventListener('touchstart', inizia)
      el.removeEventListener('touchmove', muovi)
      el.removeEventListener('touchend', finisci)
      el.removeEventListener('touchcancel', annulla)
    }
  }, [ref])
}
