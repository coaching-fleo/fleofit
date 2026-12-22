// Tutorial.jsx — il regista del tutorial del coach (spec 2026-12-19-tutorial-coach).
//
// Pigro: lo monta `TutorialSeServe` di GuideAvvio.jsx (pigro anche lui), che legge solo
// tutorialVisto.js. Qui si decide QUALE capitolo aprire (motore puro in
// src/lib/tutorial.js), si caricano i suoi passi (caricaCapitolo.js), si
// ascoltano gli eventi che fanno avanzare i passi «fai» e si salva lo stato.
//
// · Da solo: capitolo 1 su `/` per il coach nuovo (non se in questo avvio c'è
//   «Collega il tuo orologio»); capitolo 2 la prima volta su `/modelli`. Mai
//   per chi si è iscritto come centro (`sonoDiUnCentro`). Prima di aprire si
//   ricontrolla la pagina: se nel frattempo il coach è andato altrove, si
//   riprova quando ci torna.
// · Il capitolo 1 rivisto da Impostazioni non tocca lo stato finché non finisce
//   o si salta: lasciato a metà, non riparte da solo (solo l'iscrizione scrive `null`).
// · «Continua» passa dal capitolo 1 al 2 senza chiudere la cornice in mezzo.
// · A richiesta: `apriTutorial(capitolo, { daCapo })` (Impostazioni, card in Home).
// · Capitolo 2 a tappe: entrando in una tappa nuova la si salva (`avanza`), e
//   chiudendo l'app a metà si riparte da lì. Il contatore conta i passi della tappa.
// · `passo.rotta`: entrando nel passo, se la pagina è un'altra, ci si va.
// · `passo.finito(evento)`: per i «fai». Gli eventi sono `segnalaTutorial(tipo)`
//   (tutorialEventi.js) più `{ tipo: 'rotta', rotta }` a ogni cambio di pagina.
// · `passo.bottoni`: azioni `avanti`, `salta` (senza conferma: è la scelta del
//   passo stesso), `piu_tardi` (capitolo 1 fatto, la card resta), `capitolo2`
//   (capitolo 1 fatto, si apre il 2).
// · L'IA del coach: il capitolo 1 cambia un passo se non è ancora abilitata.
//   Si apre subito con «accesa» (come useIaAbilitata mentre legge) e, quando
//   `iaAbilitataOra` risponde, i passi si ricostruiscono con `{ iaAbilitata }`
//   senza cambiare il passo in corso: quello dell'IA è a metà capitolo.
// · `tutorialInCorso()` (tutorialEventi.js) dice alle pagine se la guida è aperta.
// · Il capitolo 2 riceve `{ workoutId }`: il workout salvato nel capitolo 1 (lo
//   ricorda l'evento `salvato` del capitolo 1), solo se esiste ancora ed è del coach
//   (`workoutDelCapitolo1`); null = la tappa B ne comincia uno. Mai un altro workout.
//   La lettura aspetta al massimo 3 s; se nel frattempo il coach ha chiuso o
//   cambiato la guida (es. «Più tardi» sul «Continua» del capitolo 1), non si apre.
// · `codice` (la fine del capitolo 2): capitolo fatto, e Impostazioni con il foglio
//   con il foglio «Invita» già aperto (`/athletes?invita=1`, dal 21/12/2026; prima `/settings?codici=1`).
// · Mai bloccati: quando il coach si sposta dal passo la cornice mostra «Torniamo
//   al passo.» (CorniceTutorial.jsx dice quando). «Riportami lì» (`riporta`) torna
//   alla pagina dove il tasto del passo si era visto (`corso.pagine`, da `onTasto`,
//   con la ricerca), se no alla `rotta` del passo, se no dove la guida ha visto
//   l'ultimo tasto (`pagine` del passo prima più vicino), se no alla pagina dove il
//   passo è cominciato (`corso.ingresso`), e rifà il passo — o il suo `ritorno`. Se lo stesso
//   passo si rifà e il tasto non c'è neanche lì (`ritornato`), si torna al passo
//   prima. «Salta questo passo» (`saltaPasso`) salta un passo, anche nel capitolo
//   2, o fino a `saltaFinoA` quando i passi in mezzo dipendono da questo.
//   `giro` cambia per far ripartire la cornice sullo stesso passo.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import CorniceTutorial from './CorniceTutorial'
import { caricaCapitolo } from './caricaCapitolo'
import {
  avanza, capitoloDaAprire, ricomincia, ricordaWorkoutCapitolo1, salta, salvaStato, segnaFatto, sonoDiUnCentro,
  tappaDiPartenza, workoutDelCapitolo1,
} from '../../lib/tutorial'
import { statoTutorial } from '../../lib/tutorialVisto'
import { EVENTO_STATO, EVENTO_TUTORIAL, segnaTutorialInCorso } from '../../lib/tutorialEventi'
import { vibraSuccesso } from '../../lib/aptica'

// Per chi importa già il regista; il posto vero è tutorialEventi.js (statico, minuscolo).
// eslint-disable-next-line react-refresh/only-export-components
export { apriTutorial, segnalaTutorial } from '../../lib/tutorialEventi'

const TAPPE = ['A', 'B', 'C', 'D', 'E']

/** L'IA è abilitata per questo coach? null = non si sa (lettura fallita): vale «accesa». */
async function leggiIa(email, ruolo) {
  try {
    const { iaAbilitataOra } = await import('../../useIaAbilitata')
    return await iaAbilitataOra({ email }, ruolo)
  } catch (e) {
    console.warn('IA del coach non letta per il tutorial:', e)
    return null
  }
}

/** I passi da mostrare, in fila, ognuno con la sua tappa (null nel capitolo 1). */
function passiDi(capitolo, contenuto, daTappa) {
  if (capitolo === 'capitolo1') return (Array.isArray(contenuto) ? contenuto : []).map(p => ({ ...p, tappa: null }))
  const tappe = contenuto && typeof contenuto === 'object' ? contenuto : {}
  return TAPPE.slice(TAPPE.indexOf(daTappa)).flatMap(t => (Array.isArray(tappe[t]) ? tappe[t] : []).map(p => ({ ...p, tappa: t })))
}

/** «2 di 6»: nel capitolo 2 si contano i passi della tappa. */
function contatoreDi(corso) {
  const { passi, indice } = corso
  const tappa = passi[indice].tappa
  if (!tappa) return { n: indice + 1, di: passi.length }
  const della = passi.map((p, i) => [p, i]).filter(([p]) => p.tappa === tappa)
  return { n: della.findIndex(([, i]) => i === indice) + 1, di: della.length }
}

// Gli eventi che dicono uno STATO della guida della settimana (vedi `ultimiStati`).
// `riproponi-passo`: la bozza continuata salta «Da quando» (capitolo2.js, d-per-chi).
const STATI = ['settimana-passo', 'settimana-sedute', 'riproponi-passo']

export default function Tutorial({ uid, email = null, ruolo, orologio = false, richiesta = null, onAttivo }) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  // { capitolo, passi, indice, pagine, ingresso, giro, ritornato }: `pagine` = dove il
  // tasto di ogni passo (per indice) si è visto la prima volta; `ingresso` = dove ogni
  // passo è cominciato (la prima volta); entrambe pagina + ricerca. `ritornato` = il
  // passo appena rifatto da «Riportami lì», finché il suo tasto non si trova.
  const [corso, setCorso] = useState(null)
  const corsoRef = useRef(null)
  // La pagina di adesso con la ricerca: per `ingresso` e per «Riportami lì».
  const urlOra = useRef(pathname + search)
  useEffect(() => { urlOra.current = pathname + search }, [pathname, search])
  const caricando = useRef(false)
  const tentati = useRef(new Set())

  const imposta = useCallback((nuovo) => { corsoRef.current = nuovo; setCorso(nuovo) }, [])

  const salva = useCallback((stato) => {
    salvaStato(uid, stato)
    window.dispatchEvent(new CustomEvent(EVENTO_STATO))
  }, [uid])

  // `seAncora`: per le aperture da sole, ricontrolla dopo il caricamento che la
  // cosa valga ancora. `chiudiSeNo`: il passaggio dal capitolo 1 al 2 tiene
  // aperta la cornice, e la chiude solo se il 2 non si apre.
  const apri = useCallback(async (capitolo, { daCapo = false, seAncora = null, chiudiSeNo = false } = {}) => {
    if (capitolo !== 'capitolo1' && capitolo !== 'capitolo2') return
    caricando.current = true
    let aperto = false
    // Mentre si carica il coach può chiudere o cambiare la guida (es. «Più tardi»
    // mentre il «Continua» legge il workout del capitolo 1): allora non si apre niente.
    const prima = corsoRef.current
    const cambiato = () => corsoRef.current !== prima
    try {
      const passiDelCapitolo = await caricaCapitolo(capitolo)
      if (!passiDelCapitolo || cambiato() || (seAncora && !seAncora())) return
      let stato = statoTutorial(uid)
      if (daCapo && capitolo === 'capitolo2') stato = ricomincia(stato, capitolo)
      const daTappa = daCapo ? 'A' : tappaDiPartenza(stato)
      // Il capitolo 2 parte da A o da B: gli serve il workout del capitolo 1 per la tappa B.
      const opzioni = capitolo === 'capitolo2' && (daTappa === 'A' || daTappa === 'B')
        ? { workoutId: await workoutDelCapitolo1(uid, stato.workoutCapitolo1) } : undefined
      if (cambiato() || (seAncora && !seAncora())) return
      const passi = passiDi(capitolo, passiDelCapitolo(uid, opzioni), daTappa)
      if (!passi.length) return
      // Il capitolo 1 non ha avanzamento da salvare: aprirlo non scrive niente.
      if (capitolo === 'capitolo2') salva(avanza(stato, capitolo, passi[0].tappa))
      // `giro` non riparte da zero: un capitolo nuovo è sempre un giro nuovo per la cornice.
      imposta({
        capitolo, passi, indice: 0, pagine: {}, ingresso: { 0: urlOra.current },
        giro: (corsoRef.current?.giro ?? 0) + 1, ritornato: null,
      })
      aperto = true
      if (capitolo === 'capitolo1') {
        // Non si aspetta: la risposta serve solo al passo dell'IA, più avanti.
        leggiIa(email, ruolo).then((iaAbilitata) => {
          const c = corsoRef.current
          if (iaAbilitata == null || c?.capitolo !== 'capitolo1' || c.passi !== passi) return
          const nuovi = passiDi(capitolo, passiDelCapitolo(uid, { iaAbilitata }), null)
          // Il passo in corso resta lo stesso oggetto: un passo nuovo rifarebbe la sua `rotta`.
          if (nuovi.length === passi.length) imposta({ ...c, passi: nuovi.map((p, i) => (i === c.indice ? c.passi[i] : p)) })
        })
      }
    } catch (e) {
      console.warn('Tutorial non aperto:', e)
    } finally {
      caricando.current = false
      if (!aperto && chiudiSeNo && !cambiato()) imposta(null)
    }
    // email e ruolo non cambiano durante l'avvio: non riaprono niente.
  }, [uid, email, ruolo, salva, imposta])

  const chiudi = useCallback(() => imposta(null), [imposta])

  const concludi = useCallback((capitolo) => {
    salva(segnaFatto(statoTutorial(uid), capitolo))
    vibraSuccesso()
  }, [uid, salva])

  // Un passo nuovo azzera `ritornato`; `riporta` lo passa, con un `giro` nuovo.
  // Si ricorda la pagina in cui il passo comincia, solo la prima volta.
  const passaA = useCallback((i, { giro, ritornato = null } = {}) => {
    const c = corsoRef.current
    if (!c) return
    if (i >= c.passi.length) { concludi(c.capitolo); chiudi(); return }
    const tappa = c.passi[i].tappa
    // Anche tornando indietro (`riporta`) a un passo di una tappa prima: si salva quella
    // tappa, apposta, così chiudendo l'app lì si riparte da lì.
    if (tappa && tappa !== c.passi[c.indice].tappa) salva(avanza(statoTutorial(uid), c.capitolo, tappa))
    const ingresso = c.ingresso?.[i] != null ? c.ingresso : { ...c.ingresso, [i]: urlOra.current }
    imposta({ ...c, indice: i, ingresso, giro: giro ?? c.giro, ritornato })
  }, [uid, salva, imposta, chiudi, concludi])

  const avanti = useCallback(() => {
    const c = corsoRef.current
    if (c) passaA(c.indice + 1)
  }, [passaA])

  const saltaTutto = useCallback(() => {
    const c = corsoRef.current
    if (!c) return
    salva(salta(statoTutorial(uid), c.capitolo))
    chiudi()
  }, [uid, salva, chiudi])

  // «Salta questo passo»: un passo, o fino a `saltaFinoA` (il primo passo che si
  // può fare quando quelli in mezzo dipendono da questo).
  const saltaPasso = useCallback(() => {
    const c = corsoRef.current
    if (!c) return
    const fino = c.passi[c.indice].saltaFinoA
    const dopo = fino ? c.passi.findIndex((p, i) => i > c.indice && p.id === fino) : -1
    passaA(dopo === -1 ? c.indice + 1 : dopo)
  }, [passaA])

  const bottone = useCallback((azione) => {
    const c = corsoRef.current
    if (!c) return
    if (azione === 'avanti') avanti()
    else if (azione === 'salta') saltaTutto()
    else if (azione === 'piu_tardi') { concludi(c.capitolo); chiudi() }
    else if (azione === 'capitolo2') { concludi(c.capitolo); apri('capitolo2', { chiudiSeNo: true }) }
    else if (azione === 'codice') { concludi(c.capitolo); chiudi(); navigate('/athletes?invita=1') }
  }, [avanti, saltaTutto, concludi, chiudi, apri, navigate])

  // L'ultimo `settimana-passo` e `settimana-sedute`, con la pagina che li ha
  // mandati. Sono STATI (la schermata della guida, le sedute di ogni giorno),
  // mandati una volta al montaggio: riaprendo una settimana già a metà soddisfaceva
  // il lunedì, e il mercoledì, già pieno, restava fermo ad aspettarne un altro
  // (19/12/2026); riprendendo il tutorial già dentro la guida, «Nome e discipline»
  // aspettava una schermata che era già passata (21/12/2026). Entrando in un passo
  // si riprovano, nell'ordine di STATI, se si è ancora su quella pagina.
  const ultimiStati = useRef({})
  const paginaOra = useRef(pathname)
  useEffect(() => { paginaOra.current = pathname }, [pathname])

  // «Riportami lì»: il passo `ritorno` (il più vicino prima di questo), o questo
  // stesso; al secondo tentativo sullo stesso passo, quello prima. La pagina: dove
  // il tasto si è visto, se no la `rotta`, se no dove si è visto il tasto del passo
  // prima più vicino che ne ha uno, se no dove il passo è cominciato. Prima
  // si va alla pagina, poi si cambia il passo (anche tornando a una tappa prima, che
  // `passaA` salva: voluto). Se si è navigato verso un altro passo, l'effetto della
  // `rotta` lo lascia stare (`giaPortato`, vedi sotto).
  const giaPortato = useRef(null)
  const riporta = useCallback(() => {
    const c = corsoRef.current
    if (!c) return
    const passo = c.passi[c.indice]
    let i = c.indice
    if (passo.ritorno) {
      for (let j = c.indice - 1; j >= 0; j--) if (c.passi[j].id === passo.ritorno) { i = j; break }
    }
    if (c.ritornato === i) i = Math.max(0, i - 1)
    // Dove il tasto si è visto, o la `rotta`; se no dove la guida ha visto l'ultimo
    // tasto (un passo prima): dopo un salto il passo può cominciare su una pagina
    // estranea (gli atleti), mentre la bozza sta ancora nel builder. Ultima, l'ingresso.
    let meta = c.pagine?.[i] ?? c.passi[i].rotta
    for (let j = i - 1; meta == null && j >= 0; j--) meta = c.pagine?.[j]
    meta ??= c.ingresso?.[i]
    if (meta && meta !== urlOra.current) {
      navigate(meta)
      // Lo stesso passo non rientra (l'effetto non riparte): si segna solo un passo diverso.
      if (i !== c.indice) giaPortato.current = c.passi[i]
    }
    passaA(i, { giro: c.giro + 1, ritornato: i })
  }, [passaA, navigate])

  // Il tasto del passo si è visto (la cornice lo dice una volta per giro): la
  // prima pagina resta quella del passo, e il passo rifatto ha funzionato.
  const tastoVisto = useCallback((pagina) => {
    const c = corsoRef.current
    if (!c) return
    const nota = c.pagine?.[c.indice] != null
    if (nota && c.ritornato == null) return
    imposta({ ...c, pagine: nota ? c.pagine : { ...c.pagine, [c.indice]: pagina }, ritornato: null })
  }, [imposta])

  // Un evento: il «fai» in corso controlla se è la cosa che aspettava.
  const ricevi = useCallback((evento) => {
    if (STATI.includes(evento?.tipo)) ultimiStati.current[evento.tipo] = { evento, pathname: paginaOra.current }
    const c = corsoRef.current
    const passo = c?.passi[c.indice]
    if (!passo || passo.tipo !== 'fai' || typeof passo.finito !== 'function') return
    let fatto = false
    try { fatto = !!passo.finito(evento || {}) } catch (e) { console.warn('Passo del tutorial:', e) }
    if (!fatto) return
    // Il workout salvato nel capitolo 1: la tappa B del capitolo 2 riparte da lì.
    if (c.capitolo === 'capitolo1' && evento?.tipo === 'salvato' && evento.workoutId) {
      salva(ricordaWorkoutCapitolo1(statoTutorial(uid), evento.workoutId))
    }
    passaA(c.indice + 1)
  }, [uid, salva, passaA])

  useEffect(() => {
    const ascolta = (e) => ricevi(e.detail)
    window.addEventListener(EVENTO_TUTORIAL, ascolta)
    return () => window.removeEventListener(EVENTO_TUTORIAL, ascolta)
  }, [ricevi])

  // Ogni cambio di pagina è un evento `rotta`.
  const rotta = pathname + search
  const primaRotta = useRef(rotta)
  useEffect(() => {
    if (primaRotta.current === rotta) return
    primaRotta.current = rotta
    ricevi({ tipo: 'rotta', rotta, pathname })
  }, [rotta, pathname, ricevi])

  // Il passo con una `rotta` porta lì. Un «fai» che vale già sulla pagina di
  // adesso va avanti da solo: chi ha toccato la voce accesa durante un «guarda»
  // è già lì, e un cambio di pagina che non arriva lo lascerebbe fermo.
  // Entrando da «Riportami lì» che ha navigato, la pagina l'ha già scelta `riporta`,
  // e il router la porta un disegno dopo (in una transizione): qui `rotta` e
  // `pathname` sono ancora quelli vecchi. Niente navigazione, e niente evento né
  // sedute della pagina vecchia, che potrebbero dare il passo per fatto: ci pensa
  // l'effetto qui sopra quando la pagina arriva.
  const passoOra = corso ? corso.passi[corso.indice] : null
  useEffect(() => {
    const dalRitorno = passoOra != null && giaPortato.current === passoOra
    giaPortato.current = null
    if (dalRitorno) return
    const meta = passoOra?.rotta
    if (meta && meta !== rotta && meta !== pathname) { navigate(meta); return }
    ricevi({ tipo: 'rotta', rotta, pathname })
    for (const tipo of STATI) {
      const stato = ultimiStati.current[tipo]
      if (stato && stato.pathname === pathname && corsoRef.current?.passi[corsoRef.current.indice] === passoOra) ricevi(stato.evento)
    }
    // Solo entrando nel passo: tornare indietro da soli resta permesso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passoOra])

  // A richiesta (Impostazioni, card): vince su ciò che è aperto.
  useEffect(() => {
    if (!richiesta?.capitolo) return
    tentati.current.add(richiesta.capitolo)
    // `apri` cambia lo stato solo dopo aver caricato il capitolo (await): non in modo sincrono.
    apri(richiesta.capitolo, { daCapo: richiesta.daCapo })
  }, [richiesta, apri])

  // Da solo. La pagina si rilegge da `rottaRef` quando le letture finiscono.
  const rottaRef = useRef(pathname)
  useEffect(() => { rottaRef.current = pathname }, [pathname])
  useEffect(() => {
    if (corso || caricando.current) return
    const daAprire = () => {
      const c = capitoloDaAprire({ ruolo, iscrittoComeCentro: false, stato: statoTutorial(uid), rotta: rottaRef.current })
      return c === 'capitolo1' && orologio ? null : c
    }
    const capitolo = daAprire()
    if (!capitolo || tentati.current.has(capitolo)) return
    tentati.current.add(capitolo)
    // Ancora valido? Se no (il coach è andato altrove), si riprova quando torna.
    const seAncora = () => {
      if (!corsoRef.current && daAprire() === capitolo) return true
      tentati.current.delete(capitolo)
      return false
    }
    sonoDiUnCentro(uid).then((centro) => {
      // null (centri non letti): nel dubbio non si apre, si riprova al prossimo avvio.
      if (centro !== false) return
      if (seAncora()) apri(capitolo, { seAncora })
    })
  }, [corso, uid, ruolo, pathname, orologio, apri])

  useEffect(() => { onAttivo?.(!!corso) }, [corso, onAttivo])
  useEffect(() => {
    segnaTutorialInCorso(!!corso)
  }, [corso])
  useEffect(() => () => segnaTutorialInCorso(false), [])

  if (!corso) return null
  return (
    <CorniceTutorial
      passi={corso.passi}
      indice={corso.indice}
      contatore={contatoreDi(corso)}
      onAvanti={avanti}
      giro={corso.giro}
      onSalta={saltaTutto}
      onRiporta={riporta}
      onSaltaPasso={saltaPasso}
      onTasto={tastoVisto}
      onBottone={bottone}
      dopoRitorno={corso.ritornato === corso.indice}
    />
  )
}
