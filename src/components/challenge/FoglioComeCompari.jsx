// FoglioComeCompari.jsx — «Come compari» della PUSHFIT CHALLENGE in un foglio
// (committente, 15/12/2026: la card in fondo alla classifica era «bruttissima»;
// fra tre posizioni provate ha scelto l'icona in testata). Cornice: CorniceFoglio,
// lo stile dei fogli dell'app.
// In cima l'anteprima (la propria riga com'è adesso in classifica), poi
// Nome/Iniziali, in fondo — staccata e quieta — l'uscita dalla classifica.
// Le scelte le salva chi chiama (`onMostra`, `onEsci`, `onRientra`).

import CorniceFoglio from '../CorniceFoglio'
import { Selettore } from './ChallengeUI'
import { anteprimaCompari } from '../../lib/challenge'
import { LABEL } from '../../lib/stiliCard'

export default function FoglioComeCompari({ aperto, scelta, profilo = null, inClassifica = null, onChiudi, onMostra, onEsci, onRientra }) {
  if (!aperto || !scelta) return null
  const anteprima = anteprimaCompari(scelta, profilo, inClassifica)
  return (
    <CorniceFoglio titolo="Come compari" sottotitolo="In classifica e sulla TV" onChiudi={onChiudi} z="z-[110]">
      <div className="flex flex-col gap-6">
        {anteprima && (
          <div className="flex items-center gap-3 rounded-2xl bg-[#111] border border-[#2a2a2a] px-4 py-3.5">
            <span aria-hidden="true" className="w-11 h-11 shrink-0 rounded-full bg-gradient-to-b from-[#3a3a40] to-[#25252a] flex items-center justify-center text-[14px] font-black text-gray-100">
              {anteprima.sigla}
            </span>
            <span className="flex-1 min-w-0">
              <span key={anteprima.titolo} className="block text-[16px] font-bold text-white truncate modal-transition">{anteprima.titolo}</span>
              <span className="block text-[12.5px] text-gray-500">{anteprima.sotto}</span>
            </span>
          </div>
        )}
        {/* Col nome scelto dallo staff Nome/Iniziali non cambierebbero niente. */}
        {!scelta.fuori && !anteprima?.scelto && (
          <div className="flex flex-col gap-2">
            <span className={`${LABEL} px-1`}>Mostra</span>
            <Selettore etichetta="Come compari" voci={[['nome', 'Nome'], ['iniziali', 'Iniziali']]} valore={scelta.mostra} onScegli={onMostra} />
          </div>
        )}
        <button type="button" onClick={scelta.fuori ? onRientra : onEsci}
          className={`self-center min-h-[44px] px-4 text-[14px] font-bold transition-colors ${scelta.fuori ? 'text-brand' : 'text-red-400/90 hover:text-red-400'}`}>
          {scelta.fuori ? 'Rientra in classifica' : 'Esci dalla classifica'}
        </button>
      </div>
    </CorniceFoglio>
  )
}
