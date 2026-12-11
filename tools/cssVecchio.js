// 📺 Il CSS della TV per i browser vecchi delle Smart TV (/tv-vecchia).
// Tailwind 4 scrive per Chrome 111+: qui si appiattisce quello che un browser
// vecchio non capisce, senza toccare il CSS della TV di oggi.
//   1. via gli involucri `@layer` (Chrome < 99 butta via ciò che contengono),
//      tenendo le regole nell'ordine in cui Tailwind le scrive: l'ordine nel
//      file dà la stessa precedenza dei livelli theme → base → utilities;
//   2. via `@property`;
//   3. le variabili dichiarate in `:root`/`:host` sostituite col loro valore
//      (Chrome < 49 non conosce `var()`); quelle che cambiano per elemento
//      (`--tw-*` delle classi) restano dove non c'è un valore fisso;
//   4. colori moderni (oklch, color-mix…) in rgb con lightningcss.
// Progetto: docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md
import postcss from 'postcss'
import { transform } from 'lightningcss'
import { Buffer } from 'node:buffer'

const RADICE = /^(:root|:host|html)$/

// Trova la chiusa che corrisponde alla parentesi aperta in `i`.
function chiusa(s, i) {
  let livello = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') livello++
    else if (s[j] === ')' && --livello === 0) return j
  }
  return -1
}

// Sostituisce ogni var(--x[, riserva]) che si sa risolvere. Ritorna null se
// ne resta una senza valore: la dichiarazione allora si lascia com'è.
// `riserva` false: una variabile che non sta in `variabili` NON prende la sua
// riserva, perché può arrivare dall'elemento (una classe, uno style in linea:
// il `--i` della cascata della TV). La riserva la usa solo la copia per Chrome < 49.
function risolvi(valore, variabili, riserva = true, profondita = 0) {
  if (profondita > 10 || !valore.includes('var(')) return valore
  let out = ''
  let i = 0
  while (i < valore.length) {
    const k = valore.indexOf('var(', i)
    if (k < 0) { out += valore.slice(i); break }
    out += valore.slice(i, k)
    const fine = chiusa(valore, k + 3)
    if (fine < 0) return null
    const dentro = valore.slice(k + 4, fine)
    const virgola = dentro.indexOf(',')
    const nome = (virgola < 0 ? dentro : dentro.slice(0, virgola)).trim()
    const ripiego = virgola < 0 ? null : dentro.slice(virgola + 1).trim()
    const trovato = variabili.has(nome) ? variabili.get(nome) : (riserva ? ripiego : null)
    if (trovato == null) return null
    const sotto = risolvi(trovato, variabili, riserva, profondita + 1)
    if (sotto == null) return null
    out += sotto
    i = fine + 1
  }
  return out
}

function appiattisci(radice) {
  // I valori iniziali di @property: servono alla copia per Chrome < 49.
  const iniziali = new Map()
  radice.walkAtRules('property', (r) => {
    r.walkDecls('initial-value', (d) => { iniziali.set(r.params.trim(), d.value.trim()) })
    r.remove()
  })
  // Senza @property (Chrome < 85) le --tw-* partono vuote: bordi, gradienti e
  // ombre spariscono. Tailwind lo ripara solo per alcuni browser, con un
  // @supports; qui i valori iniziali valgono per tutti, in testa al foglio.
  if (iniziali.size) {
    const regola = postcss.rule({ selector: '*,:before,:after' })
    for (const [k, v] of iniziali) regola.append({ prop: k, value: v })
    radice.prepend(regola)
  }
  radice.walkAtRules('layer', (r) => {
    if (r.nodes && r.nodes.length) r.replaceWith(r.nodes)
    else r.remove()
  })
  // «to bottom in oklab»: lo spazio colore dei gradienti è di Chrome 111+.
  radice.walkDecls((d) => {
    if (d.prop === '--tw-gradient-position' || d.value.includes('gradient(')) {
      d.value = d.value.replace(/\s*\bin\s+(oklab|oklch|srgb|srgb-linear|lab|lch|hsl|hwb|display-p3|xyz)(\s+(shorter|longer|increasing|decreasing)\s+hue)?/g, '')
        .replace(/\(\s*,\s*/g, '(')
    }
  })

  const variabili = new Map()
  radice.walkRules((regola) => {
    if (regola.parent && regola.parent.type !== 'root') return
    const selettori = regola.selector.split(',').map((s) => s.trim())
    if (!selettori.every((s) => RADICE.test(s))) return
    regola.walkDecls(/^--/, (d) => { variabili.set(d.prop, d.value.trim()) })
  })

  radice.walkDecls((d) => {
    if (!d.value.includes('var(') || d.prop.startsWith('--')) return
    const valore = risolvi(d.value, variabili, false)
    if (valore != null) { d.value = valore; return }
    // Resta una variabile che cambia per elemento (le --tw-* delle classi).
    // Chrome < 49 non conosce var() e scarterebbe la dichiarazione: gli si dà
    // prima una copia coi valori di questa regola, di :root e di @property.
    // I browser che conoscono var() usano l'originale, che viene dopo.
    const locali = new Map(iniziali)
    for (const [k, v] of variabili) locali.set(k, v)
    if (d.parent && d.parent.nodes) {
      for (const n of d.parent.nodes) if (n.type === 'decl' && n.prop.startsWith('--')) locali.set(n.prop, n.value.trim())
    }
    const copia = risolvi(d.value, locali)
    if (copia != null && copia.trim() && copia !== d.value) d.cloneBefore({ value: copia })
  })

  aggiungiRipieghi(radice, variabili, iniziali)
}

// Un selettore fatto di una sola classe (`.gap-4`, `.-translate-x-1\/2`): gli
// altri (varianti md:, hover:…) non si toccano.
const UNA_CLASSE = /^\.(?:[\w-]|\\.)+$/

// I valori della regola, di :root e di @property, con le riserve: come la copia.
function valoreLocale(regola, valore, variabili, iniziali) {
  const locali = new Map(iniziali)
  for (const [k, v] of variabili) locali.set(k, v)
  regola.walkDecls(/^--/, (d) => { locali.set(d.prop, d.value.trim()) })
  return risolvi(valore, locali)
}

// Ciò che i browser vecchi non hanno, rifatto sotto una classe che
// src/lib/ripieghiTvVecchia.js mette su <html> SOLO dove serve:
// - `.senza-gap`: il gap delle flexbox (Chrome < 84) → margini fra i figli;
// - `.senza-translate`: la proprietà `translate` (Chrome < 104) → transform.
function aggiungiRipieghi(radice, variabili, iniziali) {
  const nuove = []
  const tx = []
  const ty = []
  radice.each((regola) => {
    if (regola.type !== 'rule' || !UNA_CLASSE.test(regola.selector)) return
    const sel = regola.selector
    regola.each((d) => {
      if (d.type !== 'decl') return
      if (d.prop === 'gap' || d.prop === 'column-gap' || d.prop === 'row-gap') {
        const v = valoreLocale(regola, d.value, variabili, iniziali)
        if (v == null) return
        const parti = v.trim().split(/\s+(?![^(]*\))/)
        const riga = d.prop === 'row-gap' ? null : (d.prop === 'gap' ? (parti[1] || parti[0]) : parti[0])
        const colonna = d.prop === 'column-gap' ? null : parti[0]
        if (riga) nuove.push(`.senza-gap .flex${sel}:not(.flex-col)>*+*,.senza-gap .inline-flex${sel}:not(.flex-col)>*+*{margin-left:${riga}}`)
        if (colonna) nuove.push(`.senza-gap .flex-col${sel}>*+*{margin-top:${colonna}}`)
      }
      if (d.prop === 'translate') {
        const locali = new Map()
        regola.walkDecls(/^--tw-translate-/, (x) => { locali.set(x.prop, x.value.trim()) })
        if (locali.has('--tw-translate-x')) tx.push({ sel, v: valoreLocale(regola, locali.get('--tw-translate-x'), variabili, iniziali) })
        if (locali.has('--tw-translate-y')) ty.push({ sel, v: valoreLocale(regola, locali.get('--tw-translate-y'), variabili, iniziali) })
      }
    })
  })
  const trasla = (x, y) => `-webkit-transform:translate(${x},${y});transform:translate(${x},${y})`
  for (const a of tx) if (a.v != null) nuove.push(`.senza-translate ${a.sel}{${trasla(a.v, 0)}}`)
  for (const b of ty) if (b.v != null) nuove.push(`.senza-translate ${b.sel}{${trasla(0, b.v)}}`)
  for (const a of tx) for (const b of ty) {
    if (a.v != null && b.v != null) nuove.push(`.senza-translate ${a.sel}${b.sel}{${trasla(a.v, b.v)}}`)
  }
  if (nuove.length) radice.append(postcss.parse(nuove.join('\n')).nodes)
}

export function appiattisciCss(css) {
  const radice = postcss.parse(css)
  appiattisci(radice)
  const { code } = transform({
    filename: 'tv-vecchia.css',
    code: Buffer.from(radice.toString()),
    targets: { chrome: 30 << 16, safari: 9 << 16, android: 4 << 16 },
    errorRecovery: true,
  })
  return code.toString()
}

// Come plugin PostCSS, per la build di /tv-vecchia: plugin-legacy mette il CSS
// dentro il JS, quindi va appiattito prima, quando Vite elabora ogni foglio.
export function postcssVecchio() {
  return {
    postcssPlugin: 'css-vecchio',
    OnceExit(radice, { result }) {
      const nuovo = postcss.parse(appiattisciCss(radice.toString()))
      radice.removeAll()
      radice.append(nuovo.nodes)
      result.root = radice
    },
  }
}
postcssVecchio.postcss = true
