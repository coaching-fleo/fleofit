import { useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Home, Calendar, Users, User, Library, History, Plus, Building2 } from 'lucide-react'
import { useAuth } from '../App'
import { useTastieraAperta } from '../useTastiera'
import { vibraScelta } from '../lib/aptica'
import { useExtra } from '../useExtra'
import { useCentroAtleta } from '../useCentroAtleta'

// La tab bar dell'artboard `Home Coach.dc.html`, opzione 2b.
//
// Non è una barra piena attaccata al fondo: è una CAPSULA che galleggia, con
// dieci pixel d'aria sopra e sedici sotto, il vetro più denso (blur 22 e
// saturazione 170%) e un'ombra proiettata che la stacca dalla pagina. La voce
// attiva non prende una pillola dietro icona ed etichetta: prende un CERCHIO
// dietro la sola icona, che è ciò che le dà l'aria di una tab bar iOS invece
// che di un bottone selezionato.
//
// Dal 21/12/2026 il vetro è il Liquid Glass di iOS 26 (`.vetro-liquido` in
// src/index.css): più trasparente, con il bordo di luce e il riflesso. Il
// cerchio giallo dietro l'icona è diventato la LENTE (`Lente`): ferma è una
// pillola scura sotto la voce accesa, col dito sopra si solleva e ingrandisce.
//
// ⚠️ L'altezza NON si scrive qui. Sta in `--altezza-navbar` (src/index.css),
// da cui dipendono il wrapper di App.jsx, il fondo di ogni pagina e l'offset
// di `BarraAzioni`. Era in sette punti scritti a mano, e finché la barra è
// stata alta 4rem hanno coinciso per caso.

/** Le classi di una voce, uguali per tutte: si scrivono una volta sola. */
const voce = ({ isActive }) =>
  `relative z-[1] flex-1 flex flex-col items-center gap-[3px] transition-colors ${
    isActive ? 'text-brand' : 'text-[#8b8f9c]'}`

/**
 * Lo spazio dell'icona: 36px fissi, così le voci non ballano. Lo stato attivo
 * non lo disegna lui ma la `Lente`.
 */
const Cerchio = ({ icona: Icona, pallino }) => (
  <span className="relative w-9 h-9 rounded-full flex items-center justify-center">
    <Icona size={21} aria-hidden="true" />
    {/* «C'è qualcosa di nuovo» negli Extra (spec 2026-11-12 §3). */}
    {pallino && <span aria-hidden="true" className="absolute top-1 right-1 w-[7px] h-[7px] rounded-full bg-brand" />}
  </span>
)

// ⚠️ Stesso peso accesa o spenta: la copia gialla dentro la lente deve
// combaciare al pixel con la voce sotto, o la scritta si sdoppia.
const Etichetta = ({ children }) => (
  <span className="text-[10.5px] font-bold">{children}</span>
)

/**
 * ⚠️ `replace` non è un dettaglio: una tab bar NON impila.
 *
 * Con la push, la history diventa il percorso di tutta la sessione — Home,
 * Calendario, Atleti, Home, Calendario — e il tasto indietro di una pagina di
 * dettaglio la ripercorre a ritroso, portando in schermate che l'utente non ha
 * mai «aperto» ma solo attraversato. Le voci della barra sono destinazioni di
 * pari grado, non passi di un cammino: si sostituiscono, come su iOS.
 */
function Voce({ a, icona, pallino = false, anche = [], guida, copia = false, children }) {
  // `anche`: le pagine dove questa voce resta accesa pur non essendo la sua
  // rotta — la Libreria del coach dentro Archivio, Modelli e gli extra.
  const { pathname } = useLocation()
  const dentro = anche.some(p => pathname === p || pathname.startsWith(`${p}/`))
  if (copia) return (
    <span className={voce({ isActive: true })}>
      <Cerchio icona={icona} />
      <Etichetta>{children}</Etichetta>
    </span>
  )
  return (
    // `daBarra` dice alla pagina che ci si è arrivati dalla barra, non da un
    // gesto dentro un'altra pagina: il builder lo legge per non mostrare un
    // «indietro» su una destinazione di pari grado (§9-tervicies).
    // `guida`: il nome che il tutorial del coach cerca (src/components/tutorial/capitolo1.js).
    // `data-guida-stretto`: il foro del tutorial abbraccia icona e scritta, non la casella intera.
    <NavLink to={a} replace state={{ daBarra: true }} data-guida={guida} data-guida-stretto={guida ? '' : undefined}
      className={({ isActive }) => voce({ isActive: isActive || dentro })}
      aria-label={pallino ? `${children}, novità` : undefined}>
      {({ isActive }) => (
        <>
          {/* Il segno che la `Lente` cerca: lo stato vero di NavLink, più `anche`. */}
          {(isActive || dentro) && <span data-attiva hidden />}
          <Cerchio icona={icona} pallino={pallino} />
          <Etichetta>{children}</Etichetta>
        </>
      )}
    </NavLink>
  )
}

/**
 * Il «+» al centro della barra del coach (proposta A della Home, 11/11/2026):
 * crea un workout. È l'azione che il coach fa più spesso, quindi non è una voce
 * fra le altre ma il bottone giallo pieno, col suo alone. Niente etichetta:
 * il più si legge da solo, il nome lo dice `aria-label`. Sta dentro l'altezza
 * della capsula (58px su ~69 interni): `--altezza-navbar` non cambia.
 */
const CLASSI_CREA = `relative z-[1] shrink-0 w-[58px] h-[58px] mx-1 rounded-full grid place-items-center text-black
  bg-gradient-to-b from-[#f8c83a] to-brand transition-transform duration-200
  shadow-[0_0_0_5px_rgba(241,197,23,.16),0_12px_22px_-6px_rgba(241,197,23,.55),inset_0_1px_0_rgba(255,255,255,.4)]`

function Crea({ copia = false }) {
  const piu = <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
  if (copia) return <span className={CLASSI_CREA}>{piu}</span>
  return (
    <NavLink to="/create" replace state={{ daBarra: true }} aria-label="Crea workout" data-guida="nav-crea"
      className={`${CLASSI_CREA} active:scale-[.94]`}>
      {piu}
    </NavLink>
  )
}

/**
 * La voce Libreria del coach (12/11/2026): apre il MENÙ /libreria e resta accesa
 * dentro le sue voci — Archivio, Modelli, Scheletri, ogni extra acceso. Niente pallino:
 * il coach vede le novità nella Libreria stessa.
 */
function VoceLibreria({ copia = false }) {
  const extra = useExtra()
  const anche = ['/archive', '/modelli', '/scheletri', ...(extra || []).map(e => e.rotta)]
  return <Voce a="/libreria" icona={Library} anche={anche} guida="nav-libreria" copia={copia}>Libreria</Voce>
}

/**
 * La LENTE della voce attiva (Liquid Glass, 21/12/2026, rifatta sul video di
 * Strava che il committente ha mandato).
 *
 * Due stati, come la tab bar di iOS 26:
 * - FERMA: una pillola più scura della barra sotto la voce accesa, che è gialla;
 * - VIVA (il dito è sulla barra): si solleva in una lente di vetro più grande
 *   della barra, col bordo di luce e un filo d'arcobaleno, che INGRANDISCE e
 *   colora di giallo ciò che ha sotto. Una scritta mezza dentro è mezza gialla.
 *
 * Il trucco del colore: dentro la lente c'è una seconda copia delle voci, tutta
 * gialla (`Voci copia`), allineata alla barra e ritagliata dalla lente; il suo
 * ingrandimento ha il centro nel centro della lente. Lente e copia si muovono
 * con la stessa molla, quindi restano allineate anche in viaggio.
 *
 * ⚠️ Le misure sono `offsetLeft`/`offsetWidth`, non `getBoundingClientRect`:
 * mentre il dito è sulla barra la barra si ingrandisce del 3%, e le misure a
 * schermo sarebbero sfalsate di quel tanto.
 */
function Lente({ children }) {
  const lenteRef = useRef(null)
  const dentroRef = useRef(null)
  const motore = useRef(null)
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    // ⚠️ Il genitore, non un ref della <nav>: React aggancia i ref dei padri
    // DOPO gli effetti dei figli, e al primo disegno quel ref era ancora vuoto.
    const lente = lenteRef.current
    const dentro = dentroRef.current
    const nav = lente?.parentElement
    if (!nav || !dentro) return
    const m = motore.current ?? (motore.current = creaMotore(nav, lente, dentro))
    m.collega()
    m.riposa(true)
    return () => m.scollega()
  }, [pathname])

  return (
    <span ref={lenteRef} aria-hidden="true" className="lente-vetro" style={{ opacity: 0 }}>
      <span ref={dentroRef} className="lente-dentro flex items-center justify-around gap-0.5 p-2">
        {children}
      </span>
    </span>
  )
}

const MOLLA_FERMA_MS = 230 // quanto la lente resta sollevata dopo che il dito si alza

/**
 * Il motore della lente: posizione, stati, dito. Fuori da React perché segue
 * il dito a ogni movimento, e un render per ogni pixel sarebbe troppo.
 *
 * Il dito (come la tab bar di iOS 26): premendo una voce la lente si solleva e
 * ci va; trascinando in orizzontale (oltre 8px) segue il dito, la voce sotto
 * cambia con la vibrazione dei selettori; alzando il dito si apre quella voce,
 * anche il «+», e la lente si riposa. Portando il dito 50px in su si annulla.
 *
 * ⚠️ Un tocco semplice apre la voce col suo click normale, con una rete di
 * sicurezza: se il click non arriva in 150 ms (doppio tocco sull'iPhone) la
 * apre la barra (`apri`). Dopo un trascinamento la voce si apre con `apri`;
 * il click vero che il browser manda dopo si butta (`sopprimiFino`), se no
 * aprirebbe la voce di partenza.
 */
function creaMotore(nav, lente, dentro) {
  let inizio = null
  let premuta = null
  let segue = false
  let sotto = null
  let annullato = false
  // Il click: quello vero del telefono, o quello che la barra manda da sé.
  let sopprimiFino = 0 // fino a quando i click veri sulla barra si buttano
  let attesaClick = null // la rete di sicurezza di un tocco, finché il click vero non arriva
  let mioClick = false
  let occupata = false
  let timer = null
  // La voce scelta col dito, finché la sua pagina non arriva (vedi `accesa`).
  let destinazione = null
  let destinazioneFino = 0
  let timerScelta = null
  let ultimoX = null
  let fotogramma = 0

  const meno = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const voci = () => [...nav.querySelectorAll(':scope > a')]
  const vera = () => nav.querySelector(':scope > a [data-attiva]')?.closest('a') ?? null
  /**
   * 🔴 La voce accesa è quella SCELTA, non solo quella della pagina a schermo.
   * Il router cambia pagina dentro una transizione: finché il pezzo della pagina
   * nuova non arriva, NavLink dice ancora accesa la voce vecchia. La lente
   * atterrava lì (il «rewind» segnalato dal committente il 21/12/2026, con due
   * tocchi veloci) e poi saltava avanti. Ora la scelta vale finché NavLink non
   * accende proprio quella voce, o passano 4 s.
   * ⚠️ Non si azzera a ogni cambio di pagina: con due tocchi veloci la PRIMA
   * pagina può arrivare mentre la seconda è ancora in viaggio, e azzerare lì
   * rimetterebbe la lente sulla prima.
   */
  const accesa = () => {
    const v = vera()
    if (destinazione && (destinazione === v || !destinazione.isConnected || performance.now() > destinazioneFino)) destinazione = null
    if (destinazione === 'nessuna') return null
    return destinazione ?? v
  }
  const scegli = (voce) => {
    if (!voce) return
    // Il «+» non ha la pillola: mentre il builder arriva la lente sparisce.
    destinazione = voce.getAttribute('href') === '/create' ? 'nessuna' : voce
    destinazioneFino = performance.now() + 4000
    // Se la pagina non arriva mai (navigazione fermata), dopo 4 s la lente
    // torna da sola sulla voce vera.
    clearTimeout(timerScelta)
    timerScelta = setTimeout(() => riposa(true), 4050)
  }
  const scala = () => (nav.getBoundingClientRect().width / nav.offsetWidth) || 1
  const xLocale = (clientX) => (clientX - nav.getBoundingClientRect().left) / scala()
  const voceA = (clientX) => {
    const x = xLocale(clientX)
    return voci().find(a => x >= a.offsetLeft && x <= a.offsetLeft + a.offsetWidth) ?? null
  }

  /** Scrive lente e copia NELLO STESSO istante: è ciò che le tiene allineate. */
  const disegna = ({ x, y, w, h, z }) => {
    lente.style.width = `${w}px`
    lente.style.height = `${h}px`
    lente.style.transform = `translate(${x}px, ${y}px)`
    dentro.style.width = `${nav.offsetWidth}px`
    dentro.style.height = `${nav.offsetHeight}px`
    // La copia si ingrandisce intorno al centro della lente, in un solo
    // translate + scale con origine 0 0 (niente transform-origin che cambia).
    const tx = -x + (1 - z) * (x + w / 2)
    const ty = -y + (1 - z) * (y + h / 2)
    dentro.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`
  }

  /*
   * 🔴 La molla è calcolata QUI, fotogramma per fotogramma, non con le
   * transizioni CSS. Con le transizioni, lente e copia si animavano ognuna per
   * conto suo (la posizione sulla scheda grafica, la misura e l'origine no) e
   * per qualche fotogramma si separavano: trascinando piano la bolla si
   * sdoppiava (segnalato il 21/12/2026), e anche sollevandola e posandola la
   * copia scappava di 8 px. Una molla sola scrive tutte e due insieme. È anche
   * interrompibile: un nuovo bersaglio a metà corsa tiene la velocità che ha.
   */
  const RIGIDITA = 420
  const SMORZAMENTO = 30
  const CHIAVI = ['x', 'y', 'w', 'h', 'z']
  let ora = null
  let velocita = { x: 0, y: 0, w: 0, h: 0, z: 0 }
  let meta = null
  let giro = 0
  let ultimo = 0
  const passo = (t) => {
    const dt = Math.min(1 / 30, (t - ultimo) / 1000 || 1 / 60)
    ultimo = t
    let arrivata = true
    for (const k of CHIAVI) {
      const a = -RIGIDITA * (ora[k] - meta[k]) - SMORZAMENTO * velocita[k]
      velocita[k] += a * dt
      ora[k] += velocita[k] * dt
      const soglia = k === 'z' ? 0.0005 : 0.05
      if (Math.abs(ora[k] - meta[k]) > soglia || Math.abs(velocita[k]) > soglia * 10) arrivata = false
    }
    if (arrivata) { ora = { ...meta }; velocita = { x: 0, y: 0, w: 0, h: 0, z: 0 }; giro = 0 }
    disegna(ora)
    if (!arrivata) giro = requestAnimationFrame(passo)
  }
  /** Porta la lente su `rett`: con la molla, o di colpo (`subito`). */
  const applica = (rett, subito = false) => {
    meta = rett
    if (subito || !ora || meno() || typeof requestAnimationFrame === 'undefined') {
      cancelAnimationFrame?.(giro)
      giro = 0
      ora = { ...rett }
      velocita = { x: 0, y: 0, w: 0, h: 0, z: 0 }
      disegna(ora)
      return
    }
    if (!giro) { ultimo = performance.now(); giro = requestAnimationFrame(passo) }
  }
  /** La pillola ferma: dentro la barra, 3px dal bordo, mai fuori. */
  const ferma = (voce) => {
    const W = nav.offsetWidth
    const w = Math.min(voce.offsetWidth + 4, W - 6)
    const x = Math.max(3, Math.min(voce.offsetLeft - 2, W - w - 3))
    return { x, y: 3, w, h: nav.offsetHeight - 6, z: 1 }
  }
  /** La lente sollevata: più larga della voce, più alta della barra. */
  const viva = (centro, larghezza) => {
    const W = nav.offsetWidth
    const w = larghezza * 1.3
    const x = Math.max(-6, Math.min(centro - w / 2, W - w + 6))
    return { x, y: -6, w, h: nav.offsetHeight + 12, z: meno() ? 1 : 1.16 }
  }
  const vivaSu = (voce) => viva(voce.offsetLeft + voce.offsetWidth / 2, voce.offsetWidth)

  /** La lente torna pillola sulla voce accesa (o sparisce, sul «+»). */
  const riposa = (anima) => {
    if (occupata) return
    const voce = accesa()
    lente.removeAttribute('data-viva')
    nav.style.scale = ''
    if (!voce) { lente.style.opacity = '0'; return }
    const primaVolta = lente.style.opacity === '0'
    applica(ferma(voce), !anima || primaVolta)
    lente.style.opacity = '1'
  }
  const solleva = () => {
    occupata = true
    clearTimeout(timer)
    lente.setAttribute('data-viva', '')
    lente.style.opacity = '1'
    if (!meno()) nav.style.scale = '1.03'
  }
  const atterra = (scelta) => {
    if (scelta) applica(vivaSu(scelta))
    timer = setTimeout(() => { occupata = false; riposa(true) }, MOLLA_FERMA_MS)
  }
  const segna = (voce) => {
    if (voce === sotto) return
    sotto = voce
    if (voce) vibraScelta()
  }

  const giu = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    inizio = { x: e.clientX, y: e.clientY, id: e.pointerId }
    annullato = false
    segue = false
    // La voce premuta la dice il link toccato, non la geometria: è quella
    // che il click normale aprirà.
    const link = e.target.closest?.('a')
    premuta = link?.parentElement === nav ? link : voceA(e.clientX)
    sotto = premuta
    const parti = accesa() ?? sotto
    if (!parti) return
    // Si solleva dov'è, poi va verso la voce premuta.
    if (lente.style.opacity === '0') applica(ferma(parti), true)
    solleva()
    applica(vivaSu(sotto ?? parti))
  }
  const muovi = (e) => {
    if (!inizio || e.pointerId !== inizio.id) return
    const dx = e.clientX - inizio.x
    const dy = e.clientY - inizio.y
    if (!segue) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return
      segue = true
      lente.setAttribute('data-segue', '')
      try { nav.setPointerCapture(e.pointerId) } catch { /* già rilasciato */ }
    }
    annullato = dy < -50
    lente.style.opacity = annullato ? '.4' : '1'
    if (annullato) { sotto = null; return }
    // Un aggiornamento per fotogramma, non uno per evento del dito: lente e
    // copia si spostano insieme, nello stesso istante.
    ultimoX = e.clientX
    if (!fotogramma) fotogramma = requestAnimationFrame(seguiDito)
  }
  const seguiDito = () => {
    fotogramma = 0
    if (!segue || annullato || ultimoX === null) return
    const larga = voci()[0]?.offsetWidth ?? 70
    // Il dito si segue di colpo: la lente sta sotto il dito, non lo rincorre.
    applica(viva(xLocale(ultimoX), larga), true)
    segna(voceA(ultimoX))
  }
  const su = (e) => {
    if (!inizio || e.pointerId !== inizio.id) return
    inizio = null
    // L'ultimo movimento ancora in coda va applicato ora, o la voce scelta
    // sarebbe quella di un fotogramma prima.
    if (fotogramma) { cancelAnimationFrame(fotogramma); seguiDito() }
    ultimoX = null
    // Un tocco semplice: la voce la apre il suo click normale; la lente atterra.
    if (!segue) {
      if (!occupata) return
      scegli(premuta)
      atterra(premuta ?? accesa())
      // 🔴 La rete di sicurezza (21/12/2026, dal video del committente): con due
      // tocchi ravvicinati l'iPhone prende il secondo per un doppio tocco e il
      // suo click NON parte. La lente andava sulla voce, la pagina restava la
      // vecchia, e la lente tornava indietro (il «rewind»). Se entro 150 ms il
      // click vero non è arrivato, la voce la apre la barra; il click vero che
      // arrivasse in ritardo si butta, o la pagina si aprirebbe due volte.
      if (premuta) {
        const voce = premuta
        clearTimeout(attesaClick)
        attesaClick = setTimeout(() => { attesaClick = null; apri(voce) }, 150)
      }
      return
    }
    const scelta = annullato ? null : sotto
    lente.removeAttribute('data-segue')
    lente.style.opacity = '1'
    // Dopo un trascinamento il click vero (sulla voce di partenza) si butta.
    sopprimiFino = performance.now() + 700
    scegli(scelta)
    atterra(scelta ?? accesa())
    if (scelta && !scelta.querySelector('[data-attiva]')) setTimeout(() => apri(scelta), 0)
  }
  /** Apre una voce col SUO click (valgono `replace` e `daBarra`), senza farselo buttare. */
  const apri = (voce) => {
    sopprimiFino = performance.now() + 700
    mioClick = true
    try { voce.click() } finally { mioClick = false }
  }
  const annulla = () => {
    inizio = null
    lente.removeAttribute('data-segue')
    if (occupata) atterra(accesa())
  }
  const clic = (e) => {
    if (mioClick) return
    // Il click vero di un tocco è arrivato: la rete di sicurezza non serve.
    if (attesaClick) { clearTimeout(attesaClick); attesaClick = null; return }
    if (performance.now() < sopprimiFino && e.target.closest?.('a')) { e.preventDefault(); e.stopPropagation() }
  }
  const niente = (e) => e.preventDefault()

  // Solo se la LARGHEZZA cambia davvero (rotazione, finestra): la Home, mentre
  // si monta, fa scattare l'osservatore senza cambiare niente, e lo scatto
  // fermava la molla a metà.
  let larghezza = nav.offsetWidth
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
    if (Math.abs(nav.offsetWidth - larghezza) < 1) return
    larghezza = nav.offsetWidth
    riposa(false)
  }) : null
  // Le voci cambiano dopo il primo disegno (il ruolo arriva dopo, gli extra
  // della Libreria pure): senza questo la lente resterebbe spenta.
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => riposa(true)) : null

  const eventi = [['pointerdown', giu], ['pointermove', muovi], ['pointerup', su],
    ['pointercancel', annulla], ['dragstart', niente]]
  let collegato = false
  return {
    riposa,
    collega() {
      if (collegato) return
      collegato = true
      eventi.forEach(([t, f]) => nav.addEventListener(t, f))
      nav.addEventListener('click', clic, true)
      ro?.observe(nav)
      mo?.observe(nav, { childList: true, subtree: true })
    },
    scollega() {
      collegato = false
      eventi.forEach(([t, f]) => nav.removeEventListener(t, f))
      nav.removeEventListener('click', clic, true)
      ro?.disconnect()
      mo?.disconnect()
    },
  }
}

/**
 * Le voci della barra, per ruolo. `copia`: la seconda copia, tutta gialla e
 * senza link, che sta dentro la lente (`Lente`).
 */
function Voci({ role, soloCentro, copia = false }) {
  const p = { copia }
  return (<>
    {/* L'atleta solo centro (piano 3, spec §6.3): la Home è il centro, e
        la barra porta solo ciò che gli serve — Centro · Storico · Profilo. */}
    {soloCentro ? <Voce {...p} a="/" icona={Building2}>Centro</Voce> : <Voce {...p} a="/" icona={Home} guida="nav-home">Home</Voce>}

    {soloCentro ? (<>
      <Voce {...p} a="/storico" icona={History}>Storico</Voce>
      <Voce {...p} a="/profile" icona={User} anche={['/profile', '/scarpe', '/challenge']}>Profilo</Voce>
    </>) : role === 'athlete' ? (<>
      {/* L'atleta non ha l'archivio (11/11/2026, scelta del committente):
          al suo posto lo storico dei suoi allenamenti già fatti. La rotta
          `/archive` resta, per «Cerca nell'archivio» della TV. */}
      <Voce {...p} a="/storico" icona={History}>Storico</Voce>
      <Voce {...p} a="/calendar" icona={Calendar}>Calendario</Voce>
      {/* Niente più «Extra» (03/12/2026, scelta del committente): le Scarpe
          stanno nel profilo («Le mie cose»), e lì andrà anche Team. Profilo
          resta acceso anche dentro le Scarpe. La rotta /extra resta. */}
      <Voce {...p} a="/profile" icona={User} anche={['/profile', '/scarpe', '/challenge']}>Profilo</Voce>
    </>) : (<>
      {/* Il coach (proposta A, 11/11/2026): due voci, il «+», due voci.
          Prima il builder era la voce «Workout» col manubrio. */}
      <Voce {...p} a="/calendar" icona={Calendar} guida="nav-calendario">Calendario</Voce>
      <Crea copia={copia} />
      <Voce {...p} a="/athletes" icona={Users} guida="nav-atleti">Atleti</Voce>
      {/* «Libreria» (12/11/2026): il menù di Archivio, Modelli e degli Extra. */}
      <VoceLibreria copia={copia} />
    </>)}
  </>)
}

/** Le pagine dove la tab bar non c'è: oggi solo il builder di una seduta dello scheletro. */
function navbarNascosta(pathname, search) {
  return pathname === '/create' && new URLSearchParams(search).has('bozza_scheletro')
}

export default function Navbar() {
  const { role } = useAuth()

  // Con Keyboard.resize 'native' la webview si rimpicciolisce quando la tastiera
  // sale, e questa barra — essendo ancorata in basso — si incollerebbe sopra la
  // tastiera coprendo il campo che si sta scrivendo. Su iOS la tab bar sparisce
  // mentre si digita: facciamo lo stesso. La stessa regola vale per la barra
  // «Salva workout» del builder, da cui l'hook condiviso.
  const tastieraAperta = useTastieraAperta()
  const centro = useCentroAtleta()
  const soloCentro = role === 'athlete' && centro?.tipo === 'solo-centro'

  // Il builder di una seduta dello scheletro (18/12/2026, chiesto dal committente):
  // niente barra. Copriva «Salva workout», che lì sta in fondo, e invitava a
  // uscire perdendo la seduta: si esce solo con l'indietro della testata.
  // La classe su <html> azzera `--altezza-navbar` (src/index.css), così né il
  // layout né la pagina le riservano spazio e `BarraAzioni` ancorata va al fondo.
  const { pathname, search } = useLocation()
  const nascosta = navbarNascosta(pathname, search)
  useEffect(() => {
    if (!nascosta) return
    document.documentElement.classList.add('senza-navbar')
    return () => document.documentElement.classList.remove('senza-navbar')
  }, [nascosta])

  if (tastieraAperta || nascosta) return null

  return (
    // ⚠️ `pointer-events-none` sul contenitore e `auto` sulla capsula: il
    // contenitore è largo quanto lo schermo ma la barra no, e senza questo i
    // pixel ai lati della capsula intercetterebbero i tocchi diretti alla
    // pagina sotto.
    <div className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none
                    px-3 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <nav aria-label="Navigazione principale" className="vetro-liquido pointer-events-auto max-w-2xl mx-auto flex items-center justify-around gap-0.5 p-2
                      rounded-full">
        <Voci role={role} soloCentro={soloCentro} />
        <Lente><Voci role={role} soloCentro={soloCentro} copia /></Lente>
      </nav>
    </div>
  )
}
