// Challenge.jsx — la sezione PUSHFIT CHALLENGE (/challenge, dietro
// l'interruttore `challenge`; spec docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md).
//
// Il logo, Uomini | Donne, gli ospiti ufficiali in cima, la classifica (il
// miglior tempo di ognuno, ospiti compresi col segno «Ospite»), la propria
// riga in giallo e, se non è fra le prime PRIMI, ripetuta in fondo.
// «Fai la challenge» apre il foglio; chi non ha la riga in `athletes` (un
// coach senza profilo atleta) vede solo la classifica.
// Tabelle assenti (migrazione non applicata) = la pagina non c'è: Home.
// Un errore (rete giù o database) = un avviso calmo con «Riprova», mai un alert.
// La pagina si carica in modo pigro (App.jsx): niente qui finisce nell'avvio.

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ChevronLeft, ShieldAlert } from 'lucide-react'
import { useAuth } from '../App'
import LogoChallenge from '../components/LogoChallenge'
import { CustomConfirm } from '../components/CustomModals'
import { ClassificaVuota, SezioneClassifica, Selettore } from '../components/challenge/ChallengeUI'
import FoglioFaiChallenge from '../components/challenge/FoglioFaiChallenge'
import FoglioPerOspite from '../components/challenge/FoglioPerOspite'
import { leggiClassifica, leggiMiaScelta, salvaMiaScelta, riprovaInAttesa } from '../lib/challengeDb'
import { sessoRicordato } from '../lib/challengeSesso'
import { eAdmin, eStaff } from '../lib/ruoli'
import { mostraErrore } from '../lib/alert'
import { vibraScelta } from '../lib/aptica'
import { BOTTONE_BRAND, BOTTONE_QUIETO, CARD, LABEL, VETRO } from '../lib/stiliCard'
import { useIndietro } from '../useIndietro'

// Quante righe della classifica si mostrano; la propria, se è più giù, va in fondo.
const PRIMI = 50

export default function Challenge() {
  const { user, role } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro(role === 'athlete' ? '/profile' : '/libreria')
  const [sesso, setSesso] = useState(() => sessoRicordato(user?.id) || 'uomo')
  // Per sesso: undefined = in lettura · { righe } · { errore: true } · { assente: true }
  const [classifiche, setClassifiche] = useState({})
  // { disponibile, mostra, fuori } — null finché non arriva (o se non si legge)
  const [scelta, setScelta] = useState(null)
  const [foglio, setFoglio] = useState(false)
  const [foglioOspite, setFoglioOspite] = useState(false)
  const [senzaProfilo, setSenzaProfilo] = useState(false)
  const [conferma, setConferma] = useState(null)
  const [giri, setGiri] = useState(0)
  const [giriScelta, setGiriScelta] = useState(0)

  const carica = useCallback((s) => {
    let vivo = true
    leggiClassifica(s)
      .then(r => { if (vivo) setClassifiche(c => ({ ...c, [s]: r.disponibile ? { righe: r.righe } : { assente: true } })) })
      .catch(e => {
        console.warn('Classifica della challenge non letta:', e)
        if (vivo) setClassifiche(c => ({ ...c, [s]: { errore: true } }))
      })
    return () => { vivo = false }
  }, [])

  useEffect(() => carica(sesso), [carica, sesso, giri])

  // I tempi rimasti sul telefono (STOP senza rete) partono anche da qui: se ne
  // è partito qualcuno la classifica si rilegge, con la propria riga nuova.
  useEffect(() => {
    let vivo = true
    riprovaInAttesa(user?.id)
      .then(salvati => { if (vivo && salvati > 0) { setClassifiche({}); setGiri(g => g + 1) } })
      .catch(() => {})
    return () => { vivo = false }
  }, [user?.id])

  // Senza rete la scelta non si legge: la carta «Come compari» non c'è (mai un
  // rimando alla Home) e «Riprova» la rilegge insieme alla classifica.
  useEffect(() => {
    let vivo = true
    leggiMiaScelta()
      .then(r => { if (vivo && r.disponibile) setScelta(r) })
      .catch(e => console.warn('Scelta della challenge non letta:', e))
    return () => { vivo = false }
  }, [giriScelta])

  const corrente = classifiche[sesso]
  if (corrente?.assente) return <Navigate to="/" replace />

  const scegliSesso = (s) => { if (s !== sesso) { vibraScelta(); setSesso(s) } }

  // Si rilegge tutto: la propria riga entra, esce o cambia nome.
  const ricarica = () => { setClassifiche({}); setGiri(g => g + 1) }
  // «Riprova»: anche la propria scelta, se non si era letta.
  const riprova = () => { ricarica(); if (!scelta) setGiriScelta(g => g + 1) }

  const salva = async (nuova) => {
    const prima = scelta
    setScelta(s => ({ ...s, ...nuova }))
    try {
      await salvaMiaScelta(nuova)
      ricarica()
    } catch (e) {
      console.warn('Scelta della challenge non salvata:', e)
      setScelta(prima)
      mostraErrore('Non sono riuscito a salvare la scelta. Controlla la connessione e riprova.')
    }
  }

  const scegliMostra = (m) => {
    if (!scelta || m === scelta.mostra) return
    vibraScelta()
    salva({ mostra: m, fuori: scelta.fuori })
  }

  const esci = () => setConferma({
    title: 'Esci dalla classifica?',
    message: 'I tuoi tempi restano salvati, ma nessuno li vede finché non rientri.',
    confirmLabel: 'Esci',
    onConfirm: () => salva({ mostra: scelta.mostra, fuori: true }),
  })
  const rientra = () => salva({ mostra: scelta.mostra, fuori: false })

  const partito = (_athleteWorkoutId, workoutId) => {
    setFoglio(false)
    navigate(`/workout/${workoutId}?athlete_id=${user?.id}&challenge=1`)
  }

  // Senza la migrazione della prova condotta il tasto non c'è, nemmeno per un admin.
  // Le prove per un ospite le fa partire SOLO un admin (decisione del committente,
  // 15/12/2026): atleti e coach fanno solo le prove per sé, anche se un tempo
  // erano stati abilitati con `conduce`.
  const conduce = scelta?.conduceDisponibile !== false && eAdmin(role)

  const partitoPerOspite = (workoutId) => {
    setFoglioOspite(false)
    navigate(`/workout/${workoutId}?challenge=1`)
  }

  const righe = corrente?.righe || []
  const ospiti = righe.filter(r => r.ospite)
  const visibili = righe.slice(0, PRIMI)
  const mia = righe.find(r => r.mio)
  const miaInFondo = mia && !visibili.includes(mia) ? mia : null

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-2 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <button type="button" aria-label="Torna indietro" onClick={indietro}
          className={`w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
          <ChevronLeft size={19} />
        </button>
      </div>

      <div className="cascata max-w-2xl mx-auto flex flex-col gap-6">
        {/* Centrato: la C di CHALLENGE sporge a sinistra della P (LogoChallenge). */}
        <h1 className="flex justify-center pt-1"><LogoChallenge altezza={34} /></h1>

        <Selettore etichetta="Classifica di" voci={[['uomo', 'Uomini'], ['donna', 'Donne']]} valore={sesso} onScegli={scegliSesso} />

        {!senzaProfilo && (
          <button type="button" onClick={() => { vibraScelta(); setFoglio(true) }} className={`${BOTTONE_BRAND} w-full`}>
            Fai la challenge
          </button>
        )}
        {conduce && (
          <button type="button" onClick={() => { vibraScelta(); setFoglioOspite(true) }} className={`${BOTTONE_QUIETO} w-full`}>
            Fai partire per un ospite
          </button>
        )}

        {corrente === undefined && (
          <div className="flex flex-col gap-2" aria-hidden="true">
            {[0, 1, 2].map(i => <div key={i} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-14 animate-pulse" />)}
          </div>
        )}
        {corrente?.errore && (
          <div className="flex flex-col items-start gap-3 px-1">
            <p role="alert" className="text-sm text-gray-300">Non riesco a caricare la classifica.</p>
            <button type="button" onClick={riprova}
              className={`min-h-[40px] px-4 rounded-full text-[14px] font-bold text-white ${VETRO}`}>
              Riprova
            </button>
          </div>
        )}
        {corrente?.righe && (righe.length === 0 ? <ClassificaVuota /> : (
          <>
            {ospiti.length > 0 && <SezioneClassifica titolo="Ospiti ufficiali" righe={ospiti} />}
            <SezioneClassifica titolo="Classifica" righe={visibili} dopo={miaInFondo} />
          </>
        ))}

        {scelta && !senzaProfilo && (
          <section aria-label="La tua presenza in classifica" className={`${CARD} p-5 flex flex-col gap-4`}>
            <div className="flex flex-col gap-2">
              <h2 className={LABEL}>Come compari</h2>
              <Selettore etichetta="Come compari" voci={[['nome', 'Nome'], ['iniziali', 'Iniziali']]}
                valore={scelta.mostra} onScegli={scegliMostra} piccolo />
            </div>
            <button type="button" onClick={scelta.fuori ? rientra : esci}
              className={`min-h-[44px] rounded-2xl text-[14px] font-bold ${VETRO}
                          ${scelta.fuori ? 'text-white' : 'text-gray-300 hover:text-white'}`}>
              {scelta.fuori ? 'Rientra in classifica' : 'Esci dalla classifica'}
            </button>
          </section>
        )}

        {eAdmin(role) && (
          <Link to="/challenge/staff"
            className="self-center inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-[14px] font-bold text-gray-300 hover:text-white">
            <ShieldAlert size={16} aria-hidden="true" />Tempi da controllare
          </Link>
        )}
      </div>

      <FoglioFaiChallenge aperto={foglio} onChiudi={() => setFoglio(false)} onPartito={partito}
        scelta={scelta} onScelta={(nuova) => setScelta(s => ({ ...s, ...nuova }))}
        onSenzaProfilo={() => { setFoglio(false); setSenzaProfilo(true) }} />

      <FoglioPerOspite aperto={foglioOspite} onChiudi={() => setFoglioOspite(false)} onPartito={partitoPerOspite}
        puoScegliereAtleta={eStaff(role)} eAdmin={eAdmin(role)} />

      {createPortal(<CustomConfirm info={conferma} onClose={() => setConferma(null)} />, document.body)}
    </div>
  )
}
