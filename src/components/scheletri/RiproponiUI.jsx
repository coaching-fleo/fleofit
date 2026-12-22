// RiproponiUI.jsx — i pezzi di «Riproponi» (Scheletri, 16/12/2026, spec §2.3).
//
// Solo presentazione: i passi «Per chi» e «Da quando», l'avviso della bozza
// già sul dispositivo, gli avvisi dei giorni occupati, il menu ⋯ di una seduta
// del mese e l'esito. Le scelte
// le fa la pagina (`src/pages/Riproponi.jsx`). Il foglio sta su CorniceFoglio,
// lo stile del foglio dei feedback (regola del committente).

import { useMemo, useRef, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, Layers, Minus, Pencil, Plus, Search, Trash2, TriangleAlert, UsersRound } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import PillolaEsempio from '../PillolaEsempio'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL, RIGA } from '../../lib/stiliCard'
import { SETTIMANE_MAX, avvisiVisibili, intervalloSettimana } from '../../lib/riproposta'
import { corsia, categoriaDi } from '../../lib/categorie'
import { separaCodice } from '../../lib/codiceWorkout'
import { etichettaGiorno } from '../../lib/dateAssegnazione'
import { vibraScelta } from '../../lib/aptica'

const VOCE = 'w-full min-h-[52px] flex items-center gap-3 px-4 rounded-2xl border text-left transition'

function Scelta({ scelta, onClick, titolo, sotto, icona, pillola, guida, disabled = false }) {
  return (
    <button type="button" aria-pressed={scelta} disabled={disabled} onClick={() => { vibraScelta(); onClick() }} data-guida={guida}
      className={`${VOCE} py-2.5 disabled:opacity-45 ${scelta ? 'bg-brand/10 border-brand/60' : 'bg-white/[.035] border-white/[.07] hover:border-white/20'}`}>
      {icona}
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 min-w-0">
          <span className="block text-[15px] font-extrabold text-white truncate">{titolo}</span>
          {pillola}
        </span>
        {sotto && <span className="block text-[12.5px] font-medium text-muted truncate mt-0.5">{sotto}</span>}
      </span>
      {scelta && <Check size={18} className="shrink-0 text-brand" aria-hidden="true" />}
    </button>
  )
}

const quanti = (n) => (n === 1 ? '1 persona' : `${n} persone`)

/**
 * «Per chi»: un gruppo, un team OPPURE una persona, una scelta sola. `gruppi` e
 * `team` con `presenti` (chi c'è ancora; nei team, chi ha accettato), in due
 * sezioni separate. `persone` la rubrica del coach.
 * Una persona con `esempio` è Marco, l'atleta di esempio: la pillola e il segno
 * `data-guida="per-chi-esempio"` per il tutorial.
 */
export function PassoPerChi({ gruppi, team = [], persone, caricata, errore, scelto, onScegli, onAvanti }) {
  const [cerca, setCerca] = useState('')
  const filtrate = useMemo(() => {
    const t = cerca.trim().toLowerCase()
    return t ? persone.filter(p => p.nome.toLowerCase().includes(t)) : persone
  }, [persone, cerca])
  const eScelto = (tipo, id) => scelto?.tipo === tipo && scelto?.id === id

  if (!caricata) return <p className="text-[13.5px] text-gray-400">Carico atleti e gruppi…</p>
  return (
    <div className="flex flex-col gap-5">
      {errore && <p role="alert" className="text-[13.5px] text-red-500">Non riesco a caricare atleti e gruppi. Controlla la connessione.</p>}
      {gruppi.length > 0 && (
        <section aria-label="Gruppi" className="flex flex-col gap-2">
          <p className={LABEL}>Gruppi</p>
          {gruppi.map(g => (
            <Scelta key={g.id} scelta={eScelto('gruppo', g.id)} onClick={() => onScegli({ tipo: 'gruppo', id: g.id, nome: g.nome })}
              titolo={g.nome} sotto={g.presenti === 0 ? 'Nessuno nel gruppo' : quanti(g.presenti)}
              // Un gruppo vuoto non si sceglie (principio 18): «Assegna» resterebbe spento in fondo.
              disabled={g.presenti === 0 && !eScelto('gruppo', g.id)}
              icona={<Layers size={18} className="shrink-0 text-gray-400" aria-hidden="true" />} />
          ))}
        </section>
      )}
      {team.length > 0 && (
        <section aria-label="Team" className="flex flex-col gap-2">
          <p className={LABEL}>Team</p>
          {team.map(t => (
            <Scelta key={t.id} scelta={eScelto('team', t.id)} onClick={() => onScegli({ tipo: 'team', id: t.id, nome: t.nome })}
              titolo={t.nome} sotto={t.presenti === 0 ? 'Nessuno ha ancora accettato' : quanti(t.presenti)}
              disabled={t.presenti === 0 && !eScelto('team', t.id)}
              icona={<UsersRound size={18} className="shrink-0 text-gray-400" aria-hidden="true" />} />
          ))}
        </section>
      )}
      <section aria-label="Persone" className="flex flex-col gap-2">
        <p className={LABEL}>Persone</p>
        {persone.length > 8 && (
          <label className={`${RIGA} flex items-center gap-2 px-3.5 py-2.5`}>
            <Search size={16} className="text-muted shrink-0" aria-hidden="true" />
            <input type="search" aria-label="Cerca un atleta" value={cerca} onChange={e => setCerca(e.target.value)}
              placeholder="Cerca" enterKeyHint="search"
              className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder-[#5b6070] focus:outline-none" />
          </label>
        )}
        {persone.length === 0 && !errore && <p className="text-[13.5px] text-gray-400">Non hai ancora atleti.</p>}
        {filtrate.map(p => (
          <Scelta key={p.id} scelta={eScelto('persona', p.id)} onClick={() => onScegli({ tipo: 'persona', id: p.id, nome: p.nome })}
            titolo={p.nome} pillola={p.esempio ? <PillolaEsempio /> : null} guida={p.esempio ? 'per-chi-esempio' : undefined} />
        ))}
      </section>
      {/* «Avanti» resta sempre in vista, sopra la tab bar: con tanti atleti non si
          scorre fino in fondo per trovarlo (il committente, 18/12/2026). */}
      <div data-testid="barra-avanti"
        className="sticky bottom-[var(--altezza-navbar)] z-10 -mx-4 px-4 pt-6 pb-2 bg-gradient-to-t from-[#0B0B0B] from-70% to-transparent">
        {scelto && <p className="mb-2 text-center text-[13px] font-semibold text-gray-300 truncate">Per <span className="text-white font-extrabold">{scelto.nome}</span></p>}
        {/* Il segno del tutorial (capitolo2.js) solo a scelta fatta: il buco passa da Marco ad «Avanti». */}
        <button type="button" onClick={onAvanti} disabled={!scelto} className={`${BOTTONE_BRAND} w-full disabled:opacity-40`}
          data-guida={scelto ? 'per-chi-avanti' : undefined}>Avanti</button>
      </div>
    </div>
  )
}

function Stepper({ gruppo, etichettaMeno, etichettaPiu, menoSpento, piuSpento, onMeno, onPiu, children }) {
  const freccia = 'w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/[.06] disabled:opacity-30 disabled:hover:bg-transparent transition'
  return (
    <div role="group" aria-label={gruppo} className={`${RIGA} flex items-center gap-2 px-2 py-2`}>
      <button type="button" aria-label={etichettaMeno} disabled={menoSpento} onClick={onMeno} className={freccia}>
        {etichettaMeno.startsWith('Settimana') ? <ChevronLeft size={20} aria-hidden="true" /> : <Minus size={18} aria-hidden="true" />}
      </button>
      <div className="flex-1 min-w-0 text-center">{children}</div>
      <button type="button" aria-label={etichettaPiu} disabled={piuSpento} onClick={onPiu} className={freccia}>
        {etichettaPiu.startsWith('Settimana') ? <ChevronRight size={20} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
      </button>
    </div>
  )
}

/**
 * «Da quando e per quanto»: la settimana di partenza (`scarto` = settimane dopo
 * quella in corso, 0…SETTIMANE_MAX-1) e quante settimane (1…SETTIMANE_MAX).
 */
export function PassoDaQuando({ perChi, lunedi, scarto, settimane, onScarto, onSettimane, onIndietro, onPrepara, pronto }) {
  const quando = scarto <= 0 ? 'questa settimana' : scarto === 1 ? 'la settimana prossima' : `fra ${scarto} settimane`
  const fine = format(addDays(parseISO(lunedi), 7 * settimane - 1), 'd MMM', { locale: it })
  return (
    <div className="flex flex-col gap-5">
      <button type="button" onClick={onIndietro}
        className="self-start min-h-9 px-1 inline-flex items-center gap-1 text-[13px] font-bold text-muted hover:text-white">
        <ChevronLeft size={15} aria-hidden="true" />Per {perChi.nome}
      </button>
      <div className="flex flex-col gap-2">
        <p className={LABEL}>Da quando</p>
        <Stepper gruppo="Settimana di partenza" etichettaMeno="Settimana precedente" etichettaPiu="Settimana successiva"
          menoSpento={scarto <= 0} piuSpento={scarto >= SETTIMANE_MAX - 1}
          onMeno={() => onScarto(scarto - 1)} onPiu={() => onScarto(scarto + 1)}>
          <p className="text-[15px] font-extrabold text-white">{intervalloSettimana(lunedi)}</p>
          <p className="text-[12px] font-semibold text-muted">{quando}</p>
        </Stepper>
      </div>
      <div className="flex flex-col gap-2">
        <p className={LABEL}>Per quanto</p>
        <Stepper gruppo="Quante settimane" etichettaMeno="Meno settimane" etichettaPiu="Più settimane"
          menoSpento={settimane <= 1} piuSpento={settimane >= SETTIMANE_MAX}
          onMeno={() => onSettimane(settimane - 1)} onPiu={() => onSettimane(settimane + 1)}>
          <p className="text-[15px] font-extrabold text-white">{settimane === 1 ? '1 settimana' : `${settimane} settimane`}</p>
          <p className="text-[12px] font-semibold text-muted">fino al {fine}</p>
        </Stepper>
      </div>
      <button type="button" onClick={onPrepara} disabled={!pronto} className={`${BOTTONE_BRAND} w-full disabled:opacity-40`} data-guida="prepara-mese">
        Prepara il mese
      </button>
    </div>
  )
}

/** C'è già una bozza di questo scheletro: si sceglie prima di vederla. Scaduta = solo «Ricomincia». */
// `perMarco`: la bozza è per l'atleta di esempio. Il tutorial (capitolo2.js, d-per-chi)
// fa continuare solo quella; una bozza per un altro atleta la fa ricominciare.
export function AvvisoBozzaRiproposta({ bozza, scaduta, puoiRicominciare, onContinua, onRicomincia, perMarco = false }) {
  const settimana = bozza?.lunedi ? `dal ${intervalloSettimana(bozza.lunedi)}` : ''
  const parziale = (bozza?.fatte || []).length > 0
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="flex items-start gap-2 rounded-2xl bg-orange-500/10 border border-orange-500/25 px-3.5 py-2.5 text-[13px] text-orange-300 leading-snug">
        <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {scaduta
            ? 'C\'è una bozza di questa settimana, ma la sua prima settimana è già passata: non si può più assegnare.'
            : `C'è una bozza di questa settimana${bozza?.perChi?.nome ? ` per ${bozza.perChi.nome}` : ''}, ${settimana}.`}
          {parziale && ' Una parte è già stata assegnata: ricominciando, quei workout restano.'}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        {!scaduta && <button type="button" onClick={onContinua} data-guida={perMarco ? 'bozza-continua' : undefined}
          className={`${BOTTONE_BRAND} w-full`}>Continua la bozza</button>}
        <button type="button" onClick={onRicomincia} disabled={!puoiRicominciare}
          data-guida={scaduta || !perMarco ? 'bozza-ricomincia' : undefined}
          className={`${scaduta ? BOTTONE_BRAND : BOTTONE_QUIETO} w-full disabled:opacity-40`}>Ricomincia</button>
      </div>
    </div>
  )
}

/**
 * I giorni in cui qualcuno ha già un workout. Un avviso per giorno (`avvisiOccupatiDettagli`),
 * che si tocca e mostra quali workout ci sono già. Con un giorno solo si vede la sua riga; con
 * più giorni (18/12/2026) una riga sola, «3 giorni hanno già dei workout», che si apre: un
 * gruppo grande non deve spingere il mese in fondo alla pagina. Aperta, al massimo
 * MAX_AVVISI righe, poi «Mostra tutti». Gli stessi giorni hanno il pallino nel calendario.
 */
export function AvvisiOccupati({ avvisi, onApri }) {
  const [aperti, setAperti] = useState(false)
  const [tutti, setTutti] = useState(false)
  if (!avvisi?.length) return null
  const { righe, nascoste } = avvisiVisibili(avvisi, tutti)
  const riassunto = avvisi.length > 1
  return (
    <div className="rounded-2xl bg-orange-500/[.06] border border-orange-500/20 px-3.5 py-2.5">
      {riassunto && (
        <button type="button" aria-expanded={aperti} onClick={() => { vibraScelta(); setAperti(a => !a) }}
          className="w-full min-h-10 flex items-center gap-2 text-left text-[13px] font-semibold text-orange-300 hover:text-orange-200">
          <span aria-hidden="true" className="w-1.5 h-1.5 shrink-0 rounded-full bg-orange-500" />
          <span className="flex-1">{`${avvisi.length} giorni hanno già dei workout`}</span>
          <span className="font-bold underline underline-offset-2 whitespace-nowrap">{aperti ? 'Chiudi' : 'Vedi'}</span>
          <ChevronRight size={15} className={`shrink-0 transition-transform ${aperti ? 'rotate-90' : ''}`} aria-hidden="true" />
        </button>
      )}
      {(!riassunto || aperti) && (<>
      <ul aria-label="Giorni già occupati" className={`flex flex-col gap-1 ${riassunto ? 'mt-1 pt-1.5 border-t border-orange-500/15' : ''}`}>
        {righe.map(a => (
          <li key={a.data}>
            <button type="button" onClick={() => { vibraScelta(); onApri?.(a) }}
              className="w-full min-h-10 flex items-start gap-2 text-left text-[12.5px] text-orange-300 leading-snug hover:text-orange-200">
              <span aria-hidden="true" className="mt-[5px] w-1.5 h-1.5 shrink-0 rounded-full bg-orange-500" />
              <span className="flex-1">{a.testo} <span className="font-bold underline underline-offset-2 whitespace-nowrap">Vedi</span></span>
              <ChevronRight size={15} className="shrink-0 mt-[1px]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {nascoste > 0 && (
        <button type="button" onClick={() => setTutti(true)}
          className="mt-1 min-h-10 text-[12.5px] font-bold text-orange-200 hover:text-white">
          {`Mostra tutti (${avvisi.length})`}
        </button>
      )}
      </>)}
    </div>
  )
}

/**
 * Il menu ⋯ di una seduta del mese: Ritocca · Togli · Annulla. `onChiudi(scelta)`
 * arriva a uscita FINITA (null = chiuso senza scegliere), come il menu degli scheletri.
 */
export function MenuSedutaMese({ titolo, giorno, onChiudi, conSposta = false }) {
  const scelta = useRef(null)
  return (
    <CorniceFoglio titolo={titolo} sottotitolo={giorno} onChiudi={() => onChiudi(scelta.current)}>
      {(chiudi) => {
        const scegli = (s) => { vibraScelta(); scelta.current = s; chiudi() }
        return (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => scegli('ritocca')} className={`${VOCE} bg-white/[.05] border-white/[.08] text-[15px] font-bold text-white hover:border-white/20`}>
              <Pencil size={18} aria-hidden="true" />Ritocca
            </button>
            {conSposta && (
              <button type="button" onClick={() => scegli('sposta')} data-guida="sposta-giorno" className={`${VOCE} bg-white/[.05] border-white/[.08] text-[15px] font-bold text-white hover:border-white/20`}>
                <ArrowRightLeft size={18} aria-hidden="true" />Sposta in un altro giorno
              </button>
            )}
            <button type="button" onClick={() => scegli('togli')} className={`${VOCE} bg-white/[.05] border-white/[.08] text-[15px] font-bold text-red-500 hover:border-white/20`}>
              <Trash2 size={18} aria-hidden="true" />Togli
            </button>
            <button type="button" onClick={chiudi} className="w-full min-h-[48px] text-[15px] font-bold text-gray-400 hover:text-white">
              Annulla
            </button>
          </div>
        )
      }}
    </CorniceFoglio>
  )
}

/**
 * «Sposta in un altro giorno» (18/12/2026): i giorni del mese, settimana per
 * settimana. Spenti il giorno della seduta e quelli già pieni (`pieni`). La
 * scelta si consegna a uscita finita (`onChiudi(data | null)`).
 */
export function FoglioSpostaSeduta({ titolo, lunedi, settimane, attuale, pieni, onChiudi }) {
  const scelta = useRef(null)
  const inizio = parseISO(lunedi)
  return (
    <CorniceFoglio titolo="Sposta in un altro giorno" sottotitolo={titolo} onChiudi={() => onChiudi(scelta.current)}>
      {(chiudi) => (
        <div className="flex flex-col gap-4" data-guida="sposta-giorni">
          {Array.from({ length: settimane }, (_, s) => (
            <section key={s} aria-label={`Settimana ${s + 1}`} className="flex flex-col gap-2">
              <p className={LABEL}>Sett. {s + 1} · {intervalloSettimana(format(addDays(inizio, 7 * s), 'yyyy-MM-dd'))}</p>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 7 }, (_, g) => {
                  const giorno = addDays(inizio, 7 * s + g)
                  const data = format(giorno, 'yyyy-MM-dd')
                  const spento = data === attuale || pieni.has(data)
                  return (
                    <button key={data} type="button" disabled={spento}
                      aria-label={format(giorno, 'EEEE d MMMM', { locale: it })}
                      onClick={() => { vibraScelta(); scelta.current = data; chiudi() }}
                      className={`min-h-[52px] rounded-xl border flex flex-col items-center justify-center transition ${
                        data === attuale ? 'border-brand/50 bg-brand/[.08] text-brand' : 'border-white/[.08] bg-white/[.04] text-white hover:border-white/25'} disabled:opacity-40`}>
                      <span className="text-[10.5px] font-bold uppercase">{format(giorno, 'EEEEEE', { locale: it })}</span>
                      <span className="text-[16px] font-black leading-tight">{format(giorno, 'd')}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </CorniceFoglio>
  )
}

/**
 * I workout che le persone hanno già in un giorno (18/12/2026): chi, quale, di che
 * categoria. Toccando una riga si apre quel workout (`onChiudi(riga)`, a uscita finita).
 */
export function FoglioGiornoOccupato({ avviso, onChiudi }) {
  const scelta = useRef(null)
  const giorno = etichettaGiorno(avviso.data)
  return (
    <CorniceFoglio titolo={`${giorno.charAt(0).toUpperCase()}${giorno.slice(1)}`} sottotitolo="Workout già in calendario" onChiudi={() => onChiudi(scelta.current)}>
      {(chiudi) => (
        <ul className="flex flex-col gap-2">
          {avviso.righe.map((r, i) => {
            const cat = categoriaDi(r.workouts?.sections)
            const tono = corsia(cat)
            const titolo = separaCodice(r.workouts?.title || '').nome || r.workouts?.title || 'Workout'
            return (
              <li key={`${r.athlete_id}|${r.workout_id}|${i}`}>
                <button type="button" disabled={!r.workout_id} onClick={() => { vibraScelta(); scelta.current = r; chiudi() }}
                  className={`${VOCE} bg-white/[.05] border-white/[.08] hover:border-white/20 disabled:opacity-60`}>
                  <span aria-hidden="true" className={`w-1 self-stretch my-2.5 rounded-full ${tono.bg}`} />
                  <span className="flex-1 min-w-0 py-2.5">
                    <span className="block text-[12px] font-bold text-gray-400 truncate">{r.nome}</span>
                    <span className="block text-[15px] font-extrabold text-white leading-snug line-clamp-2">{titolo}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-gray-500" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </CorniceFoglio>
  )
}

/** Fatto: quanti workout e a chi, e la strada per tornare agli scheletri. */
export function EsitoRiproposta({ testo, onFine }) {
  return (
    <div className="flex flex-col items-center gap-4 py-8 text-center">
      <span className="w-14 h-14 rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center text-green-500">
        <Check size={26} aria-hidden="true" />
      </span>
      <p role="status" className="text-[17px] font-black text-white">{testo}</p>
      <p className="text-[13px] text-gray-400 max-w-xs">Li trovano nel loro calendario.</p>
      <button type="button" onClick={onFine} className={`${BOTTONE_QUIETO} w-full max-w-[280px]`}>Torna alle settimane</button>
    </div>
  )
}
