// 📺 Solo per /tv-vecchia: i pezzi che mancano ai browser vecchi delle Smart TV
// e che core-js (aggiunto da @vitejs/plugin-legacy) non porta. Primo import di
// src/tvVecchia.jsx, prima di Supabase e della TV.
import 'whatwg-fetch'
// Supabase li usa per i tempi massimi delle richieste e per il tempo reale.
import 'abortcontroller-polyfill/dist/abortcontroller-polyfill-only'
import 'fast-text-encoding'
import ResizeObserver from 'resize-observer-polyfill'

if (typeof window !== 'undefined' && !window.ResizeObserver) window.ResizeObserver = ResizeObserver

// Chrome < 36 (WebView di Android 4.4) conosce solo `webkitTransform`: React
// scrive `style.transform` e la tela 1920×1080 della TV non si rimpicciolirebbe,
// il carosello resterebbe fermo. Qui `transform` & co. girano sul prefisso.
const CON_PREFISSO = ['transform', 'transformOrigin', 'transition', 'transitionDuration',
  'transitionDelay', 'transitionProperty', 'transitionTimingFunction', 'animation',
  'animationDelay', 'animationDuration', 'perspective', 'backfaceVisibility']

export function prefissaStili(proto, campione) {
  for (const nome of CON_PREFISSO) {
    const webkit = 'webkit' + nome[0].toUpperCase() + nome.slice(1)
    if (nome in campione || !(webkit in campione)) continue
    Object.defineProperty(proto, nome, {
      configurable: true,
      get() { return this[webkit] },
      set(v) { this[webkit] = v },
    })
  }
}

if (typeof document !== 'undefined' && typeof CSSStyleDeclaration !== 'undefined') {
  try { prefissaStili(CSSStyleDeclaration.prototype, document.createElement('div').style) } catch { /* niente */ }
}

// Cosa manca al browser, come classi da mettere su <html>: il CSS della TV
// vecchia (tools/cssVecchio.js) ha le regole di ripiego sotto queste classi.
// `supporta` è CSS.supports (null dove non esiste, Chrome < 28).
export function classiMancanti(supporta, gapFlex) {
  const s = (p, v) => { try { return !!supporta && !!supporta(p, v) } catch { return false } }
  const classi = []
  if (!gapFlex) classi.push('senza-gap')
  if (!s('translate', '1px')) classi.push('senza-translate')
  if (!s('display', 'grid')) classi.push('senza-grid')
  return classi
}

// Il gap delle flexbox non si vede con CSS.supports (vale anche per grid): si misura.
function misuraGapFlex() {
  try {
    const d = document.createElement('div')
    d.style.display = 'flex'
    d.style.flexDirection = 'column'
    d.style.rowGap = '1px'
    d.appendChild(document.createElement('div'))
    d.appendChild(document.createElement('div'))
    document.body.appendChild(d)
    const si = d.scrollHeight === 1
    document.body.removeChild(d)
    return si
  } catch { return false }
}

const numero = (testo) => {
  const m = /repeat\(\s*(\d+)/.exec(testo || '')
  return m ? +m[1] : (testo ? testo.trim().split(/\s+(?![^(]*\))/).length : 1)
}
const gapDa = (classi, asse) => {
  const m = new RegExp('(?:^|\\s)gap-' + asse + '-\\[([^\\]]+)\\]').exec(classi)
  return m ? m[1] : '0px'
}

// Chrome < 57 non ha display:grid: la locandina della TV (una griglia di
// colonne × righe scritte in linea) diventa una flexbox che va a capo, coi
// figli larghi 1/colonne e alti 1/righe, e i margini al posto del gap.
export function adattaGriglia(el) {
  const colonne = Math.max(1, numero(el.style.gridTemplateColumns))
  const righe = Math.max(1, numero(el.style.gridTemplateRows))
  const gx = gapDa(el.className, 'x')
  const gy = gapDa(el.className, 'y')
  el.style.display = 'flex'
  if (el.style.display !== 'flex') el.style.display = '-webkit-flex'
  el.style.flexWrap = 'wrap'
  el.style.webkitFlexWrap = 'wrap'
  const figli = el.children
  for (let i = 0; i < figli.length; i++) {
    const f = figli[i]
    const ultimaColonna = (i % colonne) === colonne - 1
    const ultimaRiga = Math.floor(i / colonne) >= righe - 1
    f.style.boxSizing = 'border-box'
    f.style.width = `calc(${100 / colonne}% - ${gx} * ${(colonne - 1) / colonne})`
    f.style.height = `calc(${100 / righe}% - ${gy} * ${(righe - 1) / righe})`
    f.style.marginRight = ultimaColonna ? '0px' : gx
    f.style.marginBottom = ultimaRiga ? '0px' : gy
  }
}

function adattaTutto() {
  if (!document.documentElement.classList.contains('senza-grid')) return
  const griglie = document.querySelectorAll('.grid')
  for (let i = 0; i < griglie.length; i++) adattaGriglia(griglie[i])
}

function avvia() {
  const classi = classiMancanti(window.CSS && window.CSS.supports ? window.CSS.supports.bind(window.CSS) : null, misuraGapFlex())
  for (const c of classi) document.documentElement.classList.add(c)
  if (classi.indexOf('senza-grid') < 0) return
  // React cambia la locandina: si riadatta quando cambiano i nodi, e ogni
  // secondo per il resto. ⚠️ Niente `attributes`: adattaGriglia scrive essa
  // stessa gli stili, e l'osservatore ripartirebbe senza fine.
  let atteso = false
  const presto = () => { if (atteso) return; atteso = true; setTimeout(() => { atteso = false; adattaTutto() }, 0) }
  if (window.MutationObserver) new window.MutationObserver(presto).observe(document.body, { childList: true, subtree: true })
  setInterval(adattaTutto, 1000)
  presto()
}

// Nei test (vitest, MODE 'test') non parte da solo: li chiamano i test.
if (typeof document !== 'undefined' && import.meta.env.MODE !== 'test') {
  if (document.body) avvia()
  else document.addEventListener('DOMContentLoaded', avvia)
}
