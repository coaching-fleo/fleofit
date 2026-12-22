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
//   · tocco su una seduta → `onApri(indice, rettangolo)` (il builder in Ritocca;
//     nella scheda atleta l'anteprima, che si apre accanto al rettangolo);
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
import { ChevronRight, Lock, MoreHorizontal, Plus } from 'lucide-react'
import { vibraPresa } from '../../lib/aptica'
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

function Seduta({ voce, indice, data, desktop, trascinabile, onApri, onMenu, onPresa, spostata }) {
  // Nel programma dell'atleta (`voce.reale`, ProgrammaMese) alcune sedute non si spostano: lo si dice.
  // `perche`: il motivo per cui ora non si sposta; `fisso`: non si sposterà mai (fatto, gara) → lucchetto.
  const bloccata = voce.reale && !!voce.perche
  const perche = voce.perche
  const fisso = voce.reale && voce.fisso
  const cat = categoriaDi(voce.sections)
  const tono = corsia(cat)
  const titolo = titoloVoce(voce)
  const daCompletare = !voce.reale && sedutaDaCompletare(voce)
  const minuti = strutturaWorkout(voce)?.minuti
  // La sostanza dice già la durata («Corsa 40 min · Z2»): i minuti stimati solo dove manca.
  const sostanza = sostanzaSeduta(voce)
  const sotto = sostanza || `${minuti != null ? `${durata(minuti)} · ` : ''}${ETICHETTE_CATEGORIA[cat] || (cat === 'Event' ? 'Gara' : '')}`
  return (
    // `seduta-spostata`: l'ultima spostata, che il tutorial mostra nel giorno nuovo (capitolo2.js).
    <div data-guida={spostata === `${voce.data}|${voce.seduta}` ? 'seduta-spostata' : undefined}
      onPointerDown={(trascinabile || bloccata) && onPresa ? (e) => onPresa(e, chiaveVoce(voce), bloccata ? perche : null) : undefined}
      style={trascinabile || bloccata ? { touchAction: 'pan-y', WebkitTouchCallout: 'none' } : undefined}
      className={`relative overflow-hidden rounded-xl border flex items-start select-none ${TINTA[cat] || TINTA.Hyrox} ${
        daCompletare ? 'border-dashed border-brand/40' : `border-white/[.06] ${tono.bordo}`} ${trascinabile ? 'cursor-grab active:cursor-grabbing' : ''} ${fisso ? 'opacity-70' : ''}`}>
      <span aria-hidden="true" className={`absolute left-0 inset-y-0 w-1 ${tono.bg}`} />
      {/* `title`: il titolo intero anche dove si tronca; il nome accessibile resta il testo. */}
      {fisso && desktop && <Lock size={12} aria-label={perche} className="absolute right-2 bottom-2 text-gray-500" />}
      <button type="button" data-testid="seduta-mese" title={fisso ? `${titolo} · ${perche}` : titolo} onClick={(e) => onApri(indice, e.currentTarget.getBoundingClientRect())}
        className={`flex-1 min-w-0 text-left pl-3.5 pr-1 ${desktop ? 'py-2' : 'py-2.5'}`}>
        <span className={`block font-extrabold text-white leading-snug line-clamp-2 break-words ${desktop ? 'text-[13px]' : 'text-[14.5px]'}`}>{titolo}</span>
        {voce.fatto
          ? <span className="block mt-0.5 text-[12px] font-bold text-green-500 truncate">Fatto</span>
          : daCompletare
          ? <span className="block mt-0.5 text-[12px] font-bold text-brand truncate">Da completare</span>
          : <span className="block mt-0.5 text-[12px] font-medium text-gray-300 line-clamp-2 break-words">
              {sotto}
            </span>}
      </button>
      {/* `seduta-menu`, `gia-in-calendario`: il tutorial del coach (capitolo2.js) accende il primo che c'è. */}
      <button type="button" aria-label={`Azioni per ${titolo}, ${nomeGiorno(data)}`} onClick={() => onMenu(indice)} data-guida="seduta-menu"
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
    <button type="button" aria-label={`Workout già in calendario, ${nomeGiorno(data)}`} onClick={() => onOccupato(data)} data-guida="gia-in-calendario"
      className={`self-start inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300 font-bold hover:bg-orange-500/20 hover:text-orange-200 transition ${
        desktop ? 'min-h-7 px-2 text-[11px] w-full justify-center' : 'min-h-8 px-2.5 text-[12px]'}`}>
      <span aria-hidden="true" className="w-1.5 h-1.5 shrink-0 rounded-full bg-orange-500" />
      Già in calendario
      <ChevronRight size={13} className="shrink-0" aria-hidden="true" />
    </button>
  )
}

/**
 * Trascinamento col puntatore (18/12/2026), per mouse e dito, al posto del drag
 * nativo dell'HTML: lo stesso codice serve anche il dito, che il drag nativo non ha.
 *  · mouse: parte dopo 6px di movimento; un clic resta un clic;
 *  · dito: parte tenendo premuto 350 ms (prima, muovere = scorrere la pagina);
 *  · con tutti e due, vicino ai bordi la pagina scorre da sola, per arrivare alle altre settimane.
 */
function creaPresa({ onSposta, onBloccata, setSopra }) {
  return (e, chiave, perche) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const tocco = e.pointerType !== 'mouse'
    const el = e.currentTarget
    const x0 = e.clientX, y0 = e.clientY
    let x = x0, y = y0, ghost = null, dx = 0, dy = 0, bersaglio = null, timer = null, giro = null, finito = false
    const fermaScorrere = (ev) => { if (ghost && ev.cancelable) ev.preventDefault() }
    const cerca = () => {
      const g = document.elementFromPoint(x, y)?.closest('[data-giorno]')
      bersaglio = g && g.dataset.pieno !== '1' ? g.dataset.giorno : null
      setSopra(bersaglio)
    }
    const posa = () => { if (ghost) ghost.style.translate = `${x - dx}px ${y - dy}px` }
    const scorri = () => {
      if (!ghost) return
      // Vicino ai bordi la pagina scorre, più veloce quanto più ci si avvicina
      // (fino a ~30px per fotogramma). In fondo tiene conto della tab bar.
      const alto = 140, basso = window.innerHeight - (tocco ? 200 : 140)
      const v = y < alto ? -Math.min(30, 4 + (alto - y) / 4)
        : y > basso ? Math.min(30, 4 + (y - basso) / 4) : 0
      if (v) { window.scrollBy(0, v); cerca() }
      giro = requestAnimationFrame(scorri)
    }
    const avvia = () => {
      if (perche) { fine(); onBloccata?.(perche); return }
      const r = el.getBoundingClientRect()
      dx = x0 - r.left; dy = y0 - r.top
      ghost = el.cloneNode(true)
      Object.assign(ghost.style, { position: 'fixed', left: '0', top: '0', width: `${r.width}px`, zIndex: '200', pointerEvents: 'none',
        opacity: '.95', boxShadow: '0 18px 40px rgba(0,0,0,.55)', transform: tocco ? 'scale(1.04)' : 'none', transition: 'none' })
      document.body.appendChild(ghost)
      el.style.opacity = '.3'
      document.body.style.cursor = 'grabbing'
      if (tocco) vibraPresa()
      posa(); cerca()
      giro = requestAnimationFrame(scorri)
    }
    const muovi = (ev) => {
      x = ev.clientX; y = ev.clientY
      if (!ghost) {
        const d = Math.hypot(x - x0, y - y0)
        if (tocco) { if (d > 8) fine(); return }   // si stava scorrendo
        if (d < 6) return
        avvia()
        if (!ghost) return
      }
      posa(); cerca()
    }
    function fine() {
      if (finito) return
      finito = true
      clearTimeout(timer); cancelAnimationFrame(giro)
      window.removeEventListener('pointermove', muovi)
      window.removeEventListener('pointerup', lascia)
      window.removeEventListener('pointercancel', fine)
      window.removeEventListener('touchmove', fermaScorrere)
      document.body.style.cursor = ''
      el.style.opacity = ''
      if (ghost) {
        ghost.remove()
        // Il clic che segue il rilascio non deve aprire l'allenamento.
        const blocca = (c) => { c.stopPropagation(); c.preventDefault() }
        window.addEventListener('click', blocca, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', blocca, true), 400)
      }
      setSopra(null)
    }
    const lascia = () => { const d = ghost && bersaglio; fine(); if (d) onSposta?.(chiave, d) }
    window.addEventListener('pointermove', muovi)
    window.addEventListener('pointerup', lascia)
    window.addEventListener('pointercancel', fine)
    window.addEventListener('touchmove', fermaScorrere, { passive: false })
    if (tocco) timer = setTimeout(avvia, 350)
  }
}

/** Desktop: una riga per settimana, sette colonne; le sedute si trascinano. */
function Griglia({ settimane, occupate, onOccupato, onApri, onMenu, onAggiungi, onSposta, puoSpostare, onBloccata, spostata }) {
  const [sopra, setSopra] = useState(null)
  const onPresa = creaPresa({ onSposta, onBloccata, setSopra })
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
              <div key={data} data-giorno={data} data-pieno={pieno ? '1' : undefined}
                className={`min-h-[132px] rounded-xl p-1.5 flex flex-col gap-1.5 border transition-colors ${
                  sopra === data ? 'border-brand/60 bg-brand/[.06]' : 'border-white/[.04] bg-black/20'}`}>
                <p className="px-1 flex items-center gap-1.5 text-[12px] font-bold text-gray-400">
                  {format(parseISO(data), 'd MMM', { locale: it })}<Pallino visibile={occupate.has(data)} />
                </p>
                {occupate.has(data) && onOccupato && <GiaInCalendario data={data} desktop onOccupato={onOccupato} />}
                {sedute.map(({ voce, indice }) => (
                  <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} desktop spostata={spostata}
                    trascinabile={!!onSposta && puoSpostare(voce)} onApri={onApri} onMenu={onMenu} onPresa={onSposta ? onPresa : undefined} />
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
function Lista({ settimane, occupate, onOccupato, onApri, onMenu, onAggiungi, onSposta: onSpostaTutti, puoSpostare, onBloccata, trascinaTelefono, spostata }) {
  // Sul telefono si trascina solo dove lo si chiede (il programma dell'atleta);
  // le Settimane dei Modelli restano col loro ⋯ → Sposta.
  const onSposta = trascinaTelefono ? onSpostaTutti : undefined
  const [sopra, setSopra] = useState(null)
  const onPresa = creaPresa({ onSposta, onBloccata, setSopra })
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
            <div key={data} data-giorno={data} data-pieno={sedute.length >= MAX_SEDUTE_GIORNO ? '1' : undefined}
              className={`flex gap-3 border-t border-white/[.06] px-3 py-2.5 transition-colors ${sopra === data ? 'bg-brand/[.10] shadow-[inset_3px_0_0_#f1c517]' : ''}`}>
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
                    <Seduta key={`${voce.data}|${voce.seduta}`} voce={voce} indice={indice} data={data} onApri={onApri} onMenu={onMenu} spostata={spostata}
                      trascinabile={!!onSposta && puoSpostare(voce)} onPresa={onSposta ? onPresa : undefined} />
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
  voci = [], lunedi, settimane = 1, desktop = false, occupate = new Set(), onOccupato, onApri, onMenu, onAggiungi, onSposta, puoSpostare = () => true, onBloccata, trascinaTelefono = false,
  spostata = null,
}) {
  const righe = settimaneDi(voci, lunedi, settimane)
  const props = { settimane: righe, occupate, onOccupato, onApri, onMenu, onAggiungi, spostata }
  return desktop ? <Griglia {...props} onSposta={onSposta} puoSpostare={puoSpostare} onBloccata={onBloccata} /> : <Lista {...props} onSposta={onSposta} puoSpostare={puoSpostare} onBloccata={onBloccata} trascinaTelefono={trascinaTelefono} />
}
