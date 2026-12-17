// MeseRiproposta.jsx — il mese di una riproposta (Scheletri, 16/12/2026, spec §2.3).
//
// Tutte le settimane della bozza, con le date vere. Sul desktop una riga per
// settimana e sette colonne, tutto in una schermata; sul telefono una settimana
// per schermata, che scorre di lato (scroll-snap). Ogni seduta col colore della
// sua categoria e la riga di sostanza; il riposo è vuoto.
//   · tocco su una seduta → `onApri(indice)` (il builder in Ritocca);
//   · ⋯ su una seduta → `onMenu(indice)` (Ritocca / Togli);
//   · + su un giorno con posto (meno di 3 sedute) → `onAggiungi(data)`.
// Un pallino arancione sui giorni in cui qualcuno ha già un workout (`occupate`).
//
// Solo presentazione: gli indici sono quelli delle voci nella bozza, che è ciò
// che il builder vuole (`/create?riproposta=<id>&voce=<indice>`).

import { addDays, format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { MoreHorizontal, Plus } from 'lucide-react'
import { corsia, categoriaDi } from '../../lib/categorie'
import { ETICHETTE_CATEGORIA, MAX_SEDUTE_GIORNO, sedutaDaCompletare, sostanzaSeduta } from '../../lib/scheletri'
import { intervalloSettimana, titoloVoce } from '../../lib/riproposta'
import { etichettaGiorno as nomeGiorno } from '../../lib/dateAssegnazione'

const FMT = 'yyyy-MM-dd'
const INTESTAZIONE = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

/** Le settimane della bozza: per ognuna sette giorni con le loro sedute (e l'indice nella bozza). */
function settimaneDi(voci, lunedi, settimane) {
  const perData = new Map()
  voci.forEach((voce, indice) => {
    if (!perData.has(voce.data)) perData.set(voce.data, [])
    perData.get(voce.data).push({ voce, indice })
  })
  for (const l of perData.values()) l.sort((a, b) => a.voce.seduta - b.voce.seduta)
  const inizio = parseISO(lunedi)
  return Array.from({ length: settimane }, (_, s) => {
    const primo = format(addDays(inizio, 7 * s), FMT)
    return {
      lunedi: primo,
      giorni: Array.from({ length: 7 }, (_, g) => {
        const data = format(addDays(inizio, 7 * s + g), FMT)
        return { data, sedute: perData.get(data) || [] }
      }),
    }
  })
}

function Seduta({ voce, indice, data, compatta, onApri, onMenu }) {
  const cat = categoriaDi(voce.sections)
  const tono = corsia(cat)
  const titolo = titoloVoce(voce)
  const daCompletare = sedutaDaCompletare(voce)
  return (
    <div className={`relative overflow-hidden rounded-[14px] border bg-white/[.035] flex items-center ${
      daCompletare ? 'border-dashed border-brand/40' : `border-white/[.07] ${tono.bordo}`}`}>
      <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-[3px] ${tono.bg}`} />
      {/* `title`: nella griglia del desktop il titolo si tronca; il nome accessibile resta il testo. */}
      <button type="button" data-testid="seduta-mese" title={titolo} onClick={() => onApri(indice)}
        className={`flex-1 min-w-0 text-left ${compatta ? 'pl-2.5 pr-1 py-1.5' : 'min-h-12 pl-3.5 pr-1 py-2'}`}>
        <span className={`block font-extrabold text-white truncate ${compatta ? 'text-[12.5px]' : 'text-[14px]'}`}>{titolo}</span>
        {daCompletare
          ? <span className="block text-[11.5px] font-bold text-brand truncate">Da completare</span>
          : <span className="block text-[11.5px] font-medium text-muted truncate">{sostanzaSeduta(voce) || ETICHETTE_CATEGORIA[cat]}</span>}
      </button>
      <button type="button" aria-label={`Azioni per ${titolo}, ${nomeGiorno(data)}`} onClick={() => onMenu(indice)}
        className={`shrink-0 rounded-full flex items-center justify-center text-muted hover:text-white ${compatta ? 'w-8 h-8' : 'w-10 h-10 mr-0.5'}`}>
        <MoreHorizontal size={compatta ? 15 : 17} aria-hidden="true" />
      </button>
    </div>
  )
}

function Aggiungi({ data, compatta, onAggiungi }) {
  return (
    <button type="button" aria-label={`Aggiungi seduta, ${nomeGiorno(data)}`} onClick={() => onAggiungi(data)}
      className={`inline-flex items-center justify-center gap-1 rounded-full text-gray-400 bg-white/[.04] border border-dashed border-white/[.1]
                  hover:text-white hover:border-white/25 transition ${compatta ? 'w-full h-8' : 'min-h-9 px-3 text-[12.5px] font-bold self-start'}`}>
      <Plus size={14} aria-hidden="true" />{!compatta && 'Aggiungi'}
    </button>
  )
}

function Pallino({ visibile }) {
  if (!visibile) return null
  return (
    <span className="inline-flex items-center">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-orange-500" />
      <span className="sr-only">qualcuno ha già un workout</span>
    </span>
  )
}

/** Desktop: una riga per settimana, sette colonne. */
function Griglia({ settimane, occupate, onApri, onMenu, onAggiungi }) {
  return (
    <div className="rounded-[20px] border border-white/[.06] bg-white/[.02] p-3">
      <div className="grid grid-cols-[88px_repeat(7,minmax(0,1fr))] gap-2 px-1 pb-2">
        <span />
        {INTESTAZIONE.map(g => <span key={g} className="text-[11px] font-black uppercase tracking-[.1em] text-gray-400">{g}</span>)}
      </div>
      <div className="flex flex-col gap-2">
        {settimane.map((s, i) => (
          <section key={s.lunedi} aria-label={`Settimana ${i + 1}`} className="grid grid-cols-[88px_repeat(7,minmax(0,1fr))] gap-2">
            <div className="pt-1.5 px-1">
              <p className="text-[12px] font-black text-white">Settimana {i + 1}</p>
              <p className="text-[11px] font-semibold text-muted">{intervalloSettimana(s.lunedi)}</p>
            </div>
            {s.giorni.map(({ data, sedute }) => (
              <div key={data} className="min-h-[92px] rounded-[14px] bg-white/[.02] border border-white/[.05] p-1.5 flex flex-col gap-1.5">
                <p className="px-1 flex items-center gap-1.5 text-[11.5px] font-bold text-gray-400">
                  {format(parseISO(data), 'd MMM', { locale: it })}<Pallino visibile={occupate.has(data)} />
                </p>
                {sedute.map(({ voce, indice }) => (
                  <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} compatta onApri={onApri} onMenu={onMenu} />
                ))}
                {sedute.length < MAX_SEDUTE_GIORNO && <Aggiungi data={data} compatta onAggiungi={onAggiungi} />}
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Telefono: una settimana per schermata, che scorre di lato. */
function Scorrevole({ settimane, occupate, onApri, onMenu, onAggiungi }) {
  return (
    <div className="-mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar">
      {settimane.map((s, i) => (
        <section key={s.lunedi} aria-label={`Settimana ${i + 1}`}
          className="snap-start shrink-0 w-full rounded-[20px] bg-white/[.02] border border-white/[.05] p-3 flex flex-col gap-2">
          <div className="px-1 flex items-baseline justify-between gap-2">
            <h3 className="text-[14px] font-black text-white">Settimana {i + 1}</h3>
            <p className="text-[12px] font-semibold text-muted">{intervalloSettimana(s.lunedi)}{settimane.length > 1 ? ` · ${i + 1}/${settimane.length}` : ''}</p>
          </div>
          {s.giorni.map(({ data, sedute }) => (
            <div key={data} className="flex gap-3 border-t border-white/[.05] pt-2">
              <p className="w-[58px] shrink-0 pt-1.5 flex items-start gap-1.5 text-[12.5px] font-bold text-gray-400 capitalize">
                {format(parseISO(data), 'EEE d', { locale: it })}<Pallino visibile={occupate.has(data)} />
              </p>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                {sedute.length === 0 && <p className="pt-1.5 text-[13px] font-semibold text-[#5b6070]">Riposo</p>}
                {sedute.map(({ voce, indice }) => (
                  <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} onApri={onApri} onMenu={onMenu} />
                ))}
                {sedute.length < MAX_SEDUTE_GIORNO && <Aggiungi data={data} onAggiungi={onAggiungi} />}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

export default function MeseRiproposta({ voci = [], lunedi, settimane = 1, desktop = false, occupate = new Set(), onApri, onMenu, onAggiungi }) {
  const righe = settimaneDi(voci, lunedi, settimane)
  const props = { settimane: righe, occupate, onApri, onMenu, onAggiungi }
  return desktop ? <Griglia {...props} /> : <Scorrevole {...props} />
}
