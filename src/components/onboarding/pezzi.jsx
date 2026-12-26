// I pezzi dell'iscrizione guidata (10/12/2026). Stessi stili dell'app: pozzetto
// #111, bordo #333, focus giallo, raggi 24/16/12, testo mai sotto 16px negli
// input (niente zoom su iOS).

import { useRef, useState } from 'react'
import { differenceInYears } from 'date-fns'
import { Check, ChevronLeft, Camera, User } from 'lucide-react'
import { apriAccordo, apriTermini } from '../../lib/informativa'

export const SECONDARIO = 'w-full py-3 text-gray-400 font-semibold rounded-xl hover:text-white transition'
export const ETICHETTA = 'block text-[11px] font-bold uppercase tracking-[.1em] text-muted pl-1 mb-2'

/**
 * La freccia indietro. 🔴 Il testo «Indietro» (nascosto alla vista) non è
 * cosmetica: il tasto indietro di Android tocca, in una schermata fuori da
 * `#root`, il bottone che dice esattamente «Indietro» (`src/lib/indietroAndroid.js`).
 * Con la sola icona non lo troverebbe.
 */
export function TastoIndietro({ onClick, nascosto = false }) {
  if (nascosto) return <span className="w-11 h-11 shrink-0" aria-hidden="true" />
  return (
    <button type="button" onClick={onClick} aria-label="Indietro"
      className="w-11 h-11 shrink-0 rounded-full bg-[#1e1e1e] border border-[#333] flex items-center justify-center text-gray-400 hover:text-white active:scale-95 transition">
      <ChevronLeft size={22} aria-hidden="true" />
      <span className="sr-only">Indietro</span>
    </button>
  )
}

export function Errore({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-xl bg-red-500/[.08] border border-red-500/30 text-red-400 text-sm font-medium px-3.5 py-2.5">
      {children}
    </p>
  )
}

/**
 * Su una casella già piena il numero si seleziona, così scrivendo si sostituisce:
 * col cursore accanto a «12» una cifra in più traboccherebbe nella casella dopo.
 * Due volte: subito, per il salto automatico, e un attimo dopo, perché su iOS il
 * tocco rimette il cursore dopo il `focus`. Una casella a metà non si seleziona.
 */
const selezionaPiena = (e) => {
  const casella = e.currentTarget
  const seleziona = () => {
    if (document.activeElement === casella && casella.value.length === casella.placeholder.length) casella.select()
  }
  seleziona()
  setTimeout(seleziona, 0)
}

/**
 * La data di nascita in tre caselle, GG · MM · AAAA, con la tastiera numerica:
 * si scrive di fila e il cursore salta da solo. Al posto del calendario nativo,
 * che per una data di trent'anni fa vuol dire trecentosessanta tocchi indietro.
 * Scrive `dob` (yyyy-MM-dd) solo quando la data è completa; una data impossibile
 * (31/02) diventa 'x', che `erroreProfilo` legge come «Controlla la data».
 * `nelModulo`: in «Modifica profilo», coi colori degli altri campi della modale e
 * senza etichette né aiuto. 🔴 Lì la data è facoltativa e vuota vuol dire
 * «toglila»: una data a metà diventa 'x' invece di '', o il salvataggio
 * cancellerebbe in silenzio quella che c'era.
 */
export function CampoData({ dob, setDob, onInvio, autoFocus = false, nelModulo = false }) {
  const [a0, m0, g0] = /^\d{4}-\d{2}-\d{2}$/.test(dob || '') ? dob.split('-') : ['', '', '']
  const [gg, setGg] = useState(g0)
  const [mm, setMm] = useState(m0)
  const [aa, setAa] = useState(a0)
  const rGg = useRef(null), rMm = useRef(null), rAa = useRef(null)

  const scrivi = (g, m, a) => {
    if (g.length < 1 || m.length < 1 || a.length < 4) return setDob(nelModulo && (g || m || a) ? 'x' : '')
    const iso = `${a}-${m.padStart(2, '0')}-${g.padStart(2, '0')}`
    const d = new Date(iso + 'T00:00:00')
    const valida = !Number.isNaN(d.getTime()) && d.getDate() === Number(g) && d.getMonth() + 1 === Number(m)
    setDob(valida ? iso : 'x')
  }
  const solo = (v, n) => v.replace(/\D/g, '').slice(0, n)
  // Le cifre in più traboccano nella casella dopo: si può scrivere «12041990»
  // di fila (o incollarlo) anche se il cursore non ha fatto in tempo a saltare.
  const riempi = (cifre, da) => {
    const v = [gg, mm, aa]
    const cap = [2, 2, 4]
    let resto = cifre, k = da
    v[k] = resto.slice(0, cap[k]); resto = resto.slice(cap[k])
    while (resto && k < 2) { k++; v[k] = resto.slice(0, cap[k]); resto = resto.slice(cap[k]) }
    setGg(v[0]); setMm(v[1]); setAa(v[2]); scrivi(v[0], v[1], v[2])
    const pieno = v[k].length === cap[k]
    const prossimo = pieno && k < 2 ? k + 1 : k
    if (prossimo !== da) [rGg, rMm, rAa][prossimo].current?.focus()
  }

  const base = `block min-w-0 w-full appearance-none border text-white text-center tabular-nums focus:outline-none focus:border-brand transition-colors text-base rounded-xl ${
    nelModulo ? 'bg-[#2a2a2a] border-[#383838] placeholder-gray-500 py-3' : 'bg-[#111] border-[#333] placeholder:text-gray-600 h-12 font-semibold'}`
  const indietro = (e, valore, prima) => { if (e.key === 'Backspace' && !valore) prima?.current?.focus() }

  let eta = null
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) {
    const n = differenceInYears(new Date(), new Date(dob + 'T00:00:00'))
    if (n >= 0 && n <= 110) eta = n
  }

  return (
    <div>
      <div className="grid grid-cols-[1fr_1fr_1.6fr] gap-2.5">
        <label className="min-w-0">
          {!nelModulo && <span className={ETICHETTA}>Giorno</span>}
          <input ref={rGg} value={gg} placeholder="GG" inputMode="numeric" pattern="[0-9]*" autoComplete="bday-day"
            aria-label="Giorno di nascita" onFocus={selezionaPiena} enterKeyHint="next" autoFocus={autoFocus} className={base}
            onChange={(e) => riempi(solo(e.target.value, 8), 0)} />
        </label>
        <label className="min-w-0">
          {!nelModulo && <span className={ETICHETTA}>Mese</span>}
          <input ref={rMm} value={mm} placeholder="MM" inputMode="numeric" pattern="[0-9]*" autoComplete="bday-month"
            aria-label="Mese di nascita" onFocus={selezionaPiena} enterKeyHint="next" className={base}
            onKeyDown={(e) => indietro(e, mm, rGg)}
            onChange={(e) => riempi(solo(e.target.value, 6), 1)} />
        </label>
        <label className="min-w-0">
          {!nelModulo && <span className={ETICHETTA}>Anno</span>}
          <input ref={rAa} value={aa} placeholder="AAAA" inputMode="numeric" pattern="[0-9]*" autoComplete="bday-year"
            aria-label="Anno di nascita" onFocus={selezionaPiena} enterKeyHint="done" className={base}
            onKeyDown={(e) => { indietro(e, aa, rMm); if (e.key === 'Enter') onInvio?.() }}
            onChange={(e) => riempi(solo(e.target.value, 4), 2)} />
        </label>
      </div>
      {!nelModulo && (
        <p className="text-muted text-sm mt-3 pl-1 h-5" aria-live="polite">
          {eta !== null ? <>Hai <span className="text-white font-bold">{eta} anni</span></> : 'Serve per iscriversi: almeno 14 anni.'}
        </p>
      )}
    </div>
  )
}

/** Un numero con la sua unità: peso o altezza. Vuoto = non detto. */
export function CampoMisura({ id, etichetta, unita, valore, onCambia, placeholder, inputMode = 'decimal', onInvio, autoFocus = false, inputRef }) {
  return (
    <label htmlFor={id} className="block min-w-0 border focus-within:border-brand transition-colors cursor-text bg-[#111] border-[#333] rounded-2xl p-3.5">
      <span className={ETICHETTA}>{etichetta}</span>
      <span className="flex items-baseline gap-1.5">
        <input id={id} ref={inputRef} aria-label={etichetta} type="text" inputMode={inputMode} placeholder={placeholder}
          value={valore} onChange={(e) => onCambia(e.target.value)} autoFocus={autoFocus}
          enterKeyHint={onInvio ? 'done' : 'next'}
          onKeyDown={(e) => { if (e.key === 'Enter') onInvio?.() }}
          className="min-w-0 w-full bg-transparent text-white leading-none font-black tracking-tight tabular-nums focus:outline-none placeholder:text-[#3a3a3a] text-2xl" />
        <span className="text-muted font-bold shrink-0 text-sm">{unita}</span>
      </span>
    </label>
  )
}

/** La foto, tonda, con la macchina fotografica gialla. */
export function CampoFoto({ photoPreview, setPhotoPreview, onCambia, misura = 128, testo = true }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <label className="relative shrink-0 cursor-pointer group" style={{ width: misura, height: misura }}>
        <span className="w-full h-full rounded-full bg-[#1e1e1e] border-2 border-[#333] group-hover:border-brand transition-colors flex items-center justify-center overflow-hidden">
          {photoPreview
            ? <img src={photoPreview} alt="La tua foto" className="w-full h-full object-cover" onError={() => setPhotoPreview(null)} />
            : <User size={Math.round(misura * 0.45)} className="text-gray-400" />}
        </span>
        <span className="absolute bottom-0.5 right-0.5 bg-brand w-10 h-10 rounded-full flex items-center justify-center shadow-lg">
          <Camera size={18} className="text-black" />
        </span>
        <input type="file" accept="image/*" className="hidden" onChange={onCambia} aria-label="Foto profilo" />
      </label>
      {testo && <p className="text-muted text-sm">{photoPreview ? 'Tocca per cambiarla' : 'Tocca per scegliere una foto'}</p>}
    </div>
  )
}

/**
 * Una casella legale: testo + link a una pagina. Il link è un blocco unico
 * (`inline-block`): va a capo tutto insieme, mai lasciando «l'» o «i» da soli in
 * fondo alla riga. Va a capo dentro solo se la riga intera non basta (320px).
 */
function CasellaLegale({ spuntata, onCambia, prima, link, onApri }) {
  return (
    <label className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${spuntata ? 'bg-brand/10 border-brand/40' : 'bg-[#111] border-[#333]'}`}>
      <input type="checkbox" checked={spuntata} onChange={(e) => onCambia(e.target.checked)} className="sr-only peer" />
      <span aria-hidden="true"
        className={`mt-0.5 w-5 h-5 shrink-0 rounded-md border flex items-center justify-center transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${spuntata ? 'bg-brand border-brand' : 'border-[#555]'}`}>
        {spuntata && <Check size={14} strokeWidth={3} className="text-black" />}
      </span>
      <span className="text-sm text-gray-200 leading-relaxed min-w-0">
        {prima}{' '}
        <button type="button" onClick={(e) => { e.preventDefault(); onApri() }}
          className="inline-block text-left text-brand font-semibold underline underline-offset-2">
          {link}
        </button>
      </span>
    </label>
  )
}

/** L'accordo sul trattamento dei dati: obbligatorio per coach e centro. */
export function CasellaAccordo({ accordo, setAccordo }) {
  return <CasellaLegale spuntata={accordo} onCambia={setAccordo} onApri={apriAccordo}
    prima="Ho letto e accetto" link={<>l’accordo sul trattamento dei&nbsp;dati</>} />
}

/** I termini e condizioni: obbligatori per tutti, atleti compresi. */
export function CasellaTermini({ termini, setTermini }) {
  return <CasellaLegale spuntata={termini} onCambia={setTermini} onApri={apriTermini}
    prima="Ho letto e accetto" link={<>i termini e&nbsp;condizioni</>} />
}
