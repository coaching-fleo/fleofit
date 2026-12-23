import { useState } from 'react'
import { addDays, format } from 'date-fns'
import { Activity, HeartPulse, Moon } from 'lucide-react'
import { Riquadro } from '../components/AnalisiUI'
import GraficoCorsa from '../components/corsa/GraficoCorsa'
import GraficoForma from '../components/corsa/analisi/GraficoForma'
import VolumeZone from '../components/corsa/analisi/VolumeZone'
import { DURATA, SEDUTA } from './landingSeduta'

/* La scheda report della landing: i GRAFICI VERI del Report dell'app, con dati
   inventati. Se il Report cambia aspetto, cambia anche qui da solo. ⚠️ Pigro. */

const FINE = new Date(2026, 11, 22, 12)
const giorno = (n) => format(addDays(FINE, n), 'yyyy-MM-dd')

// Otto settimane: il solito cresce piano, gli ultimi sette giorni gli girano attorno.
const punti = Array.from({ length: 56 }, (_, i) => {
  const fitness = 31 + i * 0.32 + Math.sin(i / 9) * 1.5
  const fatica = fitness + Math.sin(i / 4.4) * 9 * (i > 44 && i < 52 ? 0.6 : 1) + Math.sin(i / 1.9) * 2.4
  return { giorno: giorno(i - 55), fitness, fatica, forma: fitness - fatica }
})
const FORMA = { punti, saltati: 0, senzaFc: 0 }

const SETTIMANE = [[24, 52, 71, 22, 8, 0], [27, 55, 78, 26, 12, 0], [31, 60, 88, 27, 14, 3], [22, 58, 60, 12, 0, 0], [33, 61, 90, 34, 16, 4], [36, 66, 97, 35, 18, 5], [38, 70, 99, 41, 17, 6], [28, 60, 74, 24, 10, 0]]
  .map(([km, ...zone], i) => ({ inizio: giorno(-50 + i * 7), km, corse: 3, zone }))

// La stessa corsa che si vede sugli orologi, un punto ogni venti secondi.
const PUNTI = Array.from({ length: DURATA / 20 }, (_, i) => i * 20 + 19)
const SERIE = {
  km: PUNTI.map((k) => SEDUTA.km[k]), passo_s: PUNTI.map((k) => SEDUTA.passo[k]), fc: PUNTI.map((k) => SEDUTA.fc[k]),
  alt: PUNTI.map((_, i) => 40 + Math.sin(i / 13) * 9),
}

const NOTTI = [
  { nome: 'Sonno', Icona: Moon, valore: '7,4', unita: 'h', media: 'media 7,1 h', barre: [6.8, 7.2, 6.4, 7.6, 7, 7.9, 7.4] },
  { nome: 'HRV notte', Icona: Activity, valore: '62', unita: 'ms', media: 'media 58', barre: [55, 58, 52, 57, 60, 61, 62] },
  { nome: 'FC a riposo', Icona: HeartPulse, valore: '49', unita: 'bpm', media: 'media 51', barre: [52, 51, 53, 51, 50, 50, 49] },
]
const GIORNI = ['M', 'G', 'V', 'S', 'D', 'L', 'M']

// Le tessere del «Recupero» della scheda atleta (CardRecupero): colonnine delle ultime sette notti.
function Recupero() {
  return (
    <Riquadro titolo="Recupero" spiega="Le ultime sette notti, rispetto alla sua media.">
      <div className="grid gap-4">
        {NOTTI.map(({ nome, Icona, valore, unita, media, barre }) => {
          const alto = Math.max(...barre), basso = Math.min(...barre) * 0.8
          return (
            <div key={nome} className="grid grid-cols-2 items-end gap-4 border-t border-white/[.06] pt-4 first:border-0 first:pt-0">
              <div>
                <p className="flex items-center gap-2 text-[13px] font-bold text-gray-300"><Icona size={16} aria-hidden="true" />{nome}</p>
                <p className="mt-1.5 text-[30px] leading-none font-black tracking-tight text-white tabular-nums">{valore}<span className="ml-1 text-[14px] font-bold tracking-normal text-gray-400">{unita}</span></p>
                <p className="mt-1.5 text-[12px] text-gray-400">{media}</p>
              </div>
              <div aria-hidden="true">
                <div className="flex h-[46px] items-end gap-[5px]">
                  {barre.map((b, i) => <i key={i} className={`flex-1 rounded-[4px] ${i === 6 ? 'bg-brand' : 'bg-white/[.22]'}`} style={{ height: `${6 + ((b - basso) / (alto - basso)) * 40}px` }} />)}
                </div>
                <div className="mt-[5px] flex gap-[5px]">
                  {GIORNI.map((g, i) => <span key={i} className={`flex-1 text-center text-[10px] font-extrabold ${i === 6 ? 'text-white' : 'text-zinc-500'}`}>{g}</span>)}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </Riquadro>
  )
}

const VISTE = [
  ['corsa', 'Corsa', () => (
    <Riquadro titolo="Ripetute 3 × (4′ Z3 + 3′ Z2)" spiega="Martedì 22 dicembre · 7,2 km · 39 min">
      <GraficoCorsa serie={SERIE} />
    </Riquadro>
  )],
  ['fatica', 'Fatica', () => <GraficoForma forma={FORMA} fine={giorno(0)} onSoglie={() => {}} />],
  ['zone', 'Zone', () => <VolumeZone settimane={SETTIMANE} />],
  ['recupero', 'Recupero', Recupero],
]

export default function LandingReport({ fonte }) {
  // Sul telefono una vista per volta, da computer tutte e quattro insieme.
  const [vista, setVista] = useState('corsa')
  return (
    <div className="lo-report">
      <div className="lo-report-testa">
        <span className="lo-iniziali" aria-hidden="true">GN</span>
        <p><b>Giulia Neri</b><small>Report · Dati da {fonte}</small></p>
        <em>Esempio</em>
      </div>
      <div className="lo-viste" role="group" aria-label="Cosa guardare nel report">
        {VISTE.map(([id, nome]) => <button key={id} aria-pressed={id === vista} onClick={() => setVista(id)}>{nome}</button>)}
      </div>
      <div className="lo-riquadri">
        {VISTE.map(([id, , Vista]) => <div key={id} className={id === vista ? 'scelta' : ''}><Vista /></div>)}
      </div>
    </div>
  )
}
