// useTastoGuida.js — dove sta il tasto che il tutorial evidenzia (spec
// 2026-12-19-tutorial-coach §1.3).
//
// Il tasto si riconosce dal suo `data-guida="<nome>"`, mai dalla posizione: così
// un passo vale su telefono e PC. Un passo con due nomi (`['nav-crea',
// 'barra-crea']`, il tasto c'è solo su una delle due) prende il primo che trova.
//
// La posizione si rilegge a ogni scorrimento (anche dentro un contenitore: si
// ascolta in cattura), a ogni ridimensionamento, quando la tastiera cambia la
// `visualViewport`, quando la pagina cambia (MutationObserver sul body: il tasto
// che arriva dopo la rete, il foglio che si apre) e quando finisce un'animazione o
// una transizione: un foglio che sale dal fondo non cambia attributi mentre si
// muove, e misurato a metà corsa lascerebbe il buco fuori schermo (19/12/2026).
//
// ⚠️ Un tasto nascosto (`display:none`, alto o largo zero) conta come assente; con
// più elementi dello stesso nome vale il primo visibile.
// ⚠️ L'osservatore vede anche i cambi del velo stesso: il rettangolo nuovo si
// salva solo se è DIVERSO, se no velo e osservatore si rincorrerebbero.

import { useEffect, useState } from 'react'

const nomi = (guida) => (guida == null ? [] : Array.isArray(guida) ? guida : [guida])

/** Il primo tasto visibile fra i nomi dati, o null. */
function trovaTasto(elenco) {
  for (const nome of elenco) {
    for (const el of document.querySelectorAll(`[data-guida="${nome}"]`)) {
      const r = el.getBoundingClientRect()
      // Alto o largo zero non si vede: un buco lì sotto un velo che blocca sarebbe una trappola.
      if (r.width === 0 || r.height === 0) continue
      return { el, r }
    }
  }
  return null
}

const uguale = (a, b) => a === b || (!!a && !!b &&
  Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5)

const copia = (r) => ({
  top: r.top, left: r.left, width: r.width, height: r.height,
  right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top,
})

const movimentoRidotto = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

/**
 * @param {string|string[]|null} guida
 * @returns {{top:number,left:number,width:number,height:number,right:number,bottom:number}|null}
 */
export function useTastoGuida(guida) {
  const chiave = nomi(guida).join('|')
  const [stato, setStato] = useState({ chiave, rett: null })

  useEffect(() => {
    const elenco = chiave ? chiave.split('|') : []
    if (!elenco.length) return undefined
    let portatoInVista = false

    const misura = () => {
      const trovato = trovaTasto(elenco)
      if (trovato && !portatoInVista) {
        portatoInVista = true
        trovato.el.scrollIntoView?.({ block: 'center', behavior: movimentoRidotto() ? 'auto' : 'smooth' })
      }
      const rett = trovato ? copia(trovato.r) : null
      setStato((prima) => (prima.chiave === chiave && uguale(prima.rett, rett) ? prima : { chiave, rett }))
    }

    misura()
    window.addEventListener('scroll', misura, true)
    window.addEventListener('resize', misura)
    document.addEventListener('animationend', misura, true)
    document.addEventListener('transitionend', misura, true)
    const vv = window.visualViewport
    vv?.addEventListener('resize', misura)
    vv?.addEventListener('scroll', misura)
    const osservatore = typeof MutationObserver === 'function' ? new MutationObserver(misura) : null
    osservatore?.observe(document.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-guida', 'class', 'style', 'hidden', 'open'],
    })
    return () => {
      window.removeEventListener('scroll', misura, true)
      window.removeEventListener('resize', misura)
      document.removeEventListener('animationend', misura, true)
      document.removeEventListener('transitionend', misura, true)
      vv?.removeEventListener('resize', misura)
      vv?.removeEventListener('scroll', misura)
      osservatore?.disconnect()
    }
  }, [chiave])

  // Al cambio di passo il rettangolo del passo prima non vale più.
  return stato.chiave === chiave ? stato.rett : null
}
