// «Vuoi entrare in …?» (piano 4 del Centro, Task 4).
//
// /entra-centro/<codice> — ci arriva chi ha GIÀ l'account e tocca il link
// d'invito del centro con l'app aperta: il link è lo stesso `/invito/<codice>`
// dei coach, e Login, trovando una sessione, manda qui invece che alla Home.
// Il link collega l'account al centro; non fa entrare nell'account.
//
// · non è un invito del centro: interruttore `registrazione_aperta` spento → Home,
//   in silenzio; acceso → potrebbe essere il codice di un coach, e apre il foglio
//   «Vuoi farti seguire da …?» (a meno che il cancello l'abbia già tenuto in
//   `codiceCoachInAttesa`: allora lo apre App.jsx e qui si va alla Home);
// · valido → la domanda, «Entra» / «Non ora»;
// · già usato → se l'ha usato lui (`entraConCodice` torna il centro) dritto
//   nel centro, se no «Chiedi a … un link nuovo»;
// · coach o admin → non entra da atleta (scelta del piano 4: ruoli e liste
//   si confonderebbero), nemmeno un admin in «Visualizza come atleta»;
// · senza rete → lo dice, con «Riprova» (prima tornava alla Home in silenzio).

import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import { useAuth } from '../App'
import { eStaff } from '../lib/ruoli'
import { infoInvito } from '../lib/centroDb'
import { entraConCodice, sonoAtletaDelCentro } from '../lib/invitoCentro'
import { inAnteprimaAtleta } from '../lib/anteprimaAtleta'
import { supabase } from '../supabaseClient'
import { azzeraCentroAtleta } from '../useCentroAtleta'
import { mostraErrore } from '../lib/alert'
import { vibraErrore, vibraSuccesso } from '../lib/aptica'
import { Guscio, Marchio, CtaGialla } from '../components/LoginUI'
import { useFunzione } from '../useFunzione'

// Un codice che non è di un centro può essere di un coach (registrazione aperta):
// il foglio lo dice. Pigro: l'indice non lo porta.
const FoglioCollegaCoach = lazy(() => import('../components/FoglioCollegaCoach'))

function Card({ titolo, testo, tinta = 'verde' }) {
  const bordo = tinta === 'verde' ? 'border-green-500/25' : 'border-[#2a2a2a]'
  return (
    <div className={`rounded-[26px] bg-[#1b1b1d] border ${bordo} px-5 py-6 flex flex-col items-center text-center gap-3`}>
      <span className={`w-[52px] h-[52px] rounded-full flex items-center justify-center ${tinta === 'verde' ? 'bg-green-500/15 border border-green-500/35 text-green-500' : 'bg-surface2 text-gray-400'}`}>
        <Building2 size={24} aria-hidden="true" />
      </span>
      <p className="text-[21px] font-black tracking-[-.02em] leading-tight text-white">{titolo}</p>
      {testo && <p className="text-[14px] text-gray-400 leading-snug">{testo}</p>}
    </div>
  )
}

function BottoneSecondario({ etichetta, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full rounded-2xl p-4 bg-surface2 border border-[#383838] text-white font-bold text-[15.5px] hover:bg-[#333] transition">
      {etichetta}
    </button>
  )
}

export default function EntraCentro() {
  const { codice = '' } = useParams()
  const { role, user, svuotaCodiceCoach, codiceCoachInAttesa } = useAuth() || {}
  const aperta = useFunzione('registrazione_aperta')
  const navigate = useNavigate()
  // ⚠️ In anteprima `role` dice 'athlete': conta il ruolo vero. Nell'ambiente
  // di prova con un atleta finto (VITE_DEMO_ATLETA) l'anteprima è il modo di
  // essere quell'atleta, quindi lì non conta.
  const staff = eStaff(role) || (inAnteprimaAtleta() && !import.meta.env.VITE_DEMO_ATLETA)
  // undefined = in lettura; null = non è un invito del centro; 'rete' = lettura fallita.
  const [info, setInfo] = useState(undefined)
  const [giro, setGiro] = useState(0)
  const [usato, setUsato] = useState(false)
  const [occupato, setOccupato] = useState(false)

  const alCentro = (id) => navigate(`/mio-centro?centro=${id}`, { replace: true })

  // Il codice resta nel link, non sul dispositivo: uno rimasto in sospeso
  // (una card del login lasciata a metà) il cancello lo riscatterebbe al
  // prossimo avvio, anche dopo «Non ora».
  useEffect(() => {
    if (localStorage.getItem('pushfit_invite_code') === codice) localStorage.removeItem('pushfit_invite_code')
  }, [codice])

  useEffect(() => {
    let vivo = true
    infoInvito(codice)
      .then(async (r) => {
        if (!vivo) return
        // Già usato: se è stato lui, è già dentro.
        if (r && !r.valido && !staff) {
          const id = await entraConCodice(codice)
          if (!vivo) return
          // Il database risponde col centro anche a chi il titolare ha tolto:
          // si controlla che sia ancora dentro.
          const dentro = id && await sonoAtletaDelCentro(supabase, user?.id, id)
          if (!vivo) return
          if (dentro) { azzeraCentroAtleta(); return alCentro(id) }
          setUsato(true)
        }
        setInfo(r)
      })
      .catch((e) => {
        console.warn('Invito del centro non letto:', e)
        if (!vivo) return
        // La funzione assente (database vecchio) vale «non è del centro»; il resto è la rete.
        setInfo(['PGRST202', '42883'].includes(e?.code) ? null : 'rete')
      })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codice, staff, giro])

  if (info === undefined) return null
  if (info === null) {
    // Interruttore spento: come prima, in silenzio alla Home. Acceso: potrebbe
    // essere il codice di un coach, e lo decide il foglio. In attesa: niente.
    if (aperta === null) return null
    if (!aperta || codiceCoachInAttesa === codice) return <Navigate to="/" replace />
    return (
      <Suspense fallback={null}>
        <FoglioCollegaCoach codice={codice}
          onChiudi={(esito) => { if (!esito?.tieniCodice) svuotaCodiceCoach?.(); navigate('/', { replace: true }) }} />
      </Suspense>
    )
  }
  if (info === 'rete') {
    return (
      <Guscio tinta="ambra">
        <div className="flex-1 flex flex-col justify-center gap-8 max-w-[420px] w-full mx-auto">
          <Marchio />
          <Card tinta="grigio" titolo="Non riesco a leggere l'invito." testo="Controlla la connessione e riprova." />
          <div className="flex flex-col gap-3">
            <CtaGialla etichetta="Riprova" onClick={() => { setInfo(undefined); setGiro(g => g + 1) }} />
            <BottoneSecondario etichetta="Torna alla Home" onClick={() => navigate('/', { replace: true })} />
          </div>
        </div>
      </Guscio>
    )
  }

  const entra = async () => {
    setOccupato(true)
    const id = await entraConCodice(codice)
    setOccupato(false)
    if (!id) { vibraErrore(); return mostraErrore('Non sono riuscito a farti entrare. Controlla la connessione e riprova.') }
    vibraSuccesso()
    azzeraCentroAtleta()
    alCentro(id)
  }

  return (
    <Guscio tinta={!staff && !usato ? 'verde' : 'ambra'}>
      <div className="flex-1 flex flex-col justify-center gap-8 max-w-[420px] w-full mx-auto">
        <Marchio />
        {staff ? (
          <>
            <Card tinta="grigio" titolo="Gli inviti del centro sono per gli atleti." testo={`Questo link è un invito di ${info.centro}.`} />
            <BottoneSecondario etichetta="Torna alla Home" onClick={() => navigate('/', { replace: true })} />
          </>
        ) : usato ? (
          <>
            <Card tinta="grigio" titolo="Questo invito è già stato usato." testo={`Chiedi a ${info.centro} un link nuovo.`} />
            <BottoneSecondario etichetta="Torna alla Home" onClick={() => navigate('/', { replace: true })} />
          </>
        ) : (
          <>
            <Card titolo={`Vuoi entrare in ${info.centro}?`} testo="Vedrai le sue lezioni e potrai prenotarti." />
            <div className="flex flex-col gap-3">
              <CtaGialla etichetta="Entra" onClick={entra} disabled={occupato} />
              <BottoneSecondario etichetta="Non ora" onClick={() => navigate('/', { replace: true })} />
            </div>
          </>
        )}
      </div>
    </Guscio>
  )
}
