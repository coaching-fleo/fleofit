// Il benvenuto della PRIMISSIMA apertura dell'app scaricata (10/12/2026, la «B»
// di «B+A», approvata dal committente). Sta prima del login, quindi nessuno ci ha
// ancora detto niente: niente nome e niente riferimenti a chi la guarda, e le
// tre righe devono valere per TUTTI, anche per un atleta senza coach.
// Quando si vede lo decide `src/lib/benvenuto.js` (solo app nativa, una volta
// per dispositivo, mai da un deep link). Pigro: fuori dal chunk `index`.
// Il tasto indietro di Android qui chiude l'app (è la prima pagina): niente freccia.

import { CalendarCheck, Timer, TrendingUp, ArrowRight } from 'lucide-react'
import Logo from '../Logo'

// ── I testi, in un posto solo ───────────────────────────────────────────────
const TESTI = {
  titolo: 'Allenati con un piano,',
  titoloGiallo: 'non a caso.',
  sotto: 'Hyrox, corsa e palestra: tutto in un\'app.',
  punti: [
    { Icona: CalendarCheck, titolo: 'Registra ogni allenamento', riga: 'Hyrox, corsa, palestra o quello che fai tu.' },
    { Icona: Timer, titolo: 'Il timer ti guida', riga: 'Blocco dopo blocco, senza contare a mente.' },
    { Icona: TrendingUp, titolo: 'Guarda i tuoi progressi', riga: 'La settimana, gli obiettivi, le medaglie.' },
  ],
  coach: 'Hai un coach? Lo colleghi quando vuoi.',
  cta: 'Iniziamo',
}

const CTA = 'w-full py-3.5 bg-brand text-black font-bold text-[15px] rounded-xl hover:brightness-110 active:scale-[.98] transition disabled:opacity-40 shadow-lg shadow-[#f1c517]/20 flex justify-center items-center gap-2'

// Il logo è l'eroe della schermata: alto 40px è largo ~320 (×8,03), quindi ci
// sta a 375 coi margini; `max-w-full` lo restringe da sé su un telefono più stretto.
// Il blocco (logo, testo, righe) sta CENTRATO nello spazio sopra il bottone:
// niente vuoto nero fra le righe e «Iniziamo», su nessun telefono.
export default function Benvenuto({ onInizia }) {
  return (
    <div className="min-h-[100dvh] bg-[#0B0B0B] flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] relative overflow-hidden">
      {/* La filigrana dell'app, in grande: l'unico decoro della schermata. */}
      <Timer size={220} aria-hidden="true" className="absolute -right-14 top-24 -rotate-12 text-white opacity-[.04] pointer-events-none" />
      <div className="relative w-full max-w-md mx-auto flex flex-col flex-1">
        <div className="flex-1 flex flex-col justify-center py-6 cascata">
          <div className="flex justify-center"><Logo altezza={40} className="max-w-full" /></div>
          <div className="mt-9">
            <h1 className="text-[28px] leading-[1.1] font-black tracking-[-.03em] text-white">
              {TESTI.titolo} <span className="text-brand">{TESTI.titoloGiallo}</span>
            </h1>
            <p className="text-gray-300 text-[15px] leading-relaxed mt-3">{TESTI.sotto}</p>
          </div>
          <ul className="mt-6 flex flex-col gap-2.5">
            {TESTI.punti.map(({ Icona, titolo, riga }) => (
              <li key={titolo} className="flex items-center gap-3.5 bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl px-3.5 py-3">
                <span className="w-10 h-10 rounded-full bg-[#2a2a2a] flex items-center justify-center shrink-0 text-brand"><Icona size={18} /></span>
                <span className="min-w-0">
                  <span className="block text-white text-[15px] font-bold leading-snug">{titolo}</span>
                  <span className="block text-muted text-[13px] leading-snug mt-0.5">{riga}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted text-[13px] leading-snug mt-4 px-1">{TESTI.coach}</p>
        </div>
        <button type="button" onClick={onInizia} className={CTA}>{TESTI.cta} <ArrowRight size={16} /></button>
      </div>
    </div>
  )
}
