import { useState, useEffect, useMemo, lazy, Suspense } from 'react'
import { format } from 'date-fns'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useRipresa, useRicorda } from '../useRipresa'
import { useIndietro } from '../useIndietro'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import { categoriaDi, fuoriDallArchivioCoach } from '../lib/categorie'
import { senzaCopie } from '../lib/segnoScheletro'
import { voce } from '../lib/cascata'
import {
  metaWorkout, testoCercabile, raggruppaPerMese, conteggiPerCorsia,
  tipiBlocco, conteggiPerTipo, passaFiltroTipi,
  eserciziFiltrabili, conteggiPerEsercizio, passaFiltroEsercizi, prossimoStatoEsercizio,
  nelloStorico,
} from '../lib/rigaArchivio'
import {
  TestataArchivio, CampoRicerca, FiltriCorsia, IntestazioneSezione,
  CardWorkout, ScheletroArchivio, PostoFiltri, DettaglioInArrivo, VuotoArchivio, FiltriTipo, FiltriEsercizio, StrisciaTV,
} from '../components/ArchivioUI'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { leggiJson, scriviJson } from '../lib/offlineQueue'
import { useCentroAtleta } from '../useCentroAtleta'
import { workoutLezioni } from '../lib/centroDb'
import { percorsoSeduta } from '../lib/assegnazioneScelta'

// L'archivio a griglia sul desktop (src/useDesktop.js): pigro, il telefono non
// lo scarica mai.
const ArchivioDesktop = lazy(() => import('../components/ArchivioDesktop'))

// Tornando da un workout l'archivio riprende dov'era: src/useRipresa.js.

// `storico` (11/11/2026): la stessa lista, per l'atleta, ristretta agli
// allenamenti già passati — è la sua voce «Storico» della tab bar, al posto di
// «Archivio» (`/storico`, src/components/Navbar.jsx). Per il coach non cambia
// niente: la rotta `/storico` la monta solo la barra dell'atleta.
export default function WorkoutsArchive({ storico = false }) {
  const { role, user } = useAuth()
  // Una memoria sua: tornando da una scheda lo storico non deve riprendere la
  // lista dell'archivio, né il contrario.
  const ripresa = useRipresa(storico ? 'storico' : 'archivio', user?.id)
  const [workouts, setWorkouts] = useState(() => ripresa?.workouts ?? [])
  const [loading, setLoading] = useState(!ripresa)
  const [searchTerm, setSearchTerm] = useState(() => ripresa?.searchTerm ?? '')
  const [corsiaAttiva, setCorsiaAttiva] = useState(() => ripresa?.corsiaAttiva ?? null)
  // I tipi di blocco scelti fra i chip (src/lib/rigaArchivio.js).
  const [tipiScelti, setTipiScelti] = useState(() => ripresa?.tipiScelti ?? [])
  // Gli esercizi a tre stati: { SkiErg: 'con' | 'senza' } (src/lib/rigaArchivio.js).
  const [eserciziScelti, setEserciziScelti] = useState(() => ripresa?.eserciziScelti ?? {})
  const navigate = useNavigate()
  const isCoach = role !== 'athlete'
  // Il coach ci arriva dalla Libreria (12/11/2026): senza storia, torna lì.
  const indietro = useIndietro(isCoach && !storico ? '/libreria' : '/')
  // Arrivati dalla tab bar: è una destinazione di pari grado, dietro non c'è
  // niente da cui «tornare» e la freccia non farebbe nulla. Come nel builder.
  const statoArrivo = useLocation().state
  const daBarra = statoArrivo?.daBarra === true
  // La pillola di una lezione: il nome del centro, o «Centro» se non è più fra i suoi.
  const centroAtleta = useCentroAtleta()
  const pillolaCentro = (w) => {
    if (!w.lezione_id) return undefined
    return centroAtleta?.centri?.find(c => c.id === w.centro_id)?.nome || 'Centro'
  }
  const desktop = eDesktop(useSchermoLargo(), role)

  // Modalità scelta per la TV (`/archive?tv=<codice>`, da «Cerca nell'archivio»
  // di CollegaTV): il tocco su un workout lo manda in TV — la scheda si collega
  // da sola con `?tv=`. Un `tv` che non è di quattro cifre non conta.
  // In modalità TV il tocco naviga con `replace` (ruling 8): «indietro» dalla
  // scheda torna a prima della scelta, non all'archivio.
  const [searchParams, setSearchParams] = useSearchParams()
  const codiceTV = /^\d{4}$/.test(searchParams.get('tv') || '') ? searchParams.get('tv') : null
  const esciDallaTV = () => setSearchParams(prima => {
    const dopo = new URLSearchParams(prima)
    dopo.delete('tv')
    return dopo
  }, { replace: true })
  // ⚠️ Come nel calendario: all'atleta serve `athlete_id`, o la scheda non
  // carica la sua assegnazione (13/10/2026).
  // Una lezione del centro (piano 3) si apre sulla SUA riga: `?lezione=`.
  const apri = (w) => {
    const base = isCoach ? `/workout/${w.id}`
      : percorsoSeduta(w.id, { atletaId: user.id, awId: w.lezione_id ? null : w.aw_id, extra: w.lezione_id ? `lezione=${w.lezione_id}` : '' })
    if (codiceTV) navigate(`${base}${isCoach ? '?' : '&'}tv=${codiceTV}`, { replace: true })
    else navigate(base)
  }
  const striscia = codiceTV ? <StrisciaTV onEsci={esciDallaTV} /> : null

  useRicorda(storico ? 'storico' : 'archivio', user?.id, ripresa, { workouts, searchTerm, corsiaAttiva, tipiScelti, eserciziScelti, caricato: !loading })

  // Caricamento una volta sola, di proposito: `role` e `user` non cambiano
  // senza un rimontaggio della pagina. Aggiungere fetchWorkouts alle dipendenze
  // (e quindi un useCallback) non correggerebbe niente qui, e sposterebbe solo
  // segnalazione su setLoading(true) dentro il fetch. Vedi BACKLOG #17.
  useEffect(() => {
    fetchWorkouts()
  }, [])

  const fetchWorkouts = async () => {
    // Con la lista ripresa in pagina la ricarica è silenziosa: rimettere lo
    // scheletro accorcerebbe la pagina e butterebbe via la posizione appena
    // ripristinata.
    if (!ripresa) setLoading(true)
    if (role === 'athlete') {
      const { data, error } = await supabase
        .from('athlete_workouts')
        .select('id, completed_date, status, created_at, lezione_id, workout_lezione, workouts (id, title, date, sections)')
        .eq('athlete_id', user.id)
        .order('created_at', { ascending: false })
      // Le lezioni del centro: la riga punta al segnaposto, il workout vero si
      // legge a parte (niente embed: `workout_lezione` non ha chiave esterna,
      // docs/memoria/centro.md). Se è stato cancellato resta il segnaposto.
      let veri = new Map()
      if (!error && data) {
        try { veri = await workoutLezioni(data.filter(aw => aw.lezione_id).map(aw => aw.workout_lezione)) }
        catch (e) { console.warn('Workout delle lezioni non letti:', e) }
      }
      if (!error && data) {
         const oggi = format(new Date(), 'yyyy-MM-dd')
         const mapped = data.map(aw => (aw.lezione_id && veri.get(aw.workout_lezione)
           ? { ...aw, workouts: veri.get(aw.workout_lezione) } : aw
         )).filter(aw => {
           if (!aw.workouts) return false
           if (aw.lezione_id) return true
           const s = aw.workouts.sections || {}
           const cat = s.category
           if (cat === 'Event' || s.isEvent || s.isAutonomous) return false
           return true
         }).map(aw => ({
           ...aw.workouts,
           aw_id: aw.id,
           lezione_id: aw.lezione_id || null,
           // ⚠️ `created_at` è quello dell'ASSEGNAZIONE, non del workout: è
           // l'unico che l'atleta veda, ed è lo spareggio giusto per lui.
           created_at: aw.created_at,
           status: aw.status,
           date: aw.completed_date
         })).filter(w => !storico || nelloStorico(w, oggi))
         setWorkouts(mapped)
      }
    } else {
      const { data, error } = await senzaCopie(supabase
        .from('workouts')
        .select('id, title, date, created_at, sections, athlete_workouts(id)'))
        .order('created_at', { ascending: false })
      if (!error) {
        const filtered = (data || []).filter(w => !fuoriDallArchivioCoach(w.sections))
        setWorkouts(filtered)
      }
    }
    setLoading(false)
  }

  // Il testo cercabile si costruisce UNA volta per lista, non a ogni tasto
  // premuto: scandaglia i blocchi e gli esercizi di ogni workout, e in
  // produzione i workout sono 171.
  const indice = useMemo(
    () => workouts.map(w => ({
      w, testo: testoCercabile(w), categoria: categoriaDi(w.sections), tipi: tipiBlocco(w),
      esercizi: eserciziFiltrabili(w),
    })),
    [workouts]
  )

  const corsie = useMemo(() => conteggiPerCorsia(workouts), [workouts])
  const tipi = useMemo(() => conteggiPerTipo(workouts), [workouts])
  const esercizi = useMemo(() => conteggiPerEsercizio(workouts), [workouts])
  // Quali righe di filtri c'erano l'ultima volta su questo telefono: mentre si
  // legge se ne tiene il posto (PostoFiltri). Senza memoria, la più comune.
  const chiaveFiltri = `pushfit_filtri_${storico ? 'storico' : 'archivio'}_${user?.id}`
  const [righeFiltri] = useState(() => leggiJson(chiaveFiltri, { corsie: true, tipi: true, esercizi: false }))
  const righeOra = { corsie: corsie.length > 1, tipi: tipi.some(t => t.n > 0), esercizi: esercizi.length > 0 }
  const firmaRighe = `${righeOra.corsie}${righeOra.tipi}${righeOra.esercizi}`
  useEffect(() => {
    if (!loading && user?.id) scriviJson(chiaveFiltri, righeOra)
  }, [loading, chiaveFiltri, firmaRighe]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtrati = useMemo(() => {
    const termine = searchTerm.trim().toLowerCase()
    return indice
      .filter(v => (corsiaAttiva === null || v.categoria === corsiaAttiva)
                && (!termine || v.testo.includes(termine))
                && passaFiltroTipi(v.tipi, tipiScelti)
                // «A blocchi» = ha almeno un blocco: le corse non hanno esercizi.
                && passaFiltroEsercizi(v.esercizi, eserciziScelti, v.tipi.size > 0))
      .map(v => v.w)
  }, [indice, searchTerm, corsiaAttiva, tipiScelti, eserciziScelti])

  const gruppi = useMemo(() => raggruppaPerMese(filtrati), [filtrati])

  const conEsercizi = Object.keys(eserciziScelti).length > 0
  const conFiltri = searchTerm.trim() !== '' || corsiaAttiva !== null || tipiScelti.length > 0 || conEsercizi
  const azzera = () => { setSearchTerm(''); setCorsiaAttiva(null); setTipiScelti([]); setEserciziScelti({}) }
  const cambiaEsercizio = (id) => setEserciziScelti(prima => {
    const { [id]: stato, ...altri } = prima
    const prossimo = prossimoStatoEsercizio(stato)
    return prossimo ? { ...altri, [id]: prossimo } : altri
  })
  const cambiaTipo = (t) =>
    setTipiScelti(prima => (prima.includes(t) ? prima.filter(x => x !== t) : [...prima, t]))

  // Il dettaglio della testata dice la scala: quanti sono e su quante corsie.
  // Sotto filtro dice quanti se ne stanno vedendo, che è l'unica domanda che
  // resta aperta quando la lista si è accorciata sotto le dita.
  const dettaglio = loading
    ? <DettaglioInArrivo />
    : conFiltri
      ? `${filtrati.length} di ${workouts.length} workout`
      : `${workouts.length} workout · ${corsie.length} ${corsie.length === 1 ? 'corsia' : 'corsie'}`

  // ⚠️ L'indice della cascata scorre ATTRAVERSO i gruppi. `nth-child` qui non
  // basta: le righe stanno dentro i mesi, quindi ripartirebbe da capo a ogni
  // intestazione e agosto entrerebbe insieme a settembre (src/lib/cascata.js).
  if (desktop) {
    return (
      <Suspense fallback={<div className="min-h-screen" />}>
        <ArchivioDesktop
          dettaglio={dettaglio}
          onIndietro={null}
          loading={loading}
          gruppi={gruppi}
          vuoto={<VuotoArchivio conFiltri={conFiltri} onAzzera={azzera} storico={storico} />}
          filtri={<>
            {striscia}
            <CampoRicerca valore={searchTerm} onCambia={setSearchTerm} />
            {corsie.length > 1 && (
              <FiltriCorsia corsie={corsie} attiva={corsiaAttiva} totale={workouts.length} etichette={{ Running: 'Corsa' }}
                onCambia={setCorsiaAttiva} tuttiAttivo={corsiaAttiva === null && tipiScelti.length === 0 && !conEsercizi}
                onTutti={() => { setCorsiaAttiva(null); setTipiScelti([]); setEserciziScelti({}) }} />
            )}
            {tipi.some(t => t.n > 0) && <FiltriTipo tipi={tipi} scelti={tipiScelti} onCambia={cambiaTipo} />}
            {esercizi.length > 0 && (
              <FiltriEsercizio esercizi={esercizi} scelte={eserciziScelti} onCambia={cambiaEsercizio} />
            )}
            {conFiltri && (
              <button type="button" onClick={azzera} className="self-start mt-2 text-sm font-bold text-brand hover:brightness-110">
                Azzera i filtri
              </button>
            )}
          </>}
          schede={(w) => ({
            workout: w,
            pillola: pillolaCentro(w),
            categoria: categoriaDi(w.sections),
            titolo: w.title || 'Senza titolo',
            meta: metaWorkout(w),
            assegnati: isCoach ? (w.athlete_workouts?.length ?? 0) : undefined,
            completato: !isCoach && w.status === 'completed',
            onApri: () => apri(w),
          })}
        />
      </Suspense>
    )
  }

  let n = 0

  return (
    /* ⚠️ Niente `page-transition`: la pagina non sale più tutta insieme, entrano
       gli elementi. ⚠️ E `TestataArchivio` NON entra, di proposito: è
       `sticky`, cioè la cornice della pagina e non il suo contenuto — nel
       riferimento il contenitore è fermo e si muovono le righe. È la regola per
       tutte le pagine con una testata appiccicata; la testata della Home invece
       scorre via con la pagina, quindi lì è contenuto e la sua voce ce l'ha. */
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      <TestataArchivio onIndietro={daBarra ? null : indietro} dettaglio={dettaglio}
        titolo={storico ? 'Storico' : 'Archivio'}>
        {striscia}
        <CampoRicerca valore={searchTerm} onCambia={setSearchTerm} />
        {corsie.length > 1 && (
          <FiltriCorsia corsie={corsie} attiva={corsiaAttiva} totale={workouts.length} etichette={{ Running: 'Corsa' }}
            onCambia={setCorsiaAttiva} tuttiAttivo={corsiaAttiva === null && tipiScelti.length === 0 && !conEsercizi}
            onTutti={() => { setCorsiaAttiva(null); setTipiScelti([]); setEserciziScelti({}) }} />
        )}
        {tipi.some(t => t.n > 0) && <FiltriTipo tipi={tipi} scelti={tipiScelti} onCambia={cambiaTipo} />}
        {esercizi.length > 0 && (
          <FiltriEsercizio esercizi={esercizi} scelte={eserciziScelti} onCambia={cambiaEsercizio} />
        )}
        {loading && <PostoFiltri righe={righeFiltri} />}
      </TestataArchivio>

      {/* 🔴 Tornando dalla scheda le righe non rifanno la cascata (ci sono già),
          ma senza niente al suo posto il ritorno era un taglio secco. La lista
          rientra perciò da SINISTRA, cioè il verso opposto di `passo-entra`:
          è il gesto «indietro» di iOS, e dice che si torna, non che si apre.
          ⚠️ Sta sul contenitore della lista e non sulla testata, che è
          `sticky` e quindi cornice: resta ferma, come all'andata. */}
      <div className={ripresa ? 'ritorno-entra' : undefined}>
      {loading ? (
        <ScheletroArchivio />
      ) : gruppi.length === 0 ? (
        <VuotoArchivio conFiltri={conFiltri} onAzzera={azzera} storico={storico} />
      ) : (
        gruppi.map(gruppo => (
          <div key={gruppo.chiave}>
            <IntestazioneSezione etichetta={gruppo.etichetta} conteggio={gruppo.workouts.length}
              voce={ripresa ? undefined : voce(n++)} />
            <div className="flex flex-col gap-2.5">
              {gruppo.workouts.map(w => (
                <CardWorkout
                  key={w.aw_id || w.id}
                  workout={w}
                  categoria={categoriaDi(w.sections)}
                  titolo={w.title || 'Senza titolo'}
                  meta={metaWorkout(w)}
                  assegnati={isCoach ? (w.athlete_workouts?.length ?? 0) : undefined}
                  completato={!isCoach && w.status === 'completed'}
                  pillola={pillolaCentro(w)}
                  onApri={() => apri(w)}
                  // Tornando indietro le righe ci sono già: rifarle entrare
                  // sarebbe una pagina nuova, ed è proprio ciò che non è.
                  voce={ripresa ? undefined : voce(n++)}
                />
              ))}
            </div>
          </div>
        ))
      )}
      </div>
    </div>
  )
}
