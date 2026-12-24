// ModaleAllenamentoLibero.jsx — il modale dell'allenamento libero, nuovo o da
// modificare. Uno solo per Home, Calendario, scheda del workout e scheda atleta
// (dal 23/12/2026: prima era scritto tre volte). Si importa PIGRO: si apre solo a
// un tocco, e in testa peserebbe sull'avvio.
//
// Tiene il modulo e lo salva (src/lib/allenamentoLibero.js); chi lo apre dice
// solo cosa aprire e cosa ricaricare dopo.
//
// 🔴 Testata e «Conferma» restano ferme, scorre il corpo. Con le ruote della
// durata aperte il foglio è alto 770px: senza scorrimento, sugli schermi bassi
// (iPhone SE, Safari con le barre) la X usciva in alto e «Conferma» in basso, e
// non si poteva né salvare né chiudere. Senza coach era peggio: la pillola della
// disciplina lo allunga ancora.
//
// - `date`, `disciplina`: un allenamento nuovo. `disciplina` (Hyrox, Running,
//   Gym, Custom) è la tessera della Home senza coach: pillola e titolo generato.
// - `modifica`: { workout, awId, data, note, apriDurata }.
// - `avvisaCome`: il nome dell'atleta con cui avvisare il coach di uno nuovo;
//   null = non si avvisa nessuno.
// - `onSalvato(esito)`: a cose fatte; il foglio lo chiude chi l'ha aperto.

import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { format } from 'date-fns'
import { supabase } from '../supabaseClient'
import { CARD } from '../lib/stiliCard'
import { mostraErrore } from '../lib/alert'
import { generaTitolo } from '../lib/workoutTitle'
import { disciplinaLibera, etichettaLibero } from '../lib/primiPassi'
import { avvisaCoachLibero, formLibero, salvaLibero } from '../lib/allenamentoLibero'
import { useTastieraCheCopre } from '../useTastiera'
import DurataSeduta from './DurataSeduta'

const CustomDatePicker = lazy(() => import('./CustomDatePicker'))

// Classi scritte per intero: Tailwind non vede quelle composte (i token di
// categoria di src/index.css, CLAUDE.md §6).
const PILLOLA_DISCIPLINA = {
  Hyrox: 'bg-brand/10 text-brand border-brand/30',
  Running: 'bg-running/10 text-running border-running/30',
  Gym: 'bg-gym/10 text-gym border-gym/30',
  Custom: 'bg-custom/10 text-custom border-custom/30',
}

const CAMPO = 'bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand w-full text-base'
const ETICHETTA = 'text-gray-400 text-xs pl-1 mb-1 block'

export default function ModaleAllenamentoLibero({ date, disciplina: scelta, modifica, atletaId, avvisaCome = null, onSalvato, onChiudi }) {
  const [form, setForm] = useState(() => formLibero({ date, disciplina: scelta, modifica }))
  const [salvando, setSalvando] = useState(false)
  // Su Android la tastiera copre il fondo invece di accorciare la pagina.
  const copre = useTastieraCheCopre()
  const disciplina = form.id ? null : disciplinaLibera(form.disciplina)
  const cambia = (parte) => setForm(f => ({ ...f, ...parte }))
  const titolo = form.gara ? 'Modifica gara' : form.id ? 'Modifica Allenamento' : 'Allenamento Libero'

  const salva = async () => {
    if (salvando) return
    setSalvando(true)
    try {
      const esito = await salvaLibero(supabase, form, { atletaId })
      if (esito.nuovo && avvisaCome) avvisaCoachLibero(supabase, { atletaId, nomeAtleta: avvisaCome, salvato: esito })
      if (esito.nonCambiati) {
        mostraErrore('Data e note sono salvate, ma il titolo e la durata sono rimasti quelli di prima. '
          + 'Per cambiarli, elimina l\'allenamento e aggiungilo di nuovo.')
      }
      onSalvato(esito)
    } catch (err) {
      mostraErrore('Errore: ' + err.message)
      setSalvando(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center px-4 pt-[var(--margine-alto)] pb-[max(env(safe-area-inset-bottom),1rem)] velo-in"
      style={copre ? { paddingBottom: copre + 12 } : undefined}>
      <div role="dialog" aria-modal="true" aria-label={titolo}
        className={`${CARD} w-full max-w-sm max-h-full flex flex-col modal-transition`}>
        <div className="shrink-0 flex justify-between items-center px-6 pt-6 pb-4">
          <div className="flex flex-col items-start gap-1.5">
            {disciplina && (
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PILLOLA_DISCIPLINA[disciplina.id]}`}>
                {disciplina.nome}
              </span>
            )}
            <h2 className="text-xl font-bold text-white">{titolo}</h2>
          </div>
          <button type="button" aria-label="Chiudi" onClick={onChiudi} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div data-corpo className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar px-6 pb-1 flex flex-col gap-3">
          <div>
            <label className={ETICHETTA}>Titolo <span className="text-muted font-normal">(facoltativo)</span></label>
            <input className={CAMPO} value={form.title} onChange={(e) => cambia({ title: e.target.value })}
              placeholder={generaTitolo(form.date, [], etichettaLibero(form.disciplina))} />
          </div>
          <div>
            <label className={ETICHETTA}>Data</label>
            <Suspense fallback={<div className="h-[50px]" />}><CustomDatePicker
              date={form.date}
              onChange={(d) => cambia({ date: d })}
              className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand w-full text-base"
            /></Suspense>
          </div>
          {!form.gara && (
            <DurataSeduta valore={form.durataMin} apriSubito={!!form.apriDurata} onCambia={(m) => cambia({ durataMin: m })} />
          )}
          <div>
            <label className={ETICHETTA}>Descrizione / Note</label>
            <textarea className={`${CAMPO} resize-none`} rows={3}
              value={form.notes} onChange={(e) => cambia({ notes: e.target.value })}
              placeholder={form.date > format(new Date(), 'yyyy-MM-dd') ? 'Cosa farai?' : "Com'è andata?"} />
          </div>
        </div>
        <div className="shrink-0 px-6 pt-4 pb-6">
          <button type="button" onClick={salva} disabled={salvando}
            className="w-full py-3 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50">
            {salvando ? 'Salvataggio...' : 'Conferma'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
