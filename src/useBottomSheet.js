import { useCallback, useEffect, useRef, useState } from 'react'
import { battito } from './lib/aptica'
import { useFoglioSullaTastiera } from './useTastiera'

/**
 * Un bottom sheet che si comporta come quelli di iOS: entra dal basso, si
 * trascina giù per la maniglia, e mentre è aperto la pagina sotto NON scorre.
 *
 * Perché è un hook e non tre righe dentro un componente: i tre pezzi si
 * tengono. Il blocco dello scorrimento va rimesso a posto esattamente quando
 * finisce l'uscita, e il trascinamento deve poter *diventare* la chiusura senza
 * che il foglio torni su per un fotogramma. Separati, divergono.
 *
 * 🔴 **L'entrata era una classe che non esisteva.** La prima stesura usava
 * `animate-in slide-in-from-bottom` di tw-animate-css, che **non è installato**:
 * genera zero CSS (verificato sul bundle, `grep -c animate-in dist/assets/*.css`
 * → 0). Era un'animazione che nessuno ha mai visto — la stessa trappola già
 * annotata in `src/index.css`. Ora è il keyframe `.sheet-in`, scritto lì.
 *
 * ⚠️ **`.sheet-in` non ha `fill`, e va tolta appena il dito tocca il foglio.**
 * Un'animazione con `fill: both` **vince sullo stile inline**: il foglio
 * resterebbe fermo sotto il dito mentre lo si trascina. È esattamente il
 * difetto documentato in CLAUDE.md §9-octies punto 1 sullo swipe della Home.
 * Senza `fill`, a fine animazione l'elemento torna da sé allo stile di base —
 * che è già `translateY(0)` — e non serve nessuno stato per l'entrata.
 */

/** Quanto va trascinato prima che il rilascio chiuda invece di tornare su. */
export const SOGLIA_CHIUSURA = 100

const menoMovimento = () => {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    // Un matchMedia che lancia non è una ragione per non aprire il foglio.
    return false
  }
}

/**
 * ⚠️ Blocca lo scorrimento della pagina con `position: fixed` sul body, non con
 * `overflow: hidden`.
 *
 * Su iOS `overflow: hidden` sul body non ferma il WKWebView: il contenuto sotto
 * continua a scorrere dietro il foglio, ed è il difetto che questo hook esiste
 * per chiudere. `position: fixed` lo ferma davvero, ma azzera lo scorrimento —
 * quindi la posizione va memorizzata e rimessa alla chiusura, o chiudendo il
 * menu si torna in cima alla scheda.
 */
export function useScorrimentoBloccato() {
  useEffect(() => {
    const body = document.body
    // Un foglio aperto SOPRA un altro (25/11/2026: il foglio veloce sopra la lista
    // «In allenamento oggi»): il blocco c'è già, e rifarlo scriverebbe `top: -0px`
    // (window.scrollY sotto un body fisso vale 0), portando la Home in cima.
    // Lo lascia a chi l'ha messo, che lo toglierà alla sua chiusura.
    if (body.style.position === 'fixed') return
    const y = window.scrollY || 0
    const prima = {
      position: body.style.position, top: body.style.top,
      left: body.style.left, right: body.style.right,
      width: body.style.width, overflow: body.style.overflow,
    }
    body.style.position = 'fixed'
    body.style.top = `-${y}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    return () => {
      // La posizione si rilegge da `top` e non dalla `y` dell'apertura: chi
      // rimette la pagina dov'era MENTRE il foglio è aperto (la Home che torna
      // con la lista riaperta, useRiepilogoCoach) la scrive lì.
      const finale = -parseFloat(body.style.top || '0') || y
      Object.assign(body.style, prima)
      window.scrollTo(0, finale)
    }
  }, [])
}

// `bloccato` (06/12/2026): mentre è vero nessun gesto chiude (X, velo, Esc,
// trascinamento): serve a un foglio che sta salvando. `onInizioChiusura` è
// chiamata al PRIMO tocco che chiude, prima dell'uscita: `onChiudi` arriva solo
// a uscita finita, e chi ha un lavoro in volo deve saperlo subito.
//
// Il gesto, dalla review UX del 20/12/2026:
// - **il foglio segue il dito senza passare da React**: a ogni movimento si
//   scrive lo `style.transform` dell'elemento, niente stato per fotogramma (prima
//   `setOffset` ridisegnava tutto il foglio a ogni movimento del dito);
// - **chiude per distanza O per strappo**: oltre un quarto dell'altezza del
//   foglio (al massimo `soglia`, 100 px), o lasciato andare verso il basso a più
//   di 0,4 px/ms, misurati sugli ultimi 100 ms;
// - **esce più in fretta di come entra**: 200 ms contro i 300 dell'entrata; dopo
//   uno strappo, il tempo che serve a finire la corsa alla velocità del dito.
/** Velocità del rilascio, in px/ms, oltre cui il foglio chiude anche se si è mosso poco. */
export const VELOCITA_CHIUSURA = 0.4
const CURVA_RITORNO = 'cubic-bezier(.16,1,.3,1)'
const CURVA_USCITA = 'cubic-bezier(.4,0,1,1)'
const CURVA_STRAPPO = 'cubic-bezier(.25,.8,.35,1)'

export function useBottomSheet(onChiudi, { soglia = SOGLIA_CHIUSURA, durata = 300, bloccato = false, onInizioChiusura } = {}) {
  // L'uscita è una transizione inline, quindi la sua durata la decide il JS:
  // una media query non può spegnere una `transition` scritta nello style.
  const ridotto = menoMovimento()
  const ms = ridotto ? 0 : durata
  const msUscita = ridotto ? 0 : Math.round(durata * 2 / 3)

  // { ms, curva } dell'uscita in corso: dopo uno strappo è più breve.
  const [uscendo, setUscendo] = useState(null)
  const [trascinando, setTrascinando] = useState(false)
  // ⚠️ Una volta toccato, il foglio non torna mai «in entrata». Senza questo,
  // un trascinamento annullato riportava offset a 0 e la classe `sheet-in`
  // sull'elemento: il foglio **rifaceva l'animazione di apertura** invece di
  // risalire al suo posto. Trovato scrivendo il test, non guardando il codice.
  const [toccato, setToccato] = useState(false)

  const gesto = useRef(null)
  const foglio = useRef(null)
  const inChiusura = useRef(false)
  const orologio = useRef(null)
  const opzioni = useRef({ bloccato, onInizioChiusura })
  useEffect(() => { opzioni.current = { bloccato, onInizioChiusura } })

  useScorrimentoBloccato()
  const stileTastiera = useFoglioSullaTastiera()
  useEffect(() => () => clearTimeout(orologio.current), [])

  /** Avvia l'uscita, e avvisa il chiamante solo quando è finita. Torna `true` se l'uscita è partita. */
  const chiudi = useCallback((uscita) => {
    if (inChiusura.current || opzioni.current.bloccato) return false
    inChiusura.current = true
    opzioni.current.onInizioChiusura?.()
    // `uscita` viene solo dal trascinamento: chi chiama `chiudi` da un bottone
    // gli passa l'evento del click, che non è un'uscita.
    const u = uscita?.ms != null ? uscita : { ms: msUscita, curva: CURVA_USCITA }
    setUscendo(u)
    orologio.current = setTimeout(onChiudi, u.ms)
    return true
  }, [onChiudi, msUscita])

  // Il tasto Esc chiude, come su ogni altra superficie modale.
  useEffect(() => {
    const suTasto = (e) => { if (e.key === 'Escape') chiudi() }
    window.addEventListener('keydown', suTasto)
    return () => window.removeEventListener('keydown', suTasto)
  }, [chiudi])

  /** Sposta il foglio sotto il dito, direttamente sull'elemento. */
  const muoviA = (y) => {
    const g = gesto.current
    // Solo verso il basso: tirare in su non alza il foglio oltre il suo posto.
    const giu = Math.max(0, y)
    // Un colpetto quando il trascinamento attraversa la soglia, nei due versi:
    // il dito sa PRIMA di lasciare se il foglio si chiuderà o tornerà su. È lo
    // stesso gesto dello swipe di completamento in Home.
    if ((g.y > g.soglia) !== (giu > g.soglia)) battito()
    g.y = giu
    const el = foglio.current
    if (el) {
      el.style.transition = 'none'
      el.style.transform = `translateY(${giu}px)`
    }
  }

  const tornaSu = () => {
    const el = foglio.current
    if (!el) return
    el.style.transition = `transform ${ms}ms ${CURVA_RITORNO}`
    el.style.transform = 'translateY(0px)'
  }

  const maniglia = {
    onTouchStart: (e) => {
      if (inChiusura.current) return
      // Il foglio è l'antenato che porta `sheet-in` (la `classeFoglio` che ogni
      // foglio mette): lo si cerca al primo tocco, poi la classe se ne va.
      foglio.current = e.currentTarget.closest?.('.sheet-in') || foglio.current
      const altezza = foglio.current?.offsetHeight || 0
      const t = performance.now()
      gesto.current = {
        partenza: e.touches[0].clientY, y: 0,
        soglia: altezza > 0 ? Math.min(soglia, altezza * 0.25) : soglia,
        altezza, campioni: [{ y: 0, t }],
      }
      setToccato(true)
      setTrascinando(true)
    },
    onTouchMove: (e) => {
      const g = gesto.current
      if (!g) return
      muoviA(e.touches[0].clientY - g.partenza)
      const t = performance.now()
      g.campioni.push({ y: g.y, t })
      while (g.campioni.length > 2 && t - g.campioni[0].t > 100) g.campioni.shift()
    },
    onTouchEnd: () => {
      const g = gesto.current
      if (!g) return
      gesto.current = null
      setTrascinando(false)
      // La velocità sugli ultimi 100 ms; sotto i 10 ms di campione non si misura.
      const primo = g.campioni[0]
      const ultimo = g.campioni[g.campioni.length - 1]
      const dt = ultimo.t - primo.t
      const v = dt >= 10 ? (ultimo.y - primo.y) / dt : 0
      const strappo = v > VELOCITA_CHIUSURA && g.y > 8
      if (g.y > g.soglia || strappo) {
        // Il resto della corsa alla velocità del dito, fra 120 e 220 ms.
        const resta = Math.max(0, (g.altezza || 400) - g.y)
        const uscita = ridotto ? { ms: 0, curva: CURVA_STRAPPO }
          : { ms: Math.round(Math.min(220, Math.max(120, resta / Math.max(v, 1)))), curva: CURVA_STRAPPO }
        if (chiudi(uscita)) return
      }
      // Sotto soglia, o un foglio bloccato: torna su invece di restare a metà.
      tornaSu()
    },
    onTouchCancel: () => {
      if (!gesto.current) return
      gesto.current = null
      setTrascinando(false)
      tornaSu()
    },
    // Un tocco sulla maniglia chiude, senza doverla trascinare: è il gesto che
    // chi non conosce il trascinamento prova per primo.
    onClick: () => { if (!gesto.current) chiudi() },
  }

  // Finché nessuno l'ha toccato, è il keyframe a governare il foglio. Dal primo
  // contatto in poi comanda lo stile inline — e le due cose non possono
  // convivere (vedi la nota in testa al file). Durante il trascinamento il
  // `transform` lo scrive il gesto sull'elemento: qui resta fermo a 0, così un
  // render a metà gesto non lo tocca (React scrive solo le proprietà cambiate).
  const inEntrata = !toccato && !uscendo

  const stileFoglio = inEntrata ? stileTastiera : {
    ...stileTastiera,
    transform: uscendo ? 'translateY(100%)' : 'translateY(0px)',
    transition: uscendo ? `transform ${uscendo.ms}ms ${uscendo.curva}`
      : trascinando ? 'none' : `transform ${ms}ms ${CURVA_RITORNO}`,
  }
  const stileVelo = uscendo ? { opacity: 0, transition: `opacity ${uscendo.ms}ms ease-out` } : undefined

  return { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio: inEntrata ? 'sheet-in' : '', classeVelo: uscendo ? '' : 'velo-in', uscendo: !!uscendo, trascinando }
}
