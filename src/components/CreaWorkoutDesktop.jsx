// CreaWorkoutDesktop.jsx — la colonna di sinistra del builder sulla versione desktop
// (era a destra fino al 05/12/2026).
//
// Bozza «3 · Crea workout» approvata il 13/10/2026: i blocchi a sinistra, e qui
// tutto quello che sul telefono sta nel passo 1 o in cima al passo 2 —
// categoria, nome, data, riepilogo, intensità — e il salvataggio. (I tipi di
// blocco stavano qui fino al 05/12/2026: ora si aggiungono dal bottone in fondo
// ai blocchi, e il pannello del tipo entra da destra.) La categoria si sceglie
// anche prima, nel passo 1, che sul desktop c'è solo per un workout nuovo.
//
// ⚠️ SOLA PRESENTAZIONE, e importata SOLO da CreateWorkout.jsx. Non va dentro
// CreaWorkoutUI.jsx: quello è un chunk condiviso con la scheda workout e deve
// restare leggero (CLAUDE.md §2).

import { useEffect, useRef } from 'react'
import { Dices } from 'lucide-react'
import CustomDatePicker from './CustomDatePicker'
import { etichettaData } from '../lib/etichettaData'

const ETICHETTA = 'text-xs font-bold text-gray-400'
const MARGINE = 24 // = top-6: lo spazio sopra la colonna ferma e sotto il salvataggio

/**
 * L'altezza che la colonna ha davvero: dal suo bordo alto al fondo della
 * finestra. `100vh` non basta: a pagina appena aperta la colonna parte sotto
 * la barra e la testata (~180px più in basso), e il fondo — il salvataggio —
 * restava fuori. Si rimisura scorrendo, finché la colonna non si ferma in cima.
 */
function useAltezzaDisponibile() {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const misura = () => {
      frame = 0
      const alto = Math.max(el.getBoundingClientRect().top, MARGINE)
      el.style.maxHeight = `${Math.max(320, window.innerHeight - alto - MARGINE)}px`
    }
    const chiedi = () => { if (!frame) frame = requestAnimationFrame(misura) }
    misura()
    window.addEventListener('scroll', chiedi, { passive: true })
    window.addEventListener('resize', chiedi)
    return () => {
      window.removeEventListener('scroll', chiedi)
      window.removeEventListener('resize', chiedi)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])
  return ref
}

export default function CreaWorkoutDesktop({
  categorie, categoria, onCategoria,
  nome, onNome, segnapostoNome, onAltroNome,
  data, onData, testoData,
  riepilogo, intensita,
  azioni,
}) {
  const colonnaRef = useAltezzaDisponibile()
  return (
    // ⚠️ La colonna ha due parti (05/12/2026): sopra scorre, sotto il salvataggio
    // resta fermo. Prima scorreva tutta, e su un portatile (900px) «Salva
    // workout» finiva sotto il bordo: il comando principale della pagina si
    // trovava solo scorrendo la colonna.
    <aside ref={colonnaRef} aria-label="Impostazioni del workout"
      className="w-[340px] shrink-0 sticky top-6 flex flex-col max-h-[calc(100vh-48px)]">
      <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar flex flex-col gap-4 pb-4">

      <section className="rounded-3xl bg-[#1e1e1e] border border-[#2a2a2a] p-5 flex flex-col gap-4">
        <div role="group" aria-label="Categoria" className="flex gap-1 bg-[#111] border border-[#333] p-1 rounded-2xl">
          {categorie.map(c => {
            const attiva = c.id === categoria
            return (
              <button key={c.id} type="button" onClick={() => onCategoria(c.id)} aria-pressed={attiva}
                style={attiva ? { background: c.colore, color: c.testoSuColore } : undefined}
                className={`flex-1 h-9 rounded-xl text-[13px] font-extrabold transition ${attiva ? '' : 'text-gray-400 hover:text-white'}`}>
                {c.nome}
              </button>
            )
          })}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={ETICHETTA}>Nome</span>
          <span className="flex items-center gap-2 h-11 px-3.5 rounded-xl bg-[#111] border border-[#333]">
            <input value={nome} onChange={(e) => onNome(e.target.value)} placeholder={segnapostoNome}
              className="flex-1 min-w-0 bg-transparent outline-none text-sm font-bold text-white placeholder:text-[#6b7080]" />
            {onAltroNome && (
              <button type="button" aria-label="Un altro nome" onClick={onAltroNome}
                className="shrink-0 p-1 rounded-full text-gray-400 hover:text-white transition">
                <Dices size={17} />
              </button>
            )}
          </span>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className={ETICHETTA}>Data</span>
          <span className="h-11 px-3.5 rounded-xl bg-[#111] border border-[#333] flex items-center">
            {/* Senza `onData` la data è fissa («Ritocca» della bozza della settimana);
                `testoData` sostituisce una data che non c'è (seduta di uno scheletro). */}
            {onData
              ? <CustomDatePicker date={data} onChange={onData} placeholder="Scegli la data" className="text-sm font-bold" />
              : <span data-data-fissa className="text-sm font-bold text-gray-300">{testoData ?? etichettaData(data)}</span>}
          </span>
        </div>
      </section>

      {riepilogo}
      {intensita}

      </div>

      <div className="shrink-0 pt-3 border-t border-white/[.07] flex flex-col gap-2" data-salva-fermo>
        <div className="flex gap-2.5">{azioni}</div>
        <p className="px-1 text-xs text-gray-500 pointer-coarse:hidden">
          <kbd className="font-sans font-bold text-gray-400 px-1.5 py-0.5 rounded-md bg-white/[.06] border border-white/[.1]">⌘S</kbd> per salvare
        </p>
      </div>
    </aside>
  )
}
