import { useEffect, useState } from 'react'

export const ridotto = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Vero quando l'elemento è a schermo. `unaVolta` lo lascia acceso dopo il primo
// ingresso; `margine` lo accende prima (serve a scaricare in anticipo le parti pesanti).
export function useInVista(ref, { soglia = 0.35, unaVolta = false, margine = '0px' } = {}) {
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setVisto(true); return }
    const io = new IntersectionObserver((avvisi) => {
      // L'ULTIMO della raffica, non il primo: se no resta spento con l'elemento a schermo.
      const e = avvisi[avvisi.length - 1]
      if (e.isIntersecting) { setVisto(true); if (unaVolta) io.disconnect() }
      else if (!unaVolta) setVisto(false)
    }, { threshold: soglia, rootMargin: margine })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, soglia, unaVolta, margine])
  return visto
}
