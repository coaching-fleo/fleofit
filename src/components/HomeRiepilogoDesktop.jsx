// HomeRiepilogoDesktop.jsx — la Home coach «Riepilogo» sul desktop (10/11/2026).
//
// Gli stessi pezzi del telefono in griglia (proposta B3): card gialla larga
// con le due card accanto, allarme, fila delle foto, giorni, poi tre colonne
// (Da guardare · Il team · Gare), in fondo Analisi e Report. Le liste si
// aprono in un pannello a destra.
// Dal 02/12/2026 (richiesta del committente, su una tavola di dashboard): le
// voci stanno nella barra IN ALTO (BarraAlta), la testata è su una riga con il
// giorno in un tondo; poi i volti di chi si allena oggi, le schede, il calendario. Solo
// l'impostazione della tavola, non il vetro: colori e carte restano i nostri.
// «Messaggi» non è più qui: è una voce della barra.
// Pigra: il telefono non la scarica mai. Le Scarpe NON stanno qui (11/11/2026):
// sul desktop sono una voce della barra in alto (Extra).

import { Bell, Radio, ArrowRight, CalendarDays } from 'lucide-react'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { useRiepilogoCoach } from '../useRiepilogoCoach'
import { CARD } from '../lib/stiliCard'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import FoglioListaCoach from './FoglioListaCoach'
import FoglioCalendario from './FoglioCalendario'
import FoglioSedutaOggi from './FoglioSedutaOggi'
import { righeCalendarioDesktop } from '../lib/riepilogoCoach'

const DagliExtra = lazy(() => import('./DagliExtra'))
import { CartaOggi, AvvisoStannoMale, CoppiaAzioni, FilaOggi, CalendarioProssimi, ContatoriDaGuardare,
         TeamQuattro, GareRighe, Destinazioni, TitoloSezione } from './RiepilogoCoachUI'

export default function HomeRiepilogoDesktop(props) {
  const {
    saluto, nome, dataOggi, intestazione, live = [], caricamento, notificheDaLeggere = 0,
    feedback = [], fermi = [], scaduti = [],
    onNotifiche, onNuovoWorkout, onCalendario, onGuardaLive, onApriSeduta, onReport, onAnalisi,
    mio = null, // la card «Il tuo allenamento» (18/11/2026), già pronta da Home.jsx
  } = props
  const r = useRiepilogoCoach(props)
  const [calendarioIntero, setCalendarioIntero] = useState(() => !!r.foglioCalendarioRipreso)
  // Le righe del calendario: tante quante ne stanno nell'altezza della colonna
  // destra (alta quanto il suo contenuto, `self-start`: misurata stirata non
  // calerebbe mai), così calendario e schede finiscono in linea (02/12/2026). Prima di
  // misurarla, la regola sulla finestra (righeCalendarioDesktop).
  const [righeVisibili, setRigheVisibili] = useState(() => righeCalendarioDesktop(window.innerHeight))
  const colonnaDestra = useRef(null)
  const calendario = useRef(null)
  useEffect(() => {
    const aside = colonnaDestra.current
    if (!aside || typeof ResizeObserver === 'undefined') return
    const misura = () => {
      const cal = calendario.current?.querySelector('[data-calendario]')
      const sezione = calendario.current?.firstElementChild
      if (!cal || !sezione) return
      // Quanto del riquadro non sono righe: testata, legenda, «Mostra tutti» e i
      // margini (pt-4 + pb-4). Sommati pezzo per pezzo: il riquadro intero è
      // stirato in altezza, e misurarlo farebbe calare le righe a ogni giro.
      const fuori = 32 + [...sezione.children].filter(f => !f.contains(cal)).reduce((t, f) => t + f.offsetHeight, 0)
      const testaGiorni = cal.firstElementChild?.firstElementChild?.offsetHeight || 40
      const n = Math.floor((aside.offsetHeight - fuori - testaGiorni - 6) / 36)
      setRigheVisibili(Math.max(6, n))
    }
    const ro = new ResizeObserver(misura)
    ro.observe(aside)
    return () => ro.disconnect()
  }, [caricamento])
  const apriGara = (g) => { if (g.workoutId) onApriSeduta({ workoutId: g.workoutId, atletaId: g.atleti[0]?.id }) }

  const oggi = new Date()

  return (
    <div className="px-6 xl:px-8 pt-6 pb-[var(--fondo-pagina)] min-h-screen flex justify-center cascata">
      <div className="w-full max-w-[1320px] flex flex-col gap-5">

        {/* Testata come la tavola di riferimento del 02/12/2026, ma su UNA riga:
            il saluto con la data sotto a sinistra (il tondo col giorno tolto: ripeteva la data), CTA e notifiche a
            destra. Su due righe spingeva il resto della Home sotto la piega. */}
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex items-center gap-4 min-w-0">
            <div className="min-w-0">
              <h1 className="text-[36px] leading-[1.05] font-black tracking-[-.035em] text-white truncate">
                {saluto}{nome ? `, ${nome}` : ''}
              </h1>
              <p className="mt-1 text-sm text-gray-400">
                <span className="first-letter:uppercase inline-block font-semibold text-gray-300">{format(oggi, 'EEEE', { locale: it })}</span>
                {' '}{format(oggi, 'd MMMM yyyy', { locale: it })}{intestazione ? ` · ${intestazione}` : ''}
                <span className="sr-only">{dataOggi}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onNuovoWorkout}
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-brand text-black text-sm font-extrabold transition hover:brightness-110">
              Nuovo workout <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <button type="button" onClick={onCalendario} aria-label="Apri il calendario"
              className="w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] text-gray-200 flex items-center justify-center transition hover:text-white hover:border-[#444]">
              <CalendarDays size={19} aria-hidden="true" />
            </button>
            <button type="button" onClick={onNotifiche}
              aria-label={notificheDaLeggere > 0 ? `Notifiche, ${notificheDaLeggere} da leggere` : 'Notifiche'}
              className="relative w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] text-gray-200 flex items-center justify-center transition hover:text-white hover:border-[#444]">
              <Bell size={19} aria-hidden="true" />
              {notificheDaLeggere > 0 && <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-brand" />}
            </button>
          </div>
        </header>

        {mio}

        {live.map(la => (
          <button key={la.athleteWorkoutId} type="button" onClick={() => onGuardaLive(la)}
            className="flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-left transition hover:border-red-500/60">
            <Radio size={18} className="text-red-500 animate-pulse" aria-hidden="true" />
            <span className="flex-1 text-sm text-white"><strong>{la.athleteName}</strong> si sta allenando adesso: {la.workoutTitle}</span>
            <span className="text-sm font-bold text-red-400">Guarda dal vivo</span>
          </button>
        ))}

        {caricamento ? (
          <div className={`h-[230px] ${CARD} animate-pulse`} />
        ) : (<>
          {/* Ordine dal 02/12/2026 (committente, al secondo giro): prima i
              volti di chi si allena oggi, in una riga lunga; poi calendario e
              schede affiancati, l'avviso di chi sta male in cima alla colonna destra. */}
          <section>
            <TitoloSezione azione={r.ordinate.length ? 'Tutti' : null} onAzione={() => r.apri({ tipo: 'oggi' })}>In allenamento oggi</TitoloSezione>
            <FilaOggi piccola righe={r.ordinate} onApri={r.apriSeduta} posizione={r.filaRipresa}
              onTutti={() => r.apri({ tipo: 'oggi' })} />
          </section>

          {/* Dal disegno del committente (02/12/2026): il calendario a sinistra,
              a destra le due tessere affiancate e sotto la carta Oggi. */}
          {/* Il titolo sta sopra la griglia: calendario e colonna destra
              partono alla stessa altezza e finiscono alla stessa altezza. */}
          <section>
            <TitoloSezione azione="Calendario" onAzione={onCalendario}>Prossimi giorni</TitoloSezione>
            <div className="grid grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-stretch">
              <div ref={calendario} className="min-w-0 flex flex-col [&>section]:flex-1">
                <CalendarioProssimi desktop piano={r.piano} nota={r.notaCalendario} onApri={onApriSeduta} onProgramma={props.onCrea}
                  righeVisibili={righeVisibili} onAtleta={props.onApriAtleta}
                  posizione={r.posizioneCalendario} onPosizione={r.ricordaCalendario}
                  onTutti={() => setCalendarioIntero(true)} />
              </div>
              <aside ref={colonnaDestra} className="self-start min-w-0 flex flex-col gap-3">
                <AvvisoStannoMale righe={r.allarmi} onApri={() => r.apri({ tipo: 'allarmi' })}
                  onApriUno={(x) => onApriSeduta({ workoutId: x.workoutId, atletaId: x.id })} />
                <div className="grid grid-cols-2 gap-3">
                  <CoppiaAzioni feedback={feedback.length} scoperti={r.scoperti.length}
                    onFeedback={() => r.apri({ tipo: 'feedback' })} onProgramma={() => r.apri({ tipo: 'scoperti' })} />
                </div>
                <CartaOggi compatto stati={r.stati} perCategoria={r.perCategoria} onApri={(filtro) => r.apri({ tipo: 'oggi', filtro })} />
              </aside>
            </div>
          </section>

          <div className="grid grid-cols-3 gap-5 items-start">
            <section>
              <TitoloSezione>Da guardare</TitoloSezione>
              <ContatoriDaGuardare feedback={feedback.length} fermi={fermi.length} scaduti={scaduti.length} segnali={r.segnali.length}
                onApri={(tipo) => r.apri({ tipo })} />
            </section>
            <section>
              <TitoloSezione>Il team</TitoloSezione>
              <TeamQuattro polso={r.polso} />
            </section>
            <section>
              <TitoloSezione>Gare in arrivo</TitoloSezione>
              {r.gare.length
                ? <GareRighe gare={r.gare} onApri={apriGara} />
                : <p className={`${CARD} px-4 py-5 text-sm text-gray-400`}>Nessuna gara nei prossimi 60 giorni.</p>}
            </section>
          </div>
        </>)}

        <Destinazioni analisi onReport={onReport} onAnalisi={onAnalisi} />

        <Suspense fallback={null}><DagliExtra /></Suspense>

        {r.foglio && <FoglioListaCoach key={r.foglio.titolo} laterale {...r.foglio} onChiudi={r.chiudi} />}
        {r.sedutaAperta && <FoglioSedutaOggi laterale seduta={r.sedutaAperta} ripreso={r.corpoSedutaRipreso}
              onAtleta={r.vaiAtletaDaSeduta} onAllenamento={r.vaiAllenamentoDaSeduta} onChiudi={r.chiudiSeduta} />}
            {calendarioIntero && <FoglioCalendario laterale piano={r.piano} ripreso={r.foglioCalendarioRipreso}
      onAtleta={props.onApriAtleta} onUscita={r.ricordaFoglioCalendario}
      onApri={onApriSeduta} onProgramma={props.onCrea}
          onChiudi={() => setCalendarioIntero(false)} />}
      </div>
    </div>
  )
}
