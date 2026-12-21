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
// ⚠️ Un tasto COPERTO non ha rettangolo (20/12/2026): un foglio dell'app che si apre
// da solo («IA non ancora attiva»), che il coach ha aperto in un «guarda» o dal passo
// stesso (i fogli a tutto schermo del builder) sta sotto il velo (z 200) ma sopra il
// tasto, e il tocco nel buco finiva sul foglio, con la sua X bloccata dal velo. Senza
// velo il coach lo chiude da sé. Ma coperto NON vuol dire sparito: lo dice `coperto`,
// e la cornice non lo conta per «Torniamo al passo.» (la guida aspetta; «perso» viene
// solo da un tasto che non c'è più nel DOM o non si vede).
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
 * Il rettangolo del tasto. Con `data-guida-stretto` è l'unione dei suoi figli
 * visibili: una voce della barra in basso è larga un quinto dello schermo, e il
 * foro attorno a tutta la casella era troppo largo per un'icona con la scritta
 * (21/12/2026). Il tocco nel foro arriva comunque al tasto, che lo contiene.
 */
const ARIA_STRETTO = 8

function forma(el) {
  const r = el.getBoundingClientRect()
  if (!el.hasAttribute('data-guida-stretto')) return r
  let top = Infinity, left = Infinity, right = -Infinity, bottom = -Infinity
  for (const figlio of el.children) {
    const f = figlio.getBoundingClientRect()
    if (f.width === 0 || f.height === 0) continue
    top = Math.min(top, f.top); left = Math.min(left, f.left)
    right = Math.max(right, f.right); bottom = Math.max(bottom, f.bottom)
  }
  if (top === Infinity) return r
  // Un po' d'aria ai lati (`ARIA_STRETTO`), mai oltre la casella: stretto sul solo
  // contenuto era troppo stretto (21/12/2026).
  left = Math.max(r.left, left - ARIA_STRETTO)
  right = Math.min(r.right, right + ARIA_STRETTO)
  return { top, left, right, bottom, width: right - left, height: bottom - top }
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
      const r = forma(el)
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

const NIENTE = { rett: null, coperto: false, guida: null }

/**
 * @param {string|string[]|null} guida
 * @returns {{ rett: {top:number,left:number,width:number,height:number,right:number,bottom:number}|null,
 *   coperto: boolean, guida: string|null, misurato: boolean, precedente: object|null }}  `rett`: il tasto raggiungibile (null se manca o è
 *   coperto); `coperto`: c'è e si vede, ma un foglio gli sta sopra; `guida`: il `data-guida` del
 *   tasto trovato, raggiungibile o coperto (per il testo del passo, `testoPer`); `misurato`: false
 *   nel solo disegno in cui i nomi sono cambiati e il tasto nuovo non è ancora stato cercato;
 *   `precedente`: in quel disegno, il tasto del passo prima (per tenerci il foro), se no null.
 */
export function useTastoGuida(guida) {
  const chiave = nomi(guida).join('|')
  const [stato, setStato] = useState({ chiave, ...NIENTE })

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
      const coperto = !!trovato?.coperto
      const nome = trovato?.el.getAttribute('data-guida') ?? null
      setStato((prima) => (prima.chiave === chiave && uguale(prima.rett, rett) && prima.coperto === coperto && prima.guida === nome
        ? prima : { chiave, rett, coperto, guida: nome }))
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

  // Al cambio di passo il tasto del passo prima non vale più. `misurato: false` per
  // quel disegno: il tasto nuovo non è ancora stato cercato (la cornice tiene il foro
  // dov'era, così scorre invece di sparire e rifarsi, 21/12/2026).
  // `precedente`: il tasto del passo prima, solo per quel disegno.
  return stato.chiave === chiave
    ? { ...stato, misurato: true, precedente: null }
    : { chiave, ...NIENTE, misurato: !chiave, precedente: chiave ? stato.rett : null }
}
