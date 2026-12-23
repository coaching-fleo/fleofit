// GuidaScheletri.jsx — «La tua prima settimana» (16/12/2026, spec
// 2026-12-16-scheletri §2.1, decisioni 5, 10 e 11).
//
// Quattro schermate, una cosa per volta, come l'iscrizione guidata
// (IscrizioneGuidata.jsx: barra a segmenti, titolo, «Avanti» in fondo):
//   1. nome e discipline (le discipline servono solo a proporre la categoria
//      in «Aggiungi seduta», non sono vincoli);
//   2. quali giorni (almeno uno; gli altri sono riposo);
//   3. la settimana: «Aggiungi seduta» apre il builder di sempre sulla bozza;
//   4. il riepilogo, con «Assegna ora» e «Lo faccio dopo» (salvano tutti e due;
//      il secondo porta a Modelli → Settimane, dove la settimana si vede).
// «Salta per ora» su ogni schermata: segna vista, non salva niente e toglie la bozza.
//
// Tutto lo stato sta nella bozza `DEPOSITO_SCHELETRO` con id 'nuovo'
// (`{ id, nome, creata, voci, discipline, giorniScelti, passo }`): il builder
// (`/create?bozza_scheletro=nuovo&voce=<i>`) riscrive la voce tenendo il resto e
// torna a `/scheletri/nuovo`, e la guida riparte dal passo salvato.
//
// La guida è uno strato a schermo intero (portale, sopra la tab bar): il tasto
// indietro di Android tocca la X «Chiudi» sulla prima schermata (= salta) e
// «Indietro» sulle altre (src/lib/indietroAndroid.js).
//
// `GuidaSeServe` è la parte che la apre da sola (montata, pigra, da App.jsx).
//
// Il tutorial del coach (capitolo2.js, tappa C) ci passa sopra: i `data-guida` delle
// schermate e tre segnali — `settimana-passo` (la schermata, anche al montaggio),
// `settimana-sedute` (quante sedute COMPLETE ha ogni giorno, solo al montaggio: cioè
// al ritorno dal builder, quando la seduta è davvero scritta) e `settimana-salvata`.

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { useAuth } from '../../App'
import { useFunzione } from '../../useFunzione'
import { useIndietro } from '../../useIndietro'
import SettimanaScheletro, { SettimanaCompatta } from './SettimanaScheletro'
import { FoglioCategoriaSeduta, BottoneDaSettimana, FoglioSettimanaSalvata } from './ScheletriUI'
import { CustomConfirm } from '../CustomModals'
import { TastoIndietro, Errore, SECONDARIO } from '../onboarding/pezzi'
import {
  CATEGORIE_SCHELETRO, ETICHETTE_CATEGORIA, GIORNI_SCHELETRO, MAX_NOME_SCHELETRO, DEPOSITO_SCHELETRO,
  erroreScheletro, giorniDaVoci, giornoDiVoce, sedutaDaCompletare, puoiAggiungere,
  conSedutaAggiunta, senzaSeduta, riassunto, conSettimanaCopiata, ROTTA_SETTIMANE,
} from '../../lib/scheletri'
import { elencoScheletri, salvaScheletro } from '../../lib/scheletriDb'
import { deveAprirsi, guidaVista, iscrittoComeCentro, segnaGuidaVista } from '../../lib/guidaScheletri'
import { leggiJson } from '../../lib/offlineQueue'
import { mostraErrore } from '../../lib/alert'
import { vibraErrore, vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { chiudiTastieraSuInvio } from '../../useTastiera'
import { segnalaTutorial } from '../../lib/tutorialEventi'
import { mostraAvviso } from '../../lib/avviso'

const ID = 'nuovo'
const PASSI = 4
const SEDUTE_VUOTE = 'Completa o togli le sedute vuote.'

// ── TUTTI I TESTI, in un posto solo ─────────────────────────────────────────
const TESTI = {
  1: { sopra: 'La tua prima settimana', titolo: 'Come lo chiami?', sotto: 'Una settimana scritta una volta: poi la riproponi a chi vuoi, per quante settimane vuoi.' },
  2: { sopra: 'La tua prima settimana', titolo: 'Quali giorni ti alleni?', sotto: 'Gli altri giorni sono riposo.' },
  3: { sopra: 'La tua prima settimana', titolo: 'Riempi ogni giorno', sotto: '«Aggiungi seduta» apre il builder di sempre: la seduta resta nella settimana, non arriva a nessuno.' },
  4: { sopra: 'Fatto', titolo: 'Ecco la tua settimana', sotto: 'Assegnala adesso, o ritrovala quando vuoi in Modelli → Settimane.' },
  esempio: 'es. Corsa 6 giorni',
  discipline: 'Discipline',
  aiutoDiscipline: 'Facoltative: servono solo a proporti la categoria delle sedute.',
  avanti: 'Avanti',
  salta: 'Salta per ora',
  assegna: 'Assegna ora',
  dopo: 'Lo faccio dopo',
  salvataggio: 'Salvo…',
  salvata: 'Settimana salvata',
}

const BREVI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const PILLOLA_ACCESA = { Hyrox: 'bg-brand text-black border-brand', Running: 'bg-running text-white border-running', Gym: 'bg-gym text-black border-gym', Custom: 'bg-custom text-white border-custom' }

const CTA = 'w-full py-3.5 bg-brand text-black font-bold text-[15px] rounded-xl hover:brightness-110 active:scale-[.98] transition disabled:opacity-40 shadow-lg shadow-[#f1c517]/20 flex justify-center items-center gap-2'
const CAMPO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base font-semibold px-4 rounded-xl focus:outline-none focus:border-brand placeholder:text-gray-600 transition-colors'
const PILLOLA = 'min-h-11 px-4 rounded-full border text-[14px] font-bold transition active:scale-95'
const PILLOLA_SPENTA = 'bg-[#1e1e1e] border-[#333] text-gray-300 hover:border-[#555]'

const bozzaNuova = () => ({ id: ID, nome: '', creata: new Date().toISOString(), voci: [], discipline: [], giorniScelti: [], passo: 1 })

/** La bozza della guida lasciata a metà (o riscritta dal builder), se c'è. */
function bozzaRipresa() {
  const b = DEPOSITO_SCHELETRO.leggi(ID)
  if (b?.id !== ID || !Array.isArray(b.voci)) return null
  const passo = Math.min(Math.max(Number(b.passo) || 1, 1), PASSI)
  return {
    ...b, nome: b.nome ?? '', passo,
    discipline: Array.isArray(b.discipline) ? b.discipline : [],
    giorniScelti: Array.isArray(b.giorniScelti) ? b.giorniScelti : [],
  }
}

/** I giorni aperti nella settimana: quelli scelti, più quelli che hanno già sedute. */
const giorniAperti = (b) => {
  const conSedute = b.voci.map(v => giornoDiVoce(v.data)).filter(g => g != null)
  return [...new Set([...b.giorniScelti, ...conSedute])].sort((x, y) => x - y)
}

/**
 * La guida. `onFine(scheletroId | null)`: dopo un salvataggio (la guida è già
 * andata alla riproposta o alla Home) o con `null` quando si salta.
 */
export function GuidaScheletri({ onFine }) {
  const { user } = useAuth() || {}
  const navigate = useNavigate()
  const [bozza, setBozza] = useState(() => bozzaRipresa() || bozzaNuova())
  const [dir, setDir] = useState('avanti')
  const [errore, setErrore] = useState(null)
  const [giornoNuovo, setGiornoNuovo] = useState(null)
  const [daSettimana, setDaSettimana] = useState(false)
  const [conferma, setConferma] = useState(null)
  const [salvando, setSalvando] = useState(false)
  // Lo strato scorre da sé: cambiando schermata si riparte dall'alto, se no
  // dopo «Avanti» in fondo alla settimana il riepilogo si apriva già in fondo
  // (il committente, 18/12/2026).
  const strato = useRef(null)

  // Vista appena aperta: un'uscita a metà non la fa ripartire da sola.
  useEffect(() => { segnaGuidaVista(user?.id) }, [user?.id])

  const aggiorna = (b) => { DEPOSITO_SCHELETRO.salva(ID, b); setBozza(b) }
  const { passo } = bozza
  useEffect(() => { strato.current?.scrollTo?.({ top: 0 }) }, [passo])
  useEffect(() => { segnalaTutorial('settimana-passo', { passo }) }, [passo])
  // Al montaggio, cioè anche tornando dal builder: le sedute complete di ogni giorno.
  useEffect(() => {
    const perGiorno = GIORNI_SCHELETRO.map(() => 0)
    for (const v of bozza.voci) {
      const g = giornoDiVoce(v.data)
      if (g != null && !sedutaDaCompletare(v)) perGiorno[g]++
    }
    segnalaTutorial('settimana-sedute', { perGiorno })
    // Solo al montaggio: una seduta appena aggiunta apre il builder, e conta al ritorno.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const vai = (n) => { setErrore(null); setDir(n < passo ? 'indietro' : 'avanti'); aggiorna({ ...bozza, passo: n }) }

  const salta = () => {
    const via = () => {
      segnaGuidaVista(user?.id)
      DEPOSITO_SCHELETRO.cancella(ID)
      onFine?.(null)
    }
    if (!bozza.voci.length) return via()
    let deciso = false
    setConferma({
      title: 'Lasciare la guida?',
      message: 'Le sedute che hai scritto si perdono. La guida la ritrovi in Modelli → Settimane.',
      confirmLabel: 'Lascia',
      onConfirm: () => { if (deciso) return; deciso = true; via() },
    })
  }

  const avanti = () => {
    if (passo === 3) {
      const e = bozza.voci.some(sedutaDaCompletare) ? SEDUTE_VUOTE
        : erroreScheletro({ nome: bozza.nome, giorni: giorniDaVoci(bozza.voci) })
      if (e) { setErrore(e); vibraErrore(); return }
    }
    vai(passo + 1)
  }

  const scambia = (lista, x) => (lista.includes(x) ? lista.filter(y => y !== x) : [...lista, x])
  const scegliDisciplina = (c) => { vibraScelta(); aggiorna({ ...bozza, discipline: CATEGORIE_SCHELETRO.filter(d => scambia(bozza.discipline, c).includes(d)) }) }
  const scegliGiorno = (g) => { vibraScelta(); aggiorna({ ...bozza, giorniScelti: scambia(bozza.giorniScelti, g).sort((x, y) => x - y) }) }

  // La settimana (passo 3): come ScheletroModifica, sulla bozza 'nuovo'.
  const apriVoce = (indice) => navigate(`/create?bozza_scheletro=${ID}&voce=${indice}`)
  const aggiungi = (seduta) => {
    const giorno = giornoNuovo
    setGiornoNuovo(null)
    if (!seduta || giorno == null || !puoiAggiungere(bozza.voci, giorno)) return
    const { bozza: nuova, indice } = conSedutaAggiunta({ ...bozza, passo: 3 }, giorno, seduta)
    aggiorna(nuova)
    apriVoce(indice)
  }
  // «Da una settimana salvata»: tutte le sue sedute, ognuna al suo giorno. Se
  // la settimana ne ha già, prima si chiede: le sostituisce.
  const copiaSettimana = (scheletro) => {
    setDaSettimana(false)
    if (!scheletro) return
    const via = () => { vibraSuccesso(); aggiorna({ ...conSettimanaCopiata(bozza, scheletro.giorni), passo: 3 }) }
    // Più giorni di quelli scelti al passo 2 (18/12/2026, il committente): si
    // avvisa prima, dicendo quali giorni si aggiungono.
    const conSedute = (scheletro.giorni || []).map((g, i) => (g?.sedute?.length ? i : null)).filter(i => i != null)
    const inPiu = conSedute.filter(i => !bozza.giorniScelti.includes(i))
    const sostituisce = bozza.voci.length > 0
    if (!inPiu.length && !sostituisce) return via()
    // Solo la sostituzione: subito, con «Annulla» (review UX del 20/12/2026).
    // I giorni in più invece si dicono prima: cambiano la settimana scelta.
    if (!inPiu.length) {
      const prima = bozza
      via()
      mostraAvviso({ testo: `Sedute prese da «${scheletro.nome}»`, onAnnulla: () => aggiorna(prima) })
      return
    }
    const righe = []
    if (inPiu.length) {
      const nGiorni = (n) => (n === 1 ? '1 giorno' : `${n} giorni`)
      righe.push(`Hai scelto ${nGiorni(bozza.giorniScelti.length)} di allenamento, «${scheletro.nome}» ne ha ${conSedute.length}: `
        + `si aggiung${inPiu.length === 1 ? 'e' : 'ono'} ${inPiu.map(i => GIORNI_SCHELETRO[i].toLowerCase()).join(', ')}.`)
    }
    if (sostituisce) righe.push('Le sedute che hai già messo lasciano il posto alle sue.')
    let deciso = false
    setConferma({
      title: inPiu.length ? 'Ci sono giorni in più' : 'Sostituire la settimana?',
      message: righe.join(' '),
      confirmLabel: inPiu.length ? 'Carica lo stesso' : 'Sostituisci',
      onConfirm: () => { if (deciso) return; deciso = true; via() },
    })
  }
  const togli = (indice) => {
    const voce = bozza.voci[indice]
    if (!voce) return
    // Niente «Togliere la seduta?» (20/12/2026): si toglie subito, «Annulla» la rimette.
    const prima = bozza
    aggiorna(senzaSeduta(bozza, indice))
    if (!sedutaDaCompletare(voce)) mostraAvviso({ testo: 'Seduta tolta', onAnnulla: () => aggiorna(prima) })
  }

  // `salvando`: false, 'assegna' o 'dopo' — l'attesa si vede sul bottone toccato.
  const salva = async (assegna) => {
    if (salvando) return
    setSalvando(assegna ? 'assegna' : 'dopo')
    try {
      const s = await salvaScheletro({ coach: user?.id, nome: bozza.nome, giorni: giorniDaVoci(bozza.voci) })
      DEPOSITO_SCHELETRO.cancella(ID)
      vibraSuccesso()
      segnalaTutorial('settimana-salvata', { id: s.id })
      // «Lo faccio dopo» porta dove la settimana sta (review UX del 21/12/2026):
      // in Home spariva, e non si capiva dove ritrovarla.
      if (assegna) navigate(`/scheletri/${encodeURIComponent(s.id)}/riproponi`, { replace: true })
      else { navigate(ROTTA_SETTIMANE, { replace: true }); mostraAvviso({ testo: TESTI.salvata }) }
      onFine?.(s.id)
    } catch (e) {
      console.warn('Scheletro non salvato:', e)
      mostraErrore('Non sono riuscito a salvare la settimana. Controlla la connessione e riprova.')
      setSalvando(false)
    }
  }

  const T = TESTI[passo]
  const puoAvanti = passo === 1 ? !!bozza.nome.trim() : passo === 2 ? bozza.giorniScelti.length > 0 : true
  const titolo = passo === 4 ? (bozza.nome.trim() || T.titolo) : T.titolo
  const sotto = passo === 4 ? `${riassunto(giorniDaVoci(bozza.voci))}. ${T.sotto}` : T.sotto

  return createPortal(
    <div ref={strato} className="fixed inset-0 z-[90] bg-[#0B0B0B] overflow-y-auto overflow-x-hidden overscroll-y-contain">
      <div className="min-h-[100dvh] flex flex-col px-4 pt-[calc(var(--margine-alto)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="w-full max-w-md mx-auto flex flex-col flex-1 min-h-0">
          <header className="flex items-center h-11">
            {passo === 1 ? (
              <button type="button" onClick={salta} aria-label="Chiudi"
                className="w-11 h-11 shrink-0 rounded-full bg-[#1e1e1e] border border-[#333] flex items-center justify-center text-gray-400 hover:text-white active:scale-95 transition">
                <X size={20} aria-hidden="true" />
              </button>
            ) : (
              <TastoIndietro onClick={() => vai(passo - 1)} />
            )}
          </header>

          <div className="mt-4 flex gap-1.5 px-1" role="progressbar" aria-label="Quanto manca"
            aria-valuemin={1} aria-valuemax={PASSI} aria-valuenow={passo}>
            {Array.from({ length: PASSI }, (_, i) => (
              <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < passo ? 'bg-brand' : 'bg-[#2a2a2a]'}`} />
            ))}
          </div>

          <main key={passo} className={`${dir === 'indietro' ? 'ritorno-entra' : 'passo-entra'} flex-1 flex flex-col pt-7 px-1`}>
            <p className="text-[11px] font-bold uppercase tracking-[.1em] text-brand">{T.sopra}</p>
            <h1 className="text-2xl leading-tight font-black tracking-[-.02em] text-white mt-1.5 break-words">{titolo}</h1>
            <p className="text-muted text-sm leading-relaxed mt-1.5">{sotto}</p>

            <div className="mt-6">
              {passo === 1 && (
                <div className="flex flex-col gap-5" data-guida="settimana-nome">
                  <div className="flex flex-col gap-2">
                    <input aria-label="Nome della settimana" maxLength={MAX_NOME_SCHELETRO}
                      placeholder={TESTI.esempio} value={bozza.nome} enterKeyHint="done" onKeyDown={chiudiTastieraSuInvio}
                      onChange={(e) => aggiorna({ ...bozza, nome: e.target.value })} className={CAMPO} />
                    <p className="text-muted text-xs tabular-nums self-end pr-1">{bozza.nome.length}/{MAX_NOME_SCHELETRO}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="block text-[11px] font-bold uppercase tracking-[.1em] text-muted pl-1">{TESTI.discipline}</span>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORIE_SCHELETRO.map(c => {
                        const scelta = bozza.discipline.includes(c)
                        return (
                          <button key={c} type="button" aria-pressed={scelta} onClick={() => scegliDisciplina(c)}
                            className={`${PILLOLA} ${scelta ? PILLOLA_ACCESA[c] : PILLOLA_SPENTA}`}>
                            {ETICHETTE_CATEGORIA[c]}
                          </button>
                        )
                      })}
                    </div>
                    <p className="text-muted text-[13px] leading-snug pl-1">{TESTI.aiutoDiscipline}</p>
                  </div>
                </div>
              )}

              {passo === 2 && (
                <div className="grid grid-cols-4 gap-2" data-guida="settimana-giorni">
                  {GIORNI_SCHELETRO.map((nome, g) => {
                    const scelto = bozza.giorniScelti.includes(g)
                    return (
                      <button key={nome} type="button" aria-pressed={scelto} aria-label={nome} onClick={() => scegliGiorno(g)}
                        className={`${PILLOLA} ${scelto ? 'bg-brand text-black border-brand' : PILLOLA_SPENTA}`}>
                        {BREVI[g]}
                      </button>
                    )
                  })}
                </div>
              )}

              {passo === 3 && (
                <div className="flex flex-col gap-4">
                  <BottoneDaSettimana onClick={() => setDaSettimana(true)} />
                  <SettimanaScheletro voci={bozza.voci} modifica giorni={giorniAperti(bozza)}
                    onApri={apriVoce} onTogli={togli} onAggiungi={(g) => setGiornoNuovo(g)} />
                </div>
              )}

              {passo === 4 && <div data-guida="settimana-riepilogo"><SettimanaCompatta voci={bozza.voci} /></div>}
            </div>

            <div className="mt-auto pt-6 flex flex-col gap-2">
              <Errore>{errore}</Errore>
              {passo === 4 ? (
                <>
                  <button type="button" onClick={() => salva(true)} disabled={!!salvando} className={CTA} data-guida="settimana-assegna">
                    {salvando === 'assegna' ? TESTI.salvataggio : TESTI.assegna}
                  </button>
                  <button type="button" onClick={() => salva(false)} disabled={!!salvando} data-guida="salva-settimana"
                    className="w-full py-3.5 rounded-xl bg-white/[.07] border border-white/[.12] text-white font-bold text-[15px] hover:border-white/25 transition disabled:opacity-40">
                    {salvando === 'dopo' ? TESTI.salvataggio : TESTI.dopo}
                  </button>
                </>
              ) : (
                <button type="button" onClick={avanti} disabled={!puoAvanti} className={CTA}
                  data-guida={passo === 3 ? 'settimana-avanti' : undefined}>{TESTI.avanti}</button>
              )}
              <button type="button" onClick={salta} disabled={!!salvando} className={`${SECONDARIO} text-sm`}>{TESTI.salta}</button>
            </div>
          </main>
        </div>
      </div>

      {giornoNuovo != null && (
        <FoglioCategoriaSeduta giorno={GIORNI_SCHELETRO[giornoNuovo]} proposte={bozza.discipline}
          onSeduta={aggiungi} onChiudi={() => setGiornoNuovo(null)} />
      )}
      {daSettimana && <FoglioSettimanaSalvata onChiudi={copiaSettimana} />}
      <CustomConfirm info={conferma} onClose={() => setConferma(null)} />
    </div>,
    document.body,
  )
}

/**
 * La rotta `/scheletri/nuovo`: la guida, aperta a mano (Libreria) o da sola.
 * Con `automatica` è invece `GuidaSeServe`: così App.jsx ha un solo lazy() per
 * questo file.
 */
export default function GuidaScheletriPagina({ automatica = false }) {
  const { role } = useAuth() || {}
  const indietro = useIndietro('/')
  if (automatica) return <GuidaSeServe />
  if (role === 'athlete') return <Navigate to="/" replace />
  return <GuidaScheletri onFine={(id) => { if (!id) indietro() }} />
}

/**
 * La guida che si apre da sola (decisione 10): una volta, sulla Home, per il
 * coach senza scheletri con la funzione accesa, mai per chi lavora da centro.
 * Decide quando ha letto tutto; nel dubbio (rete giù, tabella assente) non si
 * apre e non si segna: riprova al prossimo avvio.
 */
export function GuidaSeServe() {
  const { user, role } = useAuth() || {}
  const uid = user?.id
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const accesa = useFunzione('scheletri')
  const [vista] = useState(() => guidaVista(uid))
  const staff = role === 'coach' || role === 'admin'
  const attivo = staff && !vista && accesa === true
  const [centri, setCentri] = useState(null)
  const [haScheletri, setHaScheletri] = useState(null)
  const partita = useRef(false)

  useEffect(() => {
    if (!attivo) return undefined
    let vivo = true
    elencoScheletri()
      .then(({ disponibile, scheletri }) => { if (vivo) setHaScheletri(disponibile ? scheletri.length > 0 : null) })
      .catch(e => console.warn('Scheletri non letti per la guida:', e))
    // I centri si leggono qui e non con useMieiCentri: quello rende [] anche
    // quando la lettura fallisce, e un titolare non deve mai vedersela aprire.
    // Lettura fallita = `centri` resta null = non si apre. Senza le tabelle
    // del centro (`disponibile: false`) nessuno è titolare.
    import('../../lib/centroDb')
      .then(m => m.leggiMieiCentri())
      .then(({ centri: c }) => { if (vivo) setCentri(c || []) })
      .catch(e => console.warn('Centri non letti per la guida:', e))
    return () => { vivo = false }
  }, [attivo])

  useEffect(() => {
    if (partita.current || !attivo || pathname !== '/' || centri == null || haScheletri == null) return
    const richiesta = leggiJson(`pushfit_richiesta_staff_${uid}`, null)
    if (!deveAprirsi({ ruolo: role, accesa, iscrittoComeCentro: iscrittoComeCentro({ richiesta, centri }), haScheletri, vista })) return
    partita.current = true
    navigate('/scheletri/nuovo')
  }, [attivo, pathname, centri, haScheletri, uid, role, accesa, vista, navigate])

  return null
}
