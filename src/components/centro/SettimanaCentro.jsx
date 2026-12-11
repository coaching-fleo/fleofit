// SettimanaCentro.jsx — la scheda Settimana del centro: letture, selezione e
// le quattro assegnazioni (piano 2, Task 5; spec §6.2). La presentazione sta
// in SettimanaUI.jsx; i fogli e le scritture in FogliLezione.jsx (dal
// 09/12/2026, condivisi con la Home del centro): dopo ogni scrittura si
// rilegge la settimana.
//
// Orario guidato (12/12/2026): per ogni giorno da oggi in poi «Aggiungi lezione»
// (FoglioLezioneSingola), «Chiudi giorno» (FoglioChiudiGiorno) e «Riapri». Le
// chiusure si leggono insieme alle lezioni; se la tabella non c'è ancora
// (`disponibile: false`) o la lettura fallisce, i tre bottoni non compaiono e
// la settimana resta quella di prima.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { leggiLezioni, leggiChiusure, riapriGiorno } from '../../lib/centroDb'
import { useLezioniDalVivo } from '../../useLezioniDalVivo'
import { useClassiMancanti } from '../../useClassiMancanti'
import { giorniSettimana, perGiorno as raggruppa } from '../../lib/centroSettimana'
import { oggiRoma } from '../../lib/centro'
import { mostraErrore } from '../../lib/alert'
import { vibraScelta, vibraSuccesso } from '../../lib/aptica'
import SettimanaUI from './SettimanaUI'
import FogliLezione from './FogliLezione'
import FoglioLezioneSingola from './FoglioLezioneSingola'
import FoglioChiudiGiorno from './FoglioChiudiGiorno'
import MeseCentro from './MeseCentro'
import { CustomConfirm } from '../CustomModals'
import { prendiRiapertura } from '../../lib/lezioneRiaperta'

const SETTE = 7 * 86400000

// Il ritorno dalla scheda del workout (11/12/2026): prima di aprirla si salvano
// settimana e punto di scorrimento; al ritorno, letto il box giusto, si rimettono
// e la chiave si cancella (vale una volta sola). sessionStorage: è un passaggio
// fra due pagine, non una preferenza.
const CHIAVE_RITORNO = 'pushfit_settimana_scroll'
const leggiRitorno = (centroId) => {
  try {
    const r = JSON.parse(window.sessionStorage.getItem(CHIAVE_RITORNO) || 'null')
    return r?.centroId === centroId ? r : null
  } catch { return null }
}
const sposta = (g, verso) => new Date(Date.parse(`${g}T12:00:00Z`) + verso * SETTE).toISOString().slice(0, 10)

// `giro`/`onScritto` (10/12/2026): sulla pagina del box su computer sopra la
// settimana c'è la parte «Oggi» (HomeCentro): chi scrive avvisa l'altra, che rilegge.
// `onClassiMancanti` (12/12/2026): le classi le legge il genitore; una lezione di
// una classe che non c'è fra `classi` (una lezione singola nuova) gli chiede di rileggerle.
export default function SettimanaCentro({ centro, classi, giorno: giornoIniziale, laterale = false, onGiorno, giro = 0, onScritto, onClassiMancanti }) {
  const oggi = oggiRoma()
  const [ritorno] = useState(() => leggiRitorno(centro.id))
  const [giorno, setGiorno] = useState(() => ritorno?.giorno || giornoIniziale || oggi)
  const giorni = useMemo(() => giorniSettimana(giorno), [giorno])
  const [lezioni, setLezioni] = useState(null)
  const [selezione, setSelezione] = useState(null)
  const [aperta, setAperta] = useState(null)
  // { ids, data } delle lezioni per cui si sceglie il workout.
  const [scelta, setScelta] = useState(null)
  // Le chiusure della settimana; null = non disponibili (i bottoni del giorno non compaiono).
  const [chiusure, setChiusure] = useState(null)
  // La data del giorno a cui si aggiunge una lezione, o che si chiude.
  const [aggiungi, setAggiungi] = useState(null)
  const [chiudi, setChiudi] = useState(null)
  const [conferma, setConferma] = useState(null)
  // Il mese piccolo per saltare a una settimana lontana.
  const [mese, setMese] = useState(false)

  // Ogni lettura ha il suo numero: cambiando settimana in fretta, la risposta di
  // una lettura superata (arrivata tardi) non sovrascrive quella giusta.
  const turno = useRef(0)
  const leggi = useCallback(() => {
    const mio = ++turno.current
    const attuale = () => mio === turno.current
    leggiLezioni(centro.id, giorni[0], giorni[6])
      .then(r => {
        if (!attuale()) return
        setLezioni(r.lezioni)
        // Di ritorno dalle presenze il foglio della lezione si riapre: lo fa
        // l'effetto sotto, DOPO aver rimesso la pagina al suo punto.
        const daRiaprire = prendiRiapertura(r.lezioni)
        if (daRiaprire) riaprire.current = daRiaprire
      })
      .catch(e => {
        if (!attuale()) return
        console.warn('Lezioni non lette:', e); setLezioni([]); mostraErrore('Non riesco a leggere le lezioni.')
      })
    // Dentro un `then`: anche un errore immediato resta qui e non ferma la settimana.
    Promise.resolve()
      .then(() => leggiChiusure(centro.id, giorni[0]))
      .then(r => { if (attuale()) setChiusure(r.disponibile ? r.chiusure.filter(c => c.data <= giorni[6]) : null) })
      .catch(e => { if (!attuale()) return; console.warn('Chiusure non lette:', e); setChiusure(null) })
  }, [centro.id, giorni])
  useEffect(() => { leggi() }, [leggi])
  useLezioniDalVivo(centro.id, leggi)
  useClassiMancanti(lezioni, classi, onClassiMancanti)
  useEffect(() => { if (giro) leggi() }, [giro, leggi])

  // Lette le lezioni la prima volta, si torna al punto salvato (dopo il disegno).
  const rimesso = useRef(false)
  const riaprire = useRef(null)
  // Il punto della pagina quando si è aperta la lezione (vedi salvaRitorno).
  const puntoAllApertura = useRef(0)
  useEffect(() => {
    if (lezioni === null || rimesso.current) return
    rimesso.current = true
    if (ritorno) window.sessionStorage.removeItem(CHIAVE_RITORNO)
    if (!ritorno && !riaprire.current) return
    window.requestAnimationFrame(() => {
      if (ritorno) window.scrollTo(0, ritorno.y || 0)
      // ⚠️ Il foglio blocca la pagina dove si trova quando si apre: aperto
      // prima di scorrere, la settimana restava in cima (visto l'11/12/2026).
      const l = riaprire.current
      riaprire.current = null
      if (l) { puntoAllApertura.current = Math.round(window.scrollY || 0); setAperta(l) }
    })
  }, [lezioni, ritorno])
  // ⚠️ Il punto si prende quando si APRE la lezione: col foglio aperto la pagina
  // è bloccata e `scrollY` vale 0 (visto nel browser l'11/12/2026).
  const salvaRitorno = () => {
    try {
      window.sessionStorage.setItem(CHIAVE_RITORNO, JSON.stringify({ centroId: centro.id, y: puntoAllApertura.current, giorno }))
    } catch { /* senza sessionStorage si torna in cima, come prima */ }
  }

  const cambiaGiorno = (g) => { vibraScelta(); setGiorno(g); setSelezione(null); onGiorno?.(g) }
  const nomi = useMemo(() => new Map((classi || []).map(c => [c.id, c.nome])), [classi])
  const nomeClasse = (id) => nomi.get(id) || 'Lezione'
  const perGiorno = useMemo(() => raggruppa(lezioni || []), [lezioni])
  const chiusurePerGiorno = useMemo(() => {
    if (!chiusure) return null
    const m = new Map()
    for (const c of chiusure) m.set(c.data, [...(m.get(c.data) || []), c])
    return m
  }, [chiusure])

  const scritto = () => { leggi(); onScritto?.() }
  const chiediRiapri = (g, etichetta) => {
    vibraScelta()
    const ids = (chiusurePerGiorno?.get(g) || []).map(c => c.id)
    setConferma({
      title: `Riaprire ${etichetta}?`,
      message: 'Le lezioni di quel giorno tornano prenotabili. Chi era prenotato non riceve avvisi.',
      confirmLabel: 'Riapri',
      onConfirm: async () => {
        try {
          await riapriGiorno(ids)
          vibraSuccesso()
        } catch (e) {
          console.warn('Giorno non riaperto:', e)
          mostraErrore('Non sono riuscito a riaprire il giorno.')
        }
        scritto()
      },
    })
  }

  const dataDi = (ids) => (lezioni || []).find(l => l.id === ids[0])?.data || giorno
  const sceglie = (ids) => setScelta({ ids, data: dataDi(ids) })

  if (lezioni === null) {
    return [0, 1, 2].map(i => <div key={i} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-20 animate-pulse" />)
  }

  return (
    <>
      <SettimanaUI giorni={giorni} perGiorno={perGiorno} nomeClasse={nomeClasse} oggi={oggi} adesso={new Date()}
        selezione={selezione}
        onPrima={() => cambiaGiorno(sposta(giorno, -1))}
        onDopo={() => cambiaGiorno(sposta(giorno, 1))}
        onOggi={() => cambiaGiorno(oggi)}
        onSeleziona={() => { vibraScelta(); setSelezione(s => (s ? null : new Set())) }}
        onSpunta={(id) => setSelezione(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })}
        onApri={(l) => { vibraScelta(); puntoAllApertura.current = Math.round(window.scrollY || 0); setAperta(l) }}
        onScegli={(l) => { vibraScelta(); sceglie([l.id]) }}
        onGiorno={(g, ids) => { vibraScelta(); sceglie(ids) }}
        onAssegnaSelezione={() => sceglie([...selezione])}
        chiusurePerGiorno={chiusurePerGiorno}
        onAggiungi={(g) => { vibraScelta(); setAggiungi(g) }}
        onChiudiGiorno={(g) => { vibraScelta(); setChiudi(g) }}
        onRiapri={chiediRiapri}
        onMese={() => { vibraScelta(); setMese(true) }} />

      <FogliLezione centro={centro} nomeClasse={nomeClasse} laterale={laterale}
        aperta={aperta} scelta={scelta} onAperta={setAperta} onScelta={setScelta}
        onCambiato={scritto} onFatto={() => setSelezione(null)}
        onPrimaDiUscire={salvaRitorno} />

      {aggiungi && (
        <FoglioLezioneSingola centroId={centro.id} data={aggiungi} laterale={laterale}
          onCreata={(id, tipo) => { setAggiungi(null); scritto(); if (tipo === 'classe') onClassiMancanti?.() }} onChiudi={() => setAggiungi(null)} />
      )}
      {chiudi && (
        <FoglioChiudiGiorno centroId={centro.id} data={chiudi} classi={classi || []} laterale={laterale}
          lezioni={perGiorno.get(chiudi) || []}
          giaChiuse={(chiusurePerGiorno?.get(chiudi) || []).map(c => c.classe_id).filter(Boolean)}
          onChiuso={() => { setChiudi(null); scritto() }} onCambiato={scritto} onChiudi={() => setChiudi(null)} />
      )}
      {mese && (
        <MeseCentro centroId={centro.id} giorno={giorno} laterale={laterale}
          onScegli={(g) => { setMese(false); cambiaGiorno(g) }} onChiudi={() => setMese(false)} />
      )}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </>
  )
}
