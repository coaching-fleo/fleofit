// CentroAtletaUI.jsx — il centro visto dall'atleta, solo presentazione
// (piano 3, Task 3). Le letture e le prenotazioni le tiene CentroAtleta.jsx.
//
// In cima la prossima lezione prenotata, poi i 7 giorni da oggi. Ogni lezione
// ha UN bottone, deciso da `statoLezione`: Prenota · Prenotato + Cancella ·
// Piena · Annullata · niente (cominciata, o abbonamento sospeso).
// Il workout si vede anche prima di prenotarsi (spec §9).

import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { Building2, ChevronLeft, Check } from 'lucide-react'
import { CARD, VETRO } from '../../lib/stiliCard'
import { corsia } from '../../lib/categorie'
import { oraBreve } from '../../lib/centroSettimana'
import { statoLezione, testoPostiLiberi, testoSospeso } from '../../lib/centroAtleta'

const etichettaGiorno = (g) => format(parseISO(g), 'EEE d MMM', { locale: it })

function TitoloWorkout({ workout, sospeso }) {
  if (workout) {
    const c = corsia(workout.categoria)
    return (
      <span className="mt-1 flex items-center gap-2 min-w-0">
        {c && <i className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.dot}`} aria-hidden="true" />}
        <span className="text-[13px] text-gray-300 truncate">{workout.title}</span>
      </span>
    )
  }
  // Al sospeso il database non dà i workout futuri: non è che «arriva presto».
  if (sospeso) return null
  return <span className="mt-1 block text-[13px] text-gray-500">Il workout arriva presto</span>
}

function Azione({ lezione, stato, nome, occupato, onPrenota, onCancella }) {
  const chi = `${oraBreve(lezione.ora)} ${nome}`
  if (stato === 'libera') {
    return (
      <button type="button" disabled={occupato} aria-label={`Prenota ${chi}`} onClick={() => onPrenota(lezione)}
        className="tocco-ampio shrink-0 h-9 px-4 rounded-full bg-brand text-black text-[13px] font-black disabled:opacity-50">
        Prenota
      </button>
    )
  }
  if (stato === 'prenotato') {
    return (
      <span className="shrink-0 flex items-center gap-1.5">
        <span className="h-8 px-2.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/30 text-[12px] font-bold flex items-center gap-1">
          <Check size={13} aria-hidden="true" /> Prenotato
        </span>
        <button type="button" disabled={occupato} aria-label={`Cancella la prenotazione, ${chi}`} onClick={() => onCancella(lezione)}
          className="tocco-ampio h-8 px-3 rounded-full bg-white/[.04] border border-white/[.07] text-[12px] font-bold text-gray-300 disabled:opacity-50">
          Cancella
        </button>
      </span>
    )
  }
  if (stato === 'piena') return <span className="shrink-0 text-[13px] font-bold text-gray-500">Piena</span>
  if (stato === 'annullata') return <span className="shrink-0 text-[13px] font-bold text-red-400">Annullata</span>
  return null
}

/**
 * La pagina mentre si carica (review UX del 20/12/2026): la stessa testata
 * della pagina vera, poi la card della prossima lezione e i giorni come blocchi
 * grigi. Prima era un riquadro solo, più in basso della testata vera: arrivando
 * i dati tutto risaliva e si allungava.
 */
export function ScheletroCentroAtleta({ nome = null, home = false }) {
  const blocco = 'bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse motion-reduce:animate-none'
  return (
    <div aria-hidden="true" data-scheletro-centro-atleta
      className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <div className="-mx-4 px-4 pb-3 pt-1">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {!home && <span className={`w-10 h-10 rounded-full shrink-0 ${VETRO}`} />}
          {nome
            ? <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">{nome}</h1>
            : <span className="h-9 w-48 rounded-xl bg-white/[.06] animate-pulse motion-reduce:animate-none" />}
        </div>
      </div>
      <div className="max-w-2xl mx-auto flex flex-col gap-2.5 mt-2">
        <div className={`${blocco} rounded-3xl h-[132px]`} />
        {[0, 1, 2].map(i => <div key={i} className={`${blocco} rounded-2xl h-[88px]`} />)}
      </div>
    </div>
  )
}

export default function CentroAtletaUI({
  centri, centro, home, onIndietro, onScegliCentro, giorni, nomeClasse, prossima, adesso, occupato,
  onPrenota, onCancella, onApri,
}) {
  const sospeso = centro.stato === 'sospeso'
  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      {/* La testata è cornice: sta ferma, fuori dalla cascata. */}
      <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-1 bg-[#0B0B0B]/95 backdrop-blur">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {!home && (
            <button type="button" aria-label="Torna indietro" onClick={onIndietro}
              className={`tocco-ampio w-10 h-10 rounded-full flex items-center justify-center text-gray-200 shrink-0 ${VETRO}`}>
              <ChevronLeft size={19} />
            </button>
          )}
          <h1 className="flex-1 min-w-0 text-3xl font-black tracking-tight truncate">{centro.nome}</h1>
        </div>
        {centri.length > 1 && (
          <div className="max-w-2xl mx-auto mt-3 flex gap-1 p-1.5 rounded-2xl bg-[#111] border border-[#333] overflow-x-auto hide-scrollbar">
            {centri.map(c => (
              <button key={c.id} type="button" aria-pressed={c.id === centro.id} onClick={() => onScegliCentro(c.id)}
                className={`tocco-ampio shrink-0 h-9 px-3.5 rounded-xl text-[13px] font-bold transition-colors ${c.id === centro.id ? 'bg-[#2a2a2a] text-white' : 'text-gray-400'}`}>
                {c.nome}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="cascata max-w-2xl mx-auto flex flex-col gap-2.5 mt-2">
        {sospeso && (
          <p role="status" className="px-4 py-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-[14px] font-semibold text-orange-300">
            {testoSospeso(centro.nome)}
          </p>
        )}

        {prossima && (
          <button type="button" onClick={() => onApri(prossima)}
            className={`${CARD} relative overflow-hidden p-5 text-left`}>
            <Building2 size={72} aria-hidden="true" className="absolute top-0 right-0 opacity-10 -rotate-12" />
            <span className="block text-[12px] font-bold uppercase tracking-wider text-brand">La tua prossima lezione</span>
            <span className="mt-1.5 block text-[20px] font-black text-white first-letter:uppercase">
              {etichettaGiorno(prossima.data)} · {oraBreve(prossima.ora)}
            </span>
            <span className="block text-[14px] font-bold text-gray-300">{nomeClasse(prossima.classe_id)}</span>
            <TitoloWorkout workout={prossima.workout} sospeso={sospeso} />
          </button>
        )}

        {giorni.map(({ giorno, lezioni }) => (
          <section key={giorno} aria-label={etichettaGiorno(giorno)} className="flex flex-col gap-2 mt-2">
            <h2 className="text-[14px] font-black text-gray-300 first-letter:uppercase">{etichettaGiorno(giorno)}</h2>
            {lezioni.length === 0 && <p className="text-[13px] text-gray-600">Nessuna lezione</p>}
            {lezioni.map(l => {
              const stato = statoLezione(l, { stato: centro.stato, adesso })
              const nome = nomeClasse(l.classe_id)
              return (
                <div key={l.id} data-testid={`lezione-${l.id}`}
                  className={`${CARD} p-3.5 flex items-center gap-3 ${stato === 'annullata' || stato === 'cominciata' ? 'opacity-60' : ''}`}>
                  <button type="button" disabled={!l.workout} onClick={() => onApri(l)} className="flex-1 min-w-0 text-left">
                    <span className="flex items-baseline gap-2">
                      <span className="text-[15px] font-black text-white tabular-nums">{oraBreve(l.ora)}</span>
                      <span className={`flex-1 min-w-0 text-[15px] font-bold text-white truncate ${stato === 'annullata' ? 'line-through' : ''}`}>{nome}</span>
                    </span>
                    {stato !== 'annullata' && <span className="block text-[12.5px] text-gray-400">{testoPostiLiberi(l)}</span>}
                    <TitoloWorkout workout={l.workout} sospeso={sospeso} />
                  </button>
                  <Azione lezione={l} stato={stato} nome={nome} occupato={occupato}
                    onPrenota={onPrenota} onCancella={onCancella} />
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
