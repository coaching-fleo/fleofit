// SettimanaUI.jsx — la settimana delle lezioni del centro, solo presentazione
// (piano 2, Task 5). Le letture, la selezione e le assegnazioni le tiene
// SettimanaCentro.jsx.
//
// Le quattro assegnazioni della spec §6.2: tocco sulla lezione (1 e 4),
// «Workout del giorno» (2), «Seleziona» con le caselle (3). Caselle e
// «Workout del giorno» solo sulle lezioni `assegnabile`: né passate, né
// già cominciate, né annullate.
//
// Orario guidato (12/12/2026): con `chiusurePerGiorno` (null = tabella non
// disponibile) ogni giorno da oggi in poi ha sotto le lezioni «Aggiungi
// lezione» e «Chiudi giorno»; un giorno chiuso lo dice nella testata
// («Chiuso» per tutto il box, «Chiuso: WOD, Hyrox» per alcune classi) e ha
// «Riapri». Chiuso tutto il box, «Chiudi giorno» non c'è più.
//
// Il «+» del giorno (11/12/2026, spec 2026-12-11-centro-aggiungi-lezione):
// un giorno vuoto ha al posto di «Nessuna lezione» il riquadro tratteggiato
// «Aggiungi lezione»; un giorno con lezioni ha un «+» piccolo accanto al nome.
// Tutti e due aprono lo stesso foglio (solo quel giorno o ogni settimana).

import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CalendarCheck, CalendarX, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { CARD } from '../../lib/stiliCard'
import { corsia } from '../../lib/categorie'
import { assegnabile, lezioniDelGiorno, oraBreve, testoPosti } from '../../lib/centroSettimana'

const etichettaGiorno = (g) => format(parseISO(g), 'EEE d MMM', { locale: it })
const TASTO_GIORNO = 'h-8 px-3 rounded-full bg-white/[.07] text-[12px] font-bold text-gray-200 whitespace-nowrap inline-flex items-center justify-center gap-1.5 hover:bg-white/[.11] active:scale-[.98] transition'

export default function SettimanaUI({
  giorni, perGiorno, nomeClasse, oggi, adesso, selezione,
  onPrima, onDopo, onOggi, onSeleziona, onApri, onSpunta, onGiorno, onAssegnaSelezione, onScegli,
  chiusurePerGiorno = null, onAggiungi, onChiudiGiorno, onRiapri, onMese,
}) {
  const inizio = format(parseISO(giorni[0]), 'd MMM', { locale: it })
  const fine = format(parseISO(giorni[6]), 'd MMM', { locale: it })
  const lezioni = [...perGiorno.values()].flat()

  return (
    <>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Settimana prima" onClick={onPrima}
          className="w-10 h-10 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronLeft size={18} /></button>
        {/* Le date aprono il mese piccolo, per saltare lontano (11/12/2026). */}
        <button type="button" aria-label={`Scegli la settimana, ${inizio} – ${fine}`} onClick={onMese}
          className="flex-1 h-10 rounded-full text-center text-[15px] font-bold text-white inline-flex items-center justify-center gap-1.5 hover:bg-white/[.05] transition-colors">
          {inizio} – {fine} <ChevronDown size={15} className="text-gray-400" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Settimana dopo" onClick={onDopo}
          className="w-10 h-10 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronRight size={18} /></button>
      </div>
      <div className="flex gap-2">
        {!giorni.includes(oggi) && (
          <button type="button" onClick={onOggi} className="h-9 px-3.5 rounded-full bg-white/[.07] text-[13px] font-bold text-white">Oggi</button>
        )}
        <span className="flex-1" />
        <button type="button" onClick={onSeleziona} aria-pressed={!!selezione}
          className={`h-9 px-3.5 rounded-full text-[13px] font-bold ${selezione ? 'bg-white text-black' : 'bg-white/[.07] text-white'}`}>
          {selezione ? 'Fine' : 'Seleziona'}
        </button>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-7 lg:gap-2">
        {giorni.map(g => {
          const delGiorno = perGiorno.get(g) || []
          const assegnabili = lezioniDelGiorno(lezioni, g, adesso)
          const etichetta = etichettaGiorno(g)
          const chiusure = chiusurePerGiorno?.get(g) || []
          const tuttoChiuso = chiusure.find(c => !c.classe_id)
          const testoChiuso = tuttoChiuso ? null
            : chiusure.length ? `Chiuso: ${chiusure.map(c => nomeClasse(c.classe_id)).join(', ')}` : null
          const azioni = !!chiusurePerGiorno && !selezione && g >= oggi
          return (
            <section key={g} aria-label={etichetta} className="flex flex-col gap-2 min-w-0">
              {/* Su desktop la colonna è stretta: giorno sopra, bottone sotto, e un'altezza
                  fissa così le lezioni partono alla stessa riga in tutti i giorni. */}
              <div className="flex items-center gap-2 min-h-8 lg:flex-col lg:items-stretch lg:gap-1.5 lg:min-h-[3.75rem]">
                <div className="flex-1 lg:flex-none min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className={`flex-1 min-w-0 whitespace-nowrap text-[14px] font-black first-letter:uppercase ${g === oggi ? 'text-brand' : 'text-gray-300'}`}>{etichetta}</h2>
                    {/* Su desktop resta piccolo: la testata ha un'altezza fissa (le lezioni
                        partono alla stessa riga in tutte e sette le colonne). */}
                    {azioni && delGiorno.length > 0 && (
                      <button type="button" aria-label={`Aggiungi lezione, ${etichetta}`} onClick={() => onAggiungi(g)}
                        className="shrink-0 w-8 h-8 lg:w-6 lg:h-6 rounded-full bg-white/[.07] text-gray-200 inline-flex items-center justify-center hover:bg-white/[.11] active:scale-[.96] transition">
                        <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {tuttoChiuso && (
                    <p className="text-[12.5px] font-bold text-red-400 truncate">
                      <span>Chiuso</span>{tuttoChiuso.nota && <span className="font-semibold text-gray-400"> · {tuttoChiuso.nota}</span>}
                    </p>
                  )}
                  {testoChiuso && <p className="text-[12.5px] font-bold text-red-400 truncate">{testoChiuso}</p>}
                </div>
                {!selezione && assegnabili.length > 0 && (
                  <button type="button" aria-label={`Workout del giorno, ${etichetta}`} onClick={() => onGiorno(g, assegnabili)}
                    className="h-8 px-3 lg:h-7 rounded-full bg-brand/10 text-brand border border-brand/30 text-[12px] font-bold whitespace-nowrap">
                    Workout del giorno
                  </button>
                )}
              </div>
              {delGiorno.length === 0 && (azioni ? (
                <button type="button" aria-label={`Aggiungi lezione, ${etichetta}`} onClick={() => onAggiungi(g)}
                  className="h-12 rounded-2xl border border-dashed border-[#333] text-[13px] font-bold text-gray-400 inline-flex items-center justify-center gap-1.5 hover:border-[#444] hover:text-gray-200 active:scale-[.99] transition">
                  <Plus size={15} strokeWidth={2.6} aria-hidden="true" /> Aggiungi lezione
                </button>
              ) : <p className="text-[13px] text-gray-600">Nessuna lezione</p>)}
              {delGiorno.map(l => {
                const libera = assegnabile(l, adesso)
                const c = l.workout ? corsia(l.workout.categoria) : null
                // Il workout si sceglie dalla card, senza passare dal foglio della lezione
                // (10/12/2026): un tocco in meno per ogni lezione da programmare.
                const scegliSubito = !!onScegli && !selezione && libera && !l.workout
                return (
                  <div key={l.id} data-testid={`lezione-${l.id}`}
                    className={`${CARD} p-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${l.annullata ? 'opacity-50' : ''}`}>
                    {selezione && libera && (
                      <input type="checkbox" checked={selezione.has(l.id)} onChange={() => onSpunta(l.id)}
                        aria-label={`${nomeClasse(l.classe_id)} ${oraBreve(l.ora)}, ${etichetta}`}
                        className="w-5 h-5 accent-[#f1c517] shrink-0" />
                    )}
                    <button type="button" onClick={() => onApri(l)} className="flex-1 min-w-0 text-left">
                      {/* Su desktop il nome va a capo sotto ora e posti: affiancati diventava «Hy…». */}
                      <span className="flex items-baseline gap-2 lg:flex-wrap lg:gap-x-2 lg:gap-y-0.5">
                        <span className="text-[15px] font-black text-white tabular-nums">{oraBreve(l.ora)}</span>
                        <span className={`flex-1 min-w-0 text-[15px] font-bold text-white truncate lg:order-last lg:basis-full ${l.annullata ? 'line-through' : ''}`}>{nomeClasse(l.classe_id)}</span>
                        <span className="text-[13px] font-bold text-gray-400 tabular-nums lg:ml-auto">{l.annullata ? 'Annullata' : testoPosti(l)}</span>
                      </span>
                      {/* Senza workout e ancora assegnabile la riga lascia il posto al
                          bottone qui sotto: «Nessun workout» lo direbbe due volte. */}
                      {!scegliSubito && (
                        <span className="mt-1 flex items-center gap-2 min-w-0">
                          {c && <i className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.dot}`} aria-hidden="true" />}
                          <span className={`text-[13px] truncate ${l.workout ? 'text-gray-300' : 'text-gray-500'}`}>
                            {l.workout ? l.workout.title : 'Nessun workout'}
                          </span>
                        </span>
                      )}
                    </button>
                    {scegliSubito && (
                      <button type="button" onClick={() => onScegli(l)}
                        aria-label={`Scegli il workout, ${nomeClasse(l.classe_id)} ${oraBreve(l.ora)}, ${etichetta}`}
                        className="basis-full h-8 px-2 rounded-full bg-brand text-black text-[12px] font-black whitespace-nowrap inline-flex items-center justify-center gap-1 hover:brightness-110 active:scale-[.98] transition">
                        <Plus size={14} strokeWidth={2.8} aria-hidden="true" /> Scegli workout
                      </button>
                    )}
                  </div>
                )
              })}
              {azioni && (
                <div className="flex flex-wrap gap-2 lg:flex-col">
                  {!tuttoChiuso && (
                    <button type="button" aria-label={`Chiudi giorno, ${etichetta}`} onClick={() => onChiudiGiorno(g)} className={TASTO_GIORNO}>
                      <CalendarX size={14} aria-hidden="true" /> Chiudi giorno
                    </button>
                  )}
                  {chiusure.length > 0 && (
                    <button type="button" aria-label={`Riapri, ${etichetta}`} onClick={() => onRiapri(g, etichetta)} className={TASTO_GIORNO}>
                      <CalendarCheck size={14} aria-hidden="true" /> Riapri
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>

      {selezione && (
        <div className="sticky bottom-[calc(var(--altezza-navbar)+0.5rem)] z-10">
          <button type="button" disabled={selezione.size === 0} onClick={onAssegnaSelezione}
            className="w-full h-12 rounded-2xl bg-brand text-black font-black shadow-[0_12px_30px_-10px_rgba(0,0,0,.8)] disabled:opacity-50">
            {selezione.size === 0 ? 'Scegli le lezioni' : selezione.size === 1 ? 'Assegna a 1 lezione' : `Assegna a ${selezione.size} lezioni`}
          </button>
        </div>
      )}
    </>
  )
}
