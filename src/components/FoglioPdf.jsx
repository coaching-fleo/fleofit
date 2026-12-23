import { useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, RotateCcw, X } from 'lucide-react'
import {
  BOLLA_MODALE, BOTTONE_BRAND, BOTTONE_QUIETO, CARTA_MODALE, LABEL, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA,
} from '../lib/stiliCard'
import { GLOSSARIO_BASE, intestazioneCoach, LIMITI_PDF, scelteWorkout, testoPerPdf } from '../lib/templatePdf'
import { chiudiTastieraSuInvio } from '../useTastiera'
import { vibraScelta } from '../lib/aptica'
import Logo from './Logo'

const CAMPO = 'w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] text-white ' +
  'placeholder-[#5b6070] focus:outline-none focus:border-brand'

/**
 * Il PDF in piccolo, che cambia mentre il coach scrive. È HTML, non jspdf:
 * la libreria pesa e serve solo a chi esporta (CLAUDE.md §9). L'ordine e i
 * colori sono quelli di `buildPDFDoc` (WorkoutDetail).
 */
function AnteprimaPdf({ glossario, glossarioTesto, titolo, ...testi }) {
  // Come nel PDF vero: le emoji, che il suo font non ha, non si vedono nemmeno qui.
  const [nome, contatti, note] = [testi.nome, testi.contatti, testi.note].map(testoPerPdf)
  return (
    <div role="group" aria-label="Anteprima del PDF"
      className="rounded-xl bg-[#171717] border border-white/[.12] p-3.5 text-left flex flex-col gap-2">
      <div className="min-w-0">
        <p className="flex items-center flex-wrap gap-x-1 gap-y-0.5 text-[11px] text-gray-400">
          <Logo altezza={9} />
          <span className="break-words min-w-0">{intestazioneCoach(nome).trim()}</span>
        </p>
        {contatti.trim() && <p className="mt-0.5 text-[10px] text-gray-400 break-words line-clamp-2">{contatti.trim()}</p>}
      </div>
      <p className="text-[12px] text-gray-200 truncate">{titolo || 'Il tuo workout'}</p>
      <div aria-hidden="true" className="flex flex-col gap-1.5 border-t border-white/10 pt-2">
        <span className="h-1.5 w-1/3 rounded-full bg-white/20" />
        <span className="h-1.5 w-3/4 rounded-full bg-white/10" />
        <span className="h-1.5 w-2/3 rounded-full bg-white/10" />
      </div>
      {note.trim() && (
        <div className="border-t border-white/10 pt-2">
          <p className="text-[9.5px] font-bold text-brand">NOTE AGGIUNTIVE</p>
          <p className="mt-0.5 text-[10px] leading-snug text-gray-300 whitespace-pre-line break-words line-clamp-3">{note.trim()}</p>
        </div>
      )}
      {glossario && glossarioTesto.trim() && (
        <div className="border-t border-white/10 pt-2">
          <p className="text-[9px] font-bold text-gray-500">GLOSSARIO</p>
          <p className="text-[9px] leading-snug text-gray-500 break-words line-clamp-2">{testoPerPdf(glossarioTesto).trim()}</p>
        </div>
      )}
    </div>
  )
}

/**
 * «PDF delle schede»: nome, contatti, note aggiuntive e glossario del coach, la
 * BASE di tutti i suoi PDF (src/lib/templatePdf.js). Si apre dalle Impostazioni
 * e, una volta sola, dopo il primo workout creato (`primaVolta`, PropostaPdf.jsx):
 * lì cambiano titolo e testo, e «Annulla» diventa «Non ora».
 *
 * Con `base` è «PDF di questo workout» (dal builder): note e glossario partono
 * dalla base e si cambiano solo lì. Nome e contatti si vedono nell'anteprima.
 *
 * Sola presentazione, come gli altri Fogli: niente `supabase` qui. Salva chi
 * lo apre (`onSalva(valori)` → `{ errore }`); con un errore il foglio resta
 * aperto, con il testo scritto, e lo mostra. `onChiudi(salvato)`.
 *
 * `valori.campiNuovi === false`: il database non ha ancora contatti e
 * glossario. I campi non si vedono e non si salvano. `campoTesto === false`:
 * manca solo il testo del glossario.
 *
 * ⚠️ Il tasto indietro di Android lo chiude perché ha la X «Chiudi»
 * (src/lib/indietroAndroid.js).
 */
export function FoglioPdf({ valori, nomeAccount, titolo, primaVolta = false, base = null, onSalva, onChiudi }) {
  const campiNuovi = valori?.campiNuovi !== false
  const [nome, setNome] = useState(valori?.nome || '')
  const [contatti, setContatti] = useState(valori?.contatti || '')
  const [note, setNote] = useState(valori?.note || '')
  const campoTesto = campiNuovi && valori?.campoTesto !== false
  const [glossario, setGlossario] = useState(valori?.glossario !== false)
  const [glossarioTesto, setGlossarioTesto] = useState(valori?.glossarioTesto || GLOSSARIO_BASE)
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState(null)

  const salva = async () => {
    if (salvando) return
    setSalvando(true)
    setErrore(null)
    const esito = await onSalva(base ? { note, glossario, glossarioTesto } : {
      nome, note, ...(campiNuovi ? { contatti, glossario } : {}), ...(campoTesto ? { glossarioTesto } : {}),
    })
    if (esito?.errore) {
      setErrore(esito.errore)
      setSalvando(false)
      return
    }
    onChiudi(true)
  }
  const chiudi = () => { if (!salvando) onChiudi(false) }

  const intestazione = base ? 'PDF di questo workout' : primaVolta ? 'Il PDF dei tuoi workout' : 'PDF delle schede'
  const diversoDallaBase = !!base && scelteWorkout(base, { note, glossario, glossarioTesto }) !== null
  const tornaAllaBase = () => {
    vibraScelta()
    setNote(base.note || '')
    setGlossario(base.glossario)
    setGlossarioTesto(base.glossarioTesto || GLOSSARIO_BASE)
  }

  return createPortal(
    // Il fondo non chiude la proposta: si vede una volta sola, e un tocco
    // distratto la farebbe sparire per sempre.
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in"
      onClick={primaVolta ? undefined : chiudi}>
      <div role="dialog" aria-modal="true" aria-label={intestazione}
        className={`${CARTA_MODALE} relative max-h-[calc(100dvh-2*var(--margine-alto)-1rem)]`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={chiudi}
          className="tocco-ampio absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#26262a] flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>

        {/* Scorre il corpo; i bottoni restano sempre in vista. */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar flex flex-col gap-3.5 -mx-1 px-1">
          <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><FileText size={26} aria-hidden="true" /></div>
          <h2 className={TITOLO_MODALE}>{intestazione}</h2>
          <p className={TESTO_MODALE}>
            {base
              ? 'Parti dalla tua base: quello che cambi qui vale solo per questo workout.'
              : primaVolta
              ? 'I tuoi atleti possono scaricare ogni workout in PDF. Vuoi metterci la tua firma? Vale per tutti i workout che crei.'
              : 'Così lo scaricano i tuoi atleti. Vale per tutti i workout che crei.'}
          </p>

          <AnteprimaPdf nome={nome} contatti={campiNuovi ? contatti : ''} note={note} glossario={glossario} glossarioTesto={glossarioTesto} titolo={titolo} />

          {!base && <label className="flex flex-col gap-1.5 text-left">
            <span className={LABEL}>Nome in intestazione</span>
            <input
              aria-label="Nome in intestazione"
              enterKeyHint="done"
              onKeyDown={chiudiTastieraSuInvio}
              maxLength={LIMITI_PDF.nome}
              placeholder={nomeAccount || ''}
              value={nome}
              onChange={e => setNome(e.target.value)}
              className={`${CAMPO} font-bold`}
            />
          </label>}

          {!base && campiNuovi && (
            <label className="flex flex-col gap-1.5 text-left">
              <span className={LABEL}>Contatti</span>
              <input
                aria-label="Contatti"
                enterKeyHint="done"
                onKeyDown={chiudiTastieraSuInvio}
                maxLength={LIMITI_PDF.contatti}
                placeholder="Telefono, email, Instagram…"
                value={contatti}
                onChange={e => setContatti(e.target.value)}
                className={CAMPO}
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5 text-left">
            <span className={LABEL}>Note aggiuntive</span>
            <textarea
              aria-label="Note aggiuntive"
              rows={4}
              maxLength={LIMITI_PDF.note}
              placeholder="Scrivi quello che vuoi: esce in fondo agli esercizi."
              value={note}
              onChange={e => setNote(e.target.value)}
              className={`${CAMPO} resize-none leading-relaxed`}
            />
            <span className="flex justify-between gap-3 text-[11.5px] text-gray-500">
              <span>{base ? 'Se le lasci vuote, non compaiono.' : 'In ogni workout le ritrovi già scritte, e puoi cambiarle.'}</span>
              <span className="shrink-0 tabular-nums">{note.length} / {LIMITI_PDF.note}</span>
            </span>
          </label>

          {campiNuovi && (
            <div className="flex items-center gap-3 text-left">
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-bold text-white">Glossario</p>
                <p className="mt-0.5 text-xs font-medium text-muted">Le spiegazioni in fondo alla pagina</p>
              </div>
              {/* Copia dell'interruttore delle Impostazioni: importarlo porterebbe un altro chunk. */}
              <button type="button" role="switch" aria-checked={glossario} aria-label="Glossario"
                onClick={() => { vibraScelta(); setGlossario(g => !g) }}
                className={`tocco-ampio shrink-0 w-[51px] h-[31px] rounded-full flex items-center p-0.5 transition-colors duration-200 ${
                  glossario ? 'justify-end bg-brand' : 'justify-start bg-white/10 border border-white/[.12]'}`}>
                <span aria-hidden="true" className={`w-[27px] h-[27px] rounded-full transition-colors ${glossario ? 'bg-white' : 'bg-[#8b8f9c]'}`} />
              </button>
            </div>
          )}

          {campoTesto && glossario && (
            <label className="flex flex-col gap-1.5 text-left">
              <span className={LABEL}>Testo del glossario</span>
              <textarea
                aria-label="Testo del glossario"
                rows={6}
                maxLength={LIMITI_PDF.glossario}
                placeholder="Una spiegazione per riga"
                value={glossarioTesto}
                onChange={e => setGlossarioTesto(e.target.value)}
                className={`${CAMPO.replace('text-[15px]', 'text-[13px]')} resize-none leading-relaxed`}
              />
              <span className="self-end text-[11.5px] text-gray-500 tabular-nums">{glossarioTesto.length} / {LIMITI_PDF.glossario}</span>
            </label>
          )}

          {diversoDallaBase && (
            <button type="button" onClick={tornaAllaBase}
              className="min-h-11 flex items-center justify-center gap-2 text-[13.5px] font-bold text-gray-300 hover:text-white">
              <RotateCcw size={15} aria-hidden="true" /> Torna alla mia base
            </button>
          )}
        </div>

        {errore && <p role="alert" className="text-[13px] text-red-400 text-left">{errore}</p>}

        <div className="flex gap-3 mt-1 shrink-0">
          <button type="button" onClick={chiudi} className={BOTTONE_QUIETO}>{primaVolta ? 'Non ora' : 'Annulla'}</button>
          <button type="button" onClick={salva} disabled={salvando} className={BOTTONE_BRAND}>
            {salvando ? 'Salvo…' : 'Salva'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
