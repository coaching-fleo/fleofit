import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { HeaderHome, HeroOggi, AnelloSettimana, BannerObiettivo, ListaInArrivo } from '../HomeAtletaUI'
import { useAuth } from '../../App'
import { categoriaDi } from '../../lib/categorie'
import { durataWorkout, numeroBlocchi } from '../../lib/statistiche'
import { testoMinuti } from '../../lib/durataLibera'
import { scegliAssegnazione, percorsoSeduta } from '../../lib/assegnazioneScelta'
import { ID_ESEMPIO } from '../../lib/atletaEsempio/riconosci'
import { useIndietro } from '../../useIndietro'
import { useDesktopDaPagina } from '../../useDesktop'

// «Così lo vede il tuo atleta»: la Home di Marco, fatta con i pezzi veri della
// Home dell'atleta e i dati locali di `lib/atletaEsempio`. Sola lettura: niente
// va al database, e il segno di spunta spiega soltanto che è un esempio.

const saluto = (ora) => (ora < 12 ? 'Buongiorno' : ora < 18 ? 'Buon pomeriggio' : 'Buonasera')

export default function HomeEsempio() {
  const navigate = useNavigate()
  // Senza una pagina dell'app dietro (ricarica, link) si va alla scheda di Marco:
  // `navigate(-1)` sul web sarebbe uscito dal sito.
  const chiudi = useIndietro(`/athletes/${ID_ESEMPIO}`)
  // Sul PC la Home di Marco sta in uno schermo da telefono: larga quanto la pagina
  // (576px, caratteri da computer) non era quello che vede l'atleta, e la barra fissa
  // in cima copriva quella del PC (il committente, 21/12/2026).
  const desktop = useDesktopDaPagina()
  const { user } = useAuth() || {}
  const [righe, setRighe] = useState(null)
  const [avviso, setAvviso] = useState(false)

  useEffect(() => {
    let vivo = true
    import('../../lib/atletaEsempio').then((m) => {
      if (vivo) setRighe(m.assegnazioniEsempio(new Date(), user?.id))
    })
    return () => { vivo = false }
  }, [user?.id])

  const dati = useMemo(() => {
    if (!righe) return null
    const oggi = new Date()
    const oggiStr = format(oggi, 'yyyy-MM-dd')
    const eEvento = (r) => categoriaDi(r.workouts?.sections) === 'Event'
    const allenamenti = righe.filter((r) => !eEvento(r))
    const evento = righe.filter((r) => eEvento(r) && r.completed_date >= oggiStr)
      .sort((a, b) => a.completed_date.localeCompare(b.completed_date))[0] || null
    const eroe = scegliAssegnazione(allenamenti, { oggi: oggiStr })
    const lunedi = startOfWeek(oggi, { weekStartsOn: 1 })
    const settimana = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(lunedi, i)
      const dStr = format(d, 'yyyy-MM-dd')
      return {
        date: d,
        dayName: format(d, 'EEEEE', { locale: it }).toUpperCase(),
        fullDayName: format(d, 'EEEE', { locale: it }),
        isToday: dStr === oggiStr,
        workouts: allenamenti.filter((r) => r.completed_date === dStr).map((r) => ({
          id: r.id, workoutId: r.workouts.id, title: r.workouts.title, status: r.status,
          category: categoriaDi(r.workouts.sections),
        })),
      }
    })
    const inArrivo = allenamenti
      .filter((r) => r.completed_date > oggiStr && r.status !== 'completed' && r.id !== eroe?.id)
      .sort((a, b) => a.completed_date.localeCompare(b.completed_date)).slice(0, 3)
    const giorni = evento ? differenceInCalendarDays(parseISO(evento.completed_date), oggi) : 0
    return { eroe, settimana, inArrivo, evento, giorni, oggiStr }
  }, [righe])

  const apri = (r) => navigate(percorsoSeduta(r.workouts.id, { atletaId: ID_ESEMPIO, awId: r.id }))
  // L'anello passa la voce della settimana (`{ id, workoutId, … }`), non la riga.
  const apriGiorno = (p) => navigate(percorsoSeduta(p.workoutId, { atletaId: ID_ESEMPIO, awId: p.id }))

  const tastoChiudi = (
    <button type="button" aria-label="Chiudi" onClick={chiudi}
      className="tocco-ampio w-9 h-9 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white">
      <X size={18} />
    </button>
  )

  return (
    <div className={desktop ? 'min-h-screen bg-[#0B0B0B] text-white px-6 pt-6 pb-12 flex flex-col items-center gap-4' : 'min-h-screen bg-[#0B0B0B] text-white'}>
      {desktop ? (
        <div className="w-[390px] flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-white">Così lo vede il tuo atleta</p>
          {tastoChiudi}
        </div>
      ) : (
        <div className="fixed top-0 inset-x-0 z-40 bg-[#1e1e1e] border-b border-[#2a2a2a]
                        pt-[var(--margine-alto)] px-4 pb-2.5 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-white">Così lo vede il tuo atleta</p>
          {tastoChiudi}
        </div>
      )}

      <div data-schermo-telefono={desktop ? '' : undefined}
        className={desktop
          ? 'w-[390px] min-h-[760px] rounded-[44px] border border-[#2a2a2a] bg-[#0B0B0B] shadow-[0_30px_80px_rgba(0,0,0,.6)] px-5 pt-10 pb-10 flex flex-col gap-4'
          : 'px-5 pt-[calc(var(--margine-alto)+4.5rem)] pb-[var(--fondo-pagina)] flex flex-col gap-4 max-w-xl mx-auto'}>
        <HeaderHome saluto={saluto(new Date().getHours())} nome="Marco" />

        {dati?.eroe && (
          <HeroOggi
            titolo={dati.eroe.workouts.title}
            categoria={categoriaDi(dati.eroe.workouts.sections)}
            completato={dati.eroe.status === 'completed'}
            stato={dati.eroe.status === 'completed' ? 'Completato' : dati.eroe.completed_date === dati.oggiStr ? 'Allenamento di oggi' : 'Prossimo allenamento'}
            meta={[
              { etichetta: 'Durata', valore: testoMinuti(durataWorkout(dati.eroe.workouts.sections)) },
              { etichetta: 'Blocchi', valore: numeroBlocchi(dati.eroe.workouts.sections) },
            ]}
            onOpen={() => apri(dati.eroe)}
            onToggle={() => setAvviso(true)}
          />
        )}

        {avviso && (
          <p role="status" className="rounded-2xl border border-brand/30 bg-brand/10 px-4 py-3 text-sm font-medium text-brand">
            È un esempio: qui il tuo atleta segna l&apos;allenamento come fatto.
          </p>
        )}

        {dati && <AnelloSettimana weeklyStatus={dati.settimana} onGiorno={apriGiorno} />}
        {dati?.evento && (
          <BannerObiettivo evento={dati.evento} giorni={dati.giorni} onOpen={() => apri(dati.evento)} />
        )}
        {dati && <ListaInArrivo items={dati.inArrivo} onOpen={apri} />}
      </div>
    </div>
  )
}
