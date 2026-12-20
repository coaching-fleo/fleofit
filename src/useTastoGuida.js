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
// ⚠️ Anche un tasto COPERTO conta come assente (20/12/2026): un foglio dell'app che si
// apre da solo («IA non ancora attiva») o che il coach ha aperto in un «guarda» sta
// sotto il velo (z 200) ma sopra il tasto, e il tocco nel buco finiva sul foglio, con
// la sua X bloccata dal velo. Senza velo il coach lo chiude, e dopo 4 s può saltare.
// ⚠️ L'osservatore vede anche i cambi del velo stesso: il rettangolo nuovo si
// salva solo se è DIVERSO, se no velo e osservatore si rincorrerebbero.

import { useEffect, useState } from 'react'

const nomi = (guida) => (guida == null ? [] : Array.isArray(guida) ? guida : [guida])

/**
 * Il dito al centro del tasto arriva al tasto (o a un suo figlio)? I nodi del
 * tutorial (velo, fumetto, «Salta») si saltano. Centro fuori schermo (la pagina
 * lo sta portando in vista) o browser senza `elementsFromPoint`: non si sa, vale sì.
 */
function raggiungibile(el, r) {
  if (typeof document.elementsFromPoint !== 'function') return true
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return true
  const sopra = document.elementsFromPoint(x, y).find((n) => !n.closest?.('[data-tutorial]'))
  return !sopra || sopra === el || el.contains(sopra)
}

/**
 * Il primo tasto visibile e raggiungibile fra i nomi dati; se nessuno lo è, il
 * primo visibile ma coperto (`coperto: true`: niente buco, ma si porta in vista,
 * perché a coprirlo può essere la testata della pagina); o null.
 */
function trovaTasto(elenco) {
  let coperto = null
  for (const nome of elenco) {
    for (const el of document.querySelectorAll(`[data-guida="${nome}"]`)) {
      const r = el.getBoundingClientRect()
      // Alto o largo zero non si vede: un buco lì sotto un velo che blocca sarebbe una trappola.
      if (r.width === 0 || r.height === 0) continue
      // Coperto (un foglio dell'app): il tocco nel buco andrebbe al foglio.
      if (!raggiungibile(el, r)) { coperto ??= { el, r, coperto: true }; continue }
      return { el, r, coperto: false }
    }
  }
  return coperto
}

const uguale = (a, b) => a === b || (!!a && !!b &&
  Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5)

const copia = (r) => ({
  top: r.top, left: r.left, width: r.width, height: r.height,
  right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top,
})

// Il bordo alto (testata, fasce) e quello basso (la barra): un tasto lì sotto
// non si vede o si tocca male. Un elemento più alto di metà schermo (un foglio
// intero) non si sposta.
const BORDO_ALTO = 110
const BORDO_BASSO = 110
function fuoriBordo(r, H) {
  if (r.height > H / 2) return false
  return r.top < BORDO_ALTO || r.bottom > H - BORDO_BASSO
}

/**
 * Fisso o appiccicato (la barra, una testata): scorrere non lo sposta. Ci si
 * ferma al primo contenitore che scorre: una schermata intera `fixed` con lo
 * scorrimento dentro (la guida delle settimane) non rende fisso il suo tasto.
 */
function inPosizioneFissa(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const stile = getComputedStyle(n)
    // Prima lo scorrimento: la schermata fixed che scorre dentro è anche il suo contenitore.
    if (n !== el && /(auto|scroll)/.test(stile.overflowY) && n.scrollHeight > n.clientHeight) return false
    if (stile.position === 'fixed' || stile.position === 'sticky') return true
  }
  return false
}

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
    // Portato in vista: al primo ritrovamento e, se poi la pagina lo sposta sotto
    // il bordo (il builder che scorre sul blocco nuovo, 19/12/2026), di nuovo,
    // al massimo 3 volte per passo e non più di una ogni 700 ms.
    let spostamenti = 0
    let ultimo = 0
    let visto = null
    const portaInVista = (el, r) => {
      const H = window.innerHeight
      // Un tasto diverso nello stesso passo (il riepilogo dopo «Avanti») conta da capo.
      if (el !== visto) { visto = el; spostamenti = 0 }
      if (spostamenti > 0 && (!fuoriBordo(r, H) || Date.now() - ultimo < 700 || spostamenti >= 3 || inPosizioneFissa(el))) return
      spostamenti += 1
      ultimo = Date.now()
      el.scrollIntoView?.({ block: 'center', behavior: movimentoRidotto() ? 'auto' : 'smooth' })
    }

    const misura = () => {
      const trovato = trovaTasto(elenco)
      if (trovato) portaInVista(trovato.el, trovato.r)
      const rett = trovato && !trovato.coperto ? copia(trovato.r) : null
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
