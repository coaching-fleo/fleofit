// CorniceTutorial.jsx — velo, buco e fumetto del tutorial del coach (spec
// 2026-12-19-tutorial-coach §1). Solo la cornice: i capitoli (i passi, quando
// una cosa «è successa», il salvataggio dello stato) la montano e la guidano.
//
// IL BUCO. Il velo sono QUATTRO pannelli attorno al tasto, non un `clip-path`:
// un pannello prende i tocchi da sé, e nel buco non c'è niente del tutorial,
// quindi il dito arriva al tasto vero dell'app — anche dentro un foglio, perché
// la cornice sta a z-[200], sopra le modali (z-[150]).
//   · passo «fai»: i pannelli bloccano, il buco è l'unico punto toccabile. La
//     cornice NON chiama `onAvanti`: la guida va avanti quando la cosa è
//     successa, e lo vede il capitolo.
//   · passo «guarda»: un pannello solo, trasparente, su tutto lo schermo: la
//     pagina dietro non si tocca (nemmeno con `velo: false`), si toccano solo il
//     fumetto e «Salta», e la guida aspetta «Avanti». Prima la pagina sotto
//     restava cliccabile, e il committente (21/12/2026): «si dovrebbe poter
//     cliccare soltanto sui tasti indicati».
//   · tasto non trovato in un «fai»: niente velo (il coach deve poter cercare da solo).
//   · passo «fai» `libero` (il coach scrive da sé: nome e giorni della settimana,
//     una seduta nel builder): niente velo, nulla bloccato, solo l'anello sul
//     tasto. Il velo scuro coprirebbe proprio ciò che deve scrivere.
//
// TI SEI SPOSTATO (solo nei «fai» con un tasto da cercare, anche `libero`): il
// fumetto diventa «Torniamo al passo.» con «Riportami lì» e «Salta questo
// passo» — mai un blocco senza uscita. Quando:
//   · tasto trovato e poi sparito, su un'altra pagina: dopo 300 ms (non subito:
//     un passo `libero` che la guida stessa porta dalla settimana al builder,
//     caricato pigro, non deve far lampeggiare niente);
//   · tasto trovato e poi sparito, sulla stessa pagina: dopo 1,5 s (un foglio
//     che si chiude e si riapre, la pagina che si ridisegna);
//   · tasto mai trovato: dopo 4 s (la pagina lenta, il foglio che sale); dopo
//     «Riportami lì» (`dopoRitorno`) 1,5 s: la pagina è già quella giusta, e una
//     catena di ritorni (esercizio → tipo → blocco) costava 4 s per anello.
//     Se la pagina pigra arriva dopo, il tasto trovato spegne «perso» da solo.
// Il tasto che torna spegne tutto. ⚠️ Un tasto COPERTO (c'è, si vede, ma un foglio
// gli sta sopra: `coperto` di useTastoGuida) non è mai «perso», in nessun «fai»: il
// coach è dentro un foglio aperto dal percorso della guida (la «Nuova fase» della
// corsa, il blocco Hyrox, a tutto schermo sopra «Salva workout»), e la guida aspetta,
// senza anello. Contarlo come sparito faceva dire «Ti sei spostato» dopo 300 ms nel
// builder, e «Riportami lì» buttava la seduta a metà (20/12/2026). «Perso» viene solo
// da un tasto che non c'è più nel DOM o non si vede.
// Finché il tasto è coperto il fumetto se ne va (sfuma con `.modal-esce`, poi si
// smonta), in ogni passo, «fai» o «guarda»: senza anello finiva in basso, proprio
// sopra il bottone del foglio («Aggiungi …» della «Nuova fase»), e il committente
// l'aveva detto: «nel crea workout i blocchi evidenziati bloccano la visuale».
// «Salta» resta. Il foglio chiuso, il fumetto torna con posto e testo di sempre.
//
// UN TESTO PER TASTO. Un passo con più nomi in `guida` attraversa più schermate
// (il tasto del giorno, il foglio, il builder): con `testoPer` ogni nome ha il suo
// testo, e il fumetto dice quello del tasto trovato (anche coperto); senza, `testo`.
//
// Cosa fanno i due bottoni di «perso» lo decide il regista (Tutorial.jsx), che
// sa le pagine: la cornice gli dice solo, con `onTasto`, dove il tasto si è visto
// la prima volta (pagina con la ricerca, es. `/modelli?tipo=settimana`; il
// confronto qui sopra guarda solo la pagina, senza ricerca). `giro` cambia quando
// il regista rifà lo stesso passo: il fumetto e le attese ripartono da capo.
// Un «guarda» non si perde: senza il tasto resta il fumetto, con «Avanti».
//
// INDIETRO SU ANDROID. Il tasto indietro tocca il bottone con `data-indietro`
// (src/lib/indietroAndroid.js): «Salta» in alto, che apre la conferma, e nella
// conferma «Continua». Uno solo alla volta. La striscia invisibile in cima
// (`data-tutorial-alto`) c'è perché indietroAndroid guarda il punto in cima allo
// schermo: con un velo che non prende i tocchi vedrebbe la pagina, e la
// cambierebbe. ⚠️ Solo su Android: altrove non serve, e sul PC rubava i clic
// dei primi 8 px della pagina (la barra in alto).
//
// IL FUMETTO SOPRA. Quando sta sopra il tasto non deve mai finire sotto la
// pillola «Salta»: se è più alto dello spazio che c'è, si ferma sotto la
// pillola (si misurano tutti e due dopo il disegno, prima che si veda).

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { HelpCircle } from 'lucide-react'
import Fumetto from './Fumetto'
import { useTastoGuida } from '../../useTastoGuida'
import { vibraScelta } from '../../lib/aptica'
import { menoMovimento } from '../../useNumeroCheSale'
import {
  BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_QUIETO, CARTA_MODALE,
  TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA,
} from '../../lib/stiliCard'

/** Dopo quanto il fumetto ammette di non trovare il tasto, se non si è mai visto. */
export const ATTESA_TASTO_MS = 4000
/** Dopo quanto un tasto visto e poi sparito, sulla stessa pagina, vuol dire «ti sei spostato». */
export const ATTESA_PERSO_MS = 1500
/** Lo stesso, ma su un'altra pagina: quasi subito, il tempo che la pagina nuova arrivi. */
export const ATTESA_ALTROVE_MS = 300
/**
 * Un passo che comincia su un'altra pagina: per quanto la pagina si vede pulita, senza
 * velo né fumetto, prima che arrivino. Arrivando sugli Atleti già scuri, con l'anello
 * su Marco e il fumetto, «è tutto un po' scuro, non si capisce» (committente, 21/12/2026).
 */
export const PAUSA_PAGINA_MS = 700
// Quanto il riquadro resta animato dopo un cambio di passo: il volo (0,4 s) più lo
// scorrimento con cui la pagina porta in vista il tasto.
const DURATA_VOLO_MS = 700
// Quanto aspetta la riga compatta, dopo l'ultimo scorrimento, per tornare.
export const RITORNO_RIGA_MS = 800
/** Quanto dura `.modal-esce` (src/index.css), più un margine: poi il fumetto si smonta. */
const USCITA_FUMETTO_MS = 240

const AGIO = 6        // l'aria fra il tasto e il bordo del buco
const MARGINE = 12    // fra il fumetto e il buco, e dai lati dello schermo
const LARGHEZZA = 300

const haNomi = (guida) => (Array.isArray(guida) ? guida.length > 0 : guida != null)

/** Il buco: il rettangolo del tasto con un po' d'aria. */
const bucoDi = (r) => ({ top: r.top - AGIO, left: r.left - AGIO, width: r.width + 2 * AGIO, height: r.height + 2 * AGIO })

/** I quattro pannelli attorno al buco (o uno solo, intero, senza buco). */
function pannelli(buco) {
  if (!buco) return [{ top: 0, left: 0, right: 0, bottom: 0 }]
  const sopra = Math.max(0, buco.top)
  const sotto = buco.top + buco.height
  const sinistra = Math.max(0, buco.left)
  return [
    { top: 0, left: 0, right: 0, height: sopra },
    { top: sotto, left: 0, right: 0, bottom: 0 },
    { top: sopra, left: 0, width: sinistra, height: Math.max(0, sotto - sopra) },
    { top: sopra, left: buco.left + buco.width, right: 0, height: Math.max(0, sotto - sopra) },
  ]
}

// Il velo: quanto è scuro, e quanto sono tondi gli angoli del foro. Un foro più alto
// del 42% dello schermo è un foglio intero (il builder): niente scuro, solo il
// contorno, e il fumetto in striscia.
const OPACITA_VELO = '.78'
const RAGGIO_FORO = 18
const raggioDi = (buco) => (buco ? Math.min(RAGGIO_FORO, buco.height / 2, buco.width / 2) : 0)
// Esportate solo per i test.
// eslint-disable-next-line react-refresh/only-export-components
export const eGrande = (buco, altezzaSchermo = window.innerHeight) => !!buco && buco.height > altezzaSchermo * 0.42

/**
 * I lati della striscia agganciata in basso a un foglio: dentro il foglio. Sul telefono
 * il foglio è largo quanto lo schermo e la striscia pure; sul PC il foglio sta a destra
 * (`CorniceFoglio` laterale) e la striscia larga quanto la finestra copriva la pagina
 * intera e il piede del foglio (il committente, prova sul PC del 21/12/2026).
 */
// eslint-disable-next-line react-refresh/only-export-components
export const latiStriscia = (buco, larghezzaSchermo = window.innerWidth) => ({
  left: Math.max(0, buco?.left ?? 0) + MARGINE,
  right: Math.max(0, larghezzaSchermo - (buco?.right ?? larghezzaSchermo)) + MARGINE,
})

/**
 * Dove sta il fumetto, e dove punta. `striscia`: largo quanto lo schermo, dal lato
 * opposto al tasto (un foglio intero). Altrimenti sopra o sotto il buco, dove c'è
 * più spazio, con la punta (`freccia`, `x` dal bordo sinistro del fumetto) verso
 * il centro del tasto. `misure`: l'altezza del fumetto, il fondo della pillola
 * «Salta» e l'altezza della barra in basso, lette dopo il disegno (0 = non ancora note).
 */
// `sotto`: il passo chiede il fumetto sotto il tasto, se ci sta. Serve quando sopra c'è
// proprio quello di cui il fumetto parla («Scegli l'inizio e la durata», 21/12/2026: copriva
// date e settimane che diceva già impostate).
// eslint-disable-next-line react-refresh/only-export-components
export function posizioneFumetto(buco, senzaTasto, misure = { fumetto: 0, salta: 0 }, striscia = false, sotto = false) {
  const W = window.innerWidth
  const H = window.innerHeight
  const inBasso = `calc(var(--altezza-navbar, 0px) + ${MARGINE}px)`
  if (striscia && buco) {
    const larghezza = Math.min(520, W - 2 * MARGINE)
    const base = { width: larghezza, left: Math.max(MARGINE, (W - larghezza) / 2) }
    const inAlto = (misure.salta || 60) + 8
    const sopra = { stile: { ...base, top: inAlto }, freccia: null }
    const sotto = { stile: { ...base, bottom: inBasso }, freccia: null }
    // Di regola dal lato opposto al centro del foglio. Ma un foglio che arriva in alto
    // (o in basso) lascia poco posto: se il fumetto non ci sta, si prova l'altro lato,
    // e se non ci sta da nessuna parte va in basso: lì un foglio ha la lista, che scorre;
    // in alto titolo e ricerca, che stanno fermi («Scegli esercizio», 21/12/2026).
    const bucoInBasso = buco.top + buco.height / 2 > H / 2
    if (!misure.fumetto) return bucoInBasso ? sopra : sotto
    const postoSopra = buco.top - inAlto
    const postoSotto = H - (buco.top + buco.height) - (misure.navbar || 0) - MARGINE
    const ciSta = (posto) => posto >= misure.fumetto
    if (bucoInBasso ? ciSta(postoSopra) : ciSta(postoSotto)) return bucoInBasso ? sopra : sotto
    if (bucoInBasso ? ciSta(postoSotto) : ciSta(postoSopra)) return bucoInBasso ? sotto : sopra
    return sotto
  }
  const larghezza = Math.min(LARGHEZZA, W - 2 * MARGINE)
  const centrato = { width: larghezza, left: Math.max(MARGINE, (W - larghezza) / 2) }
  // Tasto cercato e non trovato: in basso, sopra la barra, per lasciare libera la pagina.
  if (senzaTasto) return { stile: { ...centrato, bottom: inBasso }, freccia: null }
  // Nessun tasto da indicare: al centro dello schermo.
  if (!buco) return { stile: { ...centrato, top: '50%', translate: '0 -50%' }, freccia: null }
  // Tasto ancora fuori schermo (la pagina sta scorrendo verso di lui): in basso,
  // intero. Appoggiato al buco finiva tagliato dal bordo (19/12/2026).
  if (buco.top >= H || buco.top + buco.height <= 0) return { stile: { ...centrato, bottom: inBasso }, freccia: null }
  const left = Math.min(Math.max(MARGINE, buco.left + buco.width / 2 - larghezza / 2), Math.max(MARGINE, W - larghezza - MARGINE))
  const x = Math.min(Math.max(22, buco.left + buco.width / 2 - left), larghezza - 22)
  const spazioSopra = buco.top
  const spazioSotto = H - (buco.top + buco.height)
  const aria = MARGINE + 4
  const ciStaSotto = sotto && spazioSotto >= (misure.fumetto || 0) + aria + MARGINE
  if (spazioSotto >= spazioSopra || ciStaSotto) return { stile: { width: larghezza, left, top: buco.top + buco.height + aria }, freccia: { lato: 'su', x } }
  if (!misure.fumetto) return { stile: { width: larghezza, left, bottom: H - buco.top + aria }, freccia: { lato: 'giu', x } }
  // Sopra il tasto, ma mai sotto la pillola «Salta»: se non c'è posto, la punta non c'è.
  const top = Math.max(misure.salta + MARGINE, buco.top - aria - misure.fumetto)
  return { stile: { width: larghezza, left, top }, freccia: top + misure.fumetto <= buco.top ? { lato: 'giu', x } : null }
}

/**
 * Dove va la pillola «Salta»: in alto a destra, se lì non copre né il tasto illuminato né
 * un altro tasto della pagina; se no a sinistra; se tutti e due gli angoli sono occupati,
 * dentro il fumetto (`'fumetto'`). Prima guardava solo il tasto illuminato, e sul telefono
 * finiva sopra tasti da toccare subito dopo (il committente, 21/12/2026).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function postoSalta(buco, larghezza = 72) {
  const alto = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--margine-alto')) || 20
  const top = alto + 8
  const bottom = top + 36
  const W = window.innerWidth
  const destra = { top, bottom, left: W - 16 - larghezza, right: W - 16 }
  const sinistra = { top, bottom, left: 16, right: 16 + larghezza }
  const ostacoli = [...document.querySelectorAll('button, a[href], [role="button"], input, textarea')]
    .filter((el) => !el.closest('[data-tutorial]'))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
  if (buco) ostacoli.push({ top: buco.top - 6, bottom: buco.top + buco.height + 6, left: buco.left - 6, right: buco.left + buco.width + 6 })
  const libero = (p) => !ostacoli.some((r) => r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top)
  if (libero(destra)) return 'destra'
  if (libero(sinistra)) return 'sinistra'
  return 'fumetto'
}

/** C'è, fra `el` e la pagina, un contenitore che scorre da sé (non la pagina intera)? */
function scorreDaSe(el) {
  const pagina = document.scrollingElement || document.documentElement
  for (let n = el; n && n.nodeType === 1 && n !== pagina && n !== document.body; n = n.parentElement) {
    const st = getComputedStyle(n)
    if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight) return true
    if (/(auto|scroll)/.test(st.overflowX) && n.scrollWidth > n.clientWidth) return true
  }
  return false
}

/** L'altezza della barra in basso (`--altezza-navbar`, un calc: la si misura). */
function altezzaNavbar(radice) {
  if (!radice) return 0
  const sonda = document.createElement('div')
  sonda.style.cssText = 'position:fixed;visibility:hidden;height:var(--altezza-navbar, 0px)'
  radice.appendChild(sonda)
  const h = sonda.offsetHeight || 0
  sonda.remove()
  return h
}

/** Altezza del fumetto, fondo della pillola «Salta» e barra in basso, riletti a ogni disegno. */
function useMisure(rifSalta, rifRadice) {
  const [misure, setMisure] = useState({ fumetto: 0, salta: 0, navbar: 0, piede: 0 })
  // Senza dipendenze apposta: le misure cambiano con il testo, il passo e la
  // finestra. Si riscrive solo se sono DIVERSE (niente giri a vuoto), prima
  // che il fumetto si veda.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const fumetto = rifRadice.current?.querySelector('[data-fumetto]')?.offsetHeight || 0
    // «Salta» dentro la striscia (la pillola in cima non c'è) non dice dov'è il bordo
    // alto: si tiene l'ultima misura di quando stava in cima.
    const pillola = rifSalta.current
    const misurata = pillola ? pillola.getBoundingClientRect().bottom || 0 : null
    const navbar = altezzaNavbar(rifRadice.current)
    // Il piede di un foglio a tutto schermo (il tasto «Aggiungi esercizio»): quanto sta su dal fondo.
    const elPiede = [...document.querySelectorAll('[data-piede-foglio]')].pop()
    const piede = elPiede ? Math.max(0, Math.round(window.innerHeight - elPiede.getBoundingClientRect().top)) : 0
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMisure((prima) => {
      const salta = misurata ?? prima.salta
      return prima.fumetto === fumetto && prima.salta === salta && prima.navbar === navbar && prima.piede === piede
        ? prima : { fumetto, salta, navbar, piede }
    })
  })
  return misure
}

/** Rilegge la finestra quando cambia misura: il fumetto si ricalcola. */
function useMisuraFinestra() {
  const [, setGiro] = useState(0)
  useEffect(() => {
    const ridisegna = () => setGiro((g) => g + 1)
    window.addEventListener('resize', ridisegna)
    return () => window.removeEventListener('resize', ridisegna)
  }, [])
}

/**
 * Ridisegna quando il piede di un foglio (`data-piede-foglio`) compare, sparisce o si
 * sposta. Compare DOPO che la striscia è già disegnata (scelto il movimento esce
 * «Aggiungi esercizio»): sul PC nient'altro ridisegnava la guida, `useMisure` teneva
 * il piede a zero e la striscia copriva proprio il tasto da toccare (21/12/2026).
 */
function usePiedeFoglio() {
  const [, setPiede] = useState(null)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined
    let fotogramma = 0
    const leggi = () => {
      fotogramma = 0
      const el = [...document.querySelectorAll('[data-piede-foglio]')].pop()
      const top = el ? Math.round(el.getBoundingClientRect().top) : null
      setPiede((prima) => (prima === top ? prima : top))
    }
    const osserva = new MutationObserver(() => {
      if (!fotogramma) fotogramma = requestAnimationFrame(leggi)
    })
    osserva.observe(document.body, { childList: true, subtree: true })
    return () => { osserva.disconnect(); if (fotogramma) cancelAnimationFrame(fotogramma) }
  }, [])
}

function ConfermaSalta({ onSalta, onContinua }) {
  const idTitolo = useId()
  return (
    <div className="fixed inset-0 z-[210] bg-black/85 flex items-center justify-center p-4 velo-in">
      <div role="dialog" aria-modal="true" aria-labelledby={idTitolo} className={CARTA_MODALE}>
        <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><HelpCircle size={26} aria-hidden="true" /></div>
        <h2 id={idTitolo} className={TITOLO_MODALE}>Vuoi saltare la guida?</h2>
        <p className={TESTO_MODALE}>La ritrovi in Impostazioni.</p>
        <div className="flex gap-3 mt-2">
          <button type="button" onClick={onSalta} className={BOTTONE_QUIETO}>Salta</button>
          <button type="button" data-indietro onClick={onContinua} className={BOTTONE_BRAND}>Continua</button>
        </div>
      </div>
    </div>
  )
}

/**
 * @param {{ passi: import('../../lib/tutorial').Passo[], indice: number, giro?: number,
 *   onAvanti: () => void, onSalta: () => void,
 *   onRiporta?: () => void, onSaltaPasso?: () => void, onTasto?: (pagina: string) => void,
 *   onBottone?: (azione: string) => void, dopoRitorno?: boolean,
 *   contatore?: { n: number, di: number } }} props
 */
export default function CorniceTutorial({
  passi, indice, giro = 0, onAvanti, onSalta, onRiporta, onSaltaPasso, onTasto, onBottone, contatore,
  dopoRitorno = false,
}) {
  const passo = passi?.[indice] ?? null
  // `precedente`: il tasto del passo prima, finché quello nuovo non è stato cercato
  // (un disegno). Il foro ci resta: senza, quel disegno smontava velo e contorno, e il
  // foro non scorreva mai da un tasto all'altro, spariva e si rifaceva (21/12/2026).
  const { rett, coperto, guida: guidaTrovata, precedente } = useTastoGuida(passo?.guida ?? null)
  const { pathname, search } = useLocation()
  const [conferma, setConferma] = useState(false)
  // Il passo (chiave) in cui è scaduta l'attesa del tasto.
  const [persoPer, setPersoPer] = useState(null)
  // Dove il tasto del passo (chiave) si è visto la prima volta.
  const [visto, setVisto] = useState(null)
  const avvisato = useRef(null)
  const rifSalta = useRef(null)
  const rifRadice = useRef(null)
  const misure = useMisure(rifSalta, rifRadice)
  useMisuraFinestra()
  usePiedeFoglio()

  // Con la guida aperta le fasce in alto (`data-via-col-tutorial`, la fascia
  // «Apri l'app» del sito) si tolgono: coprivano il tasto da toccare e, nel buco,
  // prendevano il tocco al suo posto (19/12/2026). Regola in index.css.
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('tutorial-aperto')
    return () => html.classList.remove('tutorial-aperto')
  }, [])

  const chiavePasso = passo ? `${indice}:${passo.id}:${giro}` : null

  // La pagina dove ogni passo comincia. Un passo nuovo su una pagina diversa da
  // quella dove era cominciato il passo prima aspetta PAUSA_PAGINA_MS: si calcola
  // nel disegno stesso (non in un effetto), se no il velo si vedrebbe per un fotogramma.
  // Un passo con `pausa` (ms) aspetta sempre, anche sulla stessa pagina: lascia guardare
  // quello che è appena successo («Salva workout» → la scheda), poi il velo sfuma piano.
  // Se intanto la pagina cambia, la pausa riparte da lì (il salvataggio apre la scheda dopo).
  // Anche dopo ogni «fai» (21/12/2026, il committente: «voglio sempre vedere un attimino
  // un'anteprima e poi diventa più scuro»): il tocco del coach ha cambiato lo schermo (un
  // foglio, la stessa pagina con altro dentro), e lo deve vedere prima del velo.
  const pausaPasso = passo?.pausa > 0 ? passo.pausa : 0
  const dopoUnFai = indice > 0 && passi?.[indice - 1]?.tipo === 'fai'
  const [entrata, setEntrata] = useState({ chiave: null, pagina: null, pausa: false, sfuma: false })
  const pausaQui = pausaPasso > 0 || dopoUnFai || (entrata.pagina != null && entrata.pagina !== pathname)
  if (chiavePasso !== entrata.chiave) setEntrata({ chiave: chiavePasso, pagina: pathname, pausa: pausaQui, sfuma: pausaQui })
  const inPausa = chiavePasso === entrata.chiave ? entrata.pausa : pausaQui
  const durataPausa = pausaPasso || PAUSA_PAGINA_MS
  const riparteSu = pausaPasso ? pathname : null
  useEffect(() => {
    if (!entrata.pausa) return undefined
    const chiave = entrata.chiave
    const t = setTimeout(() => setEntrata((e) => (e.chiave === chiave ? { ...e, pausa: false } : e)), durataPausa)
    return () => clearTimeout(t)
  }, [entrata.chiave, entrata.pausa, durataPausa, riparteSu])
  const cercaTasto = !!passo && haNomi(passo.guida)
  const fai = passo?.tipo === 'fai'
  const libero = fai && passo?.libero === true
  // `velo: false`: niente velo, fumetto in basso (la fine del capitolo 1 sta
  // sulla Home di Marco, che il coach deve poter guardare).
  const senzaVelo = passo?.velo === false
  const trovato = !!rett

  // Il tasto c'è: l'attesa scaduta non vale più, e la prima volta si ricorda
  // la pagina (per il confronto, senza ricerca) e la si dice al regista (con la
  // ricerca: «Riportami lì» ci torna).
  useEffect(() => {
    if (!trovato || !chiavePasso) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPersoPer(null)
    if (avvisato.current === chiavePasso) return
    avvisato.current = chiavePasso
    setVisto({ chiave: chiavePasso, pagina: pathname })
    onTasto?.(pathname + search)
  }, [trovato, chiavePasso, pathname, search, onTasto])

  // Ti sei spostato (solo nei «fai»: nei «guarda» c'è già «Avanti»). L'attesa:
  // 300 ms su un'altra pagina, 1,5 s sulla stessa, 4 s se il tasto non si è mai visto.
  const pagina = visto?.chiave === chiavePasso ? visto.pagina : null
  // Coperto non vuol dire sparito: la guida aspetta che il foglio si chiuda.
  const manca = fai && cercaTasto && !trovato && !coperto
  const altrove = manca && pagina != null && pathname !== pagina
  useEffect(() => {
    if (!manca) return undefined
    const attesa = altrove ? ATTESA_ALTROVE_MS : pagina != null || dopoRitorno ? ATTESA_PERSO_MS : ATTESA_TASTO_MS
    const t = setTimeout(() => setPersoPer(chiavePasso), attesa)
    return () => clearTimeout(t)
  }, [manca, altrove, pagina, dopoRitorno, chiavePasso])

  // Tasto coperto da un foglio: il fumetto sfuma e poi si smonta (non copre il foglio).
  const [fumettoVia, setFumettoVia] = useState(false)
  useEffect(() => {
    if (!coperto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFumettoVia(false)
      return undefined
    }
    const t = setTimeout(() => setFumettoVia(true), menoMovimento() ? 0 : USCITA_FUMETTO_MS)
    return () => clearTimeout(t)
  }, [coperto, chiavePasso])

  // Il tocco nel buco di un «fai»: lo si sente, il tasto vero fa il resto.
  useEffect(() => {
    if (!fai || !rett) return undefined
    const b = bucoDi(rett)
    const tocco = (e) => {
      const { clientX: x, clientY: y } = e
      if (x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height) vibraScelta()
    }
    document.addEventListener('pointerdown', tocco, true)
    return () => document.removeEventListener('pointerdown', tocco, true)
  }, [fai, rett])

  // Con un tasto in luce la pagina sta ferma (il committente, 21/12/2026: scorrendo un
  // poco il riquadro «ballava», scorrendo tanto la guida si perdeva). Scorre lo stesso:
  // dentro un foglio intero illuminato (la lista dei movimenti), nei passi «libero»
  // (il coach scrive e si muove da sé), senza velo, e quando il tasto non c'è (lo si cerca).
  const ferma = !!passo && !inPausa && !!rett && !libero && !senzaVelo
  useEffect(() => {
    if (!ferma) return undefined
    const b = bucoDi(rett)
    const foglio = eGrande(b)
    const dentro = (x, y) => x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height
    const punto = (e) => (e.touches?.[0] ? [e.touches[0].clientX, e.touches[0].clientY] : [e.clientX, e.clientY])
    const scorrimento = (e) => {
      // Il fumetto non scorre mai. Dentro il riquadro scorre un foglio intero, o una
      // lista con uno scorrimento suo (un foglio su un telefono basso): la pagina no.
      if (!e.target?.closest?.('[data-tutorial]') && dentro(...punto(e)) && (foglio || scorreDaSe(e.target))) return
      if (e.cancelable) e.preventDefault()
    }
    const TASTI = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']
    const tasti = (e) => {
      if (!TASTI.includes(e.key)) return
      const t = e.target
      if (t?.closest?.('input, textarea, select, [contenteditable="true"], button, [role="slider"]')) return
      if (foglio) return
      e.preventDefault()
    }
    const opz = { passive: false, capture: true }
    document.addEventListener('wheel', scorrimento, opz)
    document.addEventListener('touchmove', scorrimento, opz)
    document.addEventListener('keydown', tasti, true)
    return () => {
      document.removeEventListener('wheel', scorrimento, opz)
      document.removeEventListener('touchmove', scorrimento, opz)
      document.removeEventListener('keydown', tasti, true)
    }
  }, [ferma, rett])

  // Il riquadro scorre animato solo quando cambia passo o tasto (per «volare» da uno
  // all'altro); dopo sta attaccato al tasto, senza rincorrerlo con 0,4 s di ritardo.
  const chiaveMoto = `${chiavePasso}|${guidaTrovata ?? ''}`
  const [moto, setMoto] = useState({ chiave: null, anima: true })
  if (chiaveMoto !== moto.chiave) setMoto({ chiave: chiaveMoto, anima: true })
  const anima = chiaveMoto === moto.chiave ? moto.anima : true
  // E mentre la pagina scorre (la guida porta in vista il tasto, o il coach scorre un
  // foglio) niente volo: il riquadro segue il tasto fotogramma per fotogramma. Con il
  // volo arrivava sempre in ritardo (il committente, 21/12/2026).
  const [scorrePagina, setScorrePagina] = useState(false)
  useEffect(() => {
    if (!passo) return undefined
    let t = null
    const scorre = () => {
      setScorrePagina(true)
      clearTimeout(t)
      t = setTimeout(() => setScorrePagina(false), 150)
    }
    document.addEventListener('scroll', scorre, true)
    return () => { document.removeEventListener('scroll', scorre, true); clearTimeout(t) }
  }, [passo])
  useEffect(() => {
    if (!moto.anima) return undefined
    const chiave = moto.chiave
    const t = setTimeout(() => setMoto((m) => (m.chiave === chiave ? { ...m, anima: false } : m)), DURATA_VOLO_MS)
    return () => clearTimeout(t)
  }, [moto.chiave, moto.anima])

  // La riga compatta (un «fai» su un foglio intero) si toglie di mezzo mentre il coach
  // scorre, e torna piena quando si ferma (il committente, 21/12/2026: «si noti quello
  // che c'è sotto»; non trasparente: sopra una lista non si leggerebbe).
  const rettFoglio = rett && eGrande(bucoDi(rett)) && rett.top < 80
  const compatto = !!passo && fai && !inPausa && !libero && !!rettFoglio && !(manca && persoPer === chiavePasso)
  const [via, setVia] = useState(false)
  useEffect(() => {
    if (!compatto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVia(false)
      return undefined
    }
    let t = null
    const scorre = (e) => {
      if (e.target?.closest?.('[data-tutorial]')) return
      setVia(true)
      clearTimeout(t)
      t = setTimeout(() => setVia(false), RITORNO_RIGA_MS)
    }
    document.addEventListener('scroll', scorre, true)
    return () => { document.removeEventListener('scroll', scorre, true); clearTimeout(t) }
  }, [compatto])
  // E in fondo al foglio c'è posto per la riga: l'ultima voce si porta sopra.
  const spazio = compatto ? Math.round((misure.fumetto || 56) + 2 * MARGINE) : null
  useEffect(() => {
    if (spazio == null) return undefined
    const radice = document.documentElement.style
    radice.setProperty('--spazio-tutorial', `calc(${spazio}px + env(safe-area-inset-bottom, 0px))`)
    return () => radice.removeProperty('--spazio-tutorial')
  }, [spazio])

  if (!passo) return null

  const buco = rett ? bucoDi(rett) : precedente ? bucoDi(precedente) : null
  const senzaTasto = cercaTasto && !buco
  const perso = manca && persoPer === chiavePasso
  const blocca = fai && !!rett && !libero

  const grande = eGrande(buco)
  const scuro = !senzaTasto && !libero && !senzaVelo
  const raggio = raggioDi(buco)
  // Il foro si sposta con `transform` (lo fa la scheda video, senza ridisegnare
  // l'ombra da 200vmax a ogni fotogramma); cambiano misura solo larghezza e altezza.
  // Prima animava top/left/width/height: rischio di scatti sui telefoni economici.
  const scorre = menoMovimento() || !anima || scorrePagina ? 'none' : 'transform .4s cubic-bezier(.2,.8,.2,1), width .4s cubic-bezier(.2,.8,.2,1), height .4s cubic-bezier(.2,.8,.2,1), border-radius .4s, box-shadow .4s'
  const forma = buco && { top: 0, left: 0, width: buco.width, height: buco.height, transform: `translate3d(${buco.left}px, ${buco.top}px, 0)`, willChange: 'transform' }
  // Dopo una pausa (del passo, di pagina o dopo un «fai») il velo scende piano (700 ms
  // invece di 300): prima si vede lo schermo, poi si scurisce attorno al tasto.
  const sfuma = pausaPasso || (chiavePasso === entrata.chiave && entrata.sfuma) ? { animationDuration: '700ms' } : null
  const posto = posizioneFumetto(buco, senzaTasto || (senzaVelo && !buco), misure, grande, passo.fumetto === 'sotto')
  const testo = (guidaTrovata && passo.testoPer?.[guidaTrovata]) || passo.testo
  // Un foglio a tutto schermo ha tasti in tutti e due gli angoli in alto (la freccia
  // per tornare indietro, la X) e in mezzo (i «+» dei movimenti): «Salta» va dentro
  // la striscia in basso, dove non copre niente (21/12/2026).
  const saltaNellaStriscia = grande && !inPausa && !(coperto && fumettoVia) && posto.stile.bottom != null && buco.top < 80
  // Il fumetto con i suoi bottoni ha già un'uscita: «Salta» del benvenuto, «Più tardi» o
  // «Fatto» dell'ultimo passo. La pillola in alto era un doppione e, sulla vista atleta,
  // copriva il titolo della fascia (prova sul PC, 21/12/2026).
  const uscitaNelFumetto = !!passo?.bottoni?.length && (
    passo.bottoni.some((b) => b.azione === 'salta' || b.azione === 'piu_tardi') || indice === passi.length - 1)
  // Dove sta «Salta» (vedi `postoSalta`). Dentro il fumetto solo se il fumetto si vede:
  // in pausa, o con il fumetto andato via, la pillola torna in alto a destra.
  const fumettoVisibile = !inPausa && !(coperto && fumettoVia)
  const luogoSalta = saltaNellaStriscia || uscitaNelFumetto ? null : postoSalta(buco)
  const saltaNelFumetto = luogoSalta === 'fumetto' && fumettoVisibile

  return createPortal(
    <div data-tutorial="" ref={rifRadice}>
      {/* I pannelli prendono i tocchi fuori dal buco, ma sono trasparenti: lo scuro lo fa il foro. */}
      {!inPausa && scuro && blocca && pannelli(buco).map((st, i) => (
        <div key={i} data-velo="" aria-hidden="true" style={st} className="fixed z-[200]" />
      ))}
      {/* Un «guarda»: la pagina dietro non si tocca. Fumetto e «Salta» vengono dopo nel
          DOM, quindi stanno sopra a parità di z. La rotella scorre lo stesso la pagina. */}
      {!inPausa && !fai && (
        <div data-velo="" data-blocco="" aria-hidden="true" style={{ top: 0, left: 0, right: 0, bottom: 0 }} className="fixed z-[200]" />
      )}
      {!inPausa && scuro && !buco && (
        <div data-faro="" aria-hidden="true" className="fixed inset-0 z-[200] pointer-events-none velo-in" style={{ background: `rgba(0,0,0,${OPACITA_VELO})`, ...sfuma }} />
      )}
      {!inPausa && scuro && buco && (
        <div data-faro="" aria-hidden="true" className="fixed z-[200] pointer-events-none velo-in"
          style={{ ...forma, borderRadius: raggio, boxShadow: `0 0 0 200vmax rgba(0,0,0,${grande ? '0' : OPACITA_VELO})`, transition: scorre, ...sfuma }} />
      )}
      {/* Il contorno: luce gialla piena, con il bagliore che pulsa sul `span` dentro. */}
      {!inPausa && buco && (
        <div data-contorno="" aria-hidden="true" className="fixed z-[200] pointer-events-none"
          style={{ ...forma, borderRadius: raggio, transition: scorre,
            boxShadow: '0 0 0 2px #f1c517, 0 0 26px 4px rgba(241,197,23,.5), inset 0 0 16px rgba(241,197,23,.2)' }}>
          <span className="absolute inset-0 rounded-[inherit] buco-pulsa" />
        </div>
      )}
      {Capacitor.getPlatform() === 'android' && (
        <div data-tutorial-alto="" aria-hidden="true" className="fixed top-0 inset-x-0 h-2 z-[200]" />
      )}
      {!inPausa && !(coperto && fumettoVia) && <Fumetto
        key={chiavePasso}
        esce={coperto}
        passo={passo}
        contatore={contatore}
        perso={perso}
        testo={testo}
        freccia={posto.freccia}
        striscia={grande}
        stile={saltaNellaStriscia && fai
          // Agganciata in basso al foglio (che copre la barra): sul fondo, o subito sopra il suo piede.
          ? { ...latiStriscia(rett ?? buco), bottom: misure.piede ? misure.piede + 8 : `calc(env(safe-area-inset-bottom, 0px) + ${MARGINE}px)` }
          : posto.stile}
        onAvanti={onAvanti}
        onRiporta={onRiporta}
        onSaltaPasso={onSaltaPasso}
        onBottone={onBottone}
        salta={saltaNellaStriscia || saltaNelFumetto ? { onClick: () => setConferma(true), indietro: !conferma } : null}
        compatto={saltaNellaStriscia && fai}
        via={compatto && via}
      />}
      {!saltaNellaStriscia && !uscitaNelFumetto && !saltaNelFumetto && <button
        type="button"
        ref={rifSalta}
        data-tutorial-salta=""
        data-indietro={conferma ? undefined : ''}
        onClick={() => setConferma(true)}
        style={luogoSalta === 'sinistra'
          ? { top: 'calc(var(--margine-alto, 20px) + 8px)', left: 16 }
          : { top: 'calc(var(--margine-alto, 20px) + 8px)', right: 16 }}
        className="fixed z-[200] min-h-9 px-3.5 rounded-full bg-[#18181b]/85 backdrop-blur-xl border border-white/10 text-[13px] font-bold text-gray-300 hover:text-white active:scale-[.98] transition"
      >
        Salta
      </button>}
      {conferma && (
        <ConfermaSalta onSalta={() => { setConferma(false); onSalta() }} onContinua={() => setConferma(false)} />
      )}
    </div>,
    document.body,
  )
}
