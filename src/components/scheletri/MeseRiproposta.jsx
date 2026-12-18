// MeseRiproposta.jsx — il mese di una riproposta (Scheletri, 16/12/2026, spec §2.3;
// ridisegnato il 18/12/2026 sulle reference del committente).
//
// Tutte le settimane della bozza, con le date vere, UNA SOTTO L'ALTRA: niente
// più scorrere di lato sul telefono («non è bello, non è funzionale»).
//   · telefono: una scheda per settimana («22 dic – 28 dic», «Sett. 1», il
//     totale), i giorni in righe, le sedute come card tinte del colore della
//     categoria, «Aggiungi» accanto;
//   · desktop: una riga per settimana e sette colonne, la prima stretta
//     («Sett. 1»), così le card hanno spazio e il titolo si legge su due righe.
//     Le sedute si TRASCINANO da un giorno all'altro (`onSposta`).
//   · tocco su una seduta → `onApri(indice)` (il builder in Ritocca);
//   · ⋯ su una seduta → `onMenu(indice)` (Ritocca / Sposta / Togli);
//   · + su un giorno con posto (meno di 3 sedute) → `onAggiungi(data)`.
// Un pallino arancione sui giorni in cui qualcuno ha già un workout (`occupate`),
// e l'etichetta «Già in calendario» si tocca: `onOccupato(data)` mostra quali workout ci sono già (18/12/2026).
//
// Solo presentazione: gli indici sono quelli delle voci nella bozza, che è ciò
// che il builder vuole (`/create?riproposta=<id>&voce=<indice>`).

import { useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight, MoreHorizontal, Plus } from 'lucide-react'
import { corsia, categoriaDi } from '../../lib/categorie'
import { ETICHETTE_CATEGORIA, MAX_SEDUTE_GIORNO, sedutaDaCompletare, sostanzaSeduta } from '../../lib/scheletri'
import { chiaveVoce, intervalloSettimana, titoloVoce } from '../../lib/riproposta'
import { etichettaGiorno as nomeGiorno } from '../../lib/dateAssegnazione'
import { strutturaWorkout, oreMinuti } from '../../lib/strutturaAllenamento'

const FMT = 'yyyy-MM-dd'
const INTESTAZIONE = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
// Il fondo tinto della card, come nella reference: classi intere (Tailwind).
const TINTA = {
  Hyrox: 'bg-brand/[.09]', Running: 'bg-running/[.12]', Gym: 'bg-gym/[.10]', Custom: 'bg-custom/[.10]', Event: 'bg-white/[.06]',
}
const TIPO_TRASCINA = 'application/x-pushfit-seduta'

const durata = (minuti) => {
  const t = oreMinuti(minuti)
  return `${t.valore}${t.unita ? ` ${t.unita}` : ''}`
}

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
    const giorni = Array.from({ length: 7 }, (_, g) => {
      const data = format(addDays(inizio, 7 * s + g), FMT)
      return { data, sedute: perData.get(data) || [] }
    })
    // Il totale della settimana: solo con almeno una durata stimata (mai un numero inventato).
    const minuti = giorni.flatMap(g => g.sedute).map(({ voce }) => strutturaWorkout(voce)?.minuti).filter(m => m != null)
    return { lunedi: primo, giorni, totale: minuti.length ? minuti.reduce((a, b) => a + b, 0) : null }
  })
}

function Totale({ minuti }) {
  if (minuti == null) return null
  return <p className="text-[12.5px] font-semibold text-gray-400">Totale: <span className="text-white font-extrabold">{durata(minuti)}</span></p>
}

function Seduta({ voce, indice, data, desktop, trascinabile, onApri, onMenu }) {
  const cat = categoriaDi(voce.sections)
  const tono = corsia(cat)
  const titolo = titoloVoce(voce)
  const daCompletare = sedutaDaCompletare(voce)
  const minuti = strutturaWorkout(voce)?.minuti
  // La sostanza dice già la durata («Corsa 40 min · Z2»): i minuti stimati solo dove manca.
  const sostanza = sostanzaSeduta(voce)
  const sotto = sostanza || `${minuti != null ? `${durata(minuti)} · ` : ''}${ETICHETTE_CATEGORIA[cat]}`
  return (
    <div draggable={trascinabile || undefined}
      onDragStart={trascinabile ? (e) => { e.dataTransfer.setData(TIPO_TRASCINA, chiaveVoce(voce)); e.dataTransfer.effectAllowed = 'move' } : undefined}
      className={`relative overflow-hidden rounded-xl border flex items-start ${TINTA[cat] || TINTA.Hyrox} ${
        daCompletare ? 'border-dashed border-brand/40' : `border-white/[.06] ${tono.bordo}`} ${trascinabile ? 'cursor-grab active:cursor-grabbing' : ''}`}>
      <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-1 ${tono.bg}`} />
      {/* `title`: il titolo intero anche dove si tronca; il nome accessibile resta il testo. */}
      <button type="button" data-testid="seduta-mese" title={titolo} onClick={() => onApri(indice)}
        className={`flex-1 min-w-0 text-left pl-3.5 pr-1 ${desktop ? 'py-2' : 'py-2.5'}`}>
        <span className={`block font-extrabold text-white leading-snug line-clamp-2 break-words ${desktop ? 'text-[13px]' : 'text-[14.5px]'}`}>{titolo}</span>
        {daCompletare
          ? <span className="block mt-0.5 text-[12px] font-bold text-brand truncate">Da completare</span>
          : <span className="block mt-0.5 text-[12px] font-medium text-gray-300 line-clamp-2 break-words">
              {sotto}
            </span>}
      </button>
      <button type="button" aria-label={`Azioni per ${titolo}, ${nomeGiorno(data)}`} onClick={() => onMenu(indice)}
        className={`shrink-0 rounded-full flex items-center justify-center text-gray-400 hover:text-white ${desktop ? 'w-7 h-8 mt-0.5' : 'w-10 h-10 mt-0.5'}`}>
        <MoreHorizontal size={desktop ? 15 : 17} aria-hidden="true" />
      </button>
    </div>
  )
}

// `piccolo`: sul telefono, accanto a sedute già messe, solo il «+» (come nella reference).
function Aggiungi({ data, desktop, piccolo, onAggiungi }) {
  return (
    <button type="button" aria-label={`Aggiungi seduta, ${nomeGiorno(data)}`} onClick={() => onAggiungi(data)}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl text-gray-500 hover:text-white transition ${
        desktop ? 'w-full h-8 border border-dashed border-white/[.08] hover:border-white/25'
          : piccolo ? 'w-10 h-10 shrink-0 rounded-full border border-dashed border-white/[.1] hover:border-white/25'
            : 'min-h-11 px-2 text-[13.5px] font-bold'}`}>
      <Plus size={desktop ? 14 : 16} aria-hidden="true" />{!desktop && !piccolo && 'Aggiungi'}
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

// Un giorno in cui qualcuno ha già un workout: un'etichetta arancione che si vede e si
// capisce, «Già in calendario ›» (il pallino da solo non diceva che si poteva toccare).
function GiaInCalendario({ data, desktop, onOccupato }) {
  return (
    <button type="button" aria-label={`Workout già in calendario, ${nomeGiorno(data)}`} onClick={() => onOccupato(data)}
      className={`self-start inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300 font-bold hover:bg-orange-500/20 hover:text-orange-200 transition ${
        desktop ? 'min-h-7 px-2 text-[11px] w-full justify-center' : 'min-h-8 px-2.5 text-[12px]'}`}>
      <span aria-hidden="true" className="w-1.5 h-1.5 shrink-0 rounded-full bg-orange-500" />
      Già in calendario
      <ChevronRight size={13} className="shrink-0" aria-hidden="true" />
    </button>
  )
}

/** Desktop: una riga per settimana, sette colonne; le sedute si trascinano. */
function Griglia({ settimane, occupate, onOccupato, onApri, onMenu, onAggiungi, onSposta, puoSpostare }) {
  const [sopra, setSopra] = useState(null)
  const accetta = (e) => [...(e.dataTransfer?.types || [])].includes(TIPO_TRASCINA)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] gap-2 px-2">
        <span />
        {INTESTAZIONE.map(g => <span key={g} className="px-1 text-[11px] font-black uppercase tracking-[.1em] text-gray-400">{g}</span>)}
      </div>
      {settimane.map((s, i) => (
        <section key={s.lunedi} aria-label={`Settimana ${i + 1}`}
          className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] gap-2 rounded-2xl border border-white/[.06] bg-white/[.02] p-2">
          <div className="pt-1 px-1 flex flex-col gap-1.5">
            <span className="self-start rounded-full bg-white text-black text-[11px] font-black px-2 py-0.5 whitespace-nowrap">Sett. {i + 1}</span>
            <p className="text-[11px] font-semibold text-muted leading-tight">{intervalloSettimana(s.lunedi)}</p>
            {s.totale != null && <p className="text-[11px] font-bold text-gray-300 leading-tight">{durata(s.totale)}</p>}
          </div>
          {s.giorni.map(({ data, sedute }) => {
            const pieno = sedute.length >= MAX_SEDUTE_GIORNO
            return (
              <div key={data} data-giorno={data}
                onDragOver={(e) => { if (!pieno && accetta(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sopra !== data) setSopra(data) } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSopra(x => (x === data ? null : x)) }}
                onDrop={(e) => {
                  const chiave = e.dataTransfer.getData(TIPO_TRASCINA)
                  setSopra(null)
                  if (chiave && !pieno) { e.preventDefault(); onSposta?.(chiave, data) }
                }}
                className={`min-h-[132px] rounded-xl p-1.5 flex flex-col gap-1.5 border transition-colors ${
                  sopra === data ? 'border-brand/60 bg-brand/[.06]' : 'border-white/[.04] bg-black/20'}`}>
                <p className="px-1 flex items-center gap-1.5 text-[12px] font-bold text-gray-400">
                  {format(parseISO(data), 'd MMM', { locale: it })}<Pallino visibile={occupate.has(data)} />
                </p>
                {occupate.has(data) && onOccupato && <GiaInCalendario data={data} desktop onOccupato={onOccupato} />}
                {sedute.map(({ voce, indice }) => (
                  <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} desktop
                    trascinabile={!!onSposta && puoSpostare(voce)} onApri={onApri} onMenu={onMenu} />
                ))}
                {!pieno && <Aggiungi data={data} desktop onAggiungi={onAggiungi} />}
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

/** Telefono: le settimane una sotto l'altra, i giorni in righe (la reference del committente). */
function Lista({ settimane, occupate, onOccupato, onApri, onMenu, onAggiungi }) {
  return (
    <div className="flex flex-col gap-4">
      {settimane.map((s, i) => (
        <section key={s.lunedi} aria-label={`Settimana ${i + 1}`}
          className="rounded-[20px] bg-white/[.025] border border-white/[.06] overflow-hidden">
          <header className="px-4 pt-3.5 pb-3 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-black text-white">{intervalloSettimana(s.lunedi)}</h3>
              <span className="rounded-full bg-white text-black text-[11px] font-black uppercase tracking-[.04em] px-2 py-0.5">Sett. {i + 1}</span>
            </div>
            <Totale minuti={s.totale} />
          </header>
          {s.giorni.map(({ data, sedute }) => (
            <div key={data} className="flex gap-3 border-t border-white/[.06] px-3 py-2.5">
              <div className="w-11 shrink-0 pt-1 flex flex-col items-center">
                <span className="text-[11px] font-bold uppercase tracking-[.06em] text-gray-400">{format(parseISO(data), 'EEE', { locale: it })}</span>
                <span className="flex items-center gap-1 text-[18px] font-black text-white leading-tight">
                  {format(parseISO(data), 'd')}<Pallino visibile={occupate.has(data)} />
                </span>
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-2">
              {occupate.has(data) && onOccupato && <GiaInCalendario data={data} onOccupato={onOccupato} />}
              <div className="flex gap-3">
              {sedute.length === 0 ? (
                <div className="flex-1 min-w-0 flex items-center justify-between">
                  <p className="text-[13.5px] font-semibold text-[#5b6070]">Riposo</p>
                  <Aggiungi data={data} onAggiungi={onAggiungi} />
                </div>
              ) : (<>
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  {sedute.map(({ voce, indice }) => (
                    <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} onApri={onApri} onMenu={onMenu} />
                  ))}
                </div>
                {sedute.length < MAX_SEDUTE_GIORNO && <div className="self-center"><Aggiungi data={data} piccolo onAggiungi={onAggiungi} /></div>}
              </>)}
              </div>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

export default function MeseRiproposta({
  voci = [], lunedi, settimane = 1, desktop = false, occupate = new Set(), onOccupato, onApri, onMenu, onAggiungi, onSposta, puoSpostare = () => true,
}) {
  const righe = settimaneDi(voci, lunedi, settimane)
  const props = { settimane: righe, occupate, onOccupato, onApri, onMenu, onAggiungi }
  return desktop ? <Griglia {...props} onSposta={onSposta} puoSpostare={puoSpostare} /> : <Lista {...props} />
}
