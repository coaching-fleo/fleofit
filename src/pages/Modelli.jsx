// Modelli.jsx — tutto ciò che il coach salva per riusarlo (18/12/2026).
// Entrando si sceglie fra tre card grandi, come le categorie di Crea workout
// (docs/memoria/scheletri.md, «Un nome solo»): **Allenamenti** (`?tipo=allenamento`),
// **Settimane** (`?tipo=settimana`, solo con l'interruttore `scheletri`: la lista è
// `ListaSettimane`) e **Sezioni** (`?tipo=sezione`: blocchi Hyrox, fasi Corsa,
// gruppi Gym). Dentro: ricerca per nome e pillole per categoria (`?categoria=`,
// con `replace`; senza = «Tutti»). Un vecchio `?categoria=X` senza `tipo` apre le
// Sezioni. Toccare una card apre il builder in modalità modello; «Nuovo» con
// «Tutti» chiede prima la categoria. Rinomina ed Elimina sono ottimistici con rollback.
// Solo staff: un atleta torna alla Home (le policy lo fermerebbero comunque).
import { useState, useEffect, useMemo, useRef } from 'react'
import { Plus, ChevronLeft, MoreHorizontal, LayoutTemplate, CalendarRange, Layers } from 'lucide-react'
import { useSearchParams, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useAuth } from '../App'
import { useFunzione } from '../useFunzione'
import { ListaSettimane } from './Scheletri'
import { CardAllenamento, CardSezione, MenuModello, SagomeCard } from '../components/ModelliUI'
import { CardCategoria } from '../components/CreaWorkoutUI'
import { CampoRicerca, FiltriCorsia } from '../components/ArchivioUI'
import CorniceFoglio from '../components/CorniceFoglio'
import { FoglioRinomina } from '../components/FoglioModello'
import { CATEGORIE_MODELLI, SEZIONE } from '../lib/modelliBlocco'
import { elencoModelli, aggiornaModello, eliminaModello } from '../lib/modelliBloccoDb'
import { elencoScheletri } from '../lib/scheletriDb'
import { mostraErrore } from '../lib/alert'
import { mostraAvviso, rimettiInLista } from '../lib/avviso'
import { nomeCombacia } from '../lib/cercaNome'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { GRIGLIA_DESKTOP } from '../lib/misureCard'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { VETRO } from '../lib/stiliCard'
import { BRAND } from '../lib/colori'
import { useIndietro } from '../useIndietro'

/**
 * Le tre card dell'entrata, nell'ordine scelto dal committente. Il colore è il
 * giallo del marchio per tutte: i colori di categoria qui direbbero «Hyrox»,
 * «Corsa», e queste non sono categorie.
 */
const TIPI = [
  { id: 'allenamento', nome: 'Allenamenti', icona: LayoutTemplate,
    descrizione: 'Workout completi, pronti da assegnare.' },
  { id: 'settimana', nome: 'Settimane', icona: CalendarRange,
    descrizione: 'Programmi settimanali da assegnare ad atleti e gruppi.' },
  { id: 'sezione', nome: 'Sezioni', icona: Layers,
    descrizione: 'Blocchi, fasi e gruppi da inserire nei tuoi workout.' },
]
// Il `data-guida` di ogni tipo, per il tutorial del coach (capitolo2.js: Allenamenti e Settimane):
// le card sul telefono e il menu a lato sul PC, mai insieme.
const GUIDA_TIPO = { allenamento: 'modelli-allenamenti', settimana: 'modelli-settimane', sezione: 'modelli-sezioni' }
const TITOLO = { allenamento: 'Allenamenti', settimana: 'Settimane', sezione: 'Sezioni' }
// Nel testo la corsa si scrive minuscola.
const IN_TESTO = { Hyrox: 'Hyrox', Running: 'corsa', Gym: 'Gym' }

export default function Modelli() {
  const { role } = useAuth() || {}
  // Sul desktop (18/12/2026) le liste sono una griglia di card compatte, come
  // l'Archivio; l'entrata con le tre card resta una colonna.
  const desktop = eDesktop(useSchermoLargo(), role)
  const navigate = useNavigate()
  const location = useLocation()
  const versoLibreria = useIndietro('/libreria')
  const [params, setParams] = useSearchParams()
  const settimaneAccese = useFunzione('scheletri') === true
  const chiesto = params.get('tipo')
  const richiesta = params.get('categoria')
  const tipoChiesto = chiesto === 'allenamento' ? 'allenamento'
    : chiesto === 'settimana' ? (settimaneAccese ? 'settimana' : null)
    : chiesto === 'sezione' || chiesto === 'blocco' || (!chiesto && richiesta) ? 'sezione'
    : null
  // Sul desktop non c'è l'entrata con le tre card: i tipi sono il menu della
  // colonna a sinistra (proposta A, 18/12/2026), e si apre sugli Allenamenti.
  const tipo = tipoChiesto || (desktop ? 'allenamento' : null)
  const filtro = CATEGORIE_MODELLI.includes(richiesta) ? richiesta : null
  const tipi = tipo === 'allenamento'
  const settimane = tipo === 'settimana'
  const [cerca, setCerca] = useState('')

  // Il verso del passaggio fra entrata e scheda: dentro arriva da destra
  // (`passo-entra`, come Crea workout), tornando alle card da sinistra
  // (`ritorno-entra`). Senza, il cambio era un taglio secco.
  // ⚠️ `overflow-x-clip` sulla pagina: i 26px dello scivolamento sbordavano, e su
  // telefono la pagina si allargava (401px su 375) spostando la navbar. `clip`, non
  // `hidden`: `hidden` romperebbe la testata `sticky`.
  const tipoPrima = useRef(tipo)
  const [verso, setVerso] = useState('')
  if (tipoPrima.current !== tipo) {
    // Sul desktop il tipo si cambia dal menu a lato: la lista si sostituisce, non scivola.
    setVerso(desktop ? '' : tipo ? 'passo-entra' : 'ritorno-entra')
    tipoPrima.current = tipo
  }

  const [lista, setLista] = useState({ chiave: null, modelli: [], errore: false })
  const [menu, setMenu] = useState(null)
  const [rinomina, setRinomina] = useState(null)
  const [scegliCategoria, setScegliCategoria] = useState(false)
  // Desktop: quanti modelli per tipo, per il menu a lato (null = non so).
  const [conteggi, setConteggi] = useState({})
  // Desktop: le pillole delle settimane, che la lista calcola e la colonna disegna.
  const [corsieSettimane, setCorsieSettimane] = useState({ corsie: [], totale: null })

  // Una lettura sola per tipo, tutte le categorie: le pillole filtrano qui.
  useEffect(() => {
    if (role === 'athlete' || !tipo || settimane) return undefined
    let vivo = true
    elencoModelli(null, { tipo: tipi ? 'allenamento' : 'blocco' })
      .then(modelli => { if (vivo) setLista({ chiave: tipo, modelli, errore: false }) })
      .catch(e => { console.warn('Modelli non caricati:', e); if (vivo) setLista({ chiave: tipo, modelli: [], errore: true }) })
    return () => { vivo = false }
  }, [tipo, tipi, role, settimane])

  useEffect(() => {
    if (!desktop || role === 'athlete') return undefined
    let vivo = true
    Promise.allSettled([
      elencoModelli(null, { tipo: 'allenamento' }),
      elencoModelli(null, { tipo: 'blocco' }),
      settimaneAccese ? elencoScheletri() : Promise.resolve(null),
    ]).then(([a, b, w]) => {
      if (!vivo) return
      setConteggi({
        allenamento: a.status === 'fulfilled' ? a.value.length : null,
        sezione: b.status === 'fulfilled' ? b.value.length : null,
        settimana: w.status === 'fulfilled' && w.value?.disponibile ? w.value.scheletri.length : null,
      })
    })
    return () => { vivo = false }
  }, [desktop, role, settimaneAccese])

  const caricata = lista.chiave === tipo
  const tutti = useMemo(() => (caricata ? lista.modelli : []), [caricata, lista.modelli])
  const corsie = useMemo(() => CATEGORIE_MODELLI
    .map(categoria => ({ categoria, n: tutti.filter(m => m.categoria === categoria).length }))
    .filter(c => c.n > 0 || c.categoria === filtro), [tutti, filtro])

  if (role === 'athlete') return <Navigate to="/" replace />

  const modelli = tutti.filter(m => (!filtro || m.categoria === filtro) && nomeCombacia(m.nome, cerca))

  const apriTipo = (t) => {
    vibraScelta()
    setCerca('')
    // Non `replace`: il tasto indietro dalla lista torna qui.
    navigate(`/modelli?tipo=${t}`, { state: { daEntrata: true } })
  }
  // Dentro, indietro torna alle tre card: con la history se ci si è arrivati
  // da lì, se no sostituendo (un link diretto non deve lasciare un giro a vuoto).
  const indietro = !tipo ? versoLibreria
    : () => (location.state?.daEntrata ? navigate(-1) : navigate('/modelli', { replace: true }))
  const cambiaFiltro = (c) => {
    vibraScelta()
    const p = { tipo }
    if (c) p.categoria = c
    setParams(p, { replace: true, state: location.state })
  }
  const nuovoIn = (categoria) => navigate(`/create?modello=nuovo&categoria=${categoria}${tipi ? '&tipo=allenamento' : ''}`)
  const nuovo = () => {
    if (settimane) return navigate('/scheletri/nuovo')
    if (filtro) return nuovoIn(filtro)
    vibraScelta()
    setScegliCategoria(true)
  }
  const apri = (m) => navigate(`/create?modello=${m.id}`)

  /** Sostituisce un modello nella lista, o lo rimette dov'era (rollback). */
  const conModelli = (fn) => setLista(l => ({ ...l, modelli: fn(l.modelli) }))

  const salvaNome = async (m, nome) => {
    conModelli(ms => ms.map(x => (x.id === m.id ? { ...x, nome } : x)))
    try {
      await aggiornaModello(m.id, { nome })
      vibraSuccesso()
      return true
    } catch (e) {
      console.warn('Modello non rinominato:', e)
      conModelli(ms => ms.map(x => (x.id === m.id ? m : x)))
      mostraErrore('Non sono riuscito a rinominarlo. Controlla la connessione e riprova.')
      return false
    }
  }

  // Niente «Eliminare…?» (review UX del 21/12/2026, principio 19): la card sparisce
  // subito, l'avviso offre «Annulla» e la cancellazione vera parte solo quando
  // l'avviso se ne va. Annulla, o un errore, rimettono SOLO questa card al suo
  // posto: la lista di prima farebbe ricomparire anche una card eliminata intanto.
  const elimina = (m) => {
    const posto = tutti.findIndex(x => x.id === m.id)
    const rimetti = () => conModelli(ms => rimettiInLista(ms, m, posto))
    conModelli(ms => ms.filter(x => x.id !== m.id))
    mostraAvviso({
      testo: tipi ? 'Allenamento eliminato' : testoEliminata(m.categoria),
      onAnnulla: rimetti,
      onScade: () => eliminaModello(m.id).catch((e) => {
        console.warn('Modello non eliminato:', e)
        rimetti()
        mostraErrore('Non sono riuscito a eliminarlo. Controlla la connessione e riprova.')
      }),
    })
  }

  const dopoMenu = (scelta) => {
    const m = menu
    setMenu(null)
    if (!m) return
    if (scelta === 'modifica') apri(m)
    if (scelta === 'usa') navigate(`/create?da_tipo=${m.id}`)
    if (scelta === 'rinomina') setRinomina(m)
    if (scelta === 'elimina') { vibraScelta(); elimina(m) }
  }

  // `totale`: quante cose ci sono, non la somma delle pillole — una settimana
  // con Hyrox e Corsa sta in due pillole ma è una.
  const filtri = (elenco, totale) => (
    <>
      <CampoRicerca valore={cerca} onCambia={setCerca} etichetta="Cerca per nome" placeholder="Cerca per nome" />
      <FiltriCorsia corsie={elenco} attiva={filtro} totale={totale} onCambia={cambiaFiltro}
        etichette={{ Running: 'Corsa' }} />
    </>
  )

  const vuoto = () => {
    const sezione = filtro ? SEZIONE[filtro] : null
    const testo = cerca.trim() ? `Nessun risultato per «${cerca.trim()}».`
      : tipi ? (filtro ? `Nessun allenamento di ${IN_TESTO[filtro]}. Creane uno qui, o salvalo da un workout.`
        : 'Nessun allenamento salvato. Creane uno qui, o salvalo da un workout.')
      : filtro ? `Nessun${sezione.nessun} ${sezione.nome} di ${IN_TESTO[filtro]}. Salvane un${sezione.o} da un workout, o creane un${sezione.o} qui.`
      : 'Nessuna sezione salvata. Salvane una da un workout, o creane una qui.'
    const etichetta = tipi ? 'Nuovo allenamento' : filtro ? `Nuov${sezione.o} ${sezione.nome}` : 'Nuova sezione'
    return (
      <div className="rounded-3xl border border-dashed border-[#333] px-6 py-10 flex flex-col items-center gap-4 text-center">
        <span className="w-14 h-14 rounded-full bg-[#1e1e1e] flex items-center justify-center text-gray-500">
          {tipi ? <LayoutTemplate size={24} aria-hidden="true" /> : <Layers size={24} aria-hidden="true" />}
        </span>
        <p className="text-[14px] text-gray-400 leading-relaxed max-w-xs">{testo}</p>
        {!cerca.trim() && (
          <button type="button" onClick={nuovo}
            className="min-h-11 px-5 rounded-xl bg-brand text-black text-[14px] font-extrabold hover:brightness-110 transition inline-flex items-center gap-1.5">
            <Plus size={17} aria-hidden="true" />{etichetta}
          </button>
        )}
      </div>
    )
  }

  // La griglia (desktop) o la colonna (telefono) degli allenamenti o delle sezioni.
  const elenco = tipo && !settimane && caricata && (
    <div key={`${tipo}|${filtro}`} className={`cascata ${desktop ? '' : 'max-w-2xl mx-auto mt-2'} ${desktop && !lista.errore && modelli.length > 0 ? GRIGLIA_DESKTOP : 'flex flex-col gap-2.5'}`}>
      {lista.errore ? (
        <p role="alert" className="text-sm text-red-500">Non riesco a caricare i modelli.</p>
      ) : modelli.length === 0 ? vuoto() : modelli.map((m, i) => {
        const azioni = (
          <button type="button" aria-label={`Azioni per ${m.nome}`} onClick={() => { vibraScelta(); setMenu(m) }}
            className={`shrink-0 ${desktop ? 'w-8 h-8' : 'w-11 h-11 mr-1.5'} rounded-full flex items-center justify-center text-muted hover:text-white`}>
            <MoreHorizontal size={desktop ? 17 : 19} aria-hidden="true" />
          </button>
        )
        // La card con la struttura (proposta B), per gli allenamenti e per le sezioni.
        return tipi
          ? <CardAllenamento key={m.id} modello={m} onClick={() => apri(m)} menu={azioni} compatta={desktop}
              guida={i === 0 ? 'card-allenamento' : undefined} />
          : <CardSezione key={m.id} modello={m} onClick={() => apri(m)} menu={azioni} compatta={desktop} />
      })}
    </div>
  )

  const fogli = (
    <>
      {scegliCategoria && (
        <CorniceFoglio titolo={tipi ? 'Nuovo allenamento' : 'Nuova sezione'} sottotitolo="Di che categoria?" onChiudi={() => setScegliCategoria(false)}>
          <div className="flex flex-col gap-2.5">
            {CATEGORIE_MODELLI.map(c => (
              <button key={c} type="button" onClick={() => { vibraScelta(); setScegliCategoria(false); nuovoIn(c) }}
                className="relative overflow-hidden text-left w-full rounded-2xl bg-white/[.05] border border-white/[.08] pl-5 pr-4 py-3.5 hover:border-white/25 active:scale-[.98] transition">
                <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-[3px] ${BARRA[c]}`} />
                <span className="text-[16px] font-black text-white">{ETICHETTA[c]}</span>
                {!tipi && <span className="block mt-0.5 text-[12.5px] font-semibold text-gray-400">{`Un${SEZIONE[c].o === 'a' ? 'a' : ''} ${SEZIONE[c].nome}`}</span>}
              </button>
            ))}
          </div>
        </CorniceFoglio>
      )}
      {menu && <MenuModello modello={menu} conUsa={tipi} onChiudi={dopoMenu} />}
      {rinomina && (
        <FoglioRinomina modello={rinomina} onChiudi={() => setRinomina(null)} onSalva={(nome) => salvaNome(rinomina, nome)} />
      )}
    </>
  )

  if (desktop) {
    const voci = TIPI.filter(t => t.id !== 'settimana' || settimaneAccese)
    const quanti = (id) => {
      if (id === tipo && id !== 'settimana' && caricata && !lista.errore) return tutti.length
      if (id === tipo && id === 'settimana' && corsieSettimane.totale != null) return corsieSettimane.totale
      return conteggi[id] ?? null
    }
    const attuale = TIPI.find(t => t.id === tipo)
    const etichettaNuovo = settimane ? 'Nuova settimana' : tipi ? 'Nuovo allenamento' : 'Nuova sezione'
    const corsieQui = settimane ? corsieSettimane.corsie : corsie
    const totaleQui = settimane ? corsieSettimane.totale : (caricata ? tutti.length : null)
    const scegliTipo = (t) => {
      if (t === tipo) return
      vibraScelta()
      const p = { tipo: t }
      if (filtro) p.categoria = filtro
      setParams(p, { replace: true })
    }
    return (
      <div className="px-10 pt-8 pb-[var(--fondo-pagina)] max-w-[1400px] desktop-largo mx-auto flex gap-8 items-start text-white">
        {/* La colonna a sinistra, come l'Archivio: i tipi sono il menu, sotto ricerca e categorie. */}
        <aside aria-label="Modelli" className="w-[260px] shrink-0 sticky top-6">
          <h1 className="text-[28px] font-black tracking-[-.03em]">Modelli</h1>
          <p className="mt-0.5 text-[13px] font-medium text-gray-400">Tutto ciò che hai salvato, pronto da riusare.</p>
          <nav aria-label="Tipi di modello" data-guida="modelli-tipi" className="mt-5 flex flex-col gap-0.5">
            {voci.map(({ id, nome, icona: Icona }) => {
              const attivo = id === tipo
              const n = quanti(id)
              return (
                <button key={id} type="button" onClick={() => scegliTipo(id)} aria-current={attivo ? 'page' : undefined} data-guida={GUIDA_TIPO[id]}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[14px] font-semibold text-left transition ${attivo
                    ? 'bg-white/[.07] text-white' : 'text-gray-300 hover:bg-white/[.04] hover:text-white'}`}>
                  <Icona size={17} aria-hidden="true" className={attivo ? 'text-brand' : 'text-[#6b7080]'} />
                  {nome}
                  {n != null && <span className="ml-auto text-[13px] font-semibold text-[#6b7080] tabular-nums">{n}</span>}
                </button>
              )
            })}
          </nav>
          {totaleQui > 0 && (
            <>
              <div className="h-px bg-white/[.07] mt-5 mb-1" />
              {filtri(corsieQui, totaleQui)}
            </>
          )}
        </aside>

        <section aria-label={attuale.nome} className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-4 mt-1.5">
            <h2 className="text-[18px] font-extrabold">{attuale.nome}</h2>
            <span className="min-w-0 truncate text-[13px] font-medium text-[#6b7080]">{attuale.descrizione}</span>
            <button type="button" onClick={nuovo} data-guida={settimane ? 'nuova-settimana' : undefined}
              className="ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-[10px] bg-brand text-black px-3.5 py-2 text-[13px] font-extrabold hover:brightness-110 transition">
              <Plus size={16} aria-hidden="true" />{etichettaNuovo}
            </button>
          </div>
          {settimane
            ? <ListaSettimane cerca={cerca} filtro={filtro} desktop suCorsie={setCorsieSettimane} />
            : caricata ? elenco : <SagomeCard quante={6} compatta griglia={GRIGLIA_DESKTOP} />}
        </section>
        {fogli}
      </div>
    )
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <div key={tipo || 'entrata'} className={verso}>
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur max-w-2xl md:mx-auto">
        <div className="flex items-center gap-3">
          {/* `modelli-indietro`: da un elenco il tutorial del coach (capitolo2.js) torna qui per Settimane. */}
          <button type="button" aria-label="Torna indietro" onClick={indietro} data-guida={tipo ? 'modelli-indietro' : undefined}
            className={`tocco-ampio w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 ${VETRO}`}>
            <ChevronLeft size={19} />
          </button>
          <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">{tipo ? TITOLO[tipo] : 'Modelli'}</h1>
          {tipo && (
            <button type="button" onClick={nuovo} aria-label="Nuovo" data-guida={settimane ? 'nuova-settimana' : undefined}
              className="shrink-0 min-h-[40px] inline-flex items-center gap-1 rounded-full bg-brand text-black px-4 text-[14px] font-extrabold hover:brightness-110 transition">
              <Plus size={17} aria-hidden="true" />Nuovo
            </button>
          )}
        </div>
      </div>

      {!tipo && (
        <div className="cascata max-w-2xl mx-auto flex flex-col gap-[11px] mt-2">
          <p className="text-[13.5px] font-medium text-muted mb-1">Tutto ciò che hai salvato, pronto da riusare.</p>
          {TIPI.filter(t => t.id !== 'settimana' || settimaneAccese).map(t => (
            <CardCategoria key={t.id} attiva={false} colore={BRAND} testoSuColore="#000"
              icona={t.icona} nome={t.nome} descrizione={t.descrizione} onClick={() => apriTipo(t.id)} guida={GUIDA_TIPO[t.id]} />
          ))}
        </div>
      )}

      {settimane && <ListaSettimane cerca={cerca} filtro={filtro} filtri={filtri} />}
      {/* Ricerca e pillole scorrono con la lista, come nelle settimane. */}
      {tipo && !settimane && caricata && !lista.errore && tutti.length > 0 && (
        <div className="max-w-2xl mx-auto -mt-1 mb-1">{filtri(corsie, tutti.length)}</div>
      )}
      {tipo && !settimane && !caricata && <div className="max-w-2xl mx-auto mt-2"><SagomeCard /></div>}
      {elenco}

      </div>
      {fogli}
    </div>
  )
}

/** «Blocco eliminato», «Fase eliminata», «Gruppo eliminato». */
const testoEliminata = (categoria) => {
  const s = SEZIONE[categoria]
  return s ? `${s.nome.charAt(0).toUpperCase()}${s.nome.slice(1)} eliminat${s.o}` : 'Sezione eliminata'
}
const BARRA = { Hyrox: 'bg-brand', Running: 'bg-running', Gym: 'bg-gym' }
const ETICHETTA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym' }
