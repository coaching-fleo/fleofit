// Il Centro per titolare e coach (piano docs/superpowers/plans/2026-12-05-centro-2-coach.md).
//
// /centro       → con un centro solo ci va dritto; con più si sceglie; con nessuno, Libreria.
// /centro/:id   → Settimana · Classi · Atleti · Coach (solo titolare).
//                 Atleti (piano 4): scadenze, rinnovo, rimozione, inviti.
//                 ?giorno=yyyy-MM-dd (la settimana da mostrare) e ?scheda=…
//
// Chi può entrare lo decide il database (staff_centro): qui si evita solo di
// mostrare una pagina vuota a chi arriva da un link di un centro non suo.
// L'admin entra in ogni centro e lo vede da titolare, come `staff_centro`.

import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Building2 } from 'lucide-react'
import { useAuth } from '../App'
import { useIndietro } from '../useIndietro'
import { useMieiCentri } from '../useMieiCentri'
import { eAdmin } from '../lib/ruoli'
import { VETRO, CARD } from '../lib/stiliCard'
import { vibraScelta } from '../lib/aptica'
import { leggiCentro, leggiClassi, salvaClasse, leggiChiusure } from '../lib/centroDb'
import { mostraErrore } from '../lib/alert'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import ClassiUI from '../components/centro/ClassiUI'
import FoglioChiusure from '../components/centro/FoglioChiusure'
import { oggiRoma } from '../lib/centro'
import FoglioClasse from '../components/centro/FoglioClasse'
import AvvioGuidato from '../components/centro/AvvioGuidato'
import { useAvvioGuidato } from '../useAvvioGuidato'
import SettimanaCentro from '../components/centro/SettimanaCentro'
import CoachUI from '../components/centro/CoachUI'
import AtletiCentroUI from '../components/centro/AtletiCentroUI'

// Su computer la scheda «Programma»: «Oggi» sopra, la settimana sotto.
import ProgrammaCentro from '../components/centro/ProgrammaCentro'

export default function Centro() {
  const { id } = useParams()
  const { role } = useAuth() || {}
  const centri = useMieiCentri()
  if (centri === null) return null
  if (!id) return <SceltaCentro centri={centri} />
  const mio = centri.find(c => c.id === id)
  if (!mio && !eAdmin(role)) return <Navigate to="/libreria" replace />
  return <PaginaCentro id={id} ruolo={mio?.ruolo ?? 'titolare'} proprio={!!mio} />
}

function SceltaCentro({ centri }) {
  const navigate = useNavigate()
  const indietro = useIndietro('/libreria')
  if (centri.length === 0) return <Navigate to="/libreria" replace />
  if (centri.length === 1) return <Navigate to={`/centro/${centri[0].id}`} replace />
  return (
    <Pagina titolo="Centri" onIndietro={indietro}>
      {centri.map(c => (
        <button key={c.id} type="button" onClick={() => { vibraScelta(); navigate(`/centro/${c.id}`) }}
          className={`${CARD} p-4 flex items-center gap-3 text-left active:scale-[.99] transition`}>
          <span className="w-11 h-11 rounded-full bg-[#2a2a2a] flex items-center justify-center shrink-0">
            <Building2 size={20} aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[16px] font-bold text-white truncate">{c.nome}</span>
            <span className="block text-[13px] text-gray-400">{c.ruolo === 'titolare' ? 'Titolare' : 'Coach'}</span>
          </span>
          <ChevronRight size={18} className="text-gray-500" aria-hidden="true" />
        </button>
      ))}
    </Pagina>
  )
}

function PaginaCentro({ id, ruolo, proprio }) {
  // Indietro = da dove si è entrati (Home, Libreria, una notifica…); la
  // Libreria solo se questa è la prima pagina (link, ricarica). 11/12/2026:
  // prima andava SEMPRE in Libreria, anche entrando dalla Home.
  const indietro = useIndietro('/libreria')
  // undefined = in lettura; null = non c'è (o non visibile).
  const [centro, setCentro] = useState(undefined)

  useEffect(() => {
    let vivo = true
    leggiCentro(id)
      .then(r => { if (vivo) setCentro(r.centro) })
      .catch(e => { console.warn('Centro non letto:', e); if (vivo) setCentro(null) })
    return () => { vivo = false }
  }, [id])

  const { role } = useAuth() || {}
  const desktop = eDesktop(useSchermoLargo(), role)

  if (centro === undefined) return null
  if (centro === null) return <Navigate to="/libreria" replace />

  // Su computer la Libreria non c'è e il box è una voce della barra in alto:
  // niente freccia indietro, è una destinazione come la Home.
  return (
    <Pagina titolo={centro.nome} onIndietro={desktop ? null : indietro}>
      <ContenutoCentro centro={centro} ruolo={ruolo} proprio={proprio} />
    </Pagina>
  )
}

const NOMI_SCHEDE = { settimana: 'Settimana', classi: 'Classi', atleti: 'Atleti', coach: 'Coach' }

function ContenutoCentro({ centro, ruolo, proprio }) {
  const { role, user } = useAuth() || {}
  const laterale = eDesktop(useSchermoLargo(), role)
  const centri = useMieiCentri()
  // Il titolare su computer ha il «Programma» come Home e le altre schede
  // nella barra in alto (BarraAlta): qui niente fila di schede.
  const titolareDesktop = laterale && ruolo === 'titolare'
  const [params, setParams] = useSearchParams()
  const schede = ruolo === 'titolare' ? ['settimana', 'classi', 'atleti', 'coach'] : ['settimana', 'classi', 'atleti']
  const scheda = schede.includes(params.get('scheda')) ? params.get('scheda') : 'settimana'
  const scegli = (s) => {
    vibraScelta()
    setParams(p => { const n = new URLSearchParams(p); n.set('scheda', s); return n }, { replace: true })
  }

  // null = in lettura. Le classi servono anche alla settimana (il nome).
  const [classi, setClassi] = useState(null)
  const caricaClassi = useCallback(() => {
    leggiClassi(centro.id)
      .then(r => setClassi(r.classi))
      .catch(e => { console.warn('Classi non lette:', e); setClassi([]) })
  }, [centro.id])
  useEffect(() => { caricaClassi() }, [caricaClassi])

  // Le chiusure future: null = tabella non disponibile (la riga «Chiusure» non c'è).
  // Si contano ogni volta che si entra in Classi: chiudere o riaprire un giorno
  // dalla settimana lo cambia, e il conto letto all'apertura resterebbe vecchio.
  const [chiusureFuture, setChiusureFuture] = useState(null)
  const [chiusureAperte, setChiusureAperte] = useState(false)
  const contaChiusure = useCallback(() => {
    leggiChiusure(centro.id, oggiRoma())
      .then(r => setChiusureFuture(r.disponibile ? new Set(r.chiusure.map(c => c.data)).size : null))
      .catch(e => { console.warn('Chiusure non lette:', e); setChiusureFuture(null) })
  }, [centro.id])
  const inClassi = scheda === 'classi'
  useEffect(() => { if (inClassi) contaChiusure() }, [inClassi, contaChiusure])

  // undefined = foglio chiuso; null = nuova classe.
  const [classeAperta, setClasseAperta] = useState(undefined)

  // L'avvio guidato (solo titolare, box senza orario fisso). Su computer la
  // scheda «Programma» monta HomeCentro, che ha il suo: qui non si apre, così
  // non ce ne sono mai due. (Oggi il titolare su computer non ci arriva —
  // la sua «settimana» è la Home — e i coach non la vedono: è una cintura.)
  // Solo per il titolare VERO: l'admin entra in ogni box «da titolare», ma
  // chiudendo la procedura la segnerebbe fatta anche per il proprietario.
  // Lo stesso vale per quella di HomeCentro: `avvioGuidato={titolareVero}`.
  const titolareVero = proprio && ruolo === 'titolare'
  const avvio = useAvvioGuidato({ centro, ruolo: titolareVero ? 'titolare' : null, classi })
  const avvioQui = !(laterale && scheda === 'settimana')
  const fineAvvio = (allaSettimana) => {
    caricaClassi()
    if (allaSettimana) scegli('settimana')
  }
  const riattiva = async (c) => {
    try {
      await salvaClasse({ ...c, centro_id: centro.id, attiva: true })
      caricaClassi()
    } catch (e) {
      console.warn('Classe non riattivata:', e)
      mostraErrore('Non sono riuscito a riattivare la classe.')
    }
  }

  // Il «Programma» del titolare su computer È la sua Home (che riprende il giorno, se c'è).
  if (titolareDesktop && scheda === 'settimana') return <Navigate to="/" replace />

  return (
    <>
      {!titolareDesktop && <div className="relative grid bg-[#111] p-1.5 rounded-2xl border border-[#333]"
        style={{ gridTemplateColumns: `repeat(${schede.length}, minmax(0, 1fr))` }}>
        <span aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-1.5 rounded-xl bg-[#2a2a2a] transition-transform duration-300 ease-out"
          style={{ width: `calc((100% - 0.75rem) / ${schede.length})`, transform: `translateX(${schede.indexOf(scheda) * 100}%)` }} />
        {schede.map(s => (
          <button key={s} type="button" aria-pressed={scheda === s} onClick={() => scegli(s)}
            className={`relative h-10 rounded-xl text-[14px] font-bold transition-colors ${scheda === s ? 'text-white' : 'text-gray-400'}`}>
            {/* Su computer la prima scheda porta anche «Oggi» e «Da fare»: «Programma». */}
            {laterale && s === 'settimana' ? 'Programma' : NOMI_SCHEDE[s]}
          </button>
        ))}
      </div>}

      {scheda === 'settimana' && laterale && (
        <div className="mt-3">
          <ProgrammaCentro centro={centro} ruolo={ruolo} avvioGuidato={titolareVero} centri={centri || []} classi={classi} onClassiMancanti={caricaClassi} onScheda={scegli}
            giorno={/^\d{4}-\d{2}-\d{2}$/.test(params.get('giorno') || '') ? params.get('giorno') : null}
            onGiorno={(g) => setParams(p => { const n = new URLSearchParams(p); n.set('giorno', g); return n }, { replace: true })} />
        </div>
      )}

      {scheda === 'settimana' && !laterale && (
        <SettimanaCentro centro={centro} classi={classi} laterale={laterale} onClassiMancanti={caricaClassi}
          giorno={/^\d{4}-\d{2}-\d{2}$/.test(params.get('giorno') || '') ? params.get('giorno') : null}
          onGiorno={(g) => setParams(p => { const n = new URLSearchParams(p); n.set('giorno', g); return n }, { replace: true })} />
      )}

      {scheda === 'classi' && (
        <ClassiUI classi={classi} onNuova={() => setClasseAperta(null)} onApri={setClasseAperta} onRiattiva={riattiva}
          chiusureFuture={chiusureFuture} onChiusure={() => { vibraScelta(); setChiusureAperte(true) }}
          onGuidata={titolareVero && avvio.disponibile ? () => { vibraScelta(); avvio.apri() } : undefined} />
      )}

      {chiusureAperte && (
        <FoglioChiusure centroId={centro.id} classi={classi || []} laterale={laterale}
          onCambiato={contaChiusure} onChiudi={() => setChiusureAperte(false)} />
      )}

      {scheda === 'atleti' && <AtletiCentroUI centro={centro} titolare={ruolo === 'titolare'} laterale={laterale} />}

      {scheda === 'coach' && <CoachUI centro={centro} io={user?.id} />}

      {classeAperta !== undefined && (
        <FoglioClasse classe={classeAperta} centroId={centro.id} laterale={laterale}
          onSalvata={caricaClassi} onChiudi={() => setClasseAperta(undefined)} />
      )}

      {avvio.mostra && avvioQui && (
        <AvvioGuidato centro={centro} laterale={laterale} onFatto={fineAvvio} onChiudi={avvio.chiudi} />
      )}
    </>
  )
}

export function Pagina({ titolo, onIndietro, testata = null, children }) {
  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur">
        <div className="max-w-3xl lg:max-w-6xl mx-auto flex items-center gap-3">
          {onIndietro && (
            <button type="button" aria-label="Torna indietro" onClick={onIndietro}
              className={`tocco-ampio w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
              <ChevronLeft size={19} />
            </button>
          )}
          <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">{titolo}</h1>
        </div>
        {testata && <div className="max-w-3xl lg:max-w-6xl mx-auto mt-3">{testata}</div>}
      </div>
      <div className="cascata max-w-3xl lg:max-w-6xl mx-auto flex flex-col gap-2.5 mt-2">{children}</div>
    </div>
  )
}
