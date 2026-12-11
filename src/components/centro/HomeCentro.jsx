// HomeCentro.jsx — la Home del centro per titolare e coach: letture e fogli.
// Spec: docs/superpowers/specs/2026-12-09-home-centro-design.md; i conti in
// src/lib/homeCentro.js, la presentazione in HomeCentroUI.jsx.
//
// La monta Home.jsx (pigra) al posto del corpo della Home coach, sotto la
// stessa testata: qui non c'è testata.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { leggiClassi, leggiLezioni, leggiAtletiCentro } from '../../lib/centroDb'
import { useLezioniDalVivo } from '../../useLezioniDalVivo'
import { useClassiMancanti } from '../../useClassiMancanti'
import { oggiRoma } from '../../lib/centro'
import { ordinaCarosello, daFare, piuGiorni } from '../../lib/homeCentro'
import { vibraScelta } from '../../lib/aptica'
import { CARD } from '../../lib/stiliCard'
import HomeCentroUI from './HomeCentroUI'
import FogliLezione from './FogliLezione'
import AvvioGuidato from './AvvioGuidato'
import { useAvvioGuidato } from '../../useAvvioGuidato'
import { prendiRiapertura } from '../../lib/lezioneRiaperta'

// `inPagina` (10/12/2026): la monta la pagina del box su computer, sopra la
// settimana (Centro.jsx). Lì le scorciatoie sono già le schede, «Domani» è già
// nella settimana sotto, e «Crea nuovo» torna alla pagina, non alla Home.
// `giro` cambia quando la settimana scrive qualcosa: si rilegge; `onScritto`
// avvisa la settimana quando a scrivere è questa parte.
// `avvioGuidato` (11/12/2026): falso = la procedura guidata non è di chi guarda,
// anche se `centro.ruolo` dice 'titolare' — l'admin entra nei box altrui «da
// titolare» (Centro.jsx), e chiudendola la segnerebbe fatta al proprietario.
// Chi non lo passa (la Home: solo i box dell'utente, ruolo vero) resta com'era.
export default function HomeCentro({
  centro, centri = [], onCentro = () => {}, laterale = false,
  inPagina = false, giro = 0, onScritto, onScheda: suScheda, avvioGuidato = true,
}) {
  const navigate = useNavigate()
  const titolare = centro.ruolo === 'titolare'
  // «Adesso» avanza da solo: con la Home lasciata aperta una lezione deve
  // passare «in corso» e poi in fondo al carosello senza toccare niente.
  // Ogni minuto basta (le lezioni sono a orari di minuti interi); col nuovo
  // giorno cambia anche `oggi`, e `leggi` rilegge la settimana da lì.
  const [adesso, setAdesso] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAdesso(new Date()), 60 * 1000)
    return () => clearInterval(t)
  }, [])
  const oggi = oggiRoma(adesso)
  // null = non ancora lette.
  const [classi, setClassi] = useState(null)
  const [lezioni, setLezioni] = useState(null)
  const [atleti, setAtleti] = useState([])
  const [aperta, setAperta] = useState(null)
  const [scelta, setScelta] = useState(null)

  const leggi = useCallback(() => {
    leggiLezioni(centro.id, oggi, piuGiorni(oggi, 6))
      .then(r => {
        setLezioni(r.lezioni)
        // Di ritorno dalle presenze: il foglio della lezione si riapre.
        const daRiaprire = prendiRiapertura(r.lezioni)
        if (daRiaprire) setAperta(daRiaprire)
      })
      .catch(e => { console.warn('Lezioni non lette:', e); setLezioni(l => l ?? []) })
  }, [centro.id, oggi])
  // Rilettura quando scrive la settimana (la prima lettura la fa l'effetto sotto).
  useEffect(() => { if (giro) leggi() }, [giro, leggi])
  useLezioniDalVivo(centro.id, leggi)
  // Una lezione singola nuova (anche da un altro dispositivo) porta una classe nuova.
  const caricaClassi = useCallback(() => {
    leggiClassi(centro.id)
      .then(r => setClassi(r.classi))
      .catch(e => { console.warn('Classi non lette:', e); setClassi(c => c ?? []) })
  }, [centro.id])
  useClassiMancanti(lezioni, classi, caricaClassi)

  // L'avvio guidato del box nuovo (solo titolare, zero classi fisse): qui sul
  // telefono e, su computer, nella parte «Oggi» (inPagina) della Home del
  // titolare. Alla fine si rilegge; «Vai alla settimana» dal telefono porta alla
  // settimana del box, dal computer la settimana è già qui sotto (`onScritto`).
  const avvio = useAvvioGuidato({ centro, ruolo: avvioGuidato ? centro.ruolo : null, classi })
  const fineAvvio = (allaSettimana) => {
    caricaClassi(); leggi(); onScritto?.()
    if (allaSettimana && !inPagina) navigate(`/centro/${centro.id}?scheda=settimana`)
  }

  useEffect(() => {
    // Un altro centro = un altro componente (Home.jsx usa `key`): niente reset qui.
    let vivo = true
    leggi()
    caricaClassi()
    if (titolare) {
      leggiAtletiCentro(centro.id)
        .then(r => { if (vivo) setAtleti(r.atleti) })
        .catch(e => console.warn('Atleti del centro non letti:', e))
    }
    return () => { vivo = false }
  }, [centro.id, titolare, leggi, caricaClassi])

  const nomi = useMemo(() => new Map((classi || []).map(c => [c.id, c.nome])), [classi])
  const nomeClasse = useCallback((id) => nomi.get(id) || 'Lezione', [nomi])

  if (lezioni === null) return <div className={`${CARD} h-40 animate-pulse`} />

  const conNome = lezioni.map(l => ({ ...l, nome: nomeClasse(l.classe_id) }))
  const diOggi = conNome.filter(l => l.data === oggi)
  const domani = piuGiorni(oggi, 1)

  return (
    <>
      <HomeCentroUI centri={centri} centroId={centro.id} onCentro={(id) => { vibraScelta(); onCentro(id) }} titolare={titolare} oggi={oggi} adesso={adesso}
        carosello={ordinaCarosello(diOggi, adesso)}
        domani={inPagina ? null : conNome.filter(l => l.data === domani)}
        scorciatoie={!inPagina}
        prenotatiOggi={diOggi.reduce((s, l) => s + (l.annullata ? 0 : l.prenotati || 0), 0)}
        conti={daFare({ lezioni, atleti: titolare ? atleti : [], oggi, adesso, titolare })}
        onScheda={(s) => { vibraScelta(); if (suScheda) suScheda(s); else navigate(`/centro/${centro.id}?scheda=${s}`) }}
        onApri={(l) => { vibraScelta(); setAperta(l) }} />
      <FogliLezione centro={centro} nomeClasse={nomeClasse} laterale={laterale}
        aperta={aperta} scelta={scelta} onAperta={setAperta} onScelta={setScelta} onCambiato={() => { leggi(); onScritto?.() }} daHome={!inPagina} />
      {avvio.mostra && (
        <AvvioGuidato centro={centro} laterale={laterale} onFatto={fineAvvio} onChiudi={avvio.chiudi} />
      )}
    </>
  )
}
