// La rubrica atleti — rework del 31/08/2026, artboard `Atleti.dc.html` 1b.
//
// Il problema in una riga: era una rubrica, non uno strumento di lavoro. Ogni
// riga mostrava nome, peso, altezza ed età — dati anagrafici, che si
// consultano una volta al mese — mentre il coach apre questa schermata per
// sapere chi sta seguendo il piano e chi si è fermato, e quella informazione
// non c'era: bisognava entrare in ogni scheda, una per una.
//
// Come per gli altri sei schermi ridisegnati: NESSUN campo di Supabase cambia
// forma. Cambia il JSX, cambia l'ordine, e la pagina fa una seconda lettura —
// una sola query in più — per poter dire un numero.

import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useRipresa, useRicorda } from '../useRipresa'
import { format, startOfDay, subDays } from 'date-fns'
import { supabase } from '../supabaseClient'
import { UsersRound, Layers } from 'lucide-react'
import { useAuth } from '../App'
import { useFunzione } from '../useFunzione'
import { VETRO } from '../lib/stiliCard'
import { COACHING_ID, escludiDallaRubrica } from '../lib/constants'

const COLONNE_RUBRICA = 'id, name, surname, photo_url, birth_date, weight, height, notes, deleted_at'
import { eAtletaTest, inPausa } from '../lib/pausa'
import { mostraErrore, mostraSuccesso } from '../lib/alert'
import { mostraAvviso } from '../lib/avviso'
import { elencoInviti, eliminaInvito } from '../lib/invitiAtletiDb'
import { leggiNomiInviti, ordinaInviti, quandoInvitato, riassuntoInviti } from '../lib/invitiAtleti'
import { condividiInvito } from '../lib/condividiInvito'
import { atletiFermi, GIORNI_FERMO, FINESTRA_STORICO } from '../lib/statisticheCoach'
import {
  settimanaDi, aderenzaSettimana, NESSUNA_ADERENZA, metaAtleta, nomeAtleta,
  iniziali, etichettaPausa, giorniRimastiCestino, conteggiStato, filtraPerNome,
  GIORNI_CESTINO, primaIo,
} from '../lib/rigaAtleta'
import { CampoRicerca, IntestazioneSezione } from '../components/ArchivioUI'
import { voce } from '../lib/cascata'
import {
  TestataAtleti, FiltriStato, FasciaRichiamo, RigaAtleta, RigaPausa,
  RigaEliminato, FasciaArrivo, ScheletroAtleti, VuotoAtleti,
} from '../components/AtletiUI'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { ultimoAllenamento, quandoFa } from '../lib/tabellaAtleti'
import { elencoGruppi } from '../lib/gruppiAtletiDb'

// La tabella degli atleti sul desktop (src/useDesktop.js): pigra, il telefono
// non la scarica mai.
const AtletiDesktop = lazy(() => import('../components/AtletiDesktop'))
// «I tuoi gruppi» (16/11/2026): pigro, si scarica quando il coach lo apre.
const FoglioGruppi = lazy(() => import('../components/FoglioGruppi'))
// «Invita un atleta» (21/12/2026): pigro, con il QR dentro.
const FoglioInvitaAtleta = lazy(() => import('../components/FoglioInvitaAtleta'))
const FoglioArrivo = lazy(() => import('../components/FoglioArrivo'))

export default function Athletes() {
  const { role, user } = useAuth()
  const desktop = eDesktop(useSchermoLargo(), role)
  // Tornando dalla scheda di un atleta la rubrica riprende dov'era — posizione,
  // vista e ricerca — come l'archivio (src/useRipresa.js).
  const ripresa = useRipresa('atleti', user?.id)
  const [athletes, setAthletes] = useState(() => ripresa?.athletes ?? [])
  const [eliminati, setEliminati] = useState(() => ripresa?.eliminati ?? [])
  const [test, setTest] = useState(() => ripresa?.test ?? [])
  const [assegnazioni, setAssegnazioni] = useState(() => ripresa?.assegnazioni ?? [])
  const [loading, setLoading] = useState(!ripresa)
  const [caricatoIl, setCaricatoIl] = useState(() => ripresa?.caricatoIl ?? Date.now())
  const [vista, setVista] = useState(() => ripresa?.vista ?? 'attivi')
  const [search, setSearch] = useState(() => ripresa?.search ?? '')
  // Gli inviti non ancora usati di questo coach, la sezione «In arrivo».
  // `?invita=1`: si apre già il foglio «Invita» (la fine del capitolo 2 del tutorial). Chiudendo
  // si toglie anche il parametro, così tornando qui non si riapre da solo.
  const location = useLocation()
  const [invitoAperto, setInvitoAperto] = useState(() => new URLSearchParams(location.search).get('invita') === '1')
  const [inviti, setInviti] = useState([])
  const [annullati, setAnnullati] = useState(() => new Set())
  const [arrivoAperto, setArrivoAperto] = useState(false)
  // Marco, l'atleta di esempio (solo sul dispositivo): sta FUORI da `athletes`, così
  // non entra in conteggi, gruppi, ripristino né fermi. Si aggiunge solo alla lista mostrata.
  const [marco, setMarco] = useState(null)
  const navigate = useNavigate()
  // «Team» nella testata, con l'interruttore acceso (funzioni_app).
  const teamAcceso = useFunzione('team')
  // Gruppi di atleti (16/11/2026): il bottone c'è solo se la tabella esiste.
  const [gruppi, setGruppi] = useState(null)
  const [gruppiAperti, setGruppiAperti] = useState(false)
  const caricaGruppi = useCallback(() => elencoGruppi()
    .then(r => setGruppi(r.disponibile ? r.gruppi : null))
    .catch(e => { console.warn('Gruppi non caricati:', e); setGruppi(null) }), [])
  useEffect(() => { if (role && role !== 'athlete') caricaGruppi() }, [role, caricaGruppi])
  const foglioGruppi = gruppiAperti && gruppi && (
    <Suspense fallback={null}>
      <FoglioGruppi gruppi={gruppi} atleti={athletes} coach={user?.id}
        onCambiati={caricaGruppi} onChiudi={() => setGruppiAperti(false)} />
    </Suspense>
  )

  const caricaInviti = useCallback(() => elencoInviti(user?.id)
    .then(setInviti)
    .catch(e => console.warn('Inviti non caricati:', e)), [user?.id])
  useEffect(() => { if (role && role !== 'athlete') caricaInviti() }, [role, caricaInviti])

  // Annulla senza «Sei sicuro?» (CLAUDE.md §8): la riga sparisce subito, il codice
  // si cancella quando l'avviso se ne va, «Annulla» la rimette.
  const annullaInvito = (invito, nome) => {
    setAnnullati(prima => new Set(prima).add(invito.id))
    const rimetti = () => setAnnullati(prima => { const n = new Set(prima); n.delete(invito.id); return n })
    mostraAvviso({
      testo: nome ? `Invito a ${nome} annullato` : 'Invito annullato',
      onAnnulla: rimetti,
      onScade: () => eliminaInvito(invito.id)
        .then(caricaInviti)
        .catch(e => { rimetti(); mostraErrore('Non sono riuscito ad annullare l\'invito: ' + e.message) }),
    })
  }

  const rimandaInvito = async (invito, nome) => {
    if (await condividiInvito(invito.code, nome) === 'copiato') {
      mostraAvviso({ testo: 'Messaggio con il link copiato: incollalo dove vuoi' })
    }
  }

  useRicorda('atleti', user?.id, ripresa,
    { athletes, eliminati, test, assegnazioni, caricatoIl, vista, search, caricato: !loading })

  useEffect(() => {
    if (role === 'athlete') {
      navigate('/')
      return
    }
    fetchAthletes()
  }, [role, navigate])

  useEffect(() => {
    if (!user?.id || !role || role === 'athlete') return
    let vivo = true
    import('../lib/atletaEsempio').then(m => {
      if (!vivo) return
      if (m.memoriaEsempio(user.id).nascosto) { setMarco(null); return }
      const oggiMarco = new Date()
      const aderenza = aderenzaSettimana(m.assegnazioniEsempio(oggiMarco, user.id), { oggi: oggiMarco })
        .get(m.ID_ESEMPIO) || NESSUNA_ADERENZA
      setMarco({ atleta: m.atletaEsempio(), aderenza })
    }).catch(() => {})
    return () => { vivo = false }
  }, [role, user?.id])

  const fetchAthletes = async () => {
    // Con la lista ripresa in pagina la ricarica è silenziosa: lo scheletro
    // accorcerebbe la pagina e butterebbe via la posizione appena rimessa.
    if (!ripresa) setLoading(true)
    const adesso = new Date()

    // Una sola finestra per due domande. `atletiFermi` guarda indietro fino a
    // FINESTRA_STORICO, l'aderenza guarda la settimana in corso (che finisce
    // nel futuro): due `select` sullo stesso intervallo sarebbero due round
    // trip per gli stessi dati. Niente join sui `workouts`: qui non serve
    // nemmeno un titolo, e `sections` è la colonna più pesante del database.
    const da = format(subDays(startOfDay(adesso), FINESTRA_STORICO), 'yyyy-MM-dd')
    const a = settimanaDi(adesso).a

    // ⚠️ UNA lettura di `athletes`, non due. Erano due query sulla stessa
    // tabella con due filtri complementari su `deleted_at`, cioè due round trip
    // per una lista di dodici righe che si divide in due con un `filter`. Il
    // cestino resta ordinato per data di eliminazione: quello è un ordine suo,
    // e la query principale ordina per nome.
    const [atletiRes, assRes] = await Promise.all([
      // Solo le colonne che la lista usa (20/12/2026): `notes` serve alla pausa
      // e al segno [TEST], `birth_date` all'età. Social e data d'iscrizione si
      // vedono nella scheda dell'atleta, e non partono più per tutti.
      supabase.from('athletes').select(COLONNE_RUBRICA).order('name'),
      supabase.from('athlete_workouts').select('id, athlete_id, status, completed_date')
        .gte('completed_date', da).lte('completed_date', a),
    ])

    // Nascondiamo il profilo di coaching@federicoleo.it a TUTTI gli admin
    // usando il suo ID univoco.
    const tutti = escludiDallaRubrica(atletiRes.data).filter(x => x?.id)

    setAthletes(tutti.filter(x => x.deleted_at == null))
    // Gli atleti test (tools/centro-demo.sql) fuori da tutto il resto: solo nel chip «Test».
    setTest((atletiRes.data || []).filter(x => x?.id && x.id !== COACHING_ID && x.deleted_at == null && eAtletaTest(x)))
    // Gli atleti eliminati restano recuperabili per 7 giorni, poi il cron
    // delete_expired_athletes() li cancella DEFINITIVAMENTE — e con loro, in
    // cascata, workout assegnati, record personali e log. Il backup di quella
    // notte gira PRIMA, quindi da lì in poi non c'è più modo di recuperarli.
    setEliminati(
      tutti.filter(x => x.deleted_at != null)
        .sort((p, q) => Number(q.deleted_at) - Number(p.deleted_at))
    )
    setAssegnazioni(assRes.data || [])
    // ⚠️ L'istante si fissa QUI, quando i dati arrivano, non durante il render.
    // Date.now() chiamato nel render è impuro: due render consecutivi darebbero
    // conteggi diversi — e da qui dipendono l'età, la settimana in corso, chi è
    // fermo e il conto alla rovescia del cestino, cioè quasi tutta la pagina.
    setCaricatoIl(Date.now())
    setLoading(false)
  }

  const ripristina = async (atleta) => {
    const { error } = await supabase.from('athletes').update({ deleted_at: null }).eq('id', atleta.id)
    if (error) return mostraErrore(error.message)
    mostraSuccesso(`${nomeAtleta(atleta)} è tornato fra i tuoi atleti.`, 'Ripristinato')
    fetchAthletes()
  }

  const oggi = useMemo(() => new Date(caricatoIl), [caricatoIl])

  const attivi = useMemo(() => athletes.filter(x => !inPausa(x)), [athletes])
  const inSosta = useMemo(() => athletes.filter(x => inPausa(x)), [athletes])
  const conteggi = useMemo(() => conteggiStato(athletes, eliminati, test), [athletes, eliminati, test])

  const aderenze = useMemo(() => aderenzaSettimana(assegnazioni, { oggi }), [assegnazioni, oggi])

  // ⚠️ Gli atleti fermi arrivano da `statisticheCoach`, la stessa funzione con
  // la stessa soglia che alimenta «Richiedono attenzione» nella Home coach. Un
  // secondo calcolo qui darebbe due numeri diversi per lo stesso concetto in
  // due schermate della stessa app, e nessuno dei due sarebbe sbagliato da
  // solo — cioè il difetto impossibile da notare.
  const fermi = useMemo(
    () => atletiFermi(athletes, assegnazioni, { oggi }),
    [athletes, assegnazioni, oggi]
  )
  const idFermi = useMemo(() => new Set(fermi.map(f => f.id)), [fermi])

  // Marco compare solo fra gli attivi e rispetta la ricerca per nome.
  const marcoVisibile = vista === 'attivi' && marco && filtraPerNome([marco.atleta], search).length > 0
    ? marco : null

  const apriAtleta = useCallback((id) => navigate(`/athletes/${id}`), [navigate])

  const cambiaVista = (nuova) => { setVista(nuova); setSearch('') }

  const conRicerca = search.trim() !== ''

  const lista = useMemo(() => {
    const base = vista === 'pausa' ? inSosta
      : vista === 'test' ? test
      : vista === 'eliminati' ? eliminati
      : vista === 'fermi' ? attivi.filter(x => idFermi.has(x.id))
      : attivi
    // Chi guarda in testa, come «Tu»: il coach si allena anche lui (18/11/2026).
    return primaIo(filtraPerNome(base, search), user?.id)
  }, [vista, attivi, inSosta, test, eliminati, idFermi, search, user?.id])

  // La lista degli in pausa che accompagna la vista principale. Restano
  // visibili di proposito (CLAUDE.md §9-decies): la rubrica è l'unico posto in
  // cui il coach si accorge di averne messo in pausa uno e dimenticato.
  const sostaVisibili = useMemo(
    () => (vista === 'attivi' ? filtraPerNome(inSosta, search) : []),
    [vista, inSosta, search]
  )

  const dettaglio = loading ? null
    : conRicerca ? `${lista.length + sostaVisibili.length} ${lista.length + sostaVisibili.length === 1 ? 'atleta' : 'atleti'}`
    : conteggi.pausa > 0
      ? `${conteggi.attivi} attivi · ${conteggi.pausa} in pausa`
      : `${conteggi.attivi} ${conteggi.attivi === 1 ? 'atleta' : 'atleti'}`

  const titoloSezione = vista === 'eliminati' ? 'Eliminati di recente'
    : vista === 'pausa' ? 'In pausa'
    : vista === 'test' ? 'Atleti test'
    : vista === 'fermi' ? 'Da richiamare'
    : 'Settimana in corso'

  const dettaglioSezione = vista === 'eliminati' ? 'Giorni rimasti'
    : vista === 'pausa' || vista === 'test' ? `${lista.length}`
    : 'Completati / assegnati'

  // ⚠️ L'indice scorre attraverso le DUE sezioni (attivi e «In pausa»): con
  // `nth-child` gli atleti in pausa ripartirebbero da zero ed entrerebbero
  // insieme ai primi della lista sopra (src/lib/cascata.js).
  let n = 0
  // Tornando indietro le righe ci sono già: rifarle entrare una a una direbbe
  // «pagina nuova». Al loro posto rientra tutta la lista (`ritorno-entra`).
  const v = () => (ripresa ? undefined : voce(n++))

  const ultimi = useMemo(() => ultimoAllenamento(assegnazioni), [assegnazioni])

  // ⚠️ I nomi stanno sul dispositivo (src/lib/invitiAtleti.js): si rileggono quando
  // cambia la lista, cioè anche dopo un invito appena mandato.
  const nomiInviti = useMemo(() => leggiNomiInviti(user?.id), [user?.id, inviti]) // eslint-disable-line react-hooks/exhaustive-deps
  const invitiVisibili = useMemo(
    () => ordinaInviti(inviti.filter(i => !annullati.has(i.id)), nomiInviti),
    [inviti, annullati, nomiInviti]
  )
  // ⚠️ UNA riga, qualunque sia il numero: con venti inviti tre righe più «Mostra
  // altri» spingevano la lista degli atleti sotto la piega (21/12/2026).
  const sezioneInArrivo = vista === 'attivi' && !conRicerca && invitiVisibili.length > 0 && (
    <FasciaArrivo conteggio={invitiVisibili.length}
      sigle={invitiVisibili.slice(0, 3).map(i => nomiInviti[i.code]?.slice(0, 1).toUpperCase() || null)}
      testo={riassuntoInviti(invitiVisibili, nomiInviti)}
      onApri={() => setArrivoAperto(true)} />
  )

  const foglioArrivo = arrivoAperto && invitiVisibili.length > 0 && (
    <Suspense fallback={null}>
      <FoglioArrivo onChiudi={() => setArrivoAperto(false)}
        righe={invitiVisibili.map(i => ({
          id: i.id, nome: nomiInviti[i.code], codice: i.code, quando: quandoInvitato(i.created_at, oggi),
          onRimanda: () => rimandaInvito(i, nomiInviti[i.code]),
          onAnnulla: () => annullaInvito(i, nomiInviti[i.code]),
        }))} />
    </Suspense>
  )

  const chiudiInvito = () => {
    setInvitoAperto(false)
    const p = new URLSearchParams(location.search)
    if (p.has('invita')) {
      p.delete('invita')
      const resto = p.toString()
      navigate(`${location.pathname}${resto ? `?${resto}` : ''}`, { replace: true })
    }
  }

  const foglioInvito = invitoAperto && (
    <Suspense fallback={null}>
      <FoglioInvitaAtleta coach={user?.id} onCreato={caricaInviti} onChiudi={chiudiInvito} />
    </Suspense>
  )

  if (desktop) {
    const riga = (x, stato) => ({
      id: x.id, nome: nomeAtleta(x), foto: x.photo_url, sigla: iniziali(x), meta: metaAtleta(x, oggi),
      aderenza: aderenze.get(x.id) || NESSUNA_ADERENZA,
      fermo: stato === 'attivo' && idFermi.has(x.id),
      ultimo: quandoFa(ultimi.get(x.id), oggi) || (idFermi.has(x.id) ? 'da più di 45 giorni' : null),
      stato, pausaTesto: stato === 'pausa' ? etichettaPausa(x) : null,
      giorniCestino: stato === 'eliminato' ? giorniRimastiCestino(x.deleted_at, caricatoIl) : null,
      onApri: () => apriAtleta(x.id), onRipristina: () => ripristina(x), tu: x.id === user?.id,
    })
    const statoVista = vista === 'pausa' ? 'pausa' : vista === 'eliminati' ? 'eliminato' : 'attivo'
    const rigaMarco = marcoVisibile && {
      id: marcoVisibile.atleta.id, nome: nomeAtleta(marcoVisibile.atleta), foto: null,
      sigla: iniziali(marcoVisibile.atleta), meta: '', aderenza: marcoVisibile.aderenza,
      fermo: false, ultimo: null, stato: 'attivo', esempio: true,
      onApri: () => apriAtleta(marcoVisibile.atleta.id),
    }
    const righe = [...(rigaMarco ? [rigaMarco] : []), ...lista.map(x => riga(x, statoVista)), ...sostaVisibili.map(x => riga(x, 'pausa'))]
    return (
      <>
        <Suspense fallback={<div className="min-h-screen" />}>
          <AtletiDesktop
            dettaglio={dettaglio} search={search} onSearch={setSearch}
            conteggi={conteggi} vista={vista} onVista={cambiaVista} onInvita={() => setInvitoAperto(true)}
            inArrivo={sezioneInArrivo}
            onGruppi={gruppi ? () => setGruppiAperti(true) : null}
            loading={loading} righe={righe} fermi={fermi.length}
            onRichiamo={() => cambiaVista(vista === 'fermi' ? 'attivi' : 'fermi')}
            vuoto={athletes.length === 0 && eliminati.length === 0 ? 'Nessun atleta ancora: invita il primo.'
              : conRicerca ? 'Nessun atleta con questo nome.' : `Nessun atleta in «${titoloSezione}».`}
            notaCestino={vista === 'eliminati' && lista.length > 0
              ? `Dopo ${GIORNI_CESTINO} giorni vengono cancellati definitivamente, insieme ai loro allenamenti e record personali. L'operazione non è reversibile.`
              : null}
          />
        </Suspense>
        {foglioGruppi}
        {foglioInvito}
        {foglioArrivo}
      </>
    )
  }

  return (
    /* ⚠️ Niente `page-transition`, e `TestataAtleti` NON entra: è `sticky`,
       cioè la cornice della pagina — ricerca e chip di stato sono gli unici
       comandi della schermata, e farli arrivare in ritardo vorrebbe dire
       ritardare i comandi. Stessa regola dell'archivio. */
    <div className="px-4 max-w-2xl mx-auto pb-[var(--fondo-pagina)]">
      <TestataAtleti dettaglio={dettaglio} onInvita={() => setInvitoAperto(true)}
        // ⚠️ Con «Gruppi» e «Team» insieme, sotto i 400px di larghezza i due
        // bottoni restano solo icona: con le parole la testata non ci sta, e
        // «9 attivi · 1 in pausa» finiva in colonna (visto il 16/11/2026).
        azioneSecondaria={(teamAcceso || gruppi) && (
          <>
            {gruppi && (
              <button type="button" onClick={() => setGruppiAperti(true)}
                className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-[13px] text-sm font-bold text-white hover:border-white/25 transition ${VETRO}`}>
                <Layers size={17} aria-hidden="true" /><span className="max-[399px]:sr-only">Gruppi</span>
              </button>
            )}
            {teamAcceso && (
              <button type="button" onClick={() => navigate('/team')}
                className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-[13px] text-sm font-bold text-white hover:border-white/25 transition ${VETRO}`}>
                <UsersRound size={17} aria-hidden="true" /><span className="max-[399px]:sr-only">Team</span>
              </button>
            )}
          </>
        )}>
        <CampoRicerca valore={search} onCambia={setSearch}
          etichetta="Cerca un atleta" placeholder="Cerca nome o cognome" />
        <FiltriStato conteggi={conteggi} vista={vista} onCambia={cambiaVista} />
      </TestataAtleti>

      {/* ⚠️ Sul contenitore della lista, non sulla testata: è `sticky`, quindi
          cornice, e resta ferma come all'andata (src/index.css, IL RITORNO). */}
      <div className={ripresa ? 'ritorno-entra' : undefined}>
      {loading ? <ScheletroAtleti /> : (
        <>
          {fermi.length > 0 && (vista === 'attivi' || vista === 'fermi') && (
            <FasciaRichiamo
              attiva={vista === 'fermi'}
              onApri={() => cambiaVista(vista === 'fermi' ? 'attivi' : 'fermi')}
              testo={`${fermi.length} ${fermi.length === 1 ? 'atleta fermo' : 'atleti fermi'} da ${GIORNI_FERMO} giorni o più`}
              voce={v()}
            />
          )}

          {sezioneInArrivo}

          {athletes.length === 0 && eliminati.length === 0 && !marcoVisibile ? (
            <VuotoAtleti titolo="Nessun atleta ancora"
              dettaglio="Mandagli un invito: quando entra lo trovi qui, con l'andamento della sua settimana."
              azione="Invita il primo atleta" onAzione={() => setInvitoAperto(true)} />
          ) : lista.length === 0 && sostaVisibili.length === 0 && !marcoVisibile ? (
            <VuotoAtleti
              titolo={conRicerca ? 'Nessun atleta con questo nome' : `Nessun atleta in «${titoloSezione}»`}
              dettaglio={conRicerca ? 'Prova con il cognome, o azzera la ricerca.' : null}
              azione={conRicerca ? 'Azzera la ricerca' : null}
              onAzione={() => setSearch('')} />
          ) : (
            <>
              {(lista.length > 0 || marcoVisibile) && (
                <>
                  <IntestazioneSezione etichetta={titoloSezione} conteggio={dettaglioSezione}
                    voce={v()} />
                  <div className="flex flex-col gap-2">
                    {marcoVisibile && (
                      <RigaAtleta nome={nomeAtleta(marcoVisibile.atleta)} meta="" foto={null}
                        sigla={iniziali(marcoVisibile.atleta)} aderenza={marcoVisibile.aderenza}
                        fermo={false} esempio onApri={() => apriAtleta(marcoVisibile.atleta.id)}
                        voce={v()} />
                    )}
                    {lista.map(x => vista === 'eliminati' ? (
                      <RigaEliminato key={x.id} nome={nomeAtleta(x)} foto={x.photo_url} sigla={iniziali(x)}
                        giorni={giorniRimastiCestino(x.deleted_at, caricatoIl)}
                        onRipristina={() => ripristina(x)} voce={v()} />
                    ) : vista === 'pausa' ? (
                      <RigaPausa key={x.id} nome={nomeAtleta(x)} dettaglio={etichettaPausa(x)}
                        foto={x.photo_url} sigla={iniziali(x)} onApri={() => apriAtleta(x.id)}
                        voce={v()} />
                    ) : (
                      <RigaAtleta key={x.id} nome={nomeAtleta(x)} meta={metaAtleta(x, oggi)}
                        foto={x.photo_url} sigla={iniziali(x)}
                        aderenza={aderenze.get(x.id) || NESSUNA_ADERENZA}
                        fermo={idFermi.has(x.id)} onApri={() => apriAtleta(x.id)}
                        tu={x.id === user?.id} voce={v()} />
                    ))}
                  </div>
                </>
              )}

              {sostaVisibili.length > 0 && (
                <>
                  <IntestazioneSezione etichetta="In pausa" conteggio={`${sostaVisibili.length}`}
                    voce={v()} />
                  <div className="flex flex-col gap-2">
                    {sostaVisibili.map(x => (
                      <RigaPausa key={x.id} nome={nomeAtleta(x)} dettaglio={etichettaPausa(x)}
                        foto={x.photo_url} sigla={iniziali(x)} onApri={() => apriAtleta(x.id)}
                        voce={v()} />
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {vista === 'eliminati' && lista.length > 0 && (
            <p className="mt-4 px-0.5 text-xs leading-relaxed text-muted">
              Dopo {GIORNI_CESTINO} giorni vengono cancellati definitivamente, insieme ai loro
              allenamenti e record personali. L'operazione non è reversibile.
            </p>
          )}
        </>
      )}
      </div>

      {foglioGruppi}
      {foglioInvito}
      {foglioArrivo}
    </div>
  )
}
