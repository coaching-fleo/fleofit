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
//   · passo «guarda»: i pannelli sono solo colore (`pointer-events-none`), il
//     resto si tocca, e la guida aspetta «Avanti».
//   · tasto non trovato: niente velo (il coach deve poter cercare da solo).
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
//   · tasto mai trovato: dopo 4 s (la pagina lenta, il foglio che sale).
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
 * Dove sta il fumetto, e dove punta. `striscia`: largo quanto lo schermo, dal lato
 * opposto al tasto (un foglio intero). Altrimenti sopra o sotto il buco, dove c'è
 * più spazio, con la punta (`freccia`, `x` dal bordo sinistro del fumetto) verso
 * il centro del tasto. `misure`: l'altezza del fumetto e il fondo della pillola
 * «Salta», lette dopo il disegno (0 = non ancora note).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function posizioneFumetto(buco, senzaTasto, misure = { fumetto: 0, salta: 0 }, striscia = false) {
  const W = window.innerWidth
  const H = window.innerHeight
  const inBasso = `calc(var(--altezza-navbar, 0px) + ${MARGINE}px)`
  if (striscia && buco) {
    const larghezza = Math.min(520, W - 2 * MARGINE)
    const base = { width: larghezza, left: Math.max(MARGINE, (W - larghezza) / 2) }
    const bucoInBasso = buco.top + buco.height / 2 > H / 2
    if (bucoInBasso) return { stile: { ...base, top: (misure.salta || 60) + 8 }, freccia: null }
    return { stile: { ...base, bottom: inBasso }, freccia: null }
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
  if (spazioSotto >= spazioSopra) return { stile: { width: larghezza, left, top: buco.top + buco.height + aria }, freccia: { lato: 'su', x } }
  if (!misure.fumetto) return { stile: { width: larghezza, left, bottom: H - buco.top + aria }, freccia: { lato: 'giu', x } }
  // Sopra il tasto, ma mai sotto la pillola «Salta»: se non c'è posto, la punta non c'è.
  const top = Math.max(misure.salta + MARGINE, buco.top - aria - misure.fumetto)
  return { stile: { width: larghezza, left, top }, freccia: top + misure.fumetto <= buco.top ? { lato: 'giu', x } : null }
}

/**
 * Il buco cade dove sta «Salta» (in alto a destra)? Allora la pillola va a
 * sinistra: copriva «Nuovo» delle Settimane, il tasto da toccare (19/12/2026).
 * 100 = la pillola più un po' d'aria; 48 = la sua altezza più 8 di margine.
 */
function bucoSottoSalta(buco) {
  if (!buco) return false
  const alto = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--margine-alto')) || 20
  return buco.top < alto + 48 && buco.left + buco.width > window.innerWidth - 16 - 100
}

/** Altezza del fumetto e fondo della pillola «Salta», riletti a ogni disegno. */
function useMisure(rifSalta, rifRadice) {
  const [misure, setMisure] = useState({ fumetto: 0, salta: 0 })
  // Senza dipendenze apposta: le misure cambiano con il testo, il passo e la
  // finestra. Si riscrive solo se sono DIVERSE (niente giri a vuoto), prima
  // che il fumetto si veda.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const fumetto = rifRadice.current?.querySelector('[data-fumetto]')?.offsetHeight || 0
    const salta = rifSalta.current?.getBoundingClientRect().bottom || 0
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMisure((prima) => (prima.fumetto === fumetto && prima.salta === salta ? prima : { fumetto, salta }))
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
 *   onBottone?: (azione: string) => void,
 *   contatore?: { n: number, di: number } }} props
 */
export default function CorniceTutorial({
  passi, indice, giro = 0, onAvanti, onSalta, onRiporta, onSaltaPasso, onTasto, onBottone, contatore,
}) {
  const passo = passi?.[indice] ?? null
  const { rett, coperto, guida: guidaTrovata } = useTastoGuida(passo?.guida ?? null)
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

  // Con la guida aperta le fasce in alto (`data-via-col-tutorial`, la fascia
  // «Apri l'app» del sito) si tolgono: coprivano il tasto da toccare e, nel buco,
  // prendevano il tocco al suo posto (19/12/2026). Regola in index.css.
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('tutorial-aperto')
    return () => html.classList.remove('tutorial-aperto')
  }, [])

  const chiavePasso = passo ? `${indice}:${passo.id}:${giro}` : null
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
    const attesa = altrove ? ATTESA_ALTROVE_MS : pagina != null ? ATTESA_PERSO_MS : ATTESA_TASTO_MS
    const t = setTimeout(() => setPersoPer(chiavePasso), attesa)
    return () => clearTimeout(t)
  }, [manca, altrove, pagina, chiavePasso])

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

  if (!passo) return null

  const buco = rett ? bucoDi(rett) : null
  const senzaTasto = cercaTasto && !rett
  const perso = manca && persoPer === chiavePasso
  const blocca = fai && !!rett && !libero

  const grande = eGrande(buco)
  const scuro = !senzaTasto && !libero && !senzaVelo
  const raggio = raggioDi(buco)
  const scorre = 'top .4s cubic-bezier(.2,.8,.2,1), left .4s cubic-bezier(.2,.8,.2,1), width .4s cubic-bezier(.2,.8,.2,1), height .4s cubic-bezier(.2,.8,.2,1), border-radius .4s, box-shadow .4s'
  const posto = posizioneFumetto(buco, senzaTasto || (senzaVelo && !buco), misure, grande)
  const testo = (guidaTrovata && passo.testoPer?.[guidaTrovata]) || passo.testo

  return createPortal(
    <div data-tutorial="" ref={rifRadice}>
      {/* I pannelli prendono i tocchi fuori dal buco, ma sono trasparenti: lo scuro lo fa il foro. */}
      {scuro && blocca && pannelli(buco).map((st, i) => (
        <div key={i} data-velo="" aria-hidden="true" style={st} className="fixed z-[200]" />
      ))}
      {scuro && !buco && (
        <div data-faro="" aria-hidden="true" className="fixed inset-0 z-[200] pointer-events-none velo-in" style={{ background: `rgba(0,0,0,${OPACITA_VELO})` }} />
      )}
      {scuro && buco && (
        <div data-faro="" aria-hidden="true" className="fixed z-[200] pointer-events-none velo-in"
          style={{ ...buco, borderRadius: raggio, boxShadow: `0 0 0 200vmax rgba(0,0,0,${grande ? '0' : OPACITA_VELO})`, transition: scorre }} />
      )}
      {/* Il contorno: luce gialla piena, con il bagliore che pulsa sul `span` dentro. */}
      {buco && (
        <div data-contorno="" aria-hidden="true" className="fixed z-[200] pointer-events-none"
          style={{ ...buco, borderRadius: raggio, transition: scorre,
            boxShadow: '0 0 0 2px #f1c517, 0 0 26px 4px rgba(241,197,23,.5), inset 0 0 16px rgba(241,197,23,.2)' }}>
          <span className="absolute inset-0 rounded-[inherit] buco-pulsa" />
        </div>
      )}
      {Capacitor.getPlatform() === 'android' && (
        <div data-tutorial-alto="" aria-hidden="true" className="fixed top-0 inset-x-0 h-2 z-[200]" />
      )}
      {!(coperto && fumettoVia) && <Fumetto
        key={chiavePasso}
        esce={coperto}
        passo={passo}
        contatore={contatore}
        perso={perso}
        testo={testo}
        freccia={posto.freccia}
        striscia={grande}
        stile={posto.stile}
        onAvanti={onAvanti}
        onRiporta={onRiporta}
        onSaltaPasso={onSaltaPasso}
        onBottone={onBottone}
      />}
      <button
        type="button"
        ref={rifSalta}
        data-tutorial-salta=""
        data-indietro={conferma ? undefined : ''}
        onClick={() => setConferma(true)}
        style={bucoSottoSalta(buco)
          ? { top: 'calc(var(--margine-alto, 20px) + 8px)', left: 16 }
          : { top: 'calc(var(--margine-alto, 20px) + 8px)', right: 16 }}
        className="fixed z-[200] min-h-9 px-3.5 rounded-full bg-[#18181b]/85 backdrop-blur-xl border border-white/10 text-[13px] font-bold text-gray-300 hover:text-white active:scale-[.98] transition"
      >
        Salta
      </button>
      {conferma && (
        <ConfermaSalta onSalta={() => { setConferma(false); onSalta() }} onContinua={() => setConferma(false)} />
      )}
    </div>,
    document.body,
  )
}
