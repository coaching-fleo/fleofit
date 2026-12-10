import { useState, useEffect, useRef, createContext, useContext, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { traccia } from './lib/avvioStatistiche'
import { fuoriMisura } from './lib/fuoriMisura'
import { creaRilevatoreTocchi, eUnTocco, indietroSubito } from './lib/attrito'
import { supabase } from './supabaseClient'
import { riscattaCodiceInvito } from './lib/codiceInvitoDb'
import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { PushNotifications } from '@capacitor/push-notifications'
import Navbar from './components/Navbar'
import { useSchermoLargo, eDesktop } from './useDesktop'
import { Apertura } from './components/Apertura'
// Pigro (10/12/2026): lo vede solo chi non ha ancora dato il consenso, e `index` sta sotto i 620 KB.
const Consenso = lazy(() => import('./components/Consenso'))
const SceltaProfilo = lazy(() => import('./components/SceltaProfilo'))
const FoglioCollegaCoach = lazy(() => import('./components/FoglioCollegaCoach'))
import InvitoNotifiche from './components/InvitoNotifiche'
import { usaApertura } from './lib/promemoriaNotifiche'
import { giaVista as orologioGiaVisto } from './lib/collegaOrologio'
// «Collega il tuo orologio»: pigra, e montata solo se la chiave manca
// (src/components/CollegaOrologio.jsx). Porta useDispositivi e i fogli.
const CollegaOrologio = lazy(() => import('./components/CollegaOrologio'))
import { serveConsenso, datiConsenso, datiAccordo } from './lib/consenso'
import { erroreProfilo } from './lib/profiloAtleta'
import HomeOCentro from './components/HomeOCentro'
// Statico: sta già nel chunk d'ingresso (HomeOCentro, Navbar); un import() qui non spostava niente
import { azzeraCentroAtleta } from './useCentroAtleta'

// Caricate su richiesta: l'avvio non deve pagare PDF, IA, BLE e TV.
const Calendar = lazy(() => import('./pages/Calendar'))
const TVDashboard = lazy(() => import('./pages/TVDashboard'))
// La pagina ponte del link d'invito (src/lib/linkInvito.js): pubblica.
const Invito = lazy(() => import('./pages/Invito'))
const Conferma = lazy(() => import('./pages/Conferma'))
const CreateWorkout = lazy(() => import('./pages/CreateWorkout'))
const Athletes = lazy(() => import('./pages/Athletes'))
const AthleteDetail = lazy(() => import('./pages/AthleteDetail'))
const WorkoutDetail = lazy(() => import('./pages/WorkoutDetail'))

// 🔴 Una scheda per WORKOUT, non una per rotta. React Router riusa lo stesso
// componente quando cambia solo `:id`, quindi tornando da una copia appena
// eliminata all'originale la pagina si portava dietro tutto lo stato della
// copia — finestre aperte comprese. La chiave è il solo `id`: cambiare
// `athlete_id` nella query (l'elenco «Assegnato a», §9-tervicies) resta lo
// stesso workout e NON deve rimontare.
function SchedaWorkout() {
  const { id } = useParams()
  return <WorkoutDetail key={id} />
}
const WorkoutsArchive = lazy(() => import('./pages/WorkoutsArchive'))
const CollegaTV = lazy(() => import('./pages/CollegaTV'))
const WeeklyReport = lazy(() => import('./pages/WeeklyReport'))
const AthleteReport = lazy(() => import('./pages/AthleteReport'))
// Solo desktop coach: fuori dal desktop la pagina rimanda da sé a /report.
const Analisi = lazy(() => import('./pages/Analisi'))
const Settings = lazy(() => import('./pages/Settings'))
const Messaggi = lazy(() => import('./pages/Messaggi'))
const NuovoMessaggio = lazy(() => import('./pages/NuovoMessaggio'))
const Modelli = lazy(() => import('./pages/Modelli'))
const Scarpe = lazy(() => import('./pages/Scarpe'))
const Extra = lazy(() => import('./pages/Extra'))
const Libreria = lazy(() => import('./pages/Libreria'))
const Cestino = lazy(() => import('./pages/Cestino'))
const Centro = lazy(() => import('./pages/Centro'))
// Il centro dell'atleta (piano 3): pigro come quello del coach.
const CentroAtleta = lazy(() => import('./pages/CentroAtleta'))
const EntraCentro = lazy(() => import('./pages/EntraCentro'))
const DettaglioScarpa = lazy(() => import('./pages/DettaglioScarpa'))
const ModelloScarpa = lazy(() => import('./pages/ModelloScarpa'))
const MieiTeam = lazy(() => import('./pages/MieiTeam'))
const InvitoTeam = lazy(() => import('./pages/InvitoTeam'))
const Team = lazy(() => import('./pages/Team'))
const SchedaTeam = lazy(() => import('./pages/SchedaTeam'))
const DettaglioSfida = lazy(() => import('./pages/DettaglioSfida'))
// /team ha due facce: i team del coach (staff) o i team dell'atleta. Un admin
// che simula l'atleta ha già `role === 'athlete'` e vede la seconda.
function TeamIndice() {
  const { role } = useAuth() || {}
  return eStaff(role) ? <Team /> : <MieiTeam />
}
const Login = lazy(() => import('./pages/Login'))
const Landing = lazy(() => import('./pages/Landing'))
// La barra in alto del desktop (BarraAlta, dal 02/12/2026; prima laterale) (solo coach, solo web, finestra ≥ 1024px): pigra,
// così il chunk d'ingresso del telefono non cresce (CLAUDE.md §2).
const BarraAlta = lazy(() => import('./components/BarraAlta'))





export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Il ruolo coach dipende da questo elenco: un indirizzo che non è qui NON ottiene
// l'accesso coach, per quanti permessi abbia sul database.
// 'demo@fleofit.it', l'account fornito ad App Review, dal 10/12/2026 NON è qui:
// è un COACH (riga in `staff`, tools/admin-pushfit.sql), con tre atleti di prova
// (tools/atleti-demo.sql). L'admin nuovo è admin@pushfit.it.
// ⚠️ La stessa lista è ri-hardcodata in supabase/functions/send-reminders/index.ts:
// se aggiungi un indirizzo qui, aggiungilo anche lì e rideploya la function.
export { ADMIN_EMAILS }
import { User, Upload } from 'lucide-react'
import { AlertHost } from './components/CustomModals'
import { mostraErrore, mostraAlert } from './lib/alert'
import { ADMIN_EMAILS, leggiRuolo, eStaff } from './lib/ruoli'
import { rinfrescaTokenPush } from './lib/pushToken'
import { scriviJson, leggiJson } from './lib/offlineQueue'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { ATTESA_SESSIONE_MS, senzaRete, sessioneSalvata, entro, ruoloSalvato, salvaRuolo } from './lib/avvioSenzaRete'
import { sincronizzaBadge } from './lib/badge'
import { gestisciIndietro, puoTornareIndietro } from './lib/indietroAndroid'
import { eUnLinkDiRecupero, recuperoInCorso, avviaRecupero, chiudiRecupero } from './lib/recuperoPassword'
import { leggiErroreLink, segnalaLinkFallito } from './lib/esitoLink'
import { rottaDaDeepLinkGarmin, recuperaAttivitaGarmin, recuperoPerRuolo } from './lib/garmin'
import { sincronizzaAppleWatch } from './lib/appleWatch'
import { eLinkDelTimer, eLinkDellaTV, rottaDaLinkTV } from './lib/linkTimer'
import { codiceDaLinkApp, loginConCodice } from './lib/linkInvito'
import { codiceDalPlayStore } from './lib/referrerInvito'
import { impostaRuoloFunzioni, statoFunzione } from './lib/funzioniApp'
import { useFunzione } from './useFunzione'
import { impostaUtenteStatistiche, ruoloPerStatistiche } from './lib/avvioStatistiche'
import SoloSeAccesa from './components/SoloSeAccesa'
import Logo from './components/Logo'
import AvvisoAggiornamento from './components/AvvisoAggiornamento'
import { eNostroProtocollo } from './lib/schema'
import { mostraLandingAllaRadice } from './lib/landingRadice'
import { chiudiAnteprimaSeNonStaff } from './lib/anteprimaAtleta'
import { useCalendarioTelefono } from './useCalendarioTelefono'

// I campi del profilo. ⚠️ `min-w-0` e `appearance-none` non sono cosmetica: su
// iOS un `<input type="date">` ignora `w-full` e si allarga quanto il suo
// valore, e nella griglia a due colonne un campo senza `min-w-0` non scende
// sotto la sua larghezza naturale — sui telefoni stretti uscivano dalla card
// (segnalazione del 02/11/2026).
const CAMPO_PROFILO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base px-4 rounded-xl text-left focus:outline-none focus:border-brand'
const ETICHETTA_PROFILO = 'block text-gray-400 text-xs font-semibold pl-1 mb-1.5'

// La chiave si legge UNA volta per utente, non a ogni render: la schermata la
// scrive appena si chiude, e smontarla toglierebbe anche il foglio di Garmin o
// di Apple Watch aperto da lei.
function OrologioSeServe({ user, role }) {
  // Solo sui telefoni (app nativa): nel browser non compare (richiesta del
  // committente, 09/12/2026). Da lì si collega comunque dal profilo.
  const [serve] = useState(() => Capacitor.isNativePlatform() && !orologioGiaVisto(user?.id))
  if (!serve) return null
  return (
    <Suspense fallback={null}>
      <CollegaOrologio user={user} role={role} />
    </Suspense>
  )
}

// Il foglio «Vuoi farti seguire da …?» per il codice di un coach tenuto dal
// cancello (`codiceCoachInAttesa`). Solo l'atleta, solo con l'interruttore
// `registrazione_aperta` acceso; si chiude, e il codice si cancella, per ogni
// esito tranne rete giù o funzione non ancora nel database (`tieniCodice`).
export function CollegaCoachSeServe({ role }) {
  const { codiceCoachInAttesa, svuotaCodiceCoach } = useAuth() || {}
  const aperta = useFunzione('registrazione_aperta')
  const [rimandato, setRimandato] = useState(false)
  if (role !== 'athlete' || !aperta || !codiceCoachInAttesa || rimandato) return null
  return (
    <Suspense fallback={null}>
      <FoglioCollegaCoach codice={codiceCoachInAttesa}
        onChiudi={(esito) => { if (esito?.tieniCodice) setRimandato(true); else svuotaCodiceCoach?.() }} />
    </Suspense>
  )
}

function Onboarding({ user, onComplete, scegli = false }) {
  // L'onboarding del ruolo coach è disattivato: qui il ruolo è sempre 'athlete'.
  // Se un giorno torna, ridiventa uno useState.
  const role = 'athlete'
  const meta = user.user_metadata || {}
  const [name, setName] = useState(meta.first_name || meta.full_name?.split(' ')[0] || '')
  const [surname, setSurname] = useState(meta.last_name || meta.full_name?.split(' ').slice(1).join(' ') || '')
  const [dob, setDob] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [saving, setSaving] = useState(false)
  const [errore, setErrore] = useState(null)
  // L'accordo sul trattamento dei dati: obbligatorio a chi si iscrive da coach o centro.
  const [accordo, setAccordo] = useState(false)
  // Registrazione aperta: Atleta · Coach · Centro, solo a chi non ha un codice.
  const [tipo, setTipo] = useState('athlete')
  const [nomeCentro, setNomeCentro] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(meta.avatar_url || '')
  const oggi = new Date().toISOString().slice(0, 10)

  const handlePhotoChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setPhotoFile(file)
      setPhotoPreview(URL.createObjectURL(file))
    }
  }

  const handleComplete = async (e) => {
    e?.preventDefault()
    const manca = erroreProfilo({ name, surname, dob, weight, height })
    if (manca) return setErrore(manca)
    if (scegli && tipo === 'centro' && !nomeCentro.trim()) return setErrore('Scrivi il nome del centro.')
    if (scegli && tipo !== 'athlete' && !accordo) return setErrore('Per iscriverti come coach o centro devi accettare l\'accordo sul trattamento dei dati.')
    setErrore(null)
    setSaving(true)

    try {
      let photoUrl = meta.avatar_url || null

      if (photoFile) {
        const ext = photoFile.name.split('.').pop()
        const fileName = `${Date.now()}_${user.id}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('athlete-photos')
          .upload(fileName, photoFile, { contentType: photoFile.type })

        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('athlete-photos').getPublicUrl(fileName)
          photoUrl = urlData.publicUrl
        } else {
          console.error('Foto profilo non caricata:', uploadError.message)
        }
      }

      const nome = name.trim()
      const cognome = surname.trim()

      // 🔴 PRIMA la riga atleta, POI i metadati. `updateUser` fa partire
      // USER_UPDATED, e `ProtectedRoute` a quel punto rilegge la riga: se non
      // c'è ancora, rimette questa schermata — è il «confermo e torna
      // indietro» del 02/11/2026. Nell'ordine opposto lo faceva quasi sempre.
      const { error: dbError } = await supabase.from('athletes').upsert({
        id: user.id,
        name: nome,
        surname: cognome,
        birth_date: dob,
        weight: weight ? parseFloat(String(weight).replace(',', '.')) : null,
        height: height ? parseFloat(String(height).replace(',', '.')) : null,
        photo_url: photoUrl
      }, { onConflict: 'id' })

      if (dbError) {
        setErrore('Non siamo riusciti a salvare il profilo: ' + dbError.message)
        return
      }
      localStorage.setItem(`pushfit_name_${user.id}`, nome)

      // «👋 Nuovo atleta» al coach del codice invito (11/11/2026). DOPO la riga
      // `athletes`: è il suo inserimento a far scattare `assegna_coach`, e senza
      // quella il server non saprebbe a chi mandarla. Nome e destinatari li
      // decide il server; una volta sola (se c'è già, non ne crea un'altra).
      // Non si aspetta: una push che non parte non deve fermare l'ingresso.
      // Con la scelta aperta nessuno ha un codice: non c'è un coach da avvisare.
      if (!scegli) {
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'coach_notification', action: 'registered' },
        }).catch(() => {})
      }

      // Coach o Centro (registrazione aperta): la riga `staff` si crea PRIMA di
      // `updateUser`, perché `updateUser` fa rileggere il ruolo al cancello
      // (`handleSession` lo legge da `staff` a ogni giro: nessun riavvio).
      // Se non parte, il profilo è salvato: si entra da atleta e si può riprovare.
      let metaExtra = {}
      if (scegli && tipo === 'athlete') metaExtra = { iscrizione: 'libera' }
      if (scegli && tipo !== 'athlete') {
        const { iscrivimiStaff, inviaRichiestaStaff } = await import('./lib/iscrizione')
        const { esito } = await iscrivimiStaff(supabase, tipo, tipo === 'centro' ? nomeCentro.trim() : null)
        if (esito === 'chiusa') {
          // Il server ha chiuso le iscrizioni da coach e centro (interruttore spento
          // dopo che questa schermata l'ha letto): si resta qui, il profilo salvato
          // non si perde, e «Atleta» entra come sempre. Niente richiesta da riprovare.
          setErrore('Le iscrizioni da coach e da centro sono chiuse in questo momento. Puoi entrare come atleta, o riprovare più tardi.')
          return
        }
        if (esito === 'fatto' || esito === 'gia_staff') {
          // Anche su `gia_staff`: una risposta persa può aver lasciato la riga fatta
          // e la mail no (il server la manda una volta sola). Se non risponde, si
          // riprova all'avvio. Una mail che non parte non blocca niente.
          localStorage.removeItem(`pushfit_richiesta_staff_${user.id}`)
          await inviaRichiestaStaff(supabase, user.id)
        } else {
          // Entra da atleta: per il database è un atleta libero, e la Home deve
          // dirglielo anche qui (revisione finale, M5).
          metaExtra = { iscrizione: 'libera' }
          scriviJson(`pushfit_richiesta_staff_${user.id}`, tipo === 'centro' ? { tipo, nomeCentro: nomeCentro.trim() } : { tipo })
          mostraAlert({ title: 'Richiesta non partita', message: 'La richiesta da coach non è partita: puoi riprovare dal profilo.', type: 'error' })
        }
      }

      const { data, error: metaError } = await supabase.auth.updateUser({
        data: { role, first_name: nome, last_name: cognome, avatar_url: photoUrl, ...metaExtra,
          ...(scegli && tipo !== 'athlete' ? { accordo: datiAccordo() } : {}) }
      })
      if (metaError) {
        setErrore('Profilo salvato, ma non siamo riusciti a completare l\'accesso. Controlla la connessione e riprova.')
        return
      }

      await onComplete(data?.user ?? { ...user, user_metadata: { ...meta, role, first_name: nome, last_name: cognome } })
    } catch (err) {
      setErrore('Qualcosa non ha funzionato. Controlla la connessione e riprova.' + (err?.message ? ` (${err.message})` : ''))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0B0B] flex flex-col items-center justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)] page-transition">
      <div className="w-full max-w-md min-w-0 bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <h1 className="mb-4 leading-none"><Logo altezza={28} /></h1>
          <h2 className="text-2xl font-bold text-white text-center">Completiamo il profilo!</h2>
          <p className="text-gray-400 text-sm mt-1 text-center">Abbiamo bisogno di qualche informazione in più per iniziare.</p>
        </div>

        <form onSubmit={handleComplete} noValidate className="flex flex-col gap-4">
          {scegli && (
            <Suspense fallback={null}>
              <SceltaProfilo tipo={tipo} onTipo={setTipo} nomeCentro={nomeCentro} onNomeCentro={setNomeCentro}
                accordo={accordo} onAccordo={setAccordo} />
            </Suspense>
          )}
          <div className="flex flex-col items-center gap-2 mb-2">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full bg-[#2a2a2a] border-2 border-[#333] flex items-center justify-center overflow-hidden">
                {photoPreview ? (
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" onError={() => setPhotoPreview(null)} />
                ) : (
                  <User size={48} className="text-gray-400" />
                )}
              </div>
              <label className="absolute bottom-0 right-0 bg-brand p-1.5 rounded-full cursor-pointer hover:brightness-110 shadow-lg">
                <Upload size={14} className="text-black" />
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} aria-label="Foto profilo" />
              </label>
            </div>
            <p className="text-muted text-xs">Foto Profilo (opzionale)</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="ob-nome" className={ETICHETTA_PROFILO}>Nome *</label>
              <input id="ob-nome" aria-label="Nome" autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} className={CAMPO_PROFILO} />
            </div>
            <div className="min-w-0">
              <label htmlFor="ob-cognome" className={ETICHETTA_PROFILO}>Cognome *</label>
              <input id="ob-cognome" aria-label="Cognome" autoComplete="family-name" value={surname} onChange={e => setSurname(e.target.value)} className={CAMPO_PROFILO} />
            </div>
          </div>

          {role === 'athlete' && (
            <>
              <div className="min-w-0">
                <label htmlFor="ob-nascita" className={ETICHETTA_PROFILO}>Data di nascita *</label>
                <input id="ob-nascita" aria-label="Data di nascita" type="date" max={oggi} min="1910-01-01" value={dob} onChange={e => setDob(e.target.value)} className={CAMPO_PROFILO} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label htmlFor="ob-peso" className={ETICHETTA_PROFILO}>Peso (kg)</label>
                  <input id="ob-peso" aria-label="Peso" type="text" inputMode="decimal" placeholder="es. 70" value={weight} onChange={e => setWeight(e.target.value)} className={CAMPO_PROFILO} />
                </div>
                <div className="min-w-0">
                  <label htmlFor="ob-altezza" className={ETICHETTA_PROFILO}>Altezza (cm)</label>
                  <input id="ob-altezza" aria-label="Altezza" type="text" inputMode="numeric" placeholder="es. 175" value={height} onChange={e => setHeight(e.target.value)} className={CAMPO_PROFILO} />
                </div>
              </div>
            </>
          )}

          {errore && (
            <p role="alert" className="rounded-xl bg-red-500/[.08] border border-red-500/30 text-red-400 text-sm font-medium px-3.5 py-2.5">
              {errore}
            </p>
          )}

          {/* 🔴 type="button" + onClick, NON type="submit" (10/11/2026). Aperto dal
              link della mail di conferma dentro un riquadro con `sandbox` senza
              `allow-forms` (anteprime di posta, browser interni), Chrome blocca
              l'invio del modulo PRIMA dell'evento submit: onSubmit non parte e il
              bottone sembra morto («Blocked form submission… allow-forms»). Il clic
              invece arriva sempre, perché gli script lì girano. */}
          <button type="button" onClick={handleComplete} disabled={saving} className="w-full mt-2 py-3.5 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50 shadow-lg flex justify-center items-center">
            {saving ? 'Salvataggio...' : 'Inizia ad usare l\'app!'}
          </button>
        </form>
      </div>
    </div>
  )
}

// Statistiche d'uso anonime (src/lib/avvioStatistiche.js): il ruolo dell'interfaccia
// (un admin che simula l'atleta conta come atleta) e quello VERO, che decide
// `staff` e l'interruttore `analisi_uso`. L'email serve solo a escludere
// demo@fleofit.it: non esce dal telefono.
function utenteStatistiche(ruolo, ruoloReale, user) {
  impostaUtenteStatistiche({ ruolo: ruoloPerStatistiche(ruolo), ruoloReale: ruoloReale ?? null, email: user?.email ?? null })
}

/**
 * Cancello unico di tutte le pagine private, ed è una route di LAYOUT.
 *
 * 🔴 Fino al 31/08/2026 ogni <Route> aveva il PROPRIO <ProtectedRoute>: cambiare
 * pagina lo smontava e ne montava un altro, che ripartiva da `loading = true` e
 * rifaceva `getSession()` più una `select` su `athletes`. A ogni tocco, prima
 * della pagina, ricompariva la schermata di avvio dell'app — logo e
 * «Caricamento…» — e con essa sparivano Navbar e AuthContext, che stanno qui
 * dentro. Ora il montaggio è UNO solo: la sessione si risolve all'avvio, e da lì
 * in poi cambia soltanto ciò che sta in <Outlet />.
 *
 * ⚠️ Chi aggiunge una pagina privata la mette DENTRO questa route, senza
 * riavvolgerla: un secondo <ProtectedRoute> rimette lo splash sulla sua rotta.
 */
const chiaveCodiceCoach = (uid) => `pushfit_codice_coach_${uid}`
// La registrazione aperta vale solo a stato `tutti`: `funzioneAttiva` guarda
// anche il ruolo di una sessione precedente, che qui non c'entra.
const registrazioneAperta = async () => (await statoFunzione('registrazione_aperta')) === 'tutti'

function ProtectedRoute() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState(null)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)
  // Le tre scelte dell'onboarding (registrazione aperta): solo a chi non ha un codice.
  const [scegliProfilo, setScegliProfilo] = useState(false)
  const [needsConsenso, setNeedsConsenso] = useState(false)
  // Entrato da un invito di un centro: serve al testo del consenso (nessuna lettura in più).
  const [viaCentro, setViaCentro] = useState(false)
  // Registrazione aperta: il codice di un coach arrivato da un link, in attesa
  // del foglio «Collega coach» (Task 7). Sta in una chiave PER UTENTE
  // (`pushfit_codice_coach_<uid>`), mai nella chiave generica: quella la
  // inoltra il login a chiunque entri dopo su questo telefono.
  const [codiceCoachInAttesa, setCodiceCoachInAttesa] = useState(null)
  const svuotaCodiceCoach = () => {
    const uid = session?.user?.id
    if (uid) localStorage.removeItem(chiaveCodiceCoach(uid))
    localStorage.removeItem('pushfit_invite_code')
    setCodiceCoachInAttesa(null)
  }
  const [userName, setUserName] = useState('')
  // L'apertura si smonta da sé quando ha finito l'uscita: da lì in poi non
  // deve più tornare, nemmeno se questo componente si ri-renderizza.
  const [aperturaFinita, setAperturaFinita] = useState(false)
  const location = useLocation()
  const desktop = eDesktop(useSchermoLargo(), role)
  // 🔴 Conta i giri di `handleSession`: vale solo l'ULTIMO. Gli eventi di
  // Supabase (INITIAL_SESSION, USER_UPDATED, TOKEN_REFRESHED…) ne fanno partire
  // più d'uno insieme, e uno vecchio che finisce per ultimo riscriveva lo stato
  // con dati letti prima — è così che l'onboarding tornava dopo la conferma
  // (02/11/2026).
  const giro = useRef(0)
  // Calendario del telefono: promemoria dei workout nel calendario «PUSHFIT» (solo atleta, solo app).
  useCalendarioTelefono(session?.user?.id, role)

  // `html.desktop` azzera l'altezza della tab bar (src/index.css): le pagine e
  // le barre `sticky` che la leggono si adattano da sole, senza saperlo.
  useEffect(() => {
    document.documentElement.classList.toggle('desktop', desktop)
  }, [desktop])

  // Garmin: al login e alla prima apertura del giorno si fa rimandare a Garmin
  // l'ultima settimana di attività, per quelle il cui invio si fosse perso
  // (src/lib/garmin.js, `recuperaAttivitaGarmin`). L'atleta e, dal 18/11/2026,
  // anche lo staff (il coach che si allena: `recuperoPerRuolo`); il giorno
  // lo controlla la funzione, quindi tornare sull'app più volte non costa.
  const utente = session?.user ?? null
  useEffect(() => {
    if (!recuperoPerRuolo(role) || !utente) return
    const prova = () => { recuperaAttivitaGarmin(supabase, utente) }
    prova()
    const quandoTorna = () => { if (document.visibilityState === 'visible') prova() }
    document.addEventListener('visibilitychange', quandoTorna)
    return () => document.removeEventListener('visibilitychange', quandoTorna)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- conta l'utente, non l'oggetto sessione rinnovato a ogni token
  }, [role, utente?.id, utente?.last_sign_in_at])

  // Apple Watch: gli allenamenti nuovi partono all'apertura e quando l'app
  // torna in primo piano (src/lib/appleWatch.js: lo spegne l'interruttore
  // locale, e una pausa di 60 secondi evita le letture ravvicinate).
  useEffect(() => {
    if (!recuperoPerRuolo(role) || !utente) return
    const prova = () => { sincronizzaAppleWatch(supabase, utente) }
    prova()
    const quandoTorna = () => { if (document.visibilityState === 'visible') prova() }
    document.addEventListener('visibilitychange', quandoTorna)
    return () => document.removeEventListener('visibilitychange', quandoTorna)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- conta l'utente, non l'oggetto sessione rinnovato a ogni token
  }, [role, utente?.id, utente?.last_sign_in_at])

  useEffect(() => {
    let sub;
    const initSession = async () => {
      // 🔴 Senza rete `getSession()` può restare quasi un minuto a riprovare il
      // rinnovo del token, con l'apertura ferma davanti (04/11/2026). Chi ha
      // una sessione salvata sul dispositivo entra con quella, e la vera arriva
      // dopo (src/lib/avvioSenzaRete.js).
      const salvata = sessioneSalvata(supabase.auth)
      const richiesta = supabase.auth.getSession()
      const esito = !salvata ? { valore: await richiesta }
        : senzaRete() ? { scaduto: true }
        : await entro(richiesta, ATTESA_SESSIONE_MS)
      const session = esito.valore?.data?.session ?? null
      const reteCaduta = esito.scaduto || (!session && isAuthRetryableFetchError(esito.valore?.error))
      if (salvata && reteCaduta) {
        await handleSession(salvata, true)
        if (esito.scaduto) richiesta.then(({ data }) => { if (data?.session) handleSession(data.session) }).catch(() => {})
      } else {
        await handleSession(session)
      }

      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
        if (event === 'PASSWORD_RECOVERY') avviaRecupero()
        handleSession(s)
      })
      sub = subscription
    }
    initSession()

    return () => sub?.unsubscribe()
  }, [])

  const handleSession = async (session, senzaConnessione = false) => {
    const mio = ++giro.current
    const superato = () => mio !== giro.current
    setSession(session)
    // Uscito (o mai entrato): da qui in poi le statistiche non sanno chi sei.
    if (!session?.user) impostaUtenteStatistiche({ ruolo: 'ospite', ruoloReale: null, email: null })
    if (session?.user) {
      // 🔴 UNA lettura sola della riga atleta, e sta in testa apposta.
      // Erano due `select` sulla STESSA riga, per due domande diverse —
      // «esiste?» e «come si chiama?» — e per giunta in FILA: la seconda
      // partiva solo quando la prima era tornata. Misurato con una latenza di
      // 100 ms per query, l'avvio spendeva ~5 giri di rete di cui 4 in serie
      // prima che la Home cominciasse a chiedere i suoi dati
      // (§9-noviesdecies). `select('id, name, surname')` risponde a entrambe.
      // Il ruolo viene dalla tabella `staff` (riserva: ADMIN_EMAILS,
      // src/lib/ruoli.js) e parte INSIEME alla riga atleta, non prima: le due
      // letture non dipendono l'una dall'altra, e in fila sarebbero un giro di
      // rete in più prima della Home — la stessa trappola di sopra.
      const [ruoloDb, { data: rigaAtleta, error: erroreAtleta }] = await Promise.all([
        leggiRuolo(supabase, session.user.email),
        supabase.from('athletes').select('id, name, surname').eq('id', session.user.id).maybeSingle(),
      ])
      if (superato()) return

      // 🔴 Senza rete la riga atleta NON «manca»: non si è potuta leggere. Qui
      // il cancello mandava l'atleta a riscattare un codice invito, cioè lo
      // disconnetteva. Si entra col ruolo dell'ultimo accesso riuscito, e le
      // pagine mostrano le loro copie in cache (src/lib/avvioSenzaRete.js).
      // ⚠️ Chi è già entrato prima di questa versione non ha il ruolo salvato,
      // ma ha il nome (`pushfit_name_<uid>`): vuol dire che il profilo c'è.
      const nomeSalvato = localStorage.getItem(`pushfit_name_${session.user.id}`)
      const metaRuolo = session.user.user_metadata?.role
      const ricordato = ruoloSalvato(session.user.id)
        ?? (nomeSalvato ? (ruoloDb ?? metaRuolo ?? 'athlete') : null)
      if ((senzaConnessione || erroreAtleta) && ricordato) {
        chiudiAnteprimaSeNonStaff(ricordato)
        const meta = session.user.user_metadata || {}
        const override = localStorage.getItem('adminRoleOverride')
        const ruoloUi = eStaff(ricordato) && override === 'athlete' ? 'athlete' : ricordato
        setRole(ruoloUi)
        utenteStatistiche(ruoloUi, ricordato, session.user)
        setUserName(nomeSalvato || meta.first_name || session.user.email?.split('@')[0] || '')
        setNeedsConsenso(false)
        setNeedsOnboarding(false)
        setLoading(false)
        return
      }
      const isAdmin = ruoloDb !== null
      // La spunta «Anteprima come atleta» vale solo per lo staff vero
      // (src/lib/anteprimaAtleta.js): un atleta entrato dopo non la eredita.
      chiudiAnteprimaSeNonStaff(ruoloDb)

      if (!isAdmin) {
        if (!rigaAtleta) {
          const urlParams = new URLSearchParams(window.location.search)
          const inviteCode = localStorage.getItem('pushfit_invite_code') || urlParams.get('inviteCode')
          let isAuthorized = false;

          if (inviteCode) {
            // Dall'11/11/2026 il riscatto passa da una funzione del database
            // (src/lib/codiceInvitoDb.js), con il ripiego sull'UPDATE di prima.
            isAuthorized = await riscattaCodiceInvito(supabase, inviteCode, session.user)
            // Il link del centro (piano 4) è lo stesso `/invito/<codice>`: se
            // non è un codice dei coach, il centro lo fa entrare da atleta,
            // SENZA coach personal. Import pigro: serve solo qui.
            if (!isAuthorized) {
              const { entraConCodice } = await import('./lib/invitoCentro')
              isAuthorized = !!(await entraConCodice(inviteCode))
              if (isAuthorized) setViaCentro(true)
            }
          }

          if (!isAuthorized) {
            const { data: usedCode } = await supabase.from('invitation_codes').select('id').eq('used_by', session.user.id).maybeSingle()
            if (usedCode) isAuthorized = true;
          }

          // Già atleta di un centro: ha chiuso l'app prima di finire il profilo.
          if (!isAuthorized) {
            const { sonoAtletaDiUnCentro } = await import('./lib/invitoCentro')
            isAuthorized = await sonoAtletaDiUnCentro(supabase, session.user.id)
            if (isAuthorized) setViaCentro(true)
          }

          if (superato()) return

          // Registrazione aperta (09/12/2026): senza un codice buono non si esce,
          // si va all'onboarding. Con l'interruttore spento resta il ramo di sotto.
          if (isAuthorized) setScegliProfilo(false)
          if (!isAuthorized && await registrazioneAperta()) {
            if (superato()) return
            // Un codice tenuto da una sessione precedente (chiave per utente) conta
            // quanto uno appena arrivato: chi ce l'ha è un atleta di quel coach.
            setScegliProfilo(!inviteCode && !leggiJson(chiaveCodiceCoach(session.user.id), null))
            if (inviteCode) {
              const { leggiCodiceCoach } = await import('./lib/iscrizione')
              const { stato } = await leggiCodiceCoach(supabase, inviteCode)
              if (superato()) return
              if (stato === 'non_valido' || stato === 'assente') {
                localStorage.removeItem('pushfit_invite_code')
                // Senza un codice buono è come se non ne avesse: sceglie lui.
                setScegliProfilo(!leggiJson(chiaveCodiceCoach(session.user.id), null))
                mostraAlert({
                  title: 'Codice non valido',
                  message: `Il codice ${inviteCode} non è valido: puoi inserirlo più tardi dal profilo.`,
                  type: 'error',
                })
              } else {
                // Buono (o non verificabile): non si perde, lo apre il foglio dopo il profilo.
                scriviJson(chiaveCodiceCoach(session.user.id), inviteCode)
                localStorage.removeItem('pushfit_invite_code')
                setCodiceCoachInAttesa(inviteCode)
              }
            }
            isAuthorized = true
          }

          if (!isAuthorized) {
            // 🔴 Non è più un vicolo cieco (04/09/2026, rework del login).
            //
            // Fin qui questo ramo faceva `signOut()` e mandava a
            // `/login?error=unauthorized`, che apriva un alert «Accesso
            // Negato: nessun account trovato o codice di invito mancante».
            // Chi ci finiva — cioè chiunque entri con Apple o Google prima di
            // avere un profilo, il caso NORMALE di un nuovo invitato — non
            // aveva nessuna via d'uscita se non chiudere l'app: il codice non
            // gli veniva mai chiesto, e l'alert non diceva né cosa fosse né
            // chi lo dà.
            //
            // Ora si esce sul passo 2 del login, che il codice lo chiede — e
            // lo chiede sapendo per chi, perché l'email e il provider passano
            // di qui. Il signOut resta: senza un profilo non si entra, e
            // questo è ancora il punto che lo decide.
            //
            // ⚠️ `scriviJson` e non `setItem` diretto: regola 0-bis di
            // CLAUDE.md §9. Se fallisce non cambia niente di essenziale — il
            // passo 2 si apre lo stesso, solo senza l'email in testa.
            localStorage.removeItem('pushfit_invite_code')
            scriviJson('pushfit_invito_atteso', {
              email: session.user.email || '',
              provider: session.user.app_metadata?.provider || '',
            })
            await supabase.auth.signOut()
            window.location.href = '/login?serve=invito'
            return;
          }
        } else {
          // Un codice in attesa con il profilo già fatto: è chi ha un account
          // ed è entrato dalla card «<centro> ti ha invitato» del login (ha già
          // detto sì). Prima di buttarlo, il centro lo fa entrare (piano 4).
          // Un codice dei coach qui torna null e basta.
          const inAttesa = localStorage.getItem('pushfit_invite_code')
          const chiave = chiaveCodiceCoach(session.user.id)
          const salvatoQui = leggiJson(chiave, null)
          // L'interruttore (e il modulo pigro) SOLO quando serve: un codice in
          // attesa, uno tenuto per questo utente, o un profilo senza ruolo.
          // L'atleta di tutti i giorni non paga una lettura in più in fila prima
          // della Home (revisione finale M1, §9-noviesdecies): niente da tenere
          // né da scegliere. Il resto sta in src/lib/cancelloRegistrazione.js.
          let esito = { dentro: false, tenuto: null, scegli: false }
          if (inAttesa || (typeof salvatoQui === 'string' && salvatoQui) || !session.user.user_metadata?.role) {
            const { codiciConProfilo } = await import('./lib/cancelloRegistrazione')
            esito = await codiciConProfilo(supabase, session.user, { inAttesa, salvatoQui })
          }
          if (esito.dentro) { azzeraCentroAtleta(); setViaCentro(true) }
          if (superato()) return
          const { tenuto } = esito
          if (tenuto) scriviJson(chiave, tenuto)
          else localStorage.removeItem(chiave)
          // La chiave generica si toglie sempre: non deve passare a chi entra dopo.
          localStorage.removeItem('pushfit_invite_code')
          setCodiceCoachInAttesa(tenuto)
          setScegliProfilo(esito.scegli)
        }
      }

      // Il consenso viene DOPO il codice invito (chi non ha un invito esce
      // prima, e non deve vedere una schermata che non lo riguarda) e PRIMA
      // dell'onboarding: peso e data di nascita sono già dati di salute.
      // Spec 2026-10-14-consenso-privacy-design.md.
      if (serveConsenso(session.user, isAdmin)) {
        setNeedsConsenso(true)
        setLoading(false)
        return
      }
      setNeedsConsenso(false)

      const meta = session.user.user_metadata || {}
      const name = localStorage.getItem(`pushfit_name_${session.user.id}`) || meta.first_name || meta.full_name?.split(' ')[0] || session.user.email?.split('@')[0] || ''
      setUserName(name)

      let r = meta.role

      if (isAdmin) {
        const override = localStorage.getItem('adminRoleOverride')
        if (override === 'athlete' && eStaff(ruoloDb)) {
          r = 'athlete'
          setRole('athlete')
        } else {
          r = ruoloDb
          setRole(ruoloDb)
        }
        utenteStatistiche(r, ruoloDb, session.user)
      } else if (!r) {
        setNeedsOnboarding(true)
        setLoading(false)
        return
      } else {
        setRole(r)
        utenteStatistiche(r, r, session.user)
      }

      if (r === 'athlete' || eStaff(r)) {
        // ⚠️ Nessuna seconda lettura: è la riga presa in testa. Resta `null`
        // anche dopo il riscatto di un codice invito — la riga `athletes` in
        // quel momento non esiste ancora — ed è ciò che manda all'onboarding,
        // esattamente come prima.
        if (!rigaAtleta || !rigaAtleta.name) {
          setNeedsOnboarding(true)
          setLoading(false)
          return
        }
        setUserName(rigaAtleta.name)
        localStorage.setItem(`pushfit_name_${session.user.id}`, rigaAtleta.name)
        // Solo dopo un accesso completo con la rete: è ciò che l'avvio senza
        // rete userà la prossima volta.
        salvaRuolo(session.user.id, isAdmin ? ruoloDb : r)
        // La mail «nuovo coach» che non era partita (rete, deploy): si riprova in
        // silenzio, una volta per avvio, finché il server risponde.
        if (eStaff(isAdmin ? ruoloDb : r)) localStorage.removeItem(`pushfit_richiesta_staff_${session.user.id}`)
        if (eStaff(isAdmin ? ruoloDb : r) && leggiJson(`pushfit_mail_staff_${session.user.id}`, null)) {
          import('./lib/iscrizione').then(({ inviaRichiestaStaff }) => inviaRichiestaStaff(supabase, session.user.id)).catch(() => {})
        }
        if (rigaAtleta.name !== meta.first_name) {
          supabase.auth.updateUser({ data: { first_name: rigaAtleta.name, last_name: rigaAtleta.surname } }).catch(()=>{})
        }
      }
    }
    setNeedsOnboarding(false)
    setLoading(false)
  }

  // 🔴 L'APERTURA NON SOSTITUISCE L'APP, LE STA SOPRA — ed è tutta la
  // differenza. Qui c'era un `if (loading) return <schermata>`: con quella
  // forma, nell'istante in cui i dati arrivano la schermata SMONTA e la Home
  // MONTA nello stesso fotogramma, che è esattamente il «sparisce e basta»
  // segnalato dal committente il 22/09/2026. Una sovrapposizione invece resta
  // viva attraverso quel passaggio, e la sua uscita scopre una Home già
  // montata e già in cascata.
  //
  // ⚠️ E DEVE RESTARE LO STESSO ELEMENTO attraverso i rami di questo
  // componente: renderizzarla in due punti diversi la farebbe smontare e
  // rimontare al cambio di ramo, e l'entrata ripartirebbe a metà uscita.
  const apertura = !aperturaFinita && (
    <Apertura pronto={!loading} onFine={() => setAperturaFinita(true)} />
  )

  // 🔴 Una sessione nata dal link «reimposta password» non apre l'app: prima
  // si sceglie la password nuova (src/lib/recuperoPassword.js).
  if (recuperoInCorso()) return <Navigate to="/login" replace />

  if (loading) return apertura

  if (!session) {
    // Sul sito, la radice nuda mostra la landing a chi non è entrato
    // (dal 18/11/2026, src/lib/landingRadice.js). L'app nativa va al login.
    if (mostraLandingAllaRadice(location, Capacitor.isNativePlatform())) return <Landing />
    // ⚠️ Niente apertura qui: si sta uscendo verso il login, e un velo che si
    // dissolve sopra un redirect è un velo che nessuno vede.
    return <Navigate to={`/login${location.search}${location.hash}`} replace />
  }

  if (needsConsenso) {
    return <>{apertura}<Suspense fallback={null}><Consenso
      user={session.user} codiceCoach={codiceCoachInAttesa} scegli={scegliProfilo} viaCentro={viaCentro}
      onAccetta={async () => {
        const consenso = datiConsenso()
        const { data, error } = await supabase.auth.updateUser({ data: { consenso } })
        if (error) {
          mostraErrore('Non siamo riusciti a salvare il consenso. Controlla la connessione e riprova.')
          return
        }
        // Si riparte dalla sessione con i metadati nuovi: il resto del
        // cancello (ruolo, onboarding) va avanti da dove si era fermato.
        const user = data?.user
          ?? { ...session.user, user_metadata: { ...session.user.user_metadata, consenso } }
        // Appena dato il consenso, niente foglio delle notifiche in questa apertura.
        usaApertura()
        await handleSession({ ...session, user })
      }}
      onRifiuta={async () => {
        await supabase.auth.signOut()
        window.location.href = '/login'
      }} /></Suspense></>
  }

  if (needsOnboarding) {
    // Finito il profilo si rifà il cancello da capo con l'utente aggiornato,
    // come dopo il consenso: è il giro più recente, quindi vince su quelli
    // partiti prima che la riga atleta esistesse.
    return <>{apertura}<Onboarding user={session.user} scegli={scegliProfilo} onComplete={(user) => { usaApertura(); handleSession({ ...session, user }) }} /></>
  }

  // Gli interruttori delle funzioni (funzioni_app) chiedono il ruolo anche da
  // fuori React (scarpeDb.js): si fissa qui, PRIMA che i figli lo leggano nei
  // loro effetti (che partono prima di quelli di questo componente).
  impostaRuoloFunzioni(role)

  return (
    // ⚠️ `nome` sta qui perché la Home lo rileggeva dal database una TERZA
    // volta (`athletes.select('name')`), per un dato che questo componente ha
    // già in mano. Chi consuma il contesto deve reggere `nome` mancante: i
    // test montano le pagine da sole e non lo passano (montaPagina.jsx).
    <AuthContext.Provider value={{ user: session.user, role, nome: userName, codiceCoachInAttesa, svuotaCodiceCoach }}>
      {apertura}
      {/* Propone le notifiche a chi non le ha, quando la Home o un'assegnazione
          lo segnala (src/components/InvitoNotifiche.jsx). Solo nell'app nativa. */}
      <InvitoNotifiche userId={session.user.id} />
      {/* Una volta per account su questo telefono, sopra la Home: invita a
          collegare Garmin e Apple Watch (src/components/CollegaOrologio.jsx). */}
      <OrologioSeServe key={session.user.id} user={session.user} role={role} />
      <CollegaCoachSeServe role={role} />
      {/* Lo spazio per la tab bar viene da --altezza-navbar (src/index.css),
          non da un `pb-16` scritto qui: la barra è alta quanto è alta, e
          questo numero deve seguirla da solo. */}
      {desktop ? (
        // Il desktop: la barra con le voci IN ALTO (dal 02/12/2026; prima era
        // laterale), la pagina sotto. Niente tab bar. Le pagine non ancora
        // ridisegnate restano la loro colonna centrata.
        // Il bagliore caldo in alto sta QUI, dietro barra e pagina insieme: se
        // lo disegna la pagina, comincia sotto la barra e fa un taglio netto.
        <div className="min-h-screen bg-[radial-gradient(120%_60%_at_50%_0%,#17160f_0%,#0B0B0B_58%)]">
          <Suspense fallback={<div className="h-20" />}>
            <BarraAlta />
          </Suspense>
          <main className="min-w-0">
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      ) : (
      <div className="pb-[var(--altezza-navbar)]">
        {/* ⚠️ Il Suspense sta ANCHE qui, non solo intorno a <Routes>: a
            sospendere è il confine più vicino, e con il solo confine esterno
            finivano sotto il fallback pure questo componente e la Navbar — la
            tab bar spariva a ogni pagina caricata su richiesta. Così il chunk
            sospende soltanto <Outlet />. */}
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
        <Navbar />
      </div>
      )}
    </AuthContext.Provider>
  )
}

/**
 * Ogni pagina nuova si apre dall'inizio.
 *
 * 🔴 Non c'era, e non è un difetto delle ultime pagine: mancava da sempre in
 * tutta l'app. `BrowserRouter` non tocca lo scorrimento, e le pagine sono
 * figlie di una route di LAYOUT — cioè cambia solo ciò che sta dentro
 * `<Outlet />`, mentre la finestra resta esattamente dov'era. Si nota quando la
 * pagina di partenza è lunga: si scorre la Home fino in fondo, si tocca «Report
 * settimanale», e il report si apre a metà. A schermo non sembra una pagina
 * nuova aperta male — sembra che il tocco non abbia funzionato.
 *
 * ⚠️ **Solo sulle navigazioni nuove (`PUSH`/`REPLACE`), mai su `POP`.** Il
 * ritorno indietro deve riportare la pagina dov'era: chi scorre la Home fino
 * agli allenamenti scaduti, ne apre uno e torna, deve ritrovarsi lì e non in
 * cima. Azzerare anche lì trasforma un difetto in un altro, e più fastidioso —
 * perché è il gesto che si ripete di più.
 *
 * ⚠️ La dipendenza è `key` e non `pathname`: due navigazioni allo stesso
 * percorso con query diverse — `/workout/1?athlete_id=a` e `?athlete_id=b`, che
 * è il formato dei deep link (§8) — sono due pagine diverse, e il pathname non
 * cambia. `key` cambia a ogni navigazione, quale che sia.
 * ⚠️ Quel caso specifico NON è coperto dai test: nell'app non esistono due
 * comandi che portino allo stesso percorso con query diverse senza passare da
 * una pagina in mezzo, quindi non c'è modo di provocarlo montando `App`. Il
 * test sul doppio tocco della voce già attiva copre il caso «stesso percorso»
 * ma passerebbe anche con `pathname`, perché lì cambia il TIPO di navigazione
 * (`PUSH` → `REPLACE`). Chi semplifica questa dipendenza non romperà nessun
 * test.
 *
 * ⚠️ Con `startTransition` (che `BrowserRouter` applica a ogni cambio di rotta)
 * l'effetto scatta al COMMIT della pagina nuova, non al tocco: la pagina
 * precedente resta ferma dov'è finché il chunk arriva, e non fa un salto in
 * cima prima di sparire (§9-noviesdecies).
 */
function ScrollInCima() {
  const { key } = useLocation()
  const tipo = useNavigationType()

  useEffect(() => {
    if (tipo === 'POP') return
    window.scrollTo(0, 0)
  }, [key, tipo])

  return null
}

// Statistiche d'uso: una `schermata_vista` a ogni cambio di rotta, al posto del
// `$pageview` automatico. Il modello della rotta (mai l'indirizzo vero) lo mette il
// motore al momento dell'invio. Restano fuori dalla misura la landing, la TV e la
// pagina ponte dell'invito (spec §5): pagine pubbliche, nessun uso dell'app
// (`src/lib/fuoriMisura.js`).
// ⚠️ All'apertura dell'app questa prima `schermata_vista` parte quando l'utente
// non è ancora noto, e `traccia` la scarta: la rimanda `impostaUtenteStatistiche`
// appena sa chi è (src/lib/avvioStatistiche.js), senza doppioni.
export function SchermataVista() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (fuoriMisura(pathname)) return
    traccia('schermata_vista')
  }, [pathname])
  return null
}

// Statistiche d'uso, segnali di attrito (spec §5.3), logica in `src/lib/attrito.js`:
// - `indietro_subito`: si TORNA indietro (POP: freccia indietro, tasto indietro di
//   Android, swipe) da una schermata meno di 3 s dopo esserci entrati, con la
//   `schermata` di quella lasciata. Andare avanti (Home → workout, tab bar, menù) è
//   navigazione normale e non conta; nemmeno un `replace` (rimando del codice).
//   L'ora d'ingresso è quella del cambio di rotta: la prima schermata non ne ha una
//   (all'avvio dell'app ci sono apertura e accesso di mezzo), quindi non conta.
// - `tocchi_ripetuti`: UN insieme di ascoltatori passivi per tutta l'app. Si conta
//   il tocco FINITO (`pointerup`) senza `pointercancel` e mosso al massimo 10 px:
//   `pointerdown` parte anche all'inizio di ogni scorrimento, e tre colpi di pollice
//   sulla lista non sono attrito. Il rilevatore è nostro (spec §8, niente rage click
//   di PostHog): solo coordinate e tempi, che non escono. Un controllo toccato
//   apposta più volte di fila (avanti/indietro del timer) si esclude con `data-tocchi-ok`.
export function SegnaliAttrito() {
  const { pathname } = useLocation()
  const tipo = useNavigationType()
  const ingresso = useRef(null)
  useEffect(() => {
    const prima = ingresso.current
    if (prima?.percorso === pathname) return
    const ora = Date.now()
    if (prima && tipo === 'POP' && !fuoriMisura(prima.percorso) && indietroSubito(prima.alle, ora)) {
      traccia('indietro_subito', {}, prima.percorso)
    }
    ingresso.current = { percorso: pathname, alle: prima ? ora : null }
  }, [pathname, tipo])

  useEffect(() => {
    const rileva = creaRilevatoreTocchi()
    const giu = new Map()
    const id = (e) => e.pointerId ?? 0
    const suGiu = (e) => { giu.set(id(e), { x: e.clientX, y: e.clientY }) }
    const suAnnulla = (e) => { giu.delete(id(e)) }
    const suSu = (e) => {
      const inizio = giu.get(id(e))
      giu.delete(id(e))
      const fine = { x: e.clientX, y: e.clientY }
      if (!inizio || !eUnTocco(inizio, fine)) return
      if (e.target?.closest?.('[data-tocchi-ok]') || fuoriMisura(window.location.pathname)) return
      if (rileva({ ...fine, t: Date.now() })) traccia('tocchi_ripetuti')
    }
    const ascolti = [['pointerdown', suGiu], ['pointercancel', suAnnulla], ['pointerup', suSu]]
    for (const [nome, fn] of ascolti) document.addEventListener(nome, fn, { passive: true })
    return () => { for (const [nome, fn] of ascolti) document.removeEventListener(nome, fn) }
  }, [])
  return null
}

function DeeplinkHandler() {
  const navigate = useNavigate();
  // 🔴 GLI ASCOLTATORI SI REGISTRANO UNA VOLTA SOLA (02/10/2026).
  // L'effetto dipendeva da `navigate`, che con BrowserRouter cambia identità a
  // OGNI cambio di pagina, e non aveva cleanup: ogni navigazione aggiungeva un
  // altro ascoltatore. Scoperto su Android, dove un tasto indietro tornava di
  // DUE pagine; ma valeva anche su iOS per il tocco su una notifica e per il
  // deep link, gestiti tante volte quante pagine si erano aperte, e per il
  // rinfresco del token push, rifatto a ogni navigazione. Ora `navigate` passa
  // da un ref e l'effetto ha un cleanup che li toglie.
  const vaiA = useRef(navigate);
  useEffect(() => { vaiA.current = navigate }, [navigate]);
  // Dov'è l'app adesso, per il link della TV (stesso motivo: listener unico).
  const posizione = useLocation();
  const posizioneRef = useRef(posizione);
  useEffect(() => { posizioneRef.current = posizione }, [posizione]);

  useEffect(() => {
    const isNative = typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.();
    const ascolti = [];

    if (isNative) {
      ascolti.push(CapacitorApp.addListener('appUrlOpen', async (event) => {
        // 🔴 Il tocco sulla Live Activity del timer: l'app deve solo tornare
        // davanti, dov'era. Senza questo il ramo sotto lo prendeva per un login
        // fallito e mandava a /login, chiudendo il timer (src/lib/linkTimer.js).
        if (eLinkDelTimer(event.url)) return;
        // 🔴 Il link d'invito del coach (fleofit://invito/<codice> dalla pagina
        // ponte, o l'universal link https://…/invito/<codice>): porta alla card
        // dell'invito con il codice già dentro. Prima del ramo OAuth sotto, che
        // senza token lo prenderebbe per un login fallito (src/lib/linkInvito.js).
        const codiceInvito = codiceDaLinkApp(event.url);
        if (codiceInvito) return vaiA.current(loginConCodice(codiceInvito), { replace: true });
        // 🔴 Il QR della TV letto con la fotocamera di sistema
        // (fleofit://tv/<codice>): mai /login. Con un codice valido si apre
        // /collega-tv/<codice> (pagina che sceglie il workout da mandare in TV);
        // senza, l'app torna davanti e basta. Da una scheda si resta sulla
        // scheda (`?tv=…&chiedi=1`) con `replace`: SchedaWorkout ha per chiave
        // il solo id, quindi niente rimontaggio e il timer in corso resta.
        if (eLinkDellaTV(event.url)) {
          const rottaTV = rottaDaLinkTV(event.url, posizioneRef.current);
          if (rottaTV) {
            const stessaPagina = rottaTV.split('?')[0] === posizioneRef.current.pathname;
            vaiA.current(rottaTV, stessaPagina ? { replace: true } : undefined);
          }
          return;
        }

        // 🔴 Il ritorno da Garmin PRIMA di tutto il resto: senza token
        // nell'hash il ramo sotto lo manderebbe a /login con un errore
        // (src/lib/garmin.js, rottaDaDeepLinkGarmin).
        const rotta = rottaDaDeepLinkGarmin(event.url);
        if (rotta) {
          Browser.close().catch(() => {});
          return vaiA.current(rotta, { replace: true });
        }

        const url = new URL(event.url);
        if (eNostroProtocollo(url.protocol)) {
          Browser.close().catch(() => {});
          
          // 1. Estrae eventuale codice invito dalla URL per non perderlo
          const inviteCode = url.searchParams.get('inviteCode');
          if (inviteCode) localStorage.setItem('pushfit_invite_code', inviteCode);

          // 2. Estrae i token di accesso direttamente dall'hash
          const hashParams = new URLSearchParams(url.hash.substring(1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');

          if (accessToken && refreshToken) {
            // 🔴 Il link «reimposta password» porta gli stessi token di un
            // login: senza questo controllo apriva la Home e la password
            // nuova non veniva mai chiesta (src/lib/recuperoPassword.js).
            // Si segna PRIMA di aprire la sessione, perché il login che
            // ascolta `onAuthStateChange` non scappi verso la Home.
            const recupero = eUnLinkDiRecupero(url.hash);
            if (recupero) avviaRecupero();

            // 3. Forza la creazione della sessione in Supabase in modo esplicito
            const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
            if (!error) return vaiA.current(recupero ? '/login' : '/', { replace: true });
            if (recupero) chiudiRecupero();
          }

          // 🔴 Il link è tornato SENZA una sessione: prima il login si apriva
          // muto e l'utente restava fermo sulla schermata di prima
          // (src/lib/esitoLink.js). Ora il login lo dice, con cosa fare.
          segnalaLinkFallito(leggiErroreLink(url.search, url.hash));
          vaiA.current(`/login${url.search}${url.hash}`, { replace: true });
        }
      }));

      // 3-ante. Installata dal link d'invito via Play Store: il codice arriva
      // nel referrer, una volta sola, e porta alla card dell'invito — solo a
      // chi non è ancora entrato (src/lib/referrerInvito.js). Su iOS non fa niente.
      codiceDalPlayStore().then(async (codice) => {
        if (!codice) return;
        const { data } = await supabase.auth.getSession();
        if (!data?.session) vaiA.current(loginConCodice(codice), { replace: true });
      }).catch(() => {});

      // 3-bis. Tiene fresco il token push: i token cambiano da soli e senza
      // questo l'utente smetteva di ricevere le notifiche in silenzio.
      supabase.auth.getSession().then(({ data }) => {
        if (data?.session?.user?.id) rinfrescaTokenPush(data.session.user.id)
      }).catch(() => {})

      // 3-ter. Il tasto indietro di Android: chiude prima la modale aperta, e
      // solo senza modali torna alla pagina precedente (src/lib/indietroAndroid.js).
      if (Capacitor.getPlatform() === 'android') {
        ascolti.push(CapacitorApp.addListener('backButton', () => {
          gestisciIndietro({
            puoTornare: puoTornareIndietro(),
            torna: () => window.history.back(),
            // Dalla prima pagina l'app va in secondo piano invece di chiudersi,
            // come fa Android 12+ con le app di sistema: riaprendola non si
            // rifà tutta l'apertura.
            esci: () => CapacitorApp.minimizeApp().catch(() => CapacitorApp.exitApp()),
          })
        }));
      }

      // 4. Ascolta il "Tap" (tocco) dell'utente su una notifica push in entrata
      ascolti.push(PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
        const data = notification.notification.data;
        if (data && data.route) {
          vaiA.current(data.route);
        }
        const markAsRead = async () => {
          try {
            await PushNotifications.removeAllDeliveredNotifications().catch(() => {});
                const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) return;
            
            if (data && data.notif_id) {
              await supabase.from('notifications').update({ is_read: true }).eq('id', data.notif_id);
              } else if (data && data.route) {
              await supabase.from('notifications').update({ is_read: true }).eq('user_id', session.user.id).eq('route', data.route);
                          }

              const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', session.user.id).eq('is_read', false);
            if (count !== null) await sincronizzaBadge(count, session.user.id, supabase);
          } catch (e) { console.error(e); }
        };
        markAsRead();
      }));
    }
    // ⚠️ `addListener` torna una PROMESSA di handle: si toglie quando arriva.
    return () => ascolti.forEach(p => p.then(h => h.remove()).catch(() => {}));
  }, []);

  return null;
}

function App() {
  useEffect(() => {
    const setupNative = async () => {
      if (typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.()) {
        try {
          // Forza l'orologio bianco e rimuove la barra extra della tastiera web
          await StatusBar.setStyle({ style: Style.Dark })
          // ⚠️ La barra accessoria esiste solo su iOS: su Android la chiamata
          // RIFIUTA, e senza il catch il `try` saltava tutto ciò che segue —
          // compreso l'ascolto di appStateChange che pulisce le notifiche.
          await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {})
          
             PushNotifications.removeAllDeliveredNotifications().catch(() => {});


          CapacitorApp.addListener('appStateChange', ({ isActive }) => {
            if (isActive) {
              PushNotifications.removeAllDeliveredNotifications().catch(() => {});
            }
          });
        } catch {
          // I plugin nativi non sono critici: se non si inizializzano, l'app prosegue.
        }
      }
    }
    setupNative()
  }, [])

  // Chiude la tastiera quando si tocca fuori dai campi di testo
  useEffect(() => {
    const handleTouchOutside = (e) => {
      if (Capacitor.isNativePlatform()) {
        const target = e.target;
        // Controlla se l'elemento toccato è un input, una textarea o un elemento contenteditable
        if (
          target.tagName.toLowerCase() !== 'input' &&
          target.tagName.toLowerCase() !== 'textarea' &&
          target.getAttribute('contenteditable') !== 'true'
        ) {
          Keyboard.hide().catch(() => {});
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
        }
      }
    };

    document.addEventListener('touchstart', handleTouchOutside);
    return () => document.removeEventListener('touchstart', handleTouchOutside);
  }, []);

  return (
    <BrowserRouter>
      <style>{`
        body {
          -webkit-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
        }
        input, textarea, [contenteditable="true"] {
          -webkit-user-select: auto;
          user-select: auto;
          -webkit-touch-callout: default;
        }
      `}</style>
      <DeeplinkHandler />
      <ScrollInCima />
      <SchermataVista />
      <SegnaliAttrito />
      <div className="min-h-screen bg-[#0B0B0B] text-white">
        <AlertHost />
        <AvvisoAggiornamento />
        <Suspense fallback={<div className="min-h-screen bg-[#0B0B0B]" />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/tv" element={<TVDashboard />} />
          <Route path="/invito/:codice" element={<Invito />} />
          <Route path="/conferma" element={<Conferma />} />
          {/* Landing pubblica, solo web: nessuno ci arriva dall'app nativa. Dal
              18/11/2026 la stessa pagina si vede anche su «/» a chi non è
              entrato (ProtectedRoute, src/lib/landingRadice.js). */}
          <Route path="/benvenuto" element={<Landing />} />
          {/* Un solo <ProtectedRoute> per tutte le pagine private: è la route
              di layout, e le pagine sono sue figlie. Non riavvolgerne nessuna. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomeOCentro />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/create" element={<CreateWorkout />} />
            <Route path="/athletes" element={<Athletes />} />
            <Route path="/athletes/:id" element={<AthleteDetail />} />
            {/* Le sotto-pagine del profilo dell'atleta (02/12/2026): andamento, prossimi, record.
                Una rotta sola col segmento facoltativo: passando dal profilo a una sotto-pagina
                la pagina NON si rimonta, e i dati non si ricaricano. */}
            <Route path="/profile/:sezione?" element={<AthleteDetail />} />
            <Route path="/workout/:id" element={<SchedaWorkout />} />
            <Route path="/archive" element={<WorkoutsArchive />} />
            <Route path="/storico" element={<WorkoutsArchive storico />} />
            <Route path="/collega-tv/:codice" element={<CollegaTV />} />
            {/* Riservata al coach: la pagina rimanda l'atleta alla Home da sé,
                come fa /athletes. Non è una guardia di sicurezza — quella la
                fanno le policy RLS — ma di interfaccia. */}
            <Route path="/report" element={<WeeklyReport />} />
            <Route path="/report/:id" element={<AthleteReport />} />
            <Route path="/analisi" element={<Analisi />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/messaggi" element={<Messaggi />} />
            <Route path="/messaggi/nuovo" element={<NuovoMessaggio />} />
            {/* Solo staff: la pagina rimanda l'atleta alla Home da sé, come /analisi. */}
            <Route path="/modelli" element={<Modelli />} />
            {/* Le Scarpe hanno l'interruttore (funzioni_app): spente, il link porta alla Home. */}
            {/* La sezione Extra: si rimanda da sola alla Home se nessun extra è acceso. */}
            <Route path="/extra" element={<Extra />} />
            {/* Il menù del coach (Archivio, Modelli, Extra): rimanda l'atleta alla Home da sé. */}
            <Route path="/libreria" element={<Libreria />} />
            <Route path="/cestino" element={<Cestino />} />
            {/* Il Centro per titolare e coach (piano 2): dietro l'interruttore `centro`. */}
            <Route path="/centro" element={<SoloSeAccesa nome="centro"><Centro /></SoloSeAccesa>} />
            <Route path="/mio-centro" element={<SoloSeAccesa nome="centro"><CentroAtleta /></SoloSeAccesa>} />
            <Route path="/entra-centro/:codice" element={<SoloSeAccesa nome="centro"><EntraCentro /></SoloSeAccesa>} />
            <Route path="/centro/:id" element={<SoloSeAccesa nome="centro"><Centro /></SoloSeAccesa>} />
            <Route path="/scarpe" element={<SoloSeAccesa nome="scarpe"><Scarpe /></SoloSeAccesa>} />
            <Route path="/scarpe/modello/:id" element={<SoloSeAccesa nome="scarpe"><ModelloScarpa /></SoloSeAccesa>} />
            <Route path="/scarpe/:id" element={<SoloSeAccesa nome="scarpe"><DettaglioScarpa /></SoloSeAccesa>} />
            {/* Il Team ha l'interruttore (funzioni_app): spento, il link porta alla Home. */}
            <Route path="/team" element={<SoloSeAccesa nome="team"><TeamIndice /></SoloSeAccesa>} />
            <Route path="/team/invito/:id" element={<SoloSeAccesa nome="team"><InvitoTeam /></SoloSeAccesa>} />
            <Route path="/team/:id" element={<SoloSeAccesa nome="team"><SchedaTeam /></SoloSeAccesa>} />
            <Route path="/team/:id/sfida/:sfidaId" element={<SoloSeAccesa nome="team"><DettaglioSfida /></SoloSeAccesa>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </div>
    </BrowserRouter>
  )
}

export default App