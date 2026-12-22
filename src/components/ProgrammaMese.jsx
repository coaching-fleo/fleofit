// ProgrammaMese (18/12/2026): il programma dell'atleta in stile Runna (lo
// stesso mese di Modelli · Settimane), con la «Modalità programmazione».
// docs/memoria/scheda-atleta.md, «9-modalita-programmazione».
//  · si sposta SOLO a modalità accesa (trascinando, o dal ⋯ sul telefono);
//  · ogni spostamento si SALVA subito (`spostaAssegnazione`), ma l'atleta non
//    riceve niente: le notifiche restano in sospeso;
//  · «Conferma» manda UNA notifica riassuntiva (`avvisaProgrammazione`);
//    «Annulla» rimette le date di prima, senza notifiche;
//  · se si esce dalla pagina con modifiche in sospeso, l'avviso parte da solo:
//    le date sono già cambiate, l'atleta non deve scoprirlo per caso.
// Non si spostano: allenamenti già fatti, gare, allenamenti liberi (hanno il
// loro «Modifica») e lezioni del centro.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { BellOff, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { spostaAssegnazione, avvisaProgrammazione, daAvvisare } from '../lib/spostaAllenamento'
import MeseRiproposta from './scheletri/MeseRiproposta'
import { percorsoSeduta } from '../lib/assegnazioneScelta'
import { separaCodice } from '../lib/codiceWorkout'
import { BOTTONE_BRAND, BOTTONE_QUIETO } from '../lib/stiliCard'
import { sedutaInAnteprima } from '../lib/anteprimaCalendario'
import AnteprimaGiorno from './AnteprimaGiorno'

const FMT = 'yyyy-MM-dd'

const giornoLungo = (d) => format(parseISO(d), 'EEE d MMM', { locale: it })

/**
 * Cosa leggerà l'atleta, con le stesse parole del server (send-reminders/testi.ts):
 * con un allenamento solo quale e quando, con più di uno quanti. Le date già
 * passate non si avvisano (`daAvvisare`).
 */
function testoAnteprima(sospese, nome) {
  const chi = nome || "L'atleta"
  const avvisate = sospese.filter(x => daAvvisare({ nuovaData: x.a }))
  if (!avvisate.length) return `${chi} non riceve notifiche: le date nuove sono già passate.`
  if (avvisate.length === 1) return `${chi} riceve una notifica: «${avvisate[0].titolo} ora è ${giornoLungo(avvisate[0].a)}».`
  return `${chi} riceve una notifica sola: «Il coach ha spostato ${avvisate.length} allenamenti: dai un'occhiata al calendario».`
}

/**
 * Il mese modificabile dell'atleta con la modalità programmazione.
 * `assegnazioni`: le righe di athlete_workouts già lette dalla pagina (se mancano, le legge da sé).
 * `incorporato`: dentro la scheda atleta (titolo di sezione al posto della testata con «indietro»).
 */
export default function ProgrammaMese({ id, nome: nomeDato, desktop, assegnazioni, incorporato = false, settimane: settimaneIniziali = 6, onAggiungi, onCambiato }) {
  const navigate = useNavigate()
  const [atleta, setAtleta] = useState(null)
  const [righe, setRighe] = useState(() => (assegnazioni || []).filter(r => r.workouts && r.completed_date))
  const [attiva, setAttiva] = useState(false)
  const [sospese, setSospese] = useState([])   // { awId, titolo, da, a }
  const [riepilogo, setRiepilogo] = useState(false)
  const [sposta, setSposta] = useState(null)   // indice della voce da spostare (telefono)
  const [toast, setToast] = useState('')
  // L'anteprima del giorno toccato (21/12/2026): il tocco non apre più subito la seduta.
  const [anteprima, setAnteprima] = useState(null)   // { data, r }

  // Calendario all'infinito: si parte da questa settimana, in fondo se ne
  // caricano altre quando ci si arriva, in cima si va indietro a richiesta.
  const [lunedi, setLunedi] = useState(() => format(startOfWeek(new Date(), { weekStartsOn: 1 }), FMT))
  const [settimane, setSettimane] = useState(settimaneIniziali)
  const fondo = useRef(null)
  useEffect(() => {
    if (incorporato || !fondo.current) return
    const o = new IntersectionObserver(([v]) => { if (v.isIntersecting) setSettimane(n => n + 4) }, { rootMargin: '600px' })
    o.observe(fondo.current)
    return () => o.disconnect()
  }, [incorporato])
  const indietro = () => { setLunedi(l => format(addDays(parseISO(l), -28), FMT)); setSettimane(n => n + 4) }

  // Le righe seguono quelle della pagina quando cambiano (schema consigliato da React:
  // lo stato si aggiorna durante il render, non in un effetto).
  const [assegnazioniViste, setAssegnazioniViste] = useState(assegnazioni)
  if (assegnazioni && assegnazioni !== assegnazioniViste) {
    setAssegnazioniViste(assegnazioni)
    setRighe(assegnazioni.filter(r => r.workouts && r.completed_date))
  }
  useEffect(() => {
    if (assegnazioni) return
    supabase.from('athletes').select('name, surname').eq('id', id).maybeSingle().then(({ data }) => setAtleta(data))
    supabase.from('athlete_workouts').select('id, completed_date, status, notes, lezione_id, workouts (id, title, sections, coach_notes)')
      .eq('athlete_id', id).then(({ data }) => setRighe((data || []).filter(r => r.workouts && r.completed_date)))
  }, [id, assegnazioni])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t) }, [toast])

  const vociBase = useMemo(() => {
    const perGiorno = {}
    return righe
      .map(r => ({ r, data: r.completed_date.slice(0, 10) }))
      .sort((a, b) => a.data.localeCompare(b.data))
      .map(({ r, data }) => {
        perGiorno[data] = (perGiorno[data] || 0) + 1
        return {
          data, seduta: perGiorno[data], reale: true, awId: r.id, workoutId: r.workouts.id, fatto: r.status === 'completed',
          lezione: !!r.lezione_id,
          nome: separaCodice(r.workouts.title).nome || r.workouts.title,
          sections: r.workouts.sections || {}, coachNotes: r.workouts.coach_notes,
        }
      })
  }, [righe])
  const voci = useMemo(() => vociBase.map(v => {
    const motivoFisso = v.fatto ? 'Già fatto: non si sposta'
      : v.sections?.isEvent ? 'La data della gara non si sposta'
      : v.lezione ? 'Lezione del centro: non si sposta da qui'
      : v.sections?.isAutonomous ? 'Allenamento libero: si cambia dalla sua scheda'
      : null
    const fisso = !!motivoFisso
    const perche = motivoFisso || (!attiva ? 'Attiva la modalità programmazione per spostarlo' : null)
    return { ...v, fisso, perche }
  }), [vociBase, attiva])

  const imposta = (awId, data) => setRighe(rs => rs.map(r => r.id === awId ? { ...r, completed_date: data } : r))

  // Ottimistico: la card si sposta subito, il database dopo; se non va, torna dov'era.
  const spostaA = async (voce, data) => {
    if (!attiva || !voce || voce.data === data) return
    imposta(voce.awId, data)
    const prima = sospese.find(x => x.awId === voce.awId)
    setSospese(s => [...s.filter(x => x.awId !== voce.awId), { awId: voce.awId, titolo: voce.nome, a: data, da: prima?.da || voce.data }])
    const { error } = await spostaAssegnazione(supabase, voce.awId, data)
    if (error) {
      imposta(voce.awId, voce.data)
      setSospese(s => prima ? s.map(x => x.awId === voce.awId ? prima : x) : s.filter(x => x.awId !== voce.awId))
      setToast('Non sono riuscito a spostarlo: riprova')
    }
  }

  // Le notifiche: una sola, e solo per le date che non sono già passate.
  const inviaAvviso = (elenco) => {
    const ids = elenco.filter(x => x.a !== x.da && daAvvisare({ nuovaData: x.a })).map(x => x.awId)
    if (ids.length) avvisaProgrammazione(supabase, ids)
    return ids.length
  }
  const sospeseOra = useRef(sospese)
  useEffect(() => { sospeseOra.current = sospese }, [sospese])
  // Uscendo con modifiche in sospeso l'avviso parte lo stesso (vedi in testa).
  useEffect(() => () => { if (sospeseOra.current.length) inviaAvviso(sospeseOra.current) }, [])

  const conferma = () => {
    const n = inviaAvviso(sospese)
    setToast(!n ? 'Fatto: nessuna notifica, le date sono già passate'
      : `${nome || 'L\'atleta'} riceve ${n === 1 ? 'una notifica' : 'una notifica sola'}`)
    setSospese([]); setRiepilogo(false); setAttiva(false)
    onCambiato?.()
  }
  const annullaTutto = async () => {
    const daRimettere = sospese
    daRimettere.forEach(x => imposta(x.awId, x.da))
    setSospese([]); setRiepilogo(false); setAttiva(false)
    const esiti = await Promise.all(daRimettere.map(x => spostaAssegnazione(supabase, x.awId, x.da)))
    if (esiti.some(e => e.error)) setToast('Qualcosa non è tornato al suo posto: ricarica la pagina')
    onCambiato?.()
  }
  const interruttore = () => { if (attiva && sospese.length) setRiepilogo(true); else setAttiva(a => !a) }

  const giorniScelta = Array.from({ length: 7 * settimane }, (_, i) => format(addDays(parseISO(lunedi), i), FMT))
  const nome = nomeDato || atleta?.name || ''

  return (
    <div className={incorporato ? 'flex flex-col gap-4' : `${desktop ? 'px-10 max-w-[1320px] pt-6' : 'px-4 max-w-2xl pt-[calc(var(--margine-alto)+1rem)]'} mx-auto min-h-[100dvh] flex flex-col gap-5 pb-[calc(var(--altezza-navbar)+5rem)] cascata`}>
      <header className="flex items-center gap-3">
        {!incorporato && (
          <button aria-label="Indietro" onClick={() => navigate(`/athletes/${id}`)}
            className="w-11 h-11 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] flex items-center justify-center text-white shrink-0">
            <ChevronLeft size={20} />
          </button>
        )}
        <div className="flex-1 min-w-0">
          {incorporato ? (
            <h2 className="text-[20px] font-black text-white tracking-tight">Questa settimana</h2>
          ) : (<>
            <p className="text-[11px] font-black uppercase tracking-[.12em] text-gray-400">Programma</p>
            <h1 className="text-2xl font-black text-white tracking-tight truncate">{nome}</h1>
          </>)}
        </div>
        {desktop && (
          <button onClick={interruttore} aria-pressed={attiva}
            className={`shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 h-10 text-[13px] font-bold transition-colors ${
              attiva ? 'bg-brand text-black' : 'bg-[#1e1e1e] border border-[#333] text-gray-300'}`}>
            <BellOff size={15} /> Modalità programmazione
          </button>
        )}
      </header>

      {/* Telefono: la modalità è una riga intera con l'interruttore, e la spiegazione dentro. */}
      {desktop ? (
        attiva ? (
          <div className="rounded-2xl border border-dashed border-brand/60 bg-brand/[.07] px-4 py-3 text-[13px] text-gray-200">
            Stai programmando: sposta e cambia tutto quello che vuoi. {nome} non riceve niente finché non premi <b className="text-white">Conferma e avvisa</b>.
          </div>
        ) : (
          <p className="-mt-2 text-[12.5px] text-gray-400">Per spostare o cambiare gli allenamenti, attiva la modalità programmazione.</p>
        )
      ) : null}

      {!incorporato && (
        <button onClick={indietro} className="self-center inline-flex items-center gap-1.5 rounded-full border border-[#333] bg-[#1e1e1e] px-4 h-10 text-[13px] font-bold text-gray-300 hover:text-white">
          <ChevronUp size={15} /> Settimane precedenti
        </button>
      )}
      <MeseRiproposta voci={voci} lunedi={lunedi} settimane={settimane} desktop={desktop}
        onApri={(i, r) => r ? setAnteprima({ data: voci[i].data, r })
          : navigate(percorsoSeduta(voci[i].workoutId, { atletaId: id, awId: voci[i].awId }))}
        onMenu={(i) => voci[i].perche ? setToast(voci[i].perche) : setSposta(i)}
        onAggiungi={(data) => onAggiungi ? onAggiungi(data) : navigate(`/athletes/${id}`, { state: { assegnaData: data } })}
        onSposta={(chiave, data) => spostaA(voci.find(v => `${v.data}|${v.seduta}` === chiave), data)}
        puoSpostare={(v) => !v.perche}
        onBloccata={setToast} trascinaTelefono />
      {incorporato ? (
        <button onClick={() => navigate(`/athletes/${id}/programma`)}
          className="w-full rounded-2xl border border-[#2a2a2a] bg-[#1e1e1e] hover:border-brand/50 px-4 py-3.5 flex items-center justify-between text-left transition-colors">
          <span>
            <span className="block text-[14.5px] font-black text-white">Programmazione completa</span>
            <span className="block text-[12px] text-gray-400">Tutte le settimane, passate e future</span>
          </span>
          <ChevronRight size={18} className="text-gray-400 shrink-0" aria-hidden="true" />
        </button>
      ) : <div ref={fondo} className="h-px" aria-hidden="true" />}

      {/* Telefono: «Sposta a…» dal ⋯ della card */}
      {sposta != null && voci[sposta] && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[150] flex items-end justify-center velo-in" onClick={() => setSposta(null)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-xl bg-[#1e1e1e] border border-[#2a2a2a] rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sheet-in">
            <div className="w-10 h-1.5 bg-[#444] rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-black text-white truncate">Sposta «{voci[sposta].nome}»</h2>
              <button aria-label="Chiudi" onClick={() => setSposta(null)} className="tocco-ampio w-9 h-9 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-400"><X size={16} /></button>
            </div>
            <p className="text-xs text-gray-400 mb-3">Ora è {giornoLungo(voci[sposta].data)}. Scegli il giorno nuovo.</p>
            <div className="grid grid-cols-7 gap-1.5 max-h-[45dvh] overflow-y-auto">
              {giorniScelta.map(d => (
                <button key={d} disabled={d === voci[sposta].data}
                  onClick={() => { spostaA(voci[sposta], d); setSposta(null) }}
                  className={`rounded-xl py-2 flex flex-col items-center border ${d === voci[sposta].data ? 'bg-brand text-black border-brand' : 'bg-[#111] border-[#2a2a2a] text-white'}`}>
                  <span className="text-[10px] font-bold uppercase opacity-70">{format(parseISO(d), 'EEE', { locale: it }).slice(0, 3)}</span>
                  <span className="text-[15px] font-black">{format(parseISO(d), 'd')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>, document.body)}

      {/* Barra in basso. Sul telefono c'è sempre: la modalità si accende da qui
          anche alla ventesima settimana, senza tornare in cima. Sul computer
          compare solo con modifiche in sospeso (l'interruttore è in testata). */}
      {(!desktop || (attiva && sospese.length > 0)) && createPortal(
        <BarraProgrammazione attiva={attiva} modifiche={sospese.length} onInterruttore={interruttore}
          onAnnulla={() => { annullaTutto(); setToast('Modifiche annullate: tutto com\'era') }}
          onConferma={() => setRiepilogo(true)} />, document.body)}

      {/* Riepilogo prima di avvisare */}
      {riepilogo && createPortal(
        <div className="fixed inset-0 bg-black/85 z-[150] flex items-end justify-center velo-in" onClick={() => setRiepilogo(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-xl bg-[#1e1e1e] border border-[#2a2a2a] rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sheet-in">
            <div className="w-10 h-1.5 bg-[#444] rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-white">Prima di avvisare</h2>
              <button aria-label="Chiudi" onClick={() => setRiepilogo(false)} className="tocco-ampio w-9 h-9 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-400"><X size={16} /></button>
            </div>
            <ul className="flex flex-col gap-2 mb-4 max-h-[40dvh] overflow-y-auto">
              {sospese.map(s => (
                <li key={s.awId} className="bg-[#111] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-gray-300">
                  <span className="font-bold text-white">{s.titolo}</span>
                  <span className="block text-xs text-gray-400">{giornoLungo(s.da)} → <span className="text-brand font-bold">{giornoLungo(s.a)}</span></span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-gray-500 mb-3">{testoAnteprima(sospese, nome)}</p>
            <div className="flex gap-3">
              <button onClick={annullaTutto} className={BOTTONE_QUIETO}>Annulla modifiche</button>
              <button onClick={conferma} className={BOTTONE_BRAND}>Conferma e avvisa</button>
            </div>
          </div>
        </div>, document.body)}

      {anteprima && (() => {
        const oggi = format(new Date(), FMT)
        const delGiorno = righe.filter(r => r.completed_date.slice(0, 10) === anteprima.data)
        const aggiungi = onAggiungi || ((data) => navigate(`/athletes/${id}`, { state: { assegnaData: data } }))
        return (
          <AnteprimaGiorno data={anteprima.data} ancora={anteprima.r} oggi={oggi} diFianco={desktop}
            sedute={delGiorno.map(r => sedutaInAnteprima(r, oggi))}
            onChiudi={() => setAnteprima(null)}
            onApri={(s) => { setAnteprima(null); navigate(percorsoSeduta(s.workoutId, { atletaId: id, awId: s.id })) }}
            // Come il «+» della griglia: un giorno che verrà, e al massimo tre sedute.
            onProgramma={anteprima.data > oggi && delGiorno.length < 3 ? () => { setAnteprima(null); aggiungi(anteprima.data) } : null} />
        )
      })()}
      {toast && createPortal(
        <div className="fixed top-[calc(var(--margine-alto)+0.75rem)] left-1/2 -translate-x-1/2 z-[160] bg-[#1e1e1e] border border-[#333] rounded-full px-4 py-2 text-sm text-white shadow-xl velo-in whitespace-nowrap">{toast}</div>,
        document.body)}
    </div>
  )
}

/**
 * La barra in basso: UNA riga sola che si allunga. L'interruttore resta fermo
 * a destra; con le modifiche, a sinistra spuntano «N modifiche · Annulla ·
 * Conferma» (larghezza massima animata) e la scritta si ritira. Nessun pezzo
 * viene sostituito da un altro.
 */
const CURVA = 'cubic-bezier(.32,.72,0,1)'
function BarraProgrammazione({ attiva, modifiche, onInterruttore, onAnnulla, onConferma }) {
  const conModifiche = attiva && modifiche > 0
  const [ultime, setUltime] = useState(modifiche)
  if (modifiche > 0 && modifiche !== ultime) setUltime(modifiche)
  const apre = (aperto, max) => ({
    maxWidth: aperto ? max : 0,
    opacity: aperto ? 1 : 0,
    transition: `max-width .5s ${CURVA}, opacity ${aperto ? '.35s ease .1s' : '.2s ease'}`,
  })

  return (
    <div className="fixed left-3 right-3 z-[90] flex justify-end pointer-events-none sheet-in"
      style={{ bottom: 'calc(var(--altezza-navbar) + 8px)' }}>
      <div className="pointer-events-auto h-12 max-w-full rounded-full bg-[#1e1e1e]/95 backdrop-blur-xl border shadow-[0_10px_28px_rgba(0,0,0,.55)] flex items-center overflow-hidden"
        style={{ borderColor: attiva ? 'rgba(241,197,23,.55)' : '#333', transition: 'border-color .35s ease' }}>
        {/* Spunta da sinistra quando ci sono modifiche */}
        <div className="flex items-center gap-0.5 overflow-hidden whitespace-nowrap shrink min-w-0" style={apre(conModifiche, 300)} aria-hidden={!conModifiche}>
          <button onClick={onConferma} tabIndex={conModifiche ? 0 : -1} className="pl-3.5 pr-1 min-w-0 truncate text-[13.5px] font-black text-white">
            {ultime} {ultime === 1 ? 'modifica' : 'modifiche'}
          </button>
          <button onClick={onAnnulla} tabIndex={conModifiche ? 0 : -1}
            className="tocco-ampio h-9 px-2 shrink-0 rounded-full text-[13px] font-bold text-gray-300 hover:text-white">
            Annulla
          </button>
          <button onClick={onConferma} tabIndex={conModifiche ? 0 : -1}
            className="tocco-ampio h-9 px-3 shrink-0 rounded-full bg-brand text-black text-[13px] font-black flex items-center gap-1.5">
            Conferma
          </button>
        </div>
        {/* L'interruttore, sempre lì */}
        <button type="button" role="switch" aria-checked={attiva} aria-label="Modalità programmazione" onClick={onInterruttore}
          className="h-full pl-3 pr-2 flex items-center whitespace-nowrap shrink-0">
          <BellOff size={15} aria-hidden="true" style={{ color: attiva ? '#f1c517' : '#9ca3af', transition: 'color .35s ease' }} />
          <span className="overflow-hidden text-[13px] font-bold" style={apre(!conModifiche, 200)}>
            <span className="pl-2 text-white">Programmazione</span>
            <span className="text-brand inline-block overflow-hidden align-bottom" style={apre(attiva, 60)}>&nbsp;attiva</span>
          </span>
          <span aria-hidden="true" className="ml-2 relative w-10 h-6 rounded-full shrink-0"
            style={{ background: attiva ? '#f1c517' : '#333', transition: 'background .3s ease' }}>
            <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow"
              style={{ transform: attiva ? 'translateX(16px)' : 'none', transition: `transform .35s ${CURVA}` }} />
          </span>
        </button>
      </div>
    </div>
  )
}
