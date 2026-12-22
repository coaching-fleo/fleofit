import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// Perché questi test esistono (Task 6 dell'analisi della corsa)
// ─────────────────────────────────────────────────────────────
//  · la lista serve a vedere subito chi è più carico: l'ordine e la pillola
//    devono venire dalla Forma, e chi non ne ha una non riceve uno stato;
//  · un atleta senza corse o con la lettura fallita non sparisce in silenzio;
//  · il tocco e il confronto aprono il report sullo stesso periodo;
//  · una risposta arrivata tardi non scrive sopra il periodo nuovo.

const dati = vi.hoisted(() => ({ corse: {}, guasti: new Set(), letture: [], attesa: null, chi: [], guastoChi: false }))
vi.mock('../../supabaseClient', () => ({ supabase: {} }))
vi.mock('../../lib/aptica', () => ({ vibraScelta: vi.fn(), battito: vi.fn() }))
vi.mock('../../lib/analisiCorsaDb', async (vero) => ({
  fontiCorse: (await vero()).fontiCorse,
  leggiCorseAnalisi: vi.fn(async (_s, id, da, a) => {
    dati.letture.push({ id, da, a })
    const guasto = dati.guasti.has(id)
    const corse = (dati.corse[id] || []).filter(c => c.giorno >= da && c.giorno <= a)
    if (dati.attesa) await dati.attesa({ id, da, a })
    return { corse: guasto ? [] : corse, guasto }
  }),
  leggiChiHaCorso: vi.fn(async (_s, da, a) => {
    dati.chi.push({ da, a })
    const ids = Object.keys(dati.corse).filter(id => dati.corse[id].some(c => c.giorno >= da && c.giorno <= a))
    return dati.guastoChi ? { ids: new Set(), guasto: true } : { ids: new Set(ids), guasto: false }
  }),
}))
vi.mock('../../lib/soglieDb', () => ({ leggiSoglieSquadra: vi.fn(async () => ({ soglie: {}, guasto: false })) }))

const { default: ListaCorsaSquadra } = await import('../corsa/analisi/ListaCorsaSquadra')

const OGGI = new Date('2026-10-14T10:00:00')
const OTTO = { da: '2026-08-24', a: '2026-10-18', periodo: 8 }

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const corsa = (giorno, { km = 10, fc = 150 } = {}) => ({
  id: `g-${giorno}`, fonte: 'garmin', giorno, tipo: 'RUNNING',
  durata_s: km * 300, distanza_m: km * 1000, fc_media: fc, fc_max: fc ? fc + 45 : null,
  parziali: fc ? Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: 300, passo_s: 300, fc })) : null,
  giri: null, programma: null, athlete_workout_id: null,
})
const corseFra = (da, a, ogni, opzioni) => {
  const lista = []
  for (let g = da; g <= a; g = aggiungi(g, ogni)) lista.push(corsa(g, opzioni))
  return lista
}
const costante = () => corseFra('2026-06-01', '2026-10-13', 3)

const ATLETI = [
  { id: 'm', name: 'Marco', surname: 'Neri', photo_url: null },
  { id: 'l', name: 'Luca', surname: 'Verdi', photo_url: null },
  { id: 's', name: 'Sara', surname: 'Bianchi', photo_url: null },
  { id: 'f', name: 'Franca', surname: 'Gallo', photo_url: null },
]

function Dove() {
  const { pathname, search } = useLocation()
  return <p data-testid="dove">{pathname + search}</p>
}
const albero = (props) => (
  <MemoryRouter initialEntries={['/report']}>
    <ListaCorsaSquadra atleti={ATLETI} {...OTTO} {...props} />
    <Routes><Route path="*" element={<Dove />} /></Routes>
  </MemoryRouter>
)
const dove = () => screen.getByTestId('dove').textContent
// La lista vera, non lo scheletro (che ha lo stesso titolo).
const pronta = () => screen.findByRole('list', { name: 'Atleti che corrono' })
const righe = () => within(screen.getByRole('list', { name: 'Atleti che corrono' })).getAllByRole('button')
const riga = (nome) => righe().find(r => r.textContent.includes(nome))

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OGGI)
  dati.corse = {
    m: costante(),
    l: corseFra('2026-09-01', '2026-10-10', 5, { fc: null }),
    s: [...costante(), ...corseFra('2026-10-06', '2026-10-14', 1, { km: 18 })],
    f: [],
  }
  dati.guasti = new Set()
  dati.letture = []
  dati.attesa = null
  dati.chi = []
  dati.guastoChi = false
})
afterEach(() => vi.useRealTimers())

describe('ListaCorsaSquadra', () => {
  it('meno di quattro settimane di corse: la Forma dice da quale giorno, e perché', async () => {
    dati.corse.m = corseFra('2026-09-20', '2026-10-13', 3)
    render(albero())
    await pronta()
    expect(within(riga('Marco')).getByText('Stato dal 18 ott')).toBeInTheDocument()
    expect(screen.getByText('Lo stato arriva dopo quattro settimane di corse: fino ad allora vedi da quale giorno.')).toBeInTheDocument()
  })

  it('dice da quali orologi vengono i numeri', async () => {
    dati.corse.l = dati.corse.l.map(c => ({ ...c, fonte: 'apple' }))
    render(albero())
    await pronta()
    expect(screen.getByText('Dati da Garmin e Apple Watch')).toBeInTheDocument()
  })

  it('prima chi è più carico; senza Forma in fondo, con «—» e senza pillola', async () => {
    render(albero())
    await pronta()
    expect(screen.getByRole('heading', { name: 'Prima chi è più carico' })).toBeInTheDocument()
    expect(righe().map(r => r.textContent.match(/Marco|Luca|Sara|Franca/)[0])).toEqual(['Sara', 'Marco', 'Luca'])
    expect(within(riga('Sara')).getByText('Troppo carico')).toBeInTheDocument()
    expect(within(riga('Luca')).getByText('Stato —')).toBeInTheDocument()
    expect(riga('Luca').textContent).not.toMatch(/carico|equilibrio/i)
    expect(riga('Luca').querySelectorAll('.rounded-full')).toHaveLength(1) // solo l'avatar, niente pillola vuota
    // I numeri del solo periodo: 8 corse da 10 km, non quelle lette per lo storico.
    expect(riga('Luca').textContent).toContain('80 km · 8 corse · 5:00 /km')
    expect(dati.letture).toContainEqual({ id: 's', da: '2026-06-01', a: '2026-10-18' })
  })

  it('dice quante corse sono senza frequenza cardiaca, e perché la Forma è «—»', async () => {
    dati.corse.m = [...costante(), corsa('2026-10-02', { fc: null })]
    render(albero())
    await pronta()
    expect(within(riga('Luca')).getByText('8 corse senza battito')).toBeInTheDocument()
    expect(within(riga('Marco')).getByText('1 corsa senza battito')).toBeInTheDocument()
    expect(riga('Marco').textContent).not.toContain('Stato')
    expect(riga('Sara').textContent).not.toContain('senza battito')
    expect(screen.getByText('«Stato —»: servono più corse con il battito, sia facili sia intense. Chi non ha uno stato è in fondo.')).toBeInTheDocument()
  })

  it('tutti hanno la Forma: nessuna riga che spiega «Stato —»', async () => {
    dati.corse.l = costante()
    render(albero())
    await pronta()
    expect(screen.queryByText(/^«Stato —»/)).toBeNull()
    // La stessa parola del report dell'atleta: «Forma» non si legge più.
    expect(document.body.textContent).not.toMatch(/Forma\b/)
  })

  it('nessuno ha una Forma: il titolo non parla di carico, l\'ordine è alfabetico', async () => {
    const senzaFascia = corseFra('2026-09-01', '2026-10-10', 5, { fc: null })
    dati.corse = { s: senzaFascia, m: [...senzaFascia, corsa('2026-10-12', { fc: null })], l: senzaFascia }
    render(albero())
    await pronta()
    expect(screen.getByRole('heading', { name: 'Chi ha corso in questo periodo' })).toBeInTheDocument()
    expect(screen.getByText('In ordine alfabetico. Tocca un atleta per aprire la sua analisi.')).toBeInTheDocument()
    expect(screen.queryByText(/più carico/)).toBeNull()
    expect(righe().map(r => r.textContent.match(/Marco|Luca|Sara/)[0])).toEqual(['Luca', 'Marco', 'Sara'])
    expect(screen.getByText('«Stato —»: servono più corse con il battito, sia facili sia intense.')).toBeInTheDocument()
  })

  it('dice quanti atleti senza corse restano fuori', async () => {
    render(albero())
    expect(await screen.findByText('1 atleta senza corse in questo periodo non è in elenco.')).toBeInTheDocument()
    expect(screen.queryByText(/Franca/)).toBeNull()
  })

  it('nessuno ha corso: una frase, nessuna lista', async () => {
    dati.corse = {}
    render(albero())
    expect(await screen.findByText('Nessuna corsa in questo periodo')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Confronta' })).toBeNull()
  })

  it('il tocco apre il report dell\'atleta sullo stesso periodo', async () => {
    render(albero())
    await pronta()
    await userEvent.click(riga('Marco'))
    expect(dove()).toBe('/report/m?periodo=8&categoria=Running')
  })

  it('«Confronta»: due atleti, poi il report del primo con l\'altro accanto', async () => {
    render(albero())
    await userEvent.click(await screen.findByRole('button', { name: 'Confronta' }))
    expect(screen.getByRole('button', { name: 'Scegli due atleti' })).toBeDisabled()
    await userEvent.click(riga('Sara'))
    expect(dove()).toBe('/report')
    expect(riga('Sara')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Scegli un altro atleta' })).toBeDisabled()
    await userEvent.click(riga('Marco'))
    await userEvent.click(screen.getByRole('button', { name: 'Confronta Sara e Marco' }))
    expect(dove()).toBe('/report/s?periodo=8&categoria=Running&con=m')
  })

  it('un terzo atleta prende il posto del primo scelto; «Annulla» torna alla lista', async () => {
    render(albero())
    await userEvent.click(await screen.findByRole('button', { name: 'Confronta' }))
    for (const nome of ['Sara', 'Marco', 'Luca']) await userEvent.click(riga(nome))
    expect(screen.getByRole('button', { name: 'Confronta Marco e Luca' })).toBeEnabled()
    expect(riga('Sara')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(riga('Marco')).not.toHaveAttribute('aria-pressed')
    expect(screen.queryByRole('button', { name: /^Confronta Marco/ })).toBeNull()
  })

  it('con le date libere il tocco le porta con sé', async () => {
    const intervallo = { da: '2026-09-01', a: '2026-10-10', settimane: 6 }
    render(albero({ da: intervallo.da, a: intervallo.a, periodo: 6, intervallo }))
    await pronta()
    await userEvent.click(riga('Marco'))
    expect(dove()).toBe('/report/m?da=2026-09-01&a=2026-10-10&categoria=Running')
  })

  it('prima chiede chi ha corso, poi legge solo le corse di quegli atleti', async () => {
    render(albero())
    await pronta()
    expect(dati.chi).toEqual([{ da: '2026-08-24', a: '2026-10-14' }])
    expect(dati.letture.map(l => l.id).sort()).toEqual(['l', 'm', 's']) // Franca no
    expect(screen.getByText(/^1 atleta senza corse/)).toBeInTheDocument()
  })

  it('non si sa chi ha corso: legge tutti, nessuno sparisce', async () => {
    dati.guastoChi = true
    render(albero())
    await pronta()
    expect(dati.letture.map(l => l.id).sort()).toEqual(['f', 'l', 'm', 's'])
    expect(righe()).toHaveLength(3)
  })

  it('con pochi atleti chiedere prima chi ha corso costerebbe di più: li legge e basta', async () => {
    render(albero({ atleti: ATLETI.slice(0, 3) }))
    await pronta()
    expect(dati.chi).toEqual([])
    expect(dati.letture).toHaveLength(3)
  })

  it('un periodo passato: dice di che giorno sono Forma e stato', async () => {
    render(albero({ da: '2026-07-06', a: '2026-09-20', periodo: 11 }))
    await pronta()
    expect(screen.getByRole('heading', { name: 'Prima chi era più carico' })).toBeInTheDocument()
    expect(screen.getByText(/^Lo stato è quello del 20 settembre 2026: gli ultimi 7 giorni/)).toBeInTheDocument()
  })

  it('fino a oggi: nessuna data', async () => {
    render(albero())
    await pronta()
    expect(screen.queryByText(/Lo stato è quello/)).toBeNull()
  })

  it('un nome lungo va a capo invece di finire con i puntini', async () => {
    render(albero({ atleti: [{ id: 'm', name: 'Francesca', surname: 'De Angelis', photo_url: null }] }))
    await pronta()
    const nome = within(riga('Francesca')).getByText('Francesca De Angelis')
    expect(nome.className).not.toMatch(/truncate/)
    expect(nome.className).toMatch(/line-clamp-2/)
  })

  it('una lettura fallita si dice, le altre restano, «Riprova» rilegge solo quella', async () => {
    dati.guasti = new Set(['m'])
    render(albero())
    expect(await screen.findByText('Non sono riuscito a leggere le corse di Marco Neri.')).toBeInTheDocument()
    expect(righe()).toHaveLength(2)
    expect(screen.getByText(/^1 atleta senza corse/)).toBeInTheDocument()
    dati.guasti = new Set()
    dati.letture = []
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    await waitFor(() => expect(righe()).toHaveLength(3))
    expect(dati.letture.map(l => l.id)).toEqual(['m'])
    expect(screen.queryByText(/Non sono riuscito/)).toBeNull()
  })

  it('tutte le letture fallite: non dice che nessuno ha corso', async () => {
    dati.guasti = new Set(['m', 'l', 's', 'f'])
    dati.guastoChi = true
    render(albero())
    expect(await screen.findByText('Non sono riuscito a leggere le corse di 4 atleti.')).toBeInTheDocument()
    expect(screen.queryByText('Nessuna corsa in questo periodo')).toBeNull()
  })

  it('cambiato il periodo mostra lo scheletro e ignora la risposta vecchia', async () => {
    const vecchie = []
    const giuste = dati.corse.l
    dati.corse.l = [corsa('2026-10-01', { km: 99 })] // quello che dirà la risposta in ritardo
    dati.attesa = ({ da }) => (da === '2026-06-01' ? new Promise(r => vecchie.push(r)) : null)
    const { rerender } = render(albero())
    expect(screen.getAllByTestId('riga-scheletro').length).toBeGreaterThan(0)
    dati.corse.l = giuste
    rerender(albero({ da: '2026-09-21', a: '2026-10-18', periodo: 4 }))
    await waitFor(() => expect(riga('Luca').textContent).toContain('40 km · 4 corse'))
    vecchie.forEach(r => r())
    await new Promise(r => setTimeout(r, 20))
    expect(riga('Luca').textContent).toContain('40 km · 4 corse')
  })

  it('oltre le 12 settimane dice che i km non hanno un confronto', async () => {
    render(albero({ da: '2026-04-20', periodo: 26 }))
    await pronta()
    expect(screen.getByText('Oltre le 12 settimane i km non si confrontano con il periodo prima.')).toBeInTheDocument()
    expect(riga('Marco').textContent).not.toMatch(/in aumento|in calo|come prima/)
  })

  it('le righe dello scheletro sono alte come quelle vere', async () => {
    render(albero())
    const alta = (el) => el.className.match(/min-h-\[\d+px\]/)[0]
    const scheletro = alta(screen.getAllByTestId('riga-scheletro')[0])
    await pronta()
    await waitFor(() => expect(alta(riga('Marco'))).toBe(scheletro))
  })
})
