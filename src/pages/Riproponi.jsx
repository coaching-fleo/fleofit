// Riproponi.jsx — riproporre uno scheletro (16/12/2026, spec 2026-12-16-scheletri §2.3 e §3).
//
// Quattro passi: «Per chi» (un gruppo, un team OPPURE una persona) → «Da quando» (la
// settimana di partenza, mai prima di quella in corso, e quante settimane, 1-12,
// proposta 4) → «Il mese» (tutte le sedute con le date vere, correggibile) →
// «Assegna». 🔴 NIENTE arriva agli atleti prima di «Assegna»: il mese è una
// BOZZA sul dispositivo (`DEPOSITO_RIPROPOSTA`, `pushfit_bozza_scheletro_<id>`).
//
// · Riaprendo con una bozza: «Continua la bozza» o «Ricomincia»; scaduta (la
//   prima settimana è passata) solo «Ricomincia».
// · Il builder ritocca una casella (`/create?riproposta=<id>&voce=<i>`) e torna
//   qui con `navigate(-1)`: la pagina si rimonta e RILEGGE la bozza dal
//   dispositivo. La voce della cronologia porta `state.mese`, così al ritorno il
//   mese si mostra senza chiedere di nuovo «Continua la bozza».
// · «Aggiungi seduta» mette la voce IN CODA (`aggiungiVoce`); «Togli» rifà le
//   voci e cambia `creata` (`togliVoce`): un builder aperto altrove se ne accorge.
// · La X esce e TIENE la bozza; «Annulla» la cancella, dopo una conferma.
// · Scheletro cancellato: con una bozza la si assegna lo stesso (è una copia),
//   senza: «Questo scheletro non c'è più» e si torna alla lista.
// · «Assegna» legge il gruppo ADESSO (`assegnaRiproposta`); dopo un errore la
//   bozza si rilegge dal dispositivo prima di riprovare (mai la copia di React).
//   Un giro per scheletro alla volta (`assegnazioneInCorso`): chi esce mentre
//   lavora e torna trova «Assegno…» e il mese fermo, e poi l'esito di quel giro.
// Solo staff: un atleta torna alla Home. Interruttore `scheletri` (App.jsx).
// · Marco, l'atleta di esempio (19/12/2026, tutorial): è la prima persona di «Per chi»
//   (`conEsempio`; senza la prop c'è finché il coach non l'ha nascosto). I suoi giorni
//   occupati si leggono dal dispositivo, e «Assegna» mette le sedute SOLO lì
//   (`aggiungiAssegnatiEsempio`), poi apre la sua scheda. 🔴 Mai il suo id verso Supabase.
//   Con il tutorial aperto (`tutorialInCorso`) Marco c'è anche se nascosto: la tappa D
//   del capitolo 2 glielo assegna. Segnali del tutorial: `riproponi-passo` (la schermata),
//   `seduta-spostata` e `assegnato`.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import { useAuth } from '../App'
import { supabase } from '../supabaseClient'
import MeseRiproposta from '../components/scheletri/MeseRiproposta'
import {
  PassoPerChi, PassoDaQuando, AvvisoBozzaRiproposta, AvvisiOccupati, MenuSedutaMese, EsitoRiproposta, FoglioSpostaSeduta, FoglioGiornoOccupato,
} from '../components/scheletri/RiproponiUI'
import { FoglioCategoriaSeduta } from '../components/scheletri/ScheletriUI'
import {
  DEPOSITO_RIPROPOSTA, SETTIMANE_PROPOSTE, SETTIMANE_MAX, nuovaBozza, bozzaScaduta, lunediValido,
  avvisiOccupatiDettagli, contoAssegna, aggiungiVoce, togliVoce, spostaVoce, voceFatta, chiaveVoce, intervalloSettimana, titoloVoce, eInsieme,
} from '../lib/riproposta'
import { assegnaRiproposta, assegnazioneInCorso, nomeAtleta } from '../lib/assegnaRiproposta'
import { sedutaDaCompletare, ROTTA_SETTIMANE, MAX_SEDUTE_GIORNO } from '../lib/scheletri'
import { leggiScheletro } from '../lib/scheletriDb'
import { elencoGruppi } from '../lib/gruppiAtletiDb'
import { teamDaScegliere } from '../lib/gruppiTeam'
import { useFunzione } from '../useFunzione'
import { escludiDallaRubrica } from '../lib/constants'
import { ID_ESEMPIO } from '../lib/atletaEsempio/riconosci'
import { etichettaGiorno as nomeGiorno } from '../lib/dateAssegnazione'
import { mostraErrore } from '../lib/alert'
import { mostraAvviso } from '../lib/avviso'
import { vibraScelta, vibraSuccesso } from '../lib/aptica'
import { BOTTONE_BRAND, BOTTONE_QUIETO, VETRO } from '../lib/stiliCard'
import { eDesktop, useSchermoLargo } from '../useDesktop'
import { useIndietro } from '../useIndietro'
import { segnalaTutorial, tutorialInCorso } from '../lib/tutorialEventi'

const FMT = 'yyyy-MM-dd'
const SCHELETRO_SPARITO = 'Questa settimana non c\'è più.'
const BOZZA_ORFANA = 'La settimana non c\'è più: puoi ancora assegnare questa bozza.'
const SEDUTE_VUOTE = 'Completa o togli le sedute vuote.'

const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// `conEsempio`: Marco in «Per chi». Senza la prop c'è finché il coach non l'ha
// nascosto, o se il tutorial è aperto (lo mostra anche nascosto).
export default function Riproponi({ conEsempio } = {}) {
  const { id } = useParams()
  const { role } = useAuth() || {}
  if (role === 'athlete') return <Navigate to="/" replace />
  return <RiproponiScheletro key={id} id={id} conEsempio={conEsempio} />
}

const perMarco = (chi) => !!chi && !eInsieme(chi) && chi.id === ID_ESEMPIO

// La rubrica prima di leggerla, e quando non si legge.
const RUBRICA_VUOTA = { caricata: false, errore: false, gruppiErrore: false, teamErrore: false, gruppi: [], team: [], persone: [], attivi: new Map() }
const RUBRICA_ERRORE = { ...RUBRICA_VUOTA, caricata: true, errore: true, gruppiErrore: true, teamErrore: true }

function RiproponiScheletro({ id, conEsempio }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { role, user } = useAuth() || {}
  const desktop = eDesktop(useSchermoLargo(), role)
  const indietro = useIndietro(ROTTA_SETTIMANE)
  const [oggi] = useState(() => new Date())

  // La bozza si legge SEMPRE dal dispositivo: dopo il builder la pagina si rimonta.
  const leggiBozza = () => {
    const b = DEPOSITO_RIPROPOSTA.leggi(id)
    return b?.scheletroId === id && Array.isArray(b.voci) ? b : null
  }
  const [bozza, setBozza] = useState(leggiBozza)
  // Un «Assegna» partito da questa pagina prima che il coach uscisse e tornasse: ci si
  // attacca a quello (il lucchetto è in `assegnaRiproposta.js`), mai un secondo giro.
  const [giroAperto] = useState(() => assegnazioneInCorso(id))
  const [passo, setPasso] = useState(() => {
    if (!bozza) return 'perChi'
    if (giroAperto) return 'mese'
    return location.state?.mese === true && !bozzaScaduta(bozza, oggi) ? 'mese' : 'avviso'
  })
  // `undefined` = in lettura; poi lo scheletro, o 'sparito' / 'errore'.
  const [scheletro, setScheletro] = useState(undefined)
  const [rubrica, setRubrica] = useState(RUBRICA_VUOTA)
  const [perChi, setPerChi] = useState(() => bozza?.perChi || null)
  const primoLunedi = startOfWeek(oggi, { weekStartsOn: 1 })
  const [scarto, setScarto] = useState(1)
  const [settimane, setSettimane] = useState(SETTIMANE_PROPOSTE)
  const [occupate, setOccupate] = useState([])
  const [giornoNuovo, setGiornoNuovo] = useState(null)
  const [menu, setMenu] = useState(null)
  const [spostaAperto, setSposta] = useState(null)
  // L'ultima seduta spostata (`data|seduta`): il tutorial (capitolo2.js, d-spostata)
  // la mostra nel giorno nuovo, che finisce fuori vista.
  const [spostata, setSpostata] = useState(null)
  const [giornoAperto, setGiornoAperto] = useState(null)
  const [assegnando, setAssegnando] = useState(!!giroAperto)
  const [errori, setErrori] = useState(null)
  const [esito, setEsito] = useState(null)
  // «Assegna» in corso, letto SUBITO (lo stato di React arriva un giro dopo): un
  // doppio tocco non parte due volte, e il mese non si tocca finché lavora.
  const inviando = useRef(!!giroAperto)
  // Il giro finisce anche a pagina chiusa: allora niente vibrazione né stato.
  const montato = useRef(true)
  useEffect(() => { montato.current = true; return () => { montato.current = false } }, [])
  const [giroRubrica, setGiroRubrica] = useState(0)

  const sparito = scheletro === 'sparito'
  const scaduta = bozza ? bozzaScaduta(bozza, oggi) : false
  // Scheletro sparito con una bozza buona: niente domanda, il mese e basta.
  const vista = passo === 'avviso' && sparito && bozza && !scaduta ? 'mese' : passo
  useEffect(() => { segnalaTutorial('riproponi-passo', { passo: vista }) }, [vista])
  // La conferma prende il posto del mese senza cambiare rotta: `ScrollInCima` non parte, e
  // chi assegnava dal fondo la trovava per metà sotto la testata. Prima del disegno: niente salto.
  useLayoutEffect(() => { if (vista === 'esito') window.scrollTo(0, 0) }, [vista])

  useEffect(() => {
    let vivo = true
    leggiScheletro(id)
      .then(s => { if (vivo) setScheletro(s) })
      .catch(e => {
        if (!vivo) return
        console.warn('Scheletro non letto:', e)
        setScheletro(e?.code === 'PGRST116' ? 'sparito' : 'errore')
      })
    return () => { vivo = false }
  }, [id])

  // Senza scheletro: con una bozza buona si va avanti con quella (il mese si mostra
  // senza chiedere: «Ricomincia» non si può), se no si torna alla lista.
  useEffect(() => {
    if (scheletro !== 'sparito' && scheletro !== 'errore') return
    const b = leggiBozza()
    if (b && !bozzaScaduta(b, oggi)) return
    if (b && sparito) DEPOSITO_RIPROPOSTA.cancella(id)
    mostraErrore(sparito ? SCHELETRO_SPARITO : 'Non riesco ad aprire la settimana. Controlla la connessione e riprova.')
    navigate(ROTTA_SETTIMANE, { replace: true })
  }, [scheletro]) // eslint-disable-line react-hooks/exhaustive-deps

  // Atleti, gruppi e team del coach, una volta: per scegliere, e per il conto di «Assegna».
  const conTeam = useFunzione('team')
  useEffect(() => {
    // `null` = non si sa ancora se i team sono accesi: si aspetta, per non leggere due volte.
    if (conTeam === null) return undefined
    let vivo = true
    Promise.all([
      // Gruppi non letti (rete): si sceglie fra le persone, e un gruppo già scelto non si conta.
      elencoGruppi().catch(e => { console.warn('Gruppi non caricati:', e); return { disponibile: false, gruppi: [], errore: true } }),
      conTeam ? teamDaScegliere(user?.id).then(team => ({ team })).catch(e => { console.warn('Team non caricati:', e); return { team: [], errore: true } }) : { team: [] },
      Promise.resolve(supabase.from('athletes').select('id, name, surname, notes').is('deleted_at', null).order('name')),
      // Marco sta sul dispositivo: se il modulo non arriva, semplicemente non c'è.
      import('../lib/atletaEsempio').then(m => (conEsempio ?? (tutorialInCorso() || !m.memoriaEsempio(user?.id).nascosto))).catch(() => false),
    ])
      .then(([g, t, { data, error }, conMarco]) => {
        if (!vivo) return
        const marco = conMarco ? [{ id: ID_ESEMPIO, nome: 'Marco', esempio: true }] : []
        if (error) {
          console.warn('Atleti non caricati:', error)
          setRubrica({ ...RUBRICA_ERRORE, persone: marco })
          return
        }
        const righe = (data || []).filter(a => a?.id)
        const attivi = new Map(righe.map(a => [a.id, nomeAtleta(a)]))
        const conPresenti = (x) => ({ ...x, presenti: (Array.isArray(x.atleti) ? x.atleti : []).filter(a => attivi.has(a)).length })
        const gruppi = (g.gruppi || []).map(conPresenti)
        const team = t.team.map(conPresenti)
        const persone = [...marco, ...escludiDallaRubrica(righe).map(a => ({ id: a.id, nome: nomeAtleta(a) }))]
        setRubrica({ caricata: true, errore: false, gruppiErrore: !!g.errore, teamErrore: !!t.errore, gruppi, team, persone, attivi })
      })
      .catch(e => {
        console.warn('Atleti non caricati:', e)
        if (vivo) setRubrica(RUBRICA_ERRORE)
      })
    return () => { vivo = false }
  }, [giroRubrica, conEsempio, user?.id, conTeam])
  const ricaricaRubrica = () => {
    setRubrica(r => ({ ...r, caricata: false }))
    setGiroRubrica(g => g + 1)
  }

  // Chi riceve, oggi (il conto). `null` = non si sa ancora: «Assegna» resta spento.
  // Una persona è lei anche se la rubrica non si è letta (`atletiDi` fa lo stesso).
  const chi = bozza?.perChi || perChi
  const persone = useMemo(() => {
    // Marco non sta nella rubrica del database: è lui e basta, sempre.
    if (perMarco(chi)) return [{ id: ID_ESEMPIO, nome: 'Marco' }]
    if (!chi || !rubrica.caricata) return null
    if (eInsieme(chi)) {
      const eTeam = chi.tipo === 'team'
      if (rubrica.errore || (eTeam ? rubrica.teamErrore : rubrica.gruppiErrore)) return null
      const g = (eTeam ? rubrica.team : rubrica.gruppi).find(x => x.id === chi.id)
      return (g?.atleti || []).filter(a => rubrica.attivi.has(a)).map(a => ({ id: a, nome: rubrica.attivi.get(a) }))
    }
    if (rubrica.errore) return [{ id: chi.id, nome: chi.nome }]
    return rubrica.attivi.has(chi.id) ? [{ id: chi.id, nome: rubrica.attivi.get(chi.id) }] : []
  }, [chi, rubrica])

  // I workout che le persone hanno già nei giorni del mese: una lettura, quando il mese c'è.
  const chiaveOccupate = vista === 'mese' && bozza && persone?.length
    ? `${persone.map(p => p.id).join(',')}|${bozza.lunedi}|${bozza.settimane}` : null
  useEffect(() => {
    if (!chiaveOccupate) return undefined
    const [ids, lunedi, quante] = chiaveOccupate.split('|')
    const da = lunedi
    const a = format(addDays(parseISO(lunedi), 7 * Number(quante) - 1), FMT)
    let vivo = true
    // Marco: i suoi giorni occupati sono sul dispositivo, nessuna lettura nel database.
    if (ids === ID_ESEMPIO) {
      import('../lib/atletaEsempio').then(m => {
        if (!vivo) return
        setOccupate(m.assegnazioniEsempio(oggi, user?.id)
          .filter(r => r.completed_date >= da && r.completed_date <= a)
          .map(r => ({
            athlete_id: ID_ESEMPIO, completed_date: r.completed_date, workout_id: r.workouts?.id,
            workouts: { title: r.workouts?.title, sections: r.workouts?.sections },
          })))
      }).catch(e => console.warn('Sedute di Marco non lette:', e))
      return () => { vivo = false }
    }
    Promise.resolve(supabase.from('athlete_workouts').select('athlete_id, completed_date, workout_id, workouts(title, sections)')
      .in('athlete_id', ids.split(',')).gte('completed_date', da).lte('completed_date', a))
      .then(({ data, error }) => { if (vivo && !error) setOccupate(data || []) })
      .catch(e => console.warn('Workout già assegnati non letti:', e))
    return () => { vivo = false }
  }, [chiaveOccupate]) // eslint-disable-line react-hooks/exhaustive-deps

  // Le righe create da questa stessa bozza (un «Assegna» andato a metà) non sono un avviso.
  const giaNostre = useMemo(
    () => new Set((bozza?.fatte || []).map(k => k.split('|').slice(0, 2).join('|'))),
    [bozza])
  const occupateVere = useMemo(
    () => occupate.filter(r => !giaNostre.has(`${r.athlete_id}|${r.completed_date}`)),
    [occupate, giaNostre])
  const avvisi = useMemo(() => {
    if (!bozza) return []
    const nomi = new Map((persone || []).map(p => [p.id, p.nome]))
    const giorni = Array.from({ length: 7 * bozza.settimane }, (_, i) => format(addDays(parseISO(bozza.lunedi), i), FMT))
    return avvisiOccupatiDettagli(bozza.voci, occupateVere, nomi, { giorni })
  }, [bozza, occupateVere, persone])
  const giorniOccupati = useMemo(() => {
    const ids = new Set((persone || []).map(p => p.id))
    return new Set(occupateVere.filter(r => ids.has(r.athlete_id)).map(r => r.completed_date))
  }, [occupateVere, persone])

  // --- azioni ---------------------------------------------------------------

  const aggiorna = (b) => { DEPOSITO_RIPROPOSTA.salva(id, b); setBozza(b) }

  const lunediScelto = format(addDays(primoLunedi, 7 * scarto), FMT)
  const preparaMese = () => {
    if (!scheletro || typeof scheletro !== 'object' || !perChi || !lunediValido(lunediScelto, oggi)) return
    const nuova = nuovaBozza({ scheletro, perChi, lunedi: lunediScelto, settimane })
    aggiorna(nuova)
    setErrori(null)
    setPasso('mese')
  }

  const ricomincia = () => {
    DEPOSITO_RIPROPOSTA.cancella(id)
    setBozza(null)
    setErrori(null)
    setOccupate([])
    setPasso('perChi')
  }

  // Al ritorno da un'altra pagina si riapre il mese (vedi `apriVoce`).
  const ricordaMese = () => {
    if (location.key !== 'default') {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...(location.state || {}), mese: true } })
    }
  }
  // «Ha già un workout» (18/12/2026): dal foglio del giorno si apre quel workout.
  const dopoGiorno = (riga) => {
    setGiornoAperto(null)
    if (!riga?.workout_id || inviando.current) return
    ricordaMese()
    navigate(`/workout/${riga.workout_id}?athlete_id=${riga.athlete_id}`)
  }

  const apriVoce = (indice) => {
    if (inviando.current) return
    // Al ritorno dal builder la pagina riapre il mese: lo dice questa voce della
    // cronologia. ⚠️ Non sulla prima voce (`key === 'default'`): il replace le darebbe
    // una chiave e `useIndietro` uscirebbe dall'app invece di tornare agli scheletri.
    if (location.key !== 'default') {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...(location.state || {}), mese: true } })
    }
    navigate(`/create?riproposta=${encodeURIComponent(id)}&voce=${indice}`)
  }

  const aggiungi = (seduta) => {
    const data = giornoNuovo
    setGiornoNuovo(null)
    if (!data || !bozza) return
    const nuova = aggiungiVoce(bozza, data, seduta.sections.category, seduta)
    if (nuova === bozza) return
    aggiorna(nuova)
    apriVoce(nuova.voci.length - 1)
  }

  const dopoMenu = (scelta) => {
    const m = menu
    setMenu(null)
    if (!m || !scelta) return
    if (scelta === 'ritocca') apriVoce(m.indice)
    if (scelta === 'sposta') setSposta(m.voce)
    if (scelta === 'togli') {
      // Niente conferma (review UX del 21/12/2026): si toglie subito, «Annulla» la rimette.
      const attuale = leggiBozza() || bozza
      const nuova = togliVoce(attuale, chiaveVoce(m.voce))
      if (nuova === attuale) return
      aggiorna(nuova)
      mostraAvviso({ testo: 'Seduta tolta', onAnnulla: () => { if (!inviando.current) aggiorna(attuale) } })
    }
  }

  // Spostare una seduta (18/12/2026): trascinata sul desktop, dal menu sul telefono.
  // Si parte sempre dalla bozza del dispositivo, come «Togli».
  const sposta = (chiave, data) => {
    if (inviando.current) return
    const attuale = leggiBozza() || bozza
    const nuova = spostaVoce(attuale, chiave, data)
    if (nuova === attuale) return
    vibraSuccesso()
    aggiorna(nuova)
    const arrivata = nuova.voci.find((v) => !attuale.voci.includes(v))
    if (arrivata) setSpostata(`${arrivata.data}|${arrivata.seduta}`)
    // Il giorno nuovo è spesso fuori vista (principio 36): lo si dice, con «Annulla».
    mostraAvviso({
      testo: `Spostata a ${nomeGiorno(data)}`,
      onAnnulla: () => { if (!inviando.current) { aggiorna(attuale); setSpostata(null) } },
    })
    segnalaTutorial('seduta-spostata')
  }
  const dopoSposta = (data) => {
    const v = spostaAperto
    setSposta(null)
    if (v && data) sposta(chiaveVoce(v), data)
  }

  // «Scarta la bozza» (review UX del 21/12/2026): niente «Annullare la riproposta?».
  // Si scarta subito e si esce; «Annulla» nell'avviso rimette la bozza e riapre il mese.
  const scarta = () => {
    if (inviando.current) return
    const tenuta = leggiBozza() || bozza
    DEPOSITO_RIPROPOSTA.cancella(id)
    indietro()
    mostraAvviso({
      testo: 'Bozza scartata, agli atleti non arriva niente',
      onAnnulla: () => {
        if (tenuta) DEPOSITO_RIPROPOSTA.salva(id, tenuta)
        navigate(`/scheletri/${encodeURIComponent(id)}/riproponi`, { state: { mese: true } })
      },
    })
  }

  // L'esito di un giro, partito qui o prima di uscire e tornare (`attuale` = la bozza
  // da cui è partito, se la si conosce).
  const concludi = (r, attuale) => {
    if (!montato.current) return
    inviando.current = false
    setAssegnando(false)
    if (r.errori.length === 0) {
      vibraSuccesso()
      const totale = r.totale ?? ((attuale?.fatte || []).length + r.creati)
      const a = r.persone.length === 1 ? r.persone[0].nome : `${r.persone.length} persone`
      setEsito(`Assegnati ${totale} workout a ${a}.`)
      setBozza(null)
      setPasso('esito')
      segnalaTutorial('assegnato', { esempio: false })
      return
    }
    setBozza(b => leggiBozza() || attuale || b)
    setErrori({ creati: r.creati, errori: r.errori })
  }
  const fallito = (e) => ({ creati: 0, errori: [e?.message || 'errore'], persone: [] })

  useEffect(() => {
    if (!giroAperto) return
    giroAperto.then(r => concludi(r, null), e => concludi(fallito(e), null))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const assegna = async () => {
    if (inviando.current || !bozza) return
    if (bozza.voci.some(sedutaDaCompletare)) { mostraErrore(SEDUTE_VUOTE); return }
    inviando.current = true
    // Mai la copia di React: dopo un tentativo andato a metà il segno di cosa è già
    // stato creato sta nel dispositivo.
    const attuale = leggiBozza() || bozza
    setAssegnando(true)
    setErrori(null)
    // Marco: le sedute vanno solo sul dispositivo, poi la sua scheda col calendario.
    // ⚠️ AthleteDetail non ha un parametro per aprire il calendario: sul telefono
    // sta già in cima, sotto «Questa settimana».
    if (perMarco(attuale.perChi)) {
      try {
        const m = await import('../lib/atletaEsempio')
        m.aggiungiAssegnatiEsempio(user?.id, attuale.voci.map(v => ({ titolo: titoloVoce(v), sections: v.sections, data: v.data })))
      } catch (e) {
        concludi(fallito(e), attuale)
        return
      }
      DEPOSITO_RIPROPOSTA.cancella(id)
      if (!montato.current) return
      inviando.current = false
      vibraSuccesso()
      segnalaTutorial('assegnato', { esempio: true })
      navigate(`/athletes/${ID_ESEMPIO}`, { replace: true })
      return
    }
    let r
    try {
      r = await assegnaRiproposta(supabase, attuale)
    } catch (e) {
      r = fallito(e)
    }
    concludi(r, attuale)
  }

  // --- disegno --------------------------------------------------------------

  const nomeScheletro = (typeof scheletro === 'object' && scheletro?.nome) || bozza?.nomeScheletro || ''
  const pronto = passo === 'esito' || bozza || (scheletro && typeof scheletro === 'object')
  if (!pronto) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)]">
        <TestoInAttesa className="max-w-2xl mx-auto mt-16 text-center text-[13.5px] font-semibold text-gray-400">Carico la settimana…</TestoInAttesa>
      </div>
    )
  }

  const voci = bozza?.voci || []
  const gruppoVuoto = eInsieme(chi) && persone?.length === 0
  const personaSparita = chi?.tipo === 'persona' && persone?.length === 0
  const nonSiSa = persone === null
  const spento = assegnando || voci.length === 0 || nonSiSa || gruppoVuoto || personaSparita
  const conto = persone?.length ? contoAssegna(voci, persone) : null
  const fermo = () => inviando.current

  let corpo = null
  if (vista === 'esito') {
    corpo = <EsitoRiproposta testo={esito} onFine={() => navigate(ROTTA_SETTIMANE, { replace: true })} />
  } else if (vista === 'avviso' && bozza) {
    corpo = (
      <AvvisoBozzaRiproposta bozza={bozza} scaduta={scaduta} puoiRicominciare={!!scheletro && typeof scheletro === 'object'}
        onContinua={() => setPasso('mese')} onRicomincia={ricomincia} perMarco={perMarco(bozza?.perChi)} />
    )
  } else if (vista === 'perChi') {
    corpo = (
      <PassoPerChi gruppi={rubrica.gruppi} team={rubrica.team} persone={rubrica.persone} caricata={rubrica.caricata} errore={rubrica.errore}
        scelto={perChi} onScegli={setPerChi} onAvanti={() => perChi && setPasso('daQuando')} />
    )
  } else if (vista === 'daQuando' && perChi) {
    corpo = (
      <PassoDaQuando perChi={perChi} lunedi={lunediScelto} scarto={scarto} settimane={settimane}
        onScarto={v => setScarto(Math.min(Math.max(v, 0), SETTIMANE_MAX - 1))}
        onSettimane={v => setSettimane(Math.min(Math.max(v, 1), SETTIMANE_MAX))}
        onIndietro={() => setPasso('perChi')} onPrepara={preparaMese}
        pronto={!!scheletro && typeof scheletro === 'object'} />
    )
  } else if (vista === 'mese' && bozza) {
    // Sul PC la griglia arriva a 1400px: «Assegna» e «Annulla» larghi quanto lei erano
    // una fascia, non un bottone (prova del capitolo 2 sul PC, 21/12/2026).
    const larghezzaPiede = desktop ? 'w-full max-w-sm self-center' : 'w-full'
    corpo = (
      <div className="flex flex-col gap-3">
        <p className="text-[13.5px] font-semibold text-gray-300">
          Per <span className="text-white font-extrabold">{bozza.perChi?.nome}</span>
          {` · ${bozza.settimane === 1 ? '1 settimana' : `${bozza.settimane} settimane`} dal ${intervalloSettimana(bozza.lunedi)}`}
        </p>
        {sparito && (
          <p role="status" className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
            <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" /><span>{BOZZA_ORFANA}</span>
          </p>
        )}
        <AvvisiOccupati avvisi={avvisi} onApri={setGiornoAperto} />

        {/* Mentre «Assegna» lavora il mese è fermo: la bozza la sta scrivendo lui, e una
            modifica qui verrebbe sovrascritta in silenzio dal suo salvataggio dopo. */}
        <div data-testid="mese-riproposta" aria-disabled={assegnando} inert={assegnando}
          className={assegnando ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
          <MeseRiproposta voci={voci} lunedi={bozza.lunedi} settimane={bozza.settimane} desktop={desktop}
            occupate={giorniOccupati} onApri={apriVoce} spostata={spostata}
            onOccupato={(data) => {
              const nomi = new Map((persone || []).map(p => [p.id, p.nome]))
              const a = avvisiOccupatiDettagli([{ data }], occupateVere, nomi)[0]
              if (a) { vibraScelta(); setGiornoAperto(a) }
            }}
            onSposta={sposta} puoSpostare={(v) => !voceFatta(bozza, v)}
            onMenu={(indice) => { if (!fermo()) setMenu({ indice, voce: voci[indice] }) }}
            onAggiungi={(data) => { if (!fermo()) setGiornoNuovo(data) }} />
        </div>

        {errori && (
          <section role="alert" className="rounded-2xl bg-red-500/[.06] border border-red-500/25 px-3.5 py-3">
            <p className="text-[13.5px] font-bold text-red-300">
              {errori.creati > 0 ? `${errori.creati} assegnati, ma non tutto è andato:` : 'Non è stato assegnato niente:'}
            </p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {errori.errori.map((e, i) => <li key={i} className="text-[12.5px] text-gray-200 leading-snug">{e}</li>)}
            </ul>
            <p className="mt-1.5 text-[12.5px] text-gray-400">Il resto è in bozza: riprovando non si rifà quello già assegnato.</p>
          </section>
        )}

        {/* «Assegna» resta in vista sopra la tab bar (review UX del 21/12/2026): con
            12 settimane il bottone era in fondo a una pagina lunghissima. */}
        <div data-testid="barra-assegna"
          className="sticky bottom-[var(--altezza-navbar)] z-10 -mx-4 px-4 pt-6 pb-2 flex flex-col gap-2 bg-gradient-to-t from-[#0B0B0B] from-70% to-transparent">
          {nonSiSa && !rubrica.caricata && <p className="text-center text-[13px] font-semibold text-gray-400">Carico chi riceve…</p>}
          {nonSiSa && rubrica.caricata && (
            <button type="button" onClick={ricaricaRubrica}
              className="self-center min-h-10 px-3 text-[13px] font-bold text-orange-300 hover:text-white">
              {chi?.tipo === 'team' ? 'Team non caricato: riprova' : 'Gruppo non caricato: riprova'}
            </button>
          )}
          {gruppoVuoto && <p className="text-center text-[13px] font-semibold text-gray-400">{chi?.tipo === 'team' ? 'Nel team non c\'è nessuno.' : 'Nel gruppo non c\'è nessuno.'}</p>}
          {personaSparita && <p className="text-center text-[13px] font-semibold text-gray-400">Questa persona non c'è più.</p>}
          {voci.length === 0 && <p className="text-center text-[13px] font-semibold text-gray-400">Niente da assegnare.</p>}
          {assegnando && <Avanzamento id={id} totale={persone?.length ? persone.length * voci.length : null} className={larghezzaPiede} />}
          <button type="button" onClick={assegna} disabled={spento} data-guida="assegna-mese"
            className={`${BOTTONE_BRAND} ${larghezzaPiede} disabled:opacity-40 flex flex-col items-center justify-center py-2`}>
            <span>{assegnando ? 'Assegno…' : errori ? 'Riprova' : 'Assegna'}</span>
            {!errori && !assegnando && conto && <span className="text-[12.5px] font-bold opacity-75">{conto}</span>}
          </button>
        </div>
        <button type="button" onClick={scarta} disabled={assegnando}
          className={`${BOTTONE_QUIETO} ${larghezzaPiede} disabled:opacity-40`}>
          Scarta la bozza
        </button>
      </div>
    )
  }

  const giornoTitolo = giornoNuovo ? maiuscola(nomeGiorno(giornoNuovo)) : ''
  // La freccia (18/12/2026, al posto della X: il committente non trovava come
  // tornare indietro): da «Da quando» torna a «Per chi», altrove esce e tiene la bozza.
  const tornaIndietro = () => (vista === 'daQuando' ? setPasso('perChi') : indietro())

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className={`sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur ${desktop && vista === 'mese' ? 'max-w-[1400px]' : desktop ? 'max-w-5xl' : 'max-w-2xl'} md:mx-auto`}>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Indietro" onClick={tornaIndietro} disabled={assegnando}
            className={`tocco-ampio w-10 h-10 rounded-full flex items-center justify-center text-gray-200 hover:text-white transition shrink-0 disabled:opacity-40 ${VETRO}`}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-[26px] font-black tracking-tight truncate">Assegna</h1>
            {nomeScheletro && <p className="text-[13px] font-semibold text-muted truncate">{nomeScheletro}</p>}
          </div>
        </div>
      </div>

      <div key={vista} className={`cascata ${desktop && vista === 'mese' ? 'max-w-[1400px]' : 'max-w-2xl'} mx-auto mt-2`}>
        {corpo}
      </div>

      {giornoNuovo && (
        <FoglioCategoriaSeduta giorno={giornoTitolo}
          onSeduta={aggiungi} onChiudi={() => setGiornoNuovo(null)} />
      )}
      {menu && (
        <MenuSedutaMese titolo={titoloVoce(menu.voce)} giorno={maiuscola(nomeGiorno(menu.voce.data))} onChiudi={dopoMenu}
          conSposta={!voceFatta(bozza, menu.voce)} />
      )}
      {giornoAperto && <FoglioGiornoOccupato avviso={giornoAperto} onChiudi={dopoGiorno} />}
      {spostaAperto && bozza && (
        <FoglioSpostaSeduta titolo={titoloVoce(spostaAperto)} lunedi={bozza.lunedi} settimane={bozza.settimane}
          attuale={spostaAperto.data} onChiudi={dopoSposta}
          pieni={new Set(Object.entries(voci.reduce((m, v) => ({ ...m, [v.data]: (m[v.data] || 0) + 1 }), {}))
            .filter(([, n]) => n >= MAX_SEDUTE_GIORNO).map(([d]) => d))} />
      )}
    </div>
  )
}

// Un testo d'attesa che compare solo dopo 300 ms: una lettura veloce non lo fa lampeggiare.
function TestoInAttesa({ className, children }) {
  const [visibile, setVisibile] = useState(false)
  useEffect(() => { const t = setTimeout(() => setVisibile(true), 300); return () => clearTimeout(t) }, [])
  return <p role="status" className={`${className} ${visibile ? '' : 'invisible'}`}>{children}</p>
}

/**
 * Quanto manca, mentre «Assegna» lavora (review UX del 21/12/2026, principio 32): 280
 * workout sono una quarantina di secondi. Si legge `fatte` dalla bozza sul dispositivo,
 * che il giro salva dopo ogni workout: funziona anche tornando sulla pagina a giro
 * partito. Compare dopo un secondo, così un'assegnazione veloce non la fa lampeggiare.
 */
function Avanzamento({ id, totale, className }) {
  const [fatti, setFatti] = useState(null)
  const [visibile, setVisibile] = useState(false)
  useEffect(() => {
    const leggi = () => setFatti((DEPOSITO_RIPROPOSTA.leggi(id)?.fatte || []).length)
    leggi()
    const giro = setInterval(leggi, 400)
    const t = setTimeout(() => setVisibile(true), 1000)
    return () => { clearInterval(giro); clearTimeout(t) }
  }, [id])
  if (!visibile || !totale || fatti == null) return null
  const n = Math.min(fatti, totale)
  return (
    <div className={`${className} flex flex-col gap-1.5`}>
      <div role="progressbar" aria-label="Workout assegnati" aria-valuemin={0} aria-valuemax={totale} aria-valuenow={n}
        className="h-1.5 rounded-full bg-white/[.08] overflow-hidden">
        <div className="h-full rounded-full bg-brand transition-[width] duration-300 ease-out" style={{ width: `${(100 * n) / totale}%` }} />
      </div>
      <p className="text-center text-[12.5px] font-semibold text-gray-300 tabular-nums">{`${n} di ${totale} workout`}</p>
    </div>
  )
}
