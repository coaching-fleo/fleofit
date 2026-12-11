// CampiClasse.jsx — i campi di una classe del centro (nome, giorni, ora, posti,
// durata) con i loro errori. Estratti da FoglioClasse l'11/12/2026 per l'avvio
// guidato (AvvioGuidato.jsx): stessi campi, stesso comportamento.
//
// Controllati: `valori` viene da `valoriClasse` (lib/centroSettimana.js) e
// `onCambia` è un setState (accetta la funzione); la riga da salvare la dà
// `rigaClasse`. `idBase` distingue le etichette se due fogli sono aperti.

import { Minus, Plus } from 'lucide-react'
import { vibraScelta } from '../../lib/aptica'

const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'
const ETICHETTA = 'block text-[13px] font-bold text-gray-300 mb-1.5'

function Errore({ testo }) {
  return testo ? <p className="mt-1 text-[12.5px] font-semibold text-red-400">{testo}</p> : null
}

export default function CampiClasse({ valori, onCambia, errori = {}, idBase = 'classe' }) {
  const { nome, giorni, ora, durata, posti } = valori
  const cambia = (campo, valore) => onCambia(v => ({ ...v, [campo]: typeof valore === 'function' ? valore(v[campo]) : valore }))

  const giorno = (n) => {
    vibraScelta()
    cambia('giorni', g => (g.includes(n) ? g.filter(x => x !== n) : [...g, n]))
  }

  return (
    <>
      <div>
        <label htmlFor={`${idBase}-nome`} className={ETICHETTA}>Nome</label>
        <input id={`${idBase}-nome`} value={nome} onChange={e => cambia('nome', e.target.value)} maxLength={40}
          placeholder="WOD, Hyrox, Open gym…" className={CAMPO} />
        <Errore testo={errori.nome} />
      </div>

      <div>
        <p className={ETICHETTA}>Giorni</p>
        <div className="grid grid-cols-7 gap-1.5">
          {GIORNI.map((g, i) => {
            const su = giorni.includes(i + 1)
            return (
              <button key={g} type="button" aria-pressed={su} onClick={() => giorno(i + 1)}
                className={`h-10 rounded-xl text-[13px] font-bold border transition ${
                  su ? 'bg-white text-black border-white' : 'bg-white/[.04] text-gray-300 border-white/[.08]'}`}>
                {g}
              </button>
            )
          })}
        </div>
        <Errore testo={errori.giorni} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idBase}-ora`} className={ETICHETTA}>Ora</label>
          <input id={`${idBase}-ora`} type="time" value={ora} onChange={e => cambia('ora', e.target.value)} className={CAMPO} />
          <Errore testo={errori.ora} />
        </div>
        <div>
          <label htmlFor={`${idBase}-posti`} className={ETICHETTA}>Posti</label>
          <input id={`${idBase}-posti`} inputMode="numeric" value={posti}
            onChange={e => cambia('posti', e.target.value.replace(/\D/g, '').slice(0, 3))} className={CAMPO} />
          <Errore testo={errori.posti} />
        </div>
      </div>

      <div>
        <p className={ETICHETTA}>Durata</p>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Meno minuti" disabled={durata <= 15}
            onClick={() => { vibraScelta(); cambia('durata', d => Math.max(15, d - 15)) }}
            className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
            <Minus size={18} aria-hidden="true" />
          </button>
          <span className="flex-1 text-center text-[20px] font-black text-white tabular-nums">{durata} min</span>
          <button type="button" aria-label="Più minuti" disabled={durata >= 240}
            onClick={() => { vibraScelta(); cambia('durata', d => Math.min(240, d + 15)) }}
            className="w-12 h-12 rounded-full bg-white/[.07] flex items-center justify-center text-white disabled:opacity-30">
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
        <Errore testo={errori.durata_min} />
      </div>
    </>
  )
}
