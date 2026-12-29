import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'

/**
 * Se la tastiera di sistema è aperta.
 *
 * Perché serve, e perché è un hook condiviso: `Keyboard.resize` vale `'native'`
 * (capacitor.config.ts), quindi quando la tastiera sale **la webview si
 * rimpicciolisce**. Tutto ciò che è ancorato in basso — la navbar, la barra
 * «Salva workout» — si ritrova incollato sopra la tastiera, e a schermo sembra
 * che sia «salito in cima»: in realtà è il fondo che si è alzato.
 *
 * Su iOS la tab bar sparisce mentre si scrive, e questa è la stessa risposta:
 * chi usa questo hook si nasconde invece di saltare. Non si può «tenerlo fermo»
 * dov'era, perché quel punto dello schermo, mentre si digita, non esiste più.
 *
 * ⚠️ Sul web torna sempre `false`: là la tastiera non esiste come evento, e la
 * viewport non cambia.
 */
export function useTastieraAperta() {
  const [aperta, setAperta] = useState(false)

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const handles = []
    const registra = (evento, valore) => {
      const r = Keyboard.addListener(evento, () => setAperta(valore))
      Promise.resolve(r).then(h => h && handles.push(h)).catch(() => {})
    }
    registra('keyboardWillShow', true)
    registra('keyboardWillHide', false)
    return () => { handles.forEach(h => h.remove && h.remove()) }
  }, [])

  return aperta
}

/** Sotto questa misura il «resto» è solo l'area sicura in basso, non tastiera. */
const RESTO_TRASCURABILE = 80

/**
 * Quanti px di tastiera COPRONO ancora la pagina: quelli che la webview non ha
 * già tolto rimpicciolendosi. Nato il 12/10/2026 per il foglio «Da
 * un'immagine», dove «Correggi il testo letto» finiva sotto la tastiera.
 *
 * - 🔴 su iOS è SEMPRE 0: `Keyboard.resize: 'native'` rimpicciolisce già la
 *   webview fino al bordo della tastiera. La prima versione misurava anche lì,
 *   ma `keyboardDidShow` arriva PRIMA che `innerHeight` si aggiorni: la misura
 *   vedeva la finestra intera, e il foglio saliva due volte — a metà schermo,
 *   tagliato (visto sul simulatore il 12/10/2026, segnalato dal committente);
 * - su Android, con lo schermo a tutta altezza (targetSdk 36, edge-to-edge) la
 *   webview NON si rimpicciolisce — `resize` è un'opzione solo iOS, e
 *   `resizeOnFullScreen` non è attiva (docs/memoria/android.md A.4) — e la
 *   tastiera copre tutto il fondo.
 * Su Android si confronta l'altezza della finestra a tastiera chiusa con quella
 * a tastiera aperta: se la webview si è rimpicciolita da sé (Android vecchi, o
 * `resizeOnFullScreen` attivata un giorno), la differenza la sottrae.
 * L'altezza del plugin è in px CSS su tutte e due (su Android: dp).
 *
 * ⚠️ Sul web torna sempre 0.
 */
export function useTastieraCheCopre() {
  const [copre, setCopre] = useState(0)

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() === 'ios') return
    let aChiusa = window.innerHeight
    const handles = []
    const registra = (evento, fn) => {
      const r = Keyboard.addListener(evento, fn)
      Promise.resolve(r).then(h => h && handles.push(h)).catch(() => {})
    }
    registra('keyboardDidShow', (info) => {
      const giaTolta = Math.max(0, aChiusa - window.innerHeight)
      const resto = Math.round((info?.keyboardHeight || 0) - giaTolta)
      setCopre(resto > RESTO_TRASCURABILE ? resto : 0)
    })
    registra('keyboardWillHide', () => setCopre(0))
    registra('keyboardDidHide', () => { aChiusa = window.innerHeight })
    return () => { handles.forEach(h => h.remove && h.remove()) }
  }, [])

  return copre
}

/**
 * Invio chiude la tastiera invece di non fare niente.
 *
 * Su un campo singolo dentro una pagina senza `<form>`, il tasto invio della
 * tastiera iOS non ha nessun effetto: l'utente lo preme, non succede niente, e
 * deve toccare fuori dal campo per riavere lo schermo. Va messo insieme a
 * `enterKeyHint="done"`, che cambia anche l'etichetta del tasto.
 */
export const chiudiTastieraSuInvio = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    e.currentTarget.blur()
  }
}

/**
 * Su iOS: l'altezza della tastiera **mentre sale**, per una pagina che sposta da
 * sé ciò che sta in fondo. Nato il 15/10/2026 per «Nuovo messaggio» (segnalato
 * dal committente): con `Keyboard.resize: 'native'` la webview si accorcia solo
 * quando la tastiera ha FINITO di salire, quindi la barra in fondo restava giù e
 * poi «si teletrasportava» sopra la tastiera.
 *
 * Per tutta la vita della pagina che lo usa, la webview non si ridimensiona più
 * (`setResizeMode('none')`): la pagina riceve l'altezza da `keyboardWillShow`,
 * che arriva all'INIZIO dell'animazione, e alza il fondo insieme alla tastiera.
 * All'uscita torna `'native'`, come nel resto dell'app (capacitor.config.ts).
 *
 * ⚠️ Fuori da iOS torna sempre 0 e non tocca niente: su Android la webview non si
 * accorcia comunque, e lì serve `useTastieraCheCopre`. `setResizeMode` esiste
 * solo su iOS: chiamato altrove rifiuterebbe, da qui il `.catch`.
 */
export function useTastieraIOS() {
  const [altezza, setAltezza] = useState(0)

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return
    Promise.resolve(Keyboard.setResizeMode?.({ mode: 'none' })).catch(() => {})
    const handles = []
    const registra = (evento, fn) => {
      const r = Keyboard.addListener(evento, fn)
      Promise.resolve(r).then(h => h && handles.push(h)).catch(() => {})
    }
    registra('keyboardWillShow', (info) => setAltezza(Math.max(0, Math.round(info?.keyboardHeight || 0))))
    registra('keyboardWillHide', () => setAltezza(0))
    return () => {
      handles.forEach(h => h.remove && h.remove())
      Promise.resolve(Keyboard.setResizeMode?.({ mode: 'native' })).catch(() => {})
    }
  }, [])

  return altezza
}

/** La classe su <html> che alza i fogli, e la misura che seguono: regole in src/index.css. */
const CLASSE_FOGLIO = 'tastiera-foglio'
const MISURA = '--tastiera'
/** La salita dura 250 ms: il campo si porta in vista appena è finita. */
const DOPO_LA_SALITA = 300

/**
 * Finché la tastiera è su, il foglio non è più alto dello spazio che resta.
 * `dvh` qui non si accorcia (la webview è ferma), quindi la tastiera si toglie a
 * mano. `overflowY` serve ai fogli che da soli non scorrono.
 */
const STILE_CON_TASTIERA = {
  maxHeight: `min(88dvh, calc(100dvh - var(${MISURA}, 0px) - var(--margine-alto, 20px)))`,
  overflowY: 'auto',
}

// Quanti fogli sono aperti: solo l'ultimo che si chiude rimette tutto a posto.
let fogliAperti = 0
// L'altezza della finestra senza tastiera, per larghezza (la rotazione la cambia).
let piena = { larghezza: 0, altezza: 0 }
const altezzaPiena = () => {
  const { innerWidth: larghezza, innerHeight: altezza } = window
  piena = { larghezza, altezza: larghezza === piena.larghezza ? Math.max(piena.altezza, altezza) : altezza }
  return piena.altezza
}

const ridimensiona = (mode) => Promise.resolve(Keyboard.setResizeMode?.({ mode })).catch(() => {})

const rimettiAPosto = () => {
  const html = document.documentElement
  if (!html.classList.contains(CLASSE_FOGLIO)) return
  html.classList.remove(CLASSE_FOGLIO)
  html.style.removeProperty(MISURA)
  ridimensiona('native')
}

/**
 * Su iOS: un foglio dal basso sale INSIEME alla tastiera. Nato il 29/12/2026
 * (chiesto dal committente): con `resize: 'native'` il plugin accorcia la webview
 * 0,2 s DOPO la fine della salita, e il foglio saltava su in ritardo.
 *
 * A `keyboardWillShow` si ferma il ridimensionamento — il plugin legge la modalità
 * solo quando la applica, quindi si arriva in tempo — e si scrive l'altezza in
 * `--tastiera` su <html>: il CSS alza ogni cornice `fixed inset-0`, comprese le
 * finestre aperte sopra il foglio. A tastiera scesa torna `'native'`.
 *
 * Lo chiama `useBottomSheet`; a mano solo i fogli che non passano da lì.
 * Torna lo stile da dare al foglio (undefined a tastiera chiusa).
 *
 * ⚠️ Se la webview è GIÀ accorciata (tastiera aperta prima del foglio) non fa
 * niente: alzarlo di nuovo lo porterebbe a metà schermo.
 * ⚠️ Fuori da iOS non fa niente: su Android serve `useTastieraCheCopre`.
 */
export function useFoglioSullaTastiera() {
  const [su, setSu] = useState(false)

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return
    const html = document.documentElement
    let timer
    let smontato = false
    fogliAperti += 1
    altezzaPiena()

    const mostraCampo = () => {
      const campo = document.activeElement
      if (campo?.closest?.('.fixed.inset-0')) campo.scrollIntoView?.({ block: 'nearest' })
    }
    const handles = []
    const registra = (evento, fn) => {
      const r = Keyboard.addListener(evento, fn)
      Promise.resolve(r).then(h => {
        if (!h) return
        if (smontato) h.remove?.()
        else handles.push(h)
      }).catch(() => {})
    }
    registra('keyboardWillShow', (info) => {
      const altezza = Math.round(info?.keyboardHeight || 0)
      if (altezza <= 0 || altezzaPiena() - window.innerHeight > RESTO_TRASCURABILE) return
      ridimensiona('none')
      html.classList.add(CLASSE_FOGLIO)
      html.style.setProperty(MISURA, `${altezza}px`)
      setSu(true)
      clearTimeout(timer)
      timer = setTimeout(mostraCampo, DOPO_LA_SALITA)
    })
    registra('keyboardWillHide', () => {
      clearTimeout(timer)
      if (html.classList.contains(CLASSE_FOGLIO)) html.style.setProperty(MISURA, '0px')
    })
    registra('keyboardDidHide', () => { rimettiAPosto(); setSu(false) })

    return () => {
      smontato = true
      clearTimeout(timer)
      handles.forEach(h => h.remove && h.remove())
      fogliAperti -= 1
      if (fogliAperti === 0) rimettiAPosto()
    }
  }, [])

  return su ? STILE_CON_TASTIERA : undefined
}

/** Quanto spazio lasciare fra ciò che si mostra e il bordo della tastiera. */
const ARIA_SOPRA_TASTIERA = 12

/**
 * Porta un pezzo di pagina SOPRA la tastiera quando sale: nato il 18/12/2026 per
 * l'accesso (segnalato dal committente: «la tastiera non alza tutto ma copre i
 * campi»). Si attacca `ref` al pezzo che deve restare in vista — sotto i campi,
 * di solito il bottone che li manda — e `stile` allo stesso elemento.
 *
 * - su iOS la webview si accorcia (`resize: 'native'`), ma DOPO `keyboardDidShow`:
 *   per questo si riprova anche al `resize` della finestra, finché è aperta;
 * - su Android la webview non si accorcia e la tastiera copre il fondo
 *   (`useTastieraCheCopre`): `stile` dà al pezzo un `scrollMarginBottom` alto
 *   quanto la parte coperta, e `fondo` è il padding da dare al contenitore perché
 *   ci sia abbastanza pagina da far salire.
 * `aperta` serve a chi, a tastiera aperta, vuole stringere la pagina (un bottone
 * ancorato in fondo con `mt-auto` va messo subito sotto i campi).
 *
 * ⚠️ Sul web non fa niente: là la tastiera non esiste come evento.
 */
export function useSopraLaTastiera() {
  const ref = useRef(null)
  const aperta = useTastieraAperta()
  const copre = useTastieraCheCopre()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let su = false
    let timer
    const mostra = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (su) ref.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' })
      }, 80)
    }
    const handles = []
    const registra = (evento, fn) => {
      const r = Keyboard.addListener(evento, fn)
      Promise.resolve(r).then(h => h && handles.push(h)).catch(() => {})
    }
    registra('keyboardWillShow', () => { su = true })
    registra('keyboardDidShow', () => { su = true; mostra() })
    registra('keyboardWillHide', () => { su = false; clearTimeout(timer) })
    window.addEventListener('resize', mostra)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', mostra)
      handles.forEach(h => h.remove && h.remove())
    }
  }, [])

  return {
    ref,
    aperta: aperta || copre > 0,
    stile: { scrollMarginBottom: copre + ARIA_SOPRA_TASTIERA },
    fondo: copre,
  }
}

/** Chiude la tastiera: chi la ha aperta perde il fuoco. */
export function chiudiTastiera() {
  const attivo = typeof document !== 'undefined' ? document.activeElement : null
  if (attivo && attivo !== document.body && typeof attivo.blur === 'function') attivo.blur()
}

/**
 * Per il bottone che manda un modulo mentre la tastiera è aperta: senza, il primo
 * tocco toglieva il fuoco al campo, la tastiera scendeva, la pagina si
 * riallungava e il tocco non arrivava al bottone — serviva toccarlo due volte.
 * Si tiene il fuoco dov'è (niente salto) e il bottone chiude la tastiera da sé.
 */
export const tieniIlFuoco = (e) => e.preventDefault()

/**
 * Da spargere sul bottone: `<button {...TIENI_TASTIERA} onClick={…}>`.
 * 🔴 `tieniIlFuoco` da solo non bastava (visto nel simulatore il 26/12/2026):
 * `App.jsx` chiude la tastiera già al `touchstart`, prima del `mousedown`.
 * L'attributo dice a quell'ascolto di lasciar stare questo bottone.
 */
export const TIENI_TASTIERA = { 'data-tieni-tastiera': '', onMouseDown: tieniIlFuoco }
