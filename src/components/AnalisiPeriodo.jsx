// Il Report su un periodo lungo: quello che era la pagina Analisi.
// (Storia: la pagina nacque dal piano 2026-10-13-desktop-analisi-e-confronto,
// solo desktop; dal 17/12/2026 sta dentro il Report, anche sul telefono.)
//
// Nessuna colonna nuova, nessuna scrittura: due letture su tabelle esistenti.
// Il calcolo sta in `src/lib/analisi.js`, il disegno in `AnalisiUI.jsx` e nei
// grafici di `src/components/grafici/`; qui restano la rete e i filtri.

import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { traccia } from '../lib/avvioStatistiche'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { addDays, format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { supabase } from '../supabaseClient'
import { useAuth } from '../App'
import { useSchermoLargo, eDesktop } from '../useDesktop'
import { escludiDallaRubrica } from '../lib/constants'
import { BRAND, coloreCategoria } from '../lib/colori'
import {
  CATEGORIE_ANALISI,
  settimaneDelPeriodo, periodoPrecedente, filtraRighe, numeriPeriodo, confrontoPeriodi,
  aderenzaPerSettimana, mappaAderenza, caricoPerCategoria, gradimentoPerSettimana, tabellaAnalisi,
} from '../lib/analisi'
import { useRegoleReport } from '../useRegoleReport'
import {
  FiltriAnalisi, NumeriAnalisi, Riquadro, TabellaAnalisi, ListaAnalisi, ScheletroAnalisi,
} from '../components/AnalisiUI'
import { VuotoReport } from '../components/ReportUI'
import { CORSIA } from '../lib/categorie'
import Linea from '../components/grafici/Linea'
import BarreImpilate from '../components/grafici/BarreImpilate'
import Mappa from '../components/grafici/Mappa'
import Striscia from '../components/grafici/Striscia'
import StoricoEsercizio from '../components/StoricoEsercizio'
import { leggiEstratti } from '../lib/noteEstratte'
import { eEsempio } from '../lib/atletaEsempio/riconosci'
import { csvDa, nomeFileAnalisi } from '../lib/esportaCsv'
import { leggiComeStaiFra, comeStaiPerSettimana, mediaComeStaiPer } from '../lib/comeStai'
import {
  intervalloConfronto, leggiIntervallo, leggiPeriodo, percorsoReport, settimaneIntervallo, PERIODO_ANALISI,
} from '../lib/periodoReport'
import { useFunzione } from '../useFunzione'

// L'analisi della corsa (spec 2026-12-21-analisi-corsa-design): con la
// categoria Corsa e un atleta scelto prende il posto dei riquadri, se
// l'interruttore `analisi_corsa` è acceso. Pigra: grafici e calcoli suoi non
// entrano nel Report della settimana.
const SezioneCorsaAtleta = lazy(() => import('./corsa/analisi/SezioneCorsaAtleta'))
// La squadra che corre: stessa categoria e interruttore, senza un atleta scelto.
const ListaCorsaSquadra = lazy(() => import('./corsa/analisi/ListaCorsaSquadra'))
// È `FUNZIONE_ANALISI_CORSA` di src/lib/analisiCorsa.js, scritto qui a mano:
// importarlo porterebbe tutta la logica della corsa in ogni Report lungo
// (il test SezioneCorsaAtleta controlla che i due nomi coincidano).
export const INTERRUTTORE_ANALISI_CORSA = 'analisi_corsa'

/** Righe per lettura: il massimo che Supabase restituisce di serie. */
export const PAGINA = 1000

// Il primo giorno mostrato: è il lunedì, tranne nella prima settimana di un periodo libero.
const etichetta = (s) => format(parseISO(s.da), 'd MMM', { locale: it })

// L'ACWR confronta una settimana con le quattro prima.
const GIORNI_CRONICO = 28

/**
 * Le settimane da mostrare, quelle del periodo prima e da quando a quando
 * leggere. `libero` (`{ da, a }`) vince sulle `periodo` settimane.
 * ⚠️ `intera` è l'ultima settimana di un periodo libero SENZA il taglio alla
 * data di fine: il carico di due giorni contro quattro settimane intere
 * direbbe «scarico» a chi non ha scaricato niente.
 */
function quadroPeriodo(periodo, libero, oggi) {
  if (!libero) {
    const settimane = settimaneDelPeriodo(periodo, oggi)
    const precedenti = periodoPrecedente(periodo, oggi)
    return { settimane, precedenti, intera: null, dal: precedenti[0].da, al: settimane.at(-1).a }
  }
  const settimane = settimaneIntervallo(libero, oggi)
  const precedenti = settimaneIntervallo(intervalloConfronto(libero, 'prima'), oggi)
  const intera = settimane.at(-1).intera
  const cronico = format(addDays(intera.inizio, -GIORNI_CRONICO), 'yyyy-MM-dd')
  return { settimane, precedenti, intera, dal: [precedenti[0].da, cronico].sort()[0], al: intera.a }
}

/**
 * Tutte le assegnazioni fra due date, a pagine; con `atletaId` solo le sue. Con
 * le date libere si arriva a due anni: per il report di uno, quelle di tutta la
 * squadra sarebbero migliaia di righe buttate.
 * 🔴 Una lettura sola si ferma a mille righe SENZA dirlo: con dodici atleti e
 * ventisei settimane ci si arriva, e l'aderenza mostrata sarebbe più bassa del
 * vero. Si legge finché una pagina torna piena.
 */
async function leggiAssegnazioni(da, a, atletaId) {
  const tutte = []
  for (let pagina = 0; ; pagina++) {
    let query = supabase.from('athlete_workouts')
      .select('id, athlete_id, completed_date, status, notes, voice_note_url, workouts(id, title, date, sections)')
      .gte('completed_date', da).lte('completed_date', a)
    if (atletaId) query = query.eq('athlete_id', atletaId)
    const { data, error } = await query
      .order('completed_date', { ascending: true })
      .order('id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) return { data: null, error }
    tutte.push(...(data || []))
    if (!data || data.length < PAGINA) return { data: tutte, error: null }
  }
}

/**
 * Il Report su un periodo lungo (17/12/2026: Analisi sta dentro il Report,
 * spec 2026-12-17-report-e-analisi-insieme). Periodo e categoria vengono
 * dall'URL; `atletaId` lo passa il report dell'atleta, e `onNomi` riceve i due
 * nomi quando la corsa mette a confronto due atleti. Telefono e desktop:
 * sul telefono i riquadri vanno in colonna e la tabella è una lista.
 * ⚠️ Pigro: grafici e tabelle non devono pesare sul report della settimana.
 */
// Seconda barriera: Marco, l'atleta di esempio, non ha dati nel database.
export default function AnalisiPeriodo(props) {
  if (eEsempio(props.atletaId)) return null
  return <AnalisiPeriodoVera {...props} />
}

function AnalisiPeriodoVera({ atletaId = null, onNomi = null }) {
  const { role, user } = useAuth()
  const { regole } = useRegoleReport()
  const ACWR_BASSO = regole.acwrBasso
  const ACWR_ALTO = regole.acwrAlto
  const desktop = eDesktop(useSchermoLargo(), role)
  const analisiCorsa = useFunzione(INTERRUTTORE_ANALISI_CORSA)
  const navigate = useNavigate()
  const [parametri, setParametri] = useSearchParams()

  const letto = leggiPeriodo(parametri)
  const periodo = typeof letto === 'number' ? letto : PERIODO_ANALISI
  // «Dal… al…» vince sulle settimane. Un oggetto nuovo a ogni disegno: nelle
  // dipendenze vanno le due date.
  const libero = leggiIntervallo(parametri)
  const daLibero = libero?.da ?? null
  const aLibero = libero?.a ?? null
  const categoria = CATEGORIE_ANALISI.includes(parametri.get('categoria')) ? parametri.get('categoria') : null

  const [atleti, setAtleti] = useState([])
  const [assegnazioni, setAssegnazioni] = useState([])
  // «Come stai oggi»: le risposte del periodo. `[]` se la tabella non c'è ancora.
  const [comeStai, setComeStai] = useState([])
  const [stato, setStato] = useState('carico') // 'carico' | 'errore' | 'pronto'
  const [caricatoIl, setCaricatoIl] = useState(() => Date.now())

  // Statistiche d'uso: l'Analisi si è aperta (una volta per apertura della pagina).
  useEffect(() => { traccia('report_aperto', { tipo: 'analisi' }) }, [])

  useEffect(() => {
    let vivo = true
    const carica = async () => {
      setStato('carico')
      const adesso = new Date()
      // Il periodo, quello prima per il confronto e il cronico dell'ACWR.
      const quadro = quadroPeriodo(periodo, daLibero && { da: daLibero, a: aLibero }, adesso)
      const [atletiRes, assRes, risposte] = await Promise.all([
        supabase.from('athletes').select('id, name, surname, photo_url, notes').is('deleted_at', null),
        leggiAssegnazioni(quadro.dal, quadro.al, atletaId),
        // Solo il periodo: il confronto col periodo prima non usa «Come sta».
        leggiComeStaiFra(quadro.settimane[0].da, quadro.settimane.at(-1).a, atletaId),
      ])
      if (!vivo) return
      // ⚠️ Una lettura fallita non si inghiotte: senza righe la pagina
      // mostrerebbe una squadra ferma, che è un guasto travestito da dato.
      const guasto = atletiRes.error || assRes.error
      if (guasto) {
        console.error('Analisi, lettura fallita:', guasto)
        setStato('errore')
        return
      }
      // Il coach non è un atleta da seguire: stesso filtro del Report.
      setAtleti(escludiDallaRubrica(atletiRes.data).filter(x => x?.id))
      setAssegnazioni(assRes.data || [])
      setComeStai(risposte)
      setCaricatoIl(Date.now())
      setStato('pronto')
    }
    carica()
    return () => { vivo = false }
  }, [atletaId, periodo, daLibero, aLibero, user?.id])

  // I risultati che l'atleta ha scritto nelle note («Dalle note»), solo con un
  // atleta scelto: servono allo storico di un esercizio. Se la lettura fallisce
  // o la tabella non c'è, lo storico mostra la sola prescrizione.
  const [estratti, setEstratti] = useState({ di: null, dati: [] })
  useEffect(() => {
    if (!atletaId) return
    let vivo = true
    leggiEstratti(atletaId).then(r => { if (vivo) setEstratti({ di: atletaId, dati: r.dati }) })
    return () => { vivo = false }
  }, [atletaId])

  const oggi = useMemo(() => new Date(caricatoIl), [caricatoIl])
  const { settimane, precedenti, intera } = useMemo(
    () => quadroPeriodo(periodo, daLibero && { da: daLibero, a: aLibero }, oggi),
    [periodo, daLibero, aLibero, oggi]
  )

  const scelto = atletaId ? atleti.find(a => a.id === atletaId) || null : null
  const visti = useMemo(() => (scelto ? [scelto] : atleti), [scelto, atleti])
  const righe = useMemo(
    () => filtraRighe(assegnazioni, { atletaId: scelto?.id, categoria, atleti }),
    [assegnazioni, scelto, categoria, atleti]
  )

  const analisi = useMemo(() => {
    const corrente = numeriPeriodo(visti, righe, settimane)
    const prima = numeriPeriodo(visti, righe, precedenti)
    // «Come sta» non dipende dalla categoria: è com'era l'atleta, non la seduta.
    const visibili = new Set(visti.map(a => a.id))
    const risposte = comeStai.filter(r => visibili.has(r.athlete_id))
    // Con le date libere l'«Ultima seduta» è l'ultima fino alla data di fine, e
    // l'ACWR si conta sulla settimana intera (`quadroPeriodo`).
    const acwr = intera && new Map(tabellaAnalisi(visti, righe, [intera]).map(r => [r.id, r.acwr]))
    const fino = settimane.at(-1).a
    const tabella = tabellaAnalisi(visti, intera ? righe.filter(r => r.completed_date <= fino) : righe, settimane)
      .map(r => (acwr ? { ...r, acwr: acwr.get(r.id) ?? null } : r))
      .map(r => ({ ...r, comeSta: mediaComeStaiPer(risposte, r.id, settimane) }))
    return {
      numeri: confrontoPeriodi(corrente, prima),
      aderenza: aderenzaPerSettimana(visti, righe, settimane),
      mappa: mappaAderenza(visti, righe, settimane),
      minuti: caricoPerCategoria(righe, settimane),
      gradimento: gradimentoPerSettimana(righe, settimane),
      comeSta: comeStaiPerSettimana(risposte, settimane),
      tabella,
    }
  }, [visti, righe, settimane, precedenti, intera, comeStai])

  // La sezione corsa: `null` finché l'interruttore non si sa (scheletro, non i riquadri per un attimo).
  const conCorsa = categoria === 'Running'
  const sezioneCorsa = conCorsa ? analisiCorsa : false
  const daPeriodo = settimane[0].da
  const aPeriodo = settimane.at(-1).a
  const assegnazioniCorsa = useMemo(() => (sezioneCorsa && atletaId
    ? assegnazioni.filter(r => r.athlete_id === atletaId && r.completed_date >= daPeriodo && r.completed_date <= aPeriodo)
    : []), [sezioneCorsa, assegnazioni, atletaId, daPeriodo, aPeriodo])

  if (role === 'athlete') return null
  const scegliAtleta = (id) => id && navigate(percorsoReport({ atletaId: id, periodo, categoria, da: daLibero, a: aLibero }))

  const cambia = (chiave, valore) => {
    const nuovi = new URLSearchParams(parametri)
    if (valore == null || valore === '') nuovi.delete(chiave)
    else nuovi.set(chiave, String(valore))
    // Il confronto è della sezione corsa: con un'altra categoria non resta nell'URL.
    if (nuovi.get('categoria') !== 'Running') nuovi.delete('con')
    setParametri(nuovi)
  }

  // La tabella degli atleti in CSV: valori grezzi (la data, non «3 giorni fa»),
  // così il foglio di calcolo li può ordinare e sommare.
  const esporta = () => {
    const csv = csvDa([
      { titolo: 'Atleta', valore: r => r.nome },
      { titolo: 'In pausa', valore: r => (r.pausa ? 'sì' : '') },
      { titolo: 'Sedute', valore: r => r.sedute },
      { titolo: 'Aderenza %', valore: r => r.aderenza },
      { titolo: 'Ore', valore: r => r.ore },
      { titolo: 'RPE medio', valore: r => r.rpeMedio },
      { titolo: 'RPE vs previsto', valore: r => r.scartoRpe },
      { titolo: 'ACWR', valore: r => r.acwr },
      { titolo: 'Come sta (1-5)', valore: r => r.comeSta },
      { titolo: 'Ultima seduta', valore: r => r.ultima },
    ], analisi.tabella)
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = nomeFileAnalisi(libero ? libero.settimane : periodo, scelto ? `${scelto.name} ${scelto.surname || ''}` : null)
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const categorieVisibili = categoria ? [categoria] : CATEGORIE_ANALISI
  const colonne = settimane.map(etichetta)
  const giorno = (iso, forma) => format(parseISO(iso), forma, { locale: it })
  const intervallo = `${giorno(settimane[0].da, 'd MMM')} – ${giorno(settimane.at(-1).a, 'd MMM yyyy')}`
  const ordinati = [...analisi.tabella].sort((a, b) => a.nome.localeCompare(b.nome))

  return (
    <div className="flex flex-col gap-3 mt-3">
      <FiltriAnalisi
        intervallo={intervallo}
        categorie={atletaId ? [] : CATEGORIE_ANALISI} categoria={categoria} onCategoria={(c) => cambia('categoria', c)}
        onEsporta={desktop && stato === 'pronto' && (!atletaId || scelto) ? esporta : null} onStampa={desktop ? () => window.print() : null}
      />

      <div className="flex flex-col gap-3">
        {stato === 'carico' ? <ScheletroAnalisi /> : stato === 'errore' ? (
          <VuotoReport
            titolo="Non sono riuscito a leggere gli allenamenti"
            dettaglio="Controlla la connessione e riprova: meglio nessun grafico che un grafico di una squadra ferma che ferma non è." />
        ) : atleti.length === 0 ? (
          <VuotoReport titolo="Nessun atleta in rubrica"
            dettaglio="L'analisi nasce dagli allenamenti che assegni: aggiungi un atleta per cominciare." />
        ) : atletaId && !scelto ? (
          // Tolto, o nascosto: senza di lui i riquadri mostrerebbero la squadra al suo posto.
          <VuotoReport titolo="Questo atleta non è in rubrica"
            dettaglio="L'analisi si fa solo sugli atleti che segui: torna al report e scegline uno." />
        ) : sezioneCorsa === null ? <ScheletroAnalisi /> : sezioneCorsa ? (
          <Suspense fallback={<ScheletroAnalisi />}>
            {atletaId ? (
              <SezioneCorsaAtleta atletaId={atletaId} da={daPeriodo} a={aPeriodo} assegnazioni={assegnazioniCorsa}
                atleti={atleti} con={parametri.get('con')} onCon={(v) => cambia('con', v)} onNomi={onNomi} />
            ) : <ListaCorsaSquadra atleti={atleti} da={daPeriodo} a={aPeriodo} periodo={periodo} intervallo={libero} />}
          </Suspense>
        ) : (
          <>
            <NumeriAnalisi numeri={analisi.numeri} unAtleta={!!scelto} />

            <div className="flex flex-col gap-3 md:grid md:grid-cols-12">
              <Riquadro className="md:col-span-5" titolo="Aderenza per settimana"
                spiega="Allenamenti chiusi su quelli assegnati nei giorni già passati. Le settimane di pausa non contano.">
                <Linea titolo="Aderenza per settimana" colore={BRAND}
                  punti={analisi.aderenza.map((p, i) => ({ etichetta: colonne[i], valore: p.valore }))} />
              </Riquadro>
              <Riquadro className="md:col-span-7" titolo={scelto ? 'Le sue settimane' : 'Atleti × settimane'}
                spiega="Più è pieno il giallo, più allenamenti chiusi. Grigio: niente in programma. A righe: in pausa."
                legenda={null}>
                <Mappa colonne={colonne} onScegli={scegliAtleta}
                  righe={analisi.mappa.map(r => ({ id: r.atleta.id, nome: r.atleta.nome, celle: r.celle }))} />
              </Riquadro>
            </div>

            <div className="flex flex-col gap-3 md:grid md:grid-cols-12">
              <Riquadro className="md:col-span-7" titolo="Minuti per categoria"
                spiega="Minuti degli allenamenti chiusi, settimana per settimana."
                legenda={categorieVisibili.map(c => ({ nome: CORSIA[c].etichetta, colore: coloreCategoria(c) }))}>
                <BarreImpilate titolo="Minuti per categoria"
                  colonne={analisi.minuti.map((m, i) => ({
                    etichetta: colonne[i],
                    parti: categorieVisibili.map(c => ({ nome: CORSIA[c].etichetta, valore: m[c], colore: coloreCategoria(c) })),
                  }))} />
              </Riquadro>
              <Riquadro className="md:col-span-5" titolo="Come sta"
                spiega="La media di «Come stai oggi»: sonno, energia, dolori e stress, da 1 a 5 (5 è il meglio).">
                <Linea titolo="Come sta" colore={BRAND} massimo={5} unita="/5"
                  punti={analisi.comeSta.map((p, i) => ({ etichetta: colonne[i], valore: p.valore }))} />
              </Riquadro>
            </div>

            <div className="flex flex-col gap-3 md:grid md:grid-cols-3">
              <Riquadro titolo="Gradimento"
                spiega="Quota di «mi è piaciuto» fra chi ha risposto alla domanda del recap.">
                <Linea titolo="Gradimento" colore={BRAND}
                  punti={analisi.gradimento.map((p, i) => ({ etichetta: colonne[i], valore: p.valore }))} />
              </Riquadro>
              <Riquadro titolo={`Carico: ACWR della settimana ${intera && !intera.corrente ? `del ${giorno(intera.da, 'd MMM')}` : 'in corso'}`}
                spiega={`La fascia chiara va da ${String(ACWR_BASSO).replace('.', ',')} a ${String(ACWR_ALTO).replace('.', ',')}: sopra si rischia, sotto si perde forma.`}>
                <Striscia titolo="ACWR per atleta" fascia={[ACWR_BASSO, ACWR_ALTO]} minimo={0} massimo={2.5}
                  voci={ordinati.map(r => ({ id: r.id, nome: r.nome, valore: r.acwr }))} />
              </Riquadro>
              <Riquadro titolo="RPE dichiarato contro previsto"
                spiega="Sopra lo zero l'atleta ha sentito gli allenamenti più duri di come li avevi pensati.">
                <Striscia titolo="Scarto RPE per atleta" fascia={[-1.5, 1.5]} minimo={-4} massimo={4}
                  formato={(v) => `${v > 0 ? '+' : ''}${String(v).replace('.', ',')}`}
                  voci={ordinati.map(r => ({ id: r.id, nome: r.nome, valore: r.scartoRpe }))} />
              </Riquadro>
            </div>

            {scelto && (
              <Riquadro titolo="Storico di un esercizio"
                spiega="Quello che hai prescritto, seduta per seduta, e quello che ha scritto nelle note.">
                <StoricoEsercizio righe={righe} estratti={estratti.di === scelto.id ? estratti.dati : []} />
              </Riquadro>
            )}

            <Riquadro titolo="Atleti" spiega={desktop ? "Clicca un atleta per aprire il suo report sullo stesso periodo. Clicca un'intestazione per ordinare." : 'Tocca un atleta per aprire il suo report sullo stesso periodo. Prima chi ha l\'aderenza più bassa.'}>
              {desktop
                ? <TabellaAnalisi righe={analisi.tabella} onScegli={scegliAtleta} />
                : <ListaAnalisi righe={analisi.tabella} onScegli={scegliAtleta} />}
            </Riquadro>
          </>
        )}
      </div>
    </div>
  )
}
