import { useEffect, useRef, useState } from 'react'
import { altroSotto } from '../lib/altroSotto'

// La sfumatura «c'è altro sotto» (16/12/2026, docs/superpowers/specs/2026-12-16-sfumatura-altro-sotto-design.md).
// Va messa come ULTIMO FIGLIO del contenitore che scorre: è `sticky` in fondo e
// alta zero, quindi non sposta niente; il gradiente sale da lì verso l'alto.
// Si accende solo se sotto il bordo c'è ancora contenuto, e si spegne in fondo.
// Sui telefoni bassi un foglio del builder sembrava finito sopra il pulsante
// fisso: le barre di scorrimento sono nascoste in tutta l'app.
//
// fondo: il colore dello sfondo del contenitore, in esadecimale a 6 cifre.
// className: margini per uscire dal padding del contenitore (es. `-mx-4`) o
// per annullare il `gap` di una colonna flex (es. `-mt-3`).
export default function SfumaturaSotto({ fondo = '#0B0B0B', className = '' }) {
  const ref = useRef(null)
  const [accesa, setAccesa] = useState(false)

  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    let rif = 0
    const misura = () => {
      cancelAnimationFrame(rif)
      rif = requestAnimationFrame(() => setAccesa(altroSotto(el)))
    }
    misura()
    el.addEventListener('scroll', misura, { passive: true })
    // Il foglio cambia altezza (tastiera, rotazione) e il contenuto cambia
    // (tipo di fase, un tratto in più): in entrambi i casi si rimisura.
    // Si guardano il contenitore e i suoi figli DIRETTI, non ogni nodo: il
    // righello ridisegna decine di tacche a ogni tocco, e un osservatore su
    // tutto l'albero lavorerebbe per niente. Un figlio che cresce lo dice il
    // ResizeObserver; un figlio nuovo (o tolto) lo dice il MutationObserver.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(misura) : null
    const guardaFigli = () => {
      if (!ro) return
      ro.disconnect()
      ro.observe(el)
      for (const figlio of el.children) ro.observe(figlio)
    }
    guardaFigli()
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { guardaFigli(); misura() }) : null
    mo?.observe(el, { childList: true })
    return () => {
      cancelAnimationFrame(rif)
      el.removeEventListener('scroll', misura)
      ro?.disconnect()
      mo?.disconnect()
    }
  }, [])

  return (
    <div ref={ref} aria-hidden="true" className={`sticky bottom-0 h-0 shrink-0 pointer-events-none z-10 ${className}`}>
      <div className={`absolute inset-x-0 bottom-0 h-16 transition-opacity duration-300 ${accesa ? 'opacity-100' : 'opacity-0'}`}
        style={{ background: `linear-gradient(to bottom, ${fondo}00, ${fondo}e6 65%, ${fondo})` }} />
    </div>
  )
}
