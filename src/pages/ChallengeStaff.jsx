// ChallengeStaff.jsx — /challenge/staff: la schermata degli admin della
// PUSHFIT CHALLENGE (dietro l'interruttore `challenge`, solo admin).
//
// Quattro parti: «Chi conduce le prove» (dal 15/12/2026 solo gli admin: la sezione
// c'è solo se resta qualcuno abilitato prima, per toglierlo), «Da controllare» (i tempi sotto la soglia, con Nascondi/Rimetti:
// un tempo sospetto resta in classifica finché un admin non lo nasconde; quelli
// fatti con un account admin, le prove, anche con Elimina),
// «Ospiti ufficiali» (chi è ospite, e chi segnare fra chi ha già un tempo) e
// «Ospiti senza account» (i tempi a mano o al volo: si tolgono, solo quelli a mano,
// o si collegano a un profilo; il nome scritto resta quello in classifica) e
// «Nomi in classifica» (il nome d'arte di chi ha l'account, come «SESPO» per
// Edoardo Esposito: si scrive, si cambia, si toglie; 15/12/2026). Un non admin torna
// a /challenge. Errori di rete = avviso calmo con «Riprova», mai alert().
// Si carica in modo pigro (App.jsx).

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate } from 'react-router-dom'
import { ChevronLeft, Plus } from 'lucide-react'
import { useAuth } from '../App'
import LogoChallenge from '../components/LogoChallenge'
import { CustomConfirm } from '../components/CustomModals'
import FoglioTempoManuale from '../components/challenge/FoglioTempoManuale'
import FoglioCollega from '../components/challenge/FoglioCollega'
import FoglioNomeClassifica from '../components/challenge/FoglioNomeClassifica'
import {
  aggiungiManuale, collegaRisultato, eliminaTempo, leggiConduttori, leggiEliminabili, leggiNomiClassifica, leggiOspiti,
  leggiNascosti, leggiSenzaAccount, leggiSospetti, nascondi, salvaNomeClassifica, segnaConduce, segnaOspite, togliManuale,
} from '../lib/challengeDb'
import { formatTempoChallenge } from '../lib/challenge'
import { eAdmin } from '../lib/ruoli'
import { mostraErrore } from '../lib/alert'
import { nomeAtleta } from '../lib/rigaAtleta'
import { vibraScelta } from '../lib/aptica'
import { BOTTONE_BRAND, CARD, LABEL, META, RIGA, VETRO } from '../lib/stiliCard'
import { useIndietro } from '../useIndietro'

const OROLOGI = { garmin: 'Garmin', apple: 'Apple Watch', apple_watch: 'Apple Watch' }
const BOTTONE_PICCOLO = `min-h-[40px] px-4 rounded-full text-[13.5px] font-bold text-white shrink-0 ${VETRO}`
// Come BOTTONE_PICCOLO ma rosso: due colori del testo nella stessa classe non
// si sovrascrivono (CLAUDE.md §9), quindi è una costante a parte.
const BOTTONE_ELIMINA = BOTTONE_PICCOLO.replace('text-white', 'text-red-400')
const SESSO = { uomo: 'Uomo', donna: 'Donna' }

function Sezione({ titolo, children }) {
  return (
    <section aria-label={titolo} className="flex flex-col gap-3">
      <h2 className={`${LABEL} px-1`}>{titolo}</h2>
      {children}
    </section>
  )
}

function Errore({ testo, onRiprova }) {
  return (
    <div className="flex flex-col items-start gap-3 px-1">
      <p role="alert" className="text-sm text-gray-300">{testo}</p>
      <button type="button" onClick={onRiprova} className={BOTTONE_PICCOLO}>Riprova</button>
    </div>
  )
}

export default function ChallengeStaff() {
  const { role } = useAuth() || {}
  const admin = eAdmin(role)
  const indietro = useIndietro('/challenge')
  // Ogni parte: undefined = in lettura · { dati } · { errore: true }
  const [sospetti, setSospetti] = useState()
  const [ospiti, setOspiti] = useState()
  const [senza, setSenza] = useState()
  // I tempi nascosti, anche quelli nascosti dalla classifica (15/12/2026): qui si rimettono.
  const [nascosti, setNascosti] = useState()
  const [conduttori, setConduttori] = useState()
  // { dati: { disponibile, persone } } — senza la colonna la sezione non c'è.
  const [nomi, setNomi] = useState()
  const [nomeAperto, setNomeAperto] = useState(null) // la persona col foglio del nome aperto
  // Gli id che si possono eliminare (challenge_eliminabili). Senza la funzione,
  // o se la lettura fallisce, l'insieme è vuoto: il tasto Elimina non compare.
  const [eliminabili, setEliminabili] = useState(() => new Set())
  const [collega, setCollega] = useState(null) // la riga da collegare, col foglio aperto
  const [erroreCollega, setErroreCollega] = useState(null)
  const [scelto, setScelto] = useState('')
  const [foglio, setFoglio] = useState(false)
  const [conferma, setConferma] = useState(null)
  const [giri, setGiri] = useState(0)

  const carica = useCallback(() => {
    let vivo = true
    const leggi = (promessa, imposta, cosa) => promessa
      .then(dati => { if (vivo) imposta({ dati }) })
      .catch(e => { console.warn(`${cosa} della challenge non letti:`, e); if (vivo) imposta({ errore: true }) })
    leggi(leggiSospetti(), setSospetti, 'I tempi sospetti')
    leggi(leggiOspiti(), setOspiti, 'Gli ospiti')
    leggi(leggiSenzaAccount(), setSenza, 'Gli ospiti senza account')
    leggi(leggiNascosti(), setNascosti, 'I tempi nascosti')
    leggi(leggiNomiClassifica(), setNomi, 'I nomi in classifica')
    leggiConduttori()
      .then(r => { if (vivo) setConduttori({ dati: r.conduttori, disponibile: r.disponibile }) })
      .catch(e => { console.warn('Chi conduce della challenge non letto:', e); if (vivo) setConduttori({ errore: true }) })
    leggiEliminabili()
      .then(r => { if (vivo) setEliminabili(r.ids) })
      .catch(e => { console.warn('Tempi eliminabili della challenge non letti:', e); if (vivo) setEliminabili(new Set()) })
    return () => { vivo = false }
  }, [])

  useEffect(() => { if (admin) return carica() }, [admin, carica, giri])

  if (!admin) return <Navigate to="/challenge" replace />

  const ricarica = () => { setSospetti(undefined); setOspiti(undefined); setSenza(undefined); setNascosti(undefined); setConduttori(undefined); setNomi(undefined); setGiri(g => g + 1) }

  // Il cambio si vede subito e, se la scrittura fallisce, torna com'era.
  const cambiaNascosto = async (id, nascosto) => {
    vibraScelta()
    const metti = (v) => setSospetti(s => (s?.dati ? { dati: s.dati.map(r => (r.id === id ? { ...r, nascosto: v } : r)) } : s))
    const mettiSenza = (v) => setSenza(s => (s?.dati ? { dati: s.dati.map(r => (r.id === id ? { ...r, nascosto: v } : r)) } : s))
    const mettiNascosti = (v) => setNascosti(s => (s?.dati ? { dati: s.dati.map(r => (r.id === id ? { ...r, nascosto: v } : r)) } : s))
    metti(nascosto)
    mettiSenza(nascosto)
    mettiNascosti(nascosto)
    try {
      await nascondi(id, nascosto)
    } catch (e) {
      console.warn('Tempo non nascosto:', e)
      metti(!nascosto)
      mettiSenza(!nascosto)
      mettiNascosti(!nascosto)
      mostraErrore('Non sono riuscito a salvare la modifica. Controlla la connessione e riprova.')
    }
  }

  const cambiaOspite = async (utenteId, ospite) => {
    vibraScelta()
    try {
      await segnaOspite(utenteId, ospite)
      setScelto('')
      const dati = await leggiOspiti()
      setOspiti({ dati })
    } catch (e) {
      console.warn('Ospite non salvato:', e)
      mostraErrore('Non sono riuscito a salvare la modifica. Controlla la connessione e riprova.')
    }
  }

  const aggiungi = async (voce) => {
    await aggiungiManuale(voce)
    setFoglio(false)
    ricarica()
  }

  const togli = (m) => setConferma({
    title: 'Togliere questo tempo?',
    message: `Il tempo di ${m.nome} (${formatTempoChallenge(m.tempo_ms)}) sparisce dalla classifica. Non si può annullare.`,
    confirmLabel: 'Togli',
    onConfirm: async () => {
      try {
        await togliManuale(m.id)
        setSenza(s => (s?.dati ? { dati: s.dati.filter(r => r.id !== m.id) } : s))
        setSospetti(s => (s?.dati ? { dati: s.dati.filter(r => r.id !== m.id) } : s))
      } catch (e) {
        console.warn('Tempo a mano non tolto:', e)
        mostraErrore('Non sono riuscito a toglierlo. Controlla la connessione e riprova.')
      }
    },
  })

  const elimina = (r) => setConferma({
    title: 'Eliminare questo tempo?',
    message: `Il tempo di ${r.nome} (${formatTempoChallenge(r.tempo_ms)}) sparisce dalla classifica, e con lui la sua prova nel calendario. Non si torna indietro.`,
    confirmLabel: 'Elimina',
    onConfirm: async () => {
      let esito
      try { esito = await eliminaTempo(r.id) } catch (e) { esito = { errore: e } }
      if (esito?.errore) {
        console.warn('Tempo non eliminato:', esito.errore)
        mostraErrore('Non sono riuscito a eliminarlo. Controlla la connessione e riprova.')
        return
      }
      setSospetti(s => (s?.dati ? { dati: s.dati.filter(x => x.id !== r.id) } : s))
      setSenza(s => (s?.dati ? { dati: s.dati.filter(x => x.id !== r.id) } : s))
    },
  })

  const togliConduce = async (c) => {
    vibraScelta()
    try {
      await segnaConduce(c.utenteId, false)
      setConduttori(s => (s?.dati ? { ...s, dati: s.dati.filter(x => x.utenteId !== c.utenteId) } : s))
    } catch (e) {
      console.warn('Conduttore non tolto:', e)
      mostraErrore('Non sono riuscito a salvare la modifica. Controlla la connessione e riprova.')
    }
  }

  // Scelto l'atleta: prima si chiede conferma, poi si collega. Se fallisce, il
  // foglio resta aperto con l'avviso.
  const scegliPerCollegare = (atleta) => {
    const riga = collega
    setErroreCollega(null)
    setConferma({
      title: 'Collegare il tempo?',
      // Il nome scritto resta il nome in classifica (challenge_nome_2026-12-15.sql),
      // se la persona non ne ha già uno: si cambia da «Nomi in classifica».
      message: `Il tempo di ${riga.nome} passa a ${nomeAtleta(atleta)}. In classifica si vedrà «${riga.nome}», se non ha già un altro nome: lo cambi da «Nomi in classifica». Il collegamento non si annulla da qui.`,
      confirmLabel: 'Collega',
      onConfirm: async () => {
        let esito
        try { esito = await collegaRisultato(riga.id, atleta.id) } catch (e) { esito = { errore: e } }
        if (esito?.errore) {
          console.warn('Tempo non collegato:', esito.errore)
          setErroreCollega('Non sono riuscito a collegarlo. Controlla la connessione e riprova.')
          return
        }
        setCollega(null)
        ricarica()
      },
    })
  }

  const salvaNome = async (valore) => {
    const persona = nomeAperto
    await salvaNomeClassifica(persona.utenteId, valore)
    setNomi(s => (s?.dati ? { dati: { ...s.dati, persone: s.dati.persone.map(x => (x.utenteId === persona.utenteId ? { ...x, nomeClassifica: valore || null } : x)) } } : s))
    setNomeAperto(null)
  }

  // Senza la migrazione della prova condotta (colonna `conduce` assente) i tasti
  // nuovi non ci sono. Finché non si sa, nemmeno: compaiono solo a lettura finita.
  const condotta = conduttori?.disponibile === true
  const rimastiDaTogliere = conduttori?.dati || []
  const lista = sospetti?.dati || []
  const candidati = ospiti?.dati?.candidati || []

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-2 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <button type="button" aria-label="Torna indietro" onClick={indietro}
          className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
          <ChevronLeft size={19} />
        </button>
      </div>

      <div className="cascata max-w-2xl mx-auto flex flex-col gap-7">
        <div className="flex flex-col items-center gap-2 pt-1">
          <h1 className="flex justify-center"><LogoChallenge altezza={30} /></h1>
          <p className={META}>Staff</p>
        </div>

        {/* Le prove per un ospite le fa partire solo un admin (15/12/2026): non si
            abilita più nessuno. Chi era stato abilitato prima resta qui solo per
            toglierlo; a lista vuota la sezione sparisce. */}
        {(conduttori?.errore || rimastiDaTogliere.length > 0) && <Sezione titolo="Chi conduce le prove">
          {conduttori?.errore && <Errore testo="Non riesco a caricare chi conduce." onRiprova={ricarica} />}
          {rimastiDaTogliere.length > 0 && (
            <div className={`${CARD} p-4 flex flex-col gap-4`}>
              <p className="text-sm text-gray-400">Le prove per un ospite le fanno partire solo gli admin. Queste persone erano abilitate: toglile.</p>
              <ul className="flex flex-col gap-2">
                {rimastiDaTogliere.map(c => (
                  <li key={c.utenteId} className="flex items-center gap-3">
                    <span className="flex-1 min-w-0 truncate text-[15px] font-bold text-white">{c.nome}</span>
                    <button type="button" aria-label={`Togli ${c.nome}`} onClick={() => togliConduce(c)} className={BOTTONE_PICCOLO}>Togli</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Sezione>}

        <Sezione titolo="Da controllare">
          {sospetti === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {sospetti?.errore && <Errore testo="Non riesco a caricare i tempi." onRiprova={ricarica} />}
          {sospetti?.dati && (lista.length === 0
            ? <p className="px-1 text-sm text-gray-400">Nessun tempo da controllare</p>
            : (
              <ul className="flex flex-col gap-2">
                {lista.map(r => (
                  <li key={r.id} className={`${RIGA} p-4 flex items-center gap-3 ${r.nascosto ? 'opacity-60' : ''}`}>
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-white">{r.nome}</span>
                      <span className={META}>
                        {SESSO[r.sesso]}{r.nascosto ? ' · nascosto' : ''}
                        {r.fonte === 'manuale' ? ' · a mano' : ''}
                      </span>
                      {Array.isArray(r.parziali) && r.parziali.length > 0 && (
                        <span className={`${META} tabular-nums`}>{r.parziali.map(formatTempoChallenge).join(' · ')}</span>
                      )}
                      {r.tempo_orologio_ms && (
                        <span className={`${META} tabular-nums`}>
                          {OROLOGI[r.fonte_orologio] || 'Orologio'}: {formatTempoChallenge(r.tempo_orologio_ms)}
                        </span>
                      )}
                    </div>
                    <span className="text-[17px] font-black tabular-nums text-brand shrink-0">{formatTempoChallenge(r.tempo_ms)}</span>
                    <div className="flex flex-col gap-2 shrink-0">
                      <button type="button" onClick={() => cambiaNascosto(r.id, !r.nascosto)} className={BOTTONE_PICCOLO}>
                        {r.nascosto ? 'Rimetti' : 'Nascondi'}
                      </button>
                      {eliminabili.has(r.id) && (
                        <button type="button" aria-label={`Elimina il tempo di ${r.nome}`} onClick={() => { vibraScelta(); elimina(r) }}
                          className={BOTTONE_ELIMINA}>
                          Elimina
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ))}
        </Sezione>

        <Sezione titolo="Nascosti">
          {nascosti === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {nascosti?.errore && <Errore testo="Non riesco a caricare i tempi nascosti." onRiprova={ricarica} />}
          {nascosti?.dati && (nascosti.dati.length === 0
            ? <p className="px-1 text-sm text-gray-400">Nessun tempo nascosto</p>
            : (
              <ul className="flex flex-col gap-2">
                {nascosti.dati.map(r => (
                  <li key={r.id} className={`${RIGA} p-4 flex items-center gap-3 ${r.nascosto ? 'opacity-60' : ''}`}>
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-white">{r.nome}</span>
                      <span className={META}>{SESSO[r.sesso]}{r.nascosto ? ' · nascosto' : ' · rimesso'}</span>
                    </div>
                    <span className="text-[17px] font-black tabular-nums text-brand shrink-0">{formatTempoChallenge(r.tempo_ms)}</span>
                    <button type="button" aria-label={`${r.nascosto ? 'Rimetti' : 'Nascondi'} il tempo di ${r.nome}`}
                      onClick={() => cambiaNascosto(r.id, !r.nascosto)} className={BOTTONE_PICCOLO}>
                      {r.nascosto ? 'Rimetti' : 'Nascondi'}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </Sezione>

        <Sezione titolo="Ospiti ufficiali">
          {ospiti === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {ospiti?.errore && <Errore testo="Non riesco a caricare gli ospiti." onRiprova={ricarica} />}
          {ospiti?.dati && (
            <div className={`${CARD} p-4 flex flex-col gap-4`}>
              {ospiti.dati.ospiti.length === 0
                ? <p className="text-sm text-gray-400">Nessun ospite segnato.</p>
                : (
                  <ul className="flex flex-col gap-2">
                    {ospiti.dati.ospiti.map(o => (
                      <li key={o.utenteId} className="flex items-center gap-3">
                        <span className="flex-1 min-w-0 truncate text-[15px] font-bold text-white">{o.nome}</span>
                        <button type="button" aria-label={`Togli ${o.nome}`} onClick={() => cambiaOspite(o.utenteId, false)} className={BOTTONE_PICCOLO}>Togli</button>
                      </li>
                    ))}
                  </ul>
                )}
              {candidati.length > 0 && (
                <div className="flex items-center gap-2">
                  <select aria-label="Chi segnare come ospite" value={scelto} onChange={e => setScelto(e.target.value)}
                    className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-[#111] border border-[#333] px-3 text-[14px] font-semibold text-white focus:outline-none focus:border-brand">
                    <option value="">Scegli una persona</option>
                    {candidati.map(c => <option key={c.utenteId} value={c.utenteId}>{c.nome}</option>)}
                  </select>
                  <button type="button" disabled={!scelto} onClick={() => cambiaOspite(scelto, true)}
                    className={`${BOTTONE_PICCOLO} disabled:opacity-40`}>Segna come ospite</button>
                </div>
              )}
            </div>
          )}
        </Sezione>

        <Sezione titolo="Ospiti senza account">
          <button type="button" onClick={() => { vibraScelta(); setFoglio(true) }} className={`${BOTTONE_BRAND} w-full inline-flex items-center justify-center gap-2`}>
            <Plus size={18} aria-hidden="true" />Aggiungi un tempo a mano
          </button>
          {senza === undefined && <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-16 animate-pulse" aria-hidden="true" />}
          {senza?.errore && <Errore testo="Non riesco a caricare gli ospiti senza account." onRiprova={ricarica} />}
          {senza?.dati && senza.dati.length > 0 && (
            <ul className="flex flex-col gap-2">
              {senza.dati.map(m => (
                <li key={m.id} className={`${RIGA} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-white">{m.nome}</span>
                      <span className={META}>{SESSO[m.sesso]} · {m.fonte === 'manuale' ? 'a mano' : 'al volo'}{m.nascosto ? ' · nascosto' : ''}</span>
                    </div>
                    <span className="text-[17px] font-black tabular-nums text-white shrink-0">{formatTempoChallenge(m.tempo_ms)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {condotta && (
                      <button type="button" aria-label={`Collega a un profilo ${m.nome}`}
                        onClick={() => { vibraScelta(); setErroreCollega(null); setCollega(m) }} className={BOTTONE_PICCOLO}>Collega a un profilo</button>
                    )}
                    <button type="button" aria-label={`${m.nascosto ? 'Rimetti' : 'Nascondi'} ${m.nome}`}
                      onClick={() => cambiaNascosto(m.id, !m.nascosto)} className={BOTTONE_PICCOLO}>{m.nascosto ? 'Rimetti' : 'Nascondi'}</button>
                    {m.fonte === 'manuale' && (
                      <button type="button" aria-label={`Togli ${m.nome}`} onClick={() => togli(m)} className={BOTTONE_PICCOLO}>Togli</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Sezione>

        {(nomi?.errore || nomi?.dati?.disponibile) && <Sezione titolo="Nomi in classifica">
          {nomi?.errore && <Errore testo="Non riesco a caricare i nomi in classifica." onRiprova={ricarica} />}
          {nomi?.dati?.disponibile && (nomi.dati.persone.length === 0
            ? <p className="px-1 text-sm text-gray-400">Nessuno con l'account ha ancora un tempo.</p>
            : (
              <ul className="flex flex-col gap-2">
                {nomi.dati.persone.map(x => (
                  <li key={x.utenteId} className={`${RIGA} p-4 flex items-center gap-3`}>
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-white">{x.nomeClassifica || x.nome}</span>
                      <span className={`${META} truncate`}>{x.nomeClassifica ? x.nome : 'Nome del profilo'}</span>
                    </div>
                    <button type="button" aria-label={`Nome in classifica di ${x.nome}`}
                      onClick={() => { vibraScelta(); setNomeAperto(x) }} className={BOTTONE_PICCOLO}>
                      {x.nomeClassifica ? 'Cambia' : 'Scegli'}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </Sezione>}
      </div>

      <FoglioNomeClassifica persona={nomeAperto} onChiudi={() => setNomeAperto(null)} onSalva={salvaNome} />
      <FoglioTempoManuale aperto={foglio} onChiudi={() => setFoglio(false)} onAggiungi={aggiungi} />
      <FoglioCollega aperto={!!collega} sottotitolo={collega ? `Il tempo di ${collega.nome}` : undefined}
        errore={erroreCollega} onScelto={scegliPerCollegare} onChiudi={() => setCollega(null)} />
      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </div>
  )
}
