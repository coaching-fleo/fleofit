// ModaleAllenamentoLibero.jsx — il modale dell'allenamento libero della Home
// atleta («Allenamento Libero» / «Modifica Allenamento»).
//
// Stava scritto dentro Home.jsx; dal 10/12/2026 è un file a sé, PIGRO: si apre
// solo a un tocco, e in testa pesava sul chunk d'ingresso (`index`, 620 KB).
// Stato e salvataggio restano in Home (`autonomousForm`, `handleSaveAutonomous`):
// qui c'è solo la presentazione.
//
// `form.disciplina` (Hyrox, Running, Gym, Custom): la tessera della Home senza
// coach da cui è stato aperto (proposta D). Mostra la pillola col colore della
// categoria e dà il nome al titolo generato (`etichettaLibero`).
//
// `form.durataMin` (21/12/2026): la durata segnata con le ruote di
// `DurataSeduta`; null = non segnata, e allora non si mostra da nessuna parte.

import { lazy, Suspense } from 'react'
import { X } from 'lucide-react'
import { format } from 'date-fns'
import { CARD } from '../lib/stiliCard'
import { generaTitolo } from '../lib/workoutTitle'
import { disciplinaLibera, etichettaLibero } from '../lib/primiPassi'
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

export default function ModaleAllenamentoLibero({ form, setForm, salvando, onSalva, onChiudi }) {
  const disciplina = form.id ? null : disciplinaLibera(form.disciplina)
  return (
    <div className="fixed inset-0 bg-black/85 z-[100] flex items-center justify-center p-4 velo-in">
      <div className={`${CARD} w-full max-w-sm p-6 flex flex-col gap-4 modal-transition`}>
        <div className="flex justify-between items-center mb-2">
           <div className="flex flex-col items-start gap-1.5">
             {disciplina && (
               <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PILLOLA_DISCIPLINA[disciplina.id]}`}>
                 {disciplina.nome}
               </span>
             )}
             <h2 className="text-xl font-bold text-white">{form.id ? 'Modifica Allenamento' : 'Allenamento Libero'}</h2>
           </div>
           <button aria-label="Chiudi" onClick={onChiudi} className="tocco-ampio text-muted hover:text-white"><X size={20} /></button>
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Titolo <span className="text-muted font-normal">(facoltativo)</span></label>
            <input 
              className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand w-full text-base"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={generaTitolo(form.date, [], etichettaLibero(form.disciplina))}
            />
          </div>
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Data</label>
            <Suspense fallback={<div className="h-[50px]" />}><CustomDatePicker
              date={form.date}
              onChange={(d) => setForm({ ...form, date: d })}
              className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand w-full text-base"
            /></Suspense>
          </div>
          <DurataSeduta valore={form.durataMin ?? null} apriSubito={!!form.apriDurata}
            onCambia={(m) => setForm(f => ({ ...f, durataMin: m }))} />
          <div>
            <label className="text-gray-400 text-xs pl-1 mb-1 block">Descrizione / Note</label>
            <textarea 
              className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand w-full text-base resize-none"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={form.date > format(new Date(), 'yyyy-MM-dd') ? 'Cosa farai?' : "Com'è andata?"}
            />
          </div>
          <button 
            onClick={onSalva}
            disabled={salvando}
            className="w-full mt-2 py-3 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition disabled:opacity-50"
          >
            {salvando ? 'Salvataggio...' : 'Conferma'}
          </button>
        </div>
      </div>
    </div>
  )
}
