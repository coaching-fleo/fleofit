import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConfrontoDueCorse from '../corsa/analisi/ConfrontoDueCorse'

// Perché questi test esistono (Task 7 dell'analisi della corsa)
// ─────────────────────────────────────────────────────────────
//  · la più vecchia sta a sinistra: lo decide la data, non l'ordine dei tocchi;
//  · numeri e giri vengono dalle righe del Report: ci sono anche se i dettagli mancano;
//  · si confrontano solo giri simili: 400 m contro 1 km direbbe «più veloce» di
//    due lavori diversi, e un recupero più svelto non è un progresso;
//  · «nessun numero si inventa»: ciò che manca, o non si può confrontare, è «—».

// Un giro: di base 1 km al passo dato.
const giro = (passo_s, extra = {}) => ({ distanza_m: 1000, tempo_s: passo_s, passo_s, fc: 150, ...extra })
const numera = (giri) => giri.map((g, i) => ({ n: i + 1, ...g }))
const giriDa = (passi) => numera(passi.map(p => giro(p)))
const chiesto = (n) => Array.from({ length: n }, () => ({ tipo: 'corsa', obiettivo: 'passo', veloce_s: 290, lento_s: 300 }))

// Una corsa come la restituisce `leggiCorseAnalisi`.
const corsa = (id, giorno, extra = {}) => ({
  id, fonte: 'garmin', giorno, tipo: 'RUNNING', durata_s: 3000, distanza_m: 10000,
  fc_media: 150.4, fc_max: 175, parziali: null, giri: giriDa([300, 300, 300]), programma: null,
  athlete_workout_id: null, ...extra,
})
const vecchia = corsa('v', '2025-11-03', { durata_s: 3060 })
const nuova = corsa('n', '2026-10-05', { distanza_m: 12500, durata_s: 3600, fc_media: 148 })

const celle = (tabella, riga) => within(within(tabella).getByRole('row', { name: riga })).getAllByRole('cell').map(c => c.textContent)
const numeri = () => screen.getByRole('table', { name: 'I numeri delle due corse' })
const giri = () => screen.queryByRole('table', { name: 'Giro per giro' })
const apri = async (a, b, { onChiudi = () => {}, leggi = async () => null, soglie } = {}) => {
  const esito = render(<ConfrontoDueCorse a={a} b={b} leggi={leggi} soglie={soglie} onChiudi={onChiudi} />)
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  return esito
}

describe('ConfrontoDueCorse · i numeri', () => {
  it('la corsa più vecchia sta a sinistra anche se è stata scelta per seconda, e ogni colonna porta la sua data', async () => {
    await apri(nuova, vecchia)
    expect(within(numeri()).getAllByRole('columnheader').map(c => c.textContent).filter(Boolean)).toEqual(['3 nov 2025', '5 ott 2026', 'Differenza'])
    expect(celle(numeri(), /^Distanza/)).toEqual(['10 km', '12,5 km', '+2,5 km'])
    expect(celle(numeri(), /^Passo medio/)).toEqual(['5:06', '4:48', '−18 s'])
    expect(celle(numeri(), /^Battito medio/)).toEqual(['150', '148', '−2'])
    // Nessuna delle due ha un programma: la riga non c'è.
    expect(within(numeri()).queryByRole('row', { name: /^Nel passo chiesto/ })).toBeNull()
    expect(giri()).toBeInTheDocument()
  })

  it('un numero che manca è «—», mai zero', async () => {
    await apri(corsa('v', '2026-01-01', { distanza_m: null, fc_media: null }), corsa('n', '2026-02-01', { durata_s: null, fc_media: null }))
    expect(celle(numeri(), /^Distanza/)).toEqual(['—', '10 km', '—'])
    // Se manca da tutte e due la riga non c'è, invece di due trattini.
    expect(within(numeri()).queryByRole('row', { name: /^(Passo|Battito) medio/ })).toBeNull()
  })

  it('«Nel passo chiesto» conta i giri giudicati: tutti dentro in verde, qualcuno fuori in arancione', async () => {
    // Il terzo passo è libero: non ha un esito e non si conta.
    const programma = [...chiesto(2), { tipo: 'recupero', obiettivo: 'libero' }]
    await apri(corsa('v', '2026-01-01', { programma, giri: giriDa([295, 330, 500]) }),
      corsa('n', '2026-02-01', { programma, giri: giriDa([295, 298, 500]) }))
    expect(celle(numeri(), /^Nel passo chiesto/)).toEqual(['1 su 2', '2 su 2', ''])
    expect(screen.getByText('1 su 2')).toHaveClass('text-orange-400')
    expect(screen.getByText('2 su 2')).toHaveClass('text-green-400')
  })

  it('due corse dello stesso giorno: resta l\'ordine della scelta, e lo dice', async () => {
    await apri(corsa('x', '2026-02-01', { distanza_m: 5000 }), corsa('y', '2026-02-01', { distanza_m: 8000 }))
    expect(celle(numeri(), /^Distanza/)).toEqual(['5 km', '8 km', '+3,0 km'])
    expect(within(numeri()).getAllByRole('columnheader').map(c => c.textContent).filter(Boolean)).toEqual(['Prima', 'Dopo', 'Differenza'])
    expect(screen.getByText(/stesso giorno/)).toBeInTheDocument()
  })

  it('stesso giorno ma con l\'ora d\'inizio nella riga: decide l\'ora', async () => {
    await apri(corsa('sera', '2026-02-01', { distanza_m: 5000, inizio: '2026-02-01T18:00:00+00:00' }),
      corsa('mattina', '2026-02-01', { distanza_m: 8000, inizio: '2026-02-01T07:00:00Z' }))
    expect(celle(numeri(), /^Distanza/)).toEqual(['8 km', '5 km', '−3,0 km'])
    expect(screen.queryByText(/stesso giorno/)).toBeNull()
  })
})

const conGiri = (g1, g2) => apri({ ...vecchia, giri: numera(g1) }, { ...nuova, giri: numera(g2) })
const scarti = () => within(giri()).getAllByRole('row').slice(1).map(r => within(r).getAllByRole('cell')[2]?.textContent)

describe('ConfrontoDueCorse · giro per giro', () => {
  it('lo scarto ha sempre il segno, verde se più veloce, arancione se più lento', async () => {
    await conGiri([giro(300), giro(300), giro(300), giro(300)], [giro(292), giro(307), giro(300), giro(null)])
    expect(celle(giri(), /^1 /)).toEqual(['5:00 /km 1,00 km', '4:52 /km 1,00 km', '−8 s, più veloce'])
    expect(celle(giri(), /^2 /)[2]).toBe('+7 s, più lento')
    expect(celle(giri(), /^3 /)[2]).toBe('uguale')
    expect(celle(giri(), /^4 /).slice(1)).toEqual(['— 1,00 km', '—'])
    expect(screen.getByText('−8 s')).toHaveClass('text-green-400')
    expect(screen.getByText('+7 s')).toHaveClass('text-orange-400')
  })

  it('numero di giri diverso: nessuna tabella, e dice perché', async () => {
    await conGiri([giro(300), giro(300)], [giro(300)])
    expect(giri()).toBeNull()
    expect(screen.getByText(/^Il 3 nov 2025 ha fatto 2 giri, il 5 ott 2026 1:/)).toBeInTheDocument()
  })

  it('una corsa senza giri: nessuna tabella, e dice quale', async () => {
    await apri({ ...vecchia, giri: null }, nuova)
    expect(giri()).toBeNull()
    expect(screen.getByText("Il 3 nov 2025 l'orologio non ha registrato i giri.")).toBeInTheDocument()
  })

  it('6 × 400 m contro 6 × 1 km: distanze a vista, nessuno scarto, e una frase', async () => {
    const quattrocento = Array.from({ length: 6 }, () => giro(240, { distanza_m: 400, tempo_s: 96 }))
    await conGiri(quattrocento, Array.from({ length: 6 }, () => giro(270)))
    expect(celle(giri(), /^1 /)).toEqual(['4:00 /km 0,40 km', '4:30 /km 1,00 km'])
    expect(within(giri()).queryByRole('columnheader', { name: 'Differenza' })).toBeNull()
    expect(screen.getByText(/troppo diversi per calcolare la differenza/)).toBeInTheDocument()
    expect(screen.queryByText(/più lento/)).toBeNull()
  })

  it('3 minuti a 667 m contro 750 m: si confrontano per la durata', async () => {
    await conGiri([giro(270, { distanza_m: 667, tempo_s: 180 })], [giro(240, { distanza_m: 750, tempo_s: 180.4 })])
    expect(scarti()).toEqual(['−30 s, più veloce'])
  })

  it('i margini: 5% del giro più lungo, almeno 20 m, oppure 3 secondi', async () => {
    // Le durate della seconda corsa sono lontane, tranne nelle ultime due righe.
    const g = (distanza_m, tempo_s) => giro(300, { distanza_m, tempo_s })
    await conGiri([g(950, 300), g(949, 300), g(100, 60), g(100, 60), g(400, 100), g(400, 100), g(null, 300)],
      [g(1000, 900), g(1000, 900), g(120, 900), g(121, 900), g(800, 103), g(800, 104), g(null, 900)])
    expect(scarti()).toEqual(['uguale', '—', 'uguale', '—', 'uguale', '—', '—'])
  })

  it('l\'ultimo giro è un avanzo: «—» solo lì, gli altri si confrontano', async () => {
    await conGiri([giro(300), giro(300), giro(330, { distanza_m: 20, tempo_s: 7 })],
      [giro(295), giro(290), giro(310, { distanza_m: 350, tempo_s: 109 })])
    expect(scarti()).toEqual(['−5 s, più veloce', '−10 s, più veloce', '—'])
    expect(screen.getByText(/troppo diversi/)).toBeInTheDocument()
  })
})

describe('ConfrontoDueCorse · i tipi di giro', () => {
  const rec = (passo, extra) => giro(passo, { distanza_m: 140, tempo_s: 90, ...extra })

  it('un recupero più svelto resta grigio, col suo nome sotto il numero', async () => {
    await conGiri([giro(240, { tipo: 'corsa' }), rec(667, { tipo: 'recupero' })],
      [giro(238, { tipo: 'corsa' }), rec(629, { tipo: 'recupero' })])
    expect(scarti()).toEqual(['−2 s, più veloce', '−38 s'])
    expect(screen.getByText('−38 s')).toHaveClass('text-gray-400')
    expect(screen.getByText('−38 s')).not.toHaveClass('text-green-400')
    expect(within(giri()).getByRole('rowheader', { name: '2 Recupero' })).toBeInTheDocument()
    expect(within(giri()).getByRole('rowheader', { name: '1' })).toBeInTheDocument()
  })

  it('il tipo arriva dal programma quando il giro non lo dice', async () => {
    const programma = [{ tipo: 'riscaldamento' }, { tipo: 'corsa' }, { tipo: 'defaticamento' }]
    const g = (p) => giriDa([p, p, p])
    await apri({ ...vecchia, giri: g(300), programma }, { ...nuova, giri: g(290), programma })
    expect(scarti()).toEqual(['−10 s', '−10 s, più veloce', '−10 s'])
    expect(within(giri()).getByRole('rowheader', { name: '1 Riscaldamento' })).toBeInTheDocument()
    expect(within(giri()).getByRole('rowheader', { name: '3 Defaticamento' })).toBeInTheDocument()
  })

  it('un programma con un altro numero di passi non dà il nome ai giri', async () => {
    const programma = [{ tipo: 'riscaldamento' }]
    await apri({ ...vecchia, giri: giriDa([300, 300]), programma }, { ...nuova, giri: giriDa([290, 290]), programma })
    expect(scarti()).toEqual(['−10 s, più veloce', '−10 s, più veloce'])
  })

  it('tipi diversi: quel giro non si confronta, e si vede perché', async () => {
    await conGiri([giro(300), giro(300, { tipo: 'corsa' })], [giro(300), giro(290, { tipo: 'recupero' })])
    expect(scarti()).toEqual(['uguale', '—'])
    expect(celle(giri(), /^2/).slice(0, 2)).toEqual(['5:00 /km Corsa 1,00 km', '4:50 /km Recupero 1,00 km'])
  })

  it('un tipo noto da una parte sola: si confronta, in grigio se è un recupero', async () => {
    await conGiri([rec(667, { tipo: 'recupero' })], [rec(629)])
    expect(scarti()).toEqual(['−38 s'])
  })
})

describe('ConfrontoDueCorse · cambio e chiusura', () => {
  it('un giro quasi da fermo dice quanto è durato, non un passo da 25 minuti al km, e non si confronta', async () => {
    const fermo = (tempo_s) => giro(1500, { distanza_m: 60, tempo_s })
    await apri(corsa('v', '2026-01-01', { giri: numera([giro(300), fermo(90)]) }), corsa('n', '2026-02-01', { giri: numera([giro(290), fermo(95)]) }))
    expect(celle(giri(), /^2/)).toEqual(['1:30 min 0,06 km', '1:35 min 0,06 km', '—'])
    expect(celle(giri(), /^1/)[2]).toMatch('−10 s')
    // Anche da una parte sola; a 15:00 giuste resta il passo.
    await apri(corsa('v', '2026-01-01', { giri: numera([giro(900), giro(901, { tempo_s: null })]) }), corsa('n', '2026-02-01', { giri: numera([giro(890), giro(890)]) }))
    const [, seconda] = screen.getAllByRole('table', { name: 'Giro per giro' })
    expect(celle(seconda, /^1/)[0]).toMatch('15:00 /km')
    expect(celle(seconda, /^2/)).toEqual(['— 1,00 km', '14:50 /km 1,00 km', '—'])
  })

  it('la X chiude', async () => {
    const onChiudi = vi.fn()
    await apri(vecchia, nuova, { onChiudi })
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1))
  })
})

describe('ConfrontoDueCorse · i grafici', () => {
  const PUNTI = Array.from({ length: 101 }, (_, i) => i / 20) // 5 km, un punto ogni 50 m
  const dettagli = (passo, fc) => ({
    serie: { km: PUNTI, passo_s: PUNTI.map(() => passo), fc: PUNTI.map(k => fc + Math.floor(k)), alt: PUNTI.map(k => 100 + k) },
    parziali: Array.from({ length: 5 }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc: fc + i, cadenza: 170, salita_m: 1 })),
  })
  const cinque = (id, giorno, passo, fc) => corsa(id, giorno, { distanza_m: 5000, durata_s: passo * 5, fc_media: fc, giri: null })
  const titoli = () => screen.queryAllByRole('heading', { level: 3 }).map(h => h.textContent)

  it('con i dettagli ci sono tutti, con la frase in testa e senza il disegno del percorso', async () => {
    const leggi = vi.fn(async (c) => (c.id === 'v' ? dettagli(300, 150) : dettagli(290, 150)))
    await apri(cinque('v', '2026-10-01', 300, 152), cinque('n', '2026-11-08', 290, 152), { leggi, soglie: { fcSoglia: 170, passoSoglia_s: 260 } })
    expect(leggi).toHaveBeenCalledTimes(2)
    expect(screen.getByText("L'8 nov ha corso 10 secondi al km più veloce, con lo stesso battito medio. A ogni battito ha fatto più strada.")).toBeInTheDocument()
    expect(titoli()).toEqual(['Passo', 'Battito', 'Cadenza', 'Altitudine', 'Chilometro per chilometro', 'Distacco', 'Passo allo stesso battito', 'Tempo nelle zone', 'Prima e seconda metà', 'Tratti migliori'])
    expect(screen.queryByText(/Percorso/)).toBeNull()
    // Dieci secondi al km per cinque km.
    expect(screen.getByText("Se le due corse fossero partite insieme, dopo 5 km l'8 nov sarebbe davanti di 50 secondi.")).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Chilometro 1: 1 ott 5:00, 8 nov 4:50' })).toBeInTheDocument()
  })

  it('le frecce sul grafico scelgono il punto, e si torna alla media', async () => {
    await apri(cinque('v', '2026-10-01', 300, 152), cinque('n', '2026-11-08', 290, 152), { leggi: async () => dettagli(300, 150) })
    const u = userEvent.setup()
    screen.getByRole('slider', { name: /^Passo/ }).focus()
    await u.keyboard('{ArrowRight}')
    expect(screen.getAllByText('Al km 2,7').length).toBeGreaterThan(0)
    await u.click(screen.getAllByRole('button', { name: 'Torna alla media' })[0])
    expect(screen.queryByText('Al km 2,7')).toBeNull()
  })

  describe('il dito sul grafico', () => {
    const dito = (x, y) => ({ touches: [{ clientX: x, clientY: y }] })
    const apriGrafico = async () => {
      await apri(cinque('v', '2026-10-01', 300, 152), cinque('n', '2026-11-08', 290, 152), { leggi: async () => dettagli(300, 150) })
      const grafico = screen.getByRole('slider', { name: /^Passo/ })
      grafico.getBoundingClientRect = () => ({ left: 0, width: 100 })
      return grafico
    }
    const scelto = (g) => Number(g.getAttribute('aria-valuenow'))

    it('in orizzontale il punto segue il dito e la pagina sta ferma, anche se poi il dito scende', async () => {
      const g = await apriGrafico()
      fireEvent.touchStart(g, dito(20, 50))
      // `fireEvent` torna falso quando qualcuno ha chiamato `preventDefault`.
      expect(fireEvent.touchMove(g, dito(40, 52))).toBe(false)
      expect(scelto(g)).toBe(2)
      expect(fireEvent.touchMove(g, dito(60, 120))).toBe(false)
      expect(scelto(g)).toBe(3)
    })

    it('in verticale scorre la pagina e il grafico resta sulla media', async () => {
      const g = await apriGrafico()
      fireEvent.touchStart(g, dito(20, 50))
      expect(fireEvent.touchMove(g, dito(24, 80))).toBe(true)
      expect(fireEvent.touchMove(g, dito(80, 90))).toBe(true)
      fireEvent.touchEnd(g, { touches: [] })
      expect(scelto(g)).toBe(0)
    })

    it('un tocco fermo sceglie il punto', async () => {
      const g = await apriGrafico()
      fireEvent.touchStart(g, dito(60, 50))
      fireEvent.touchEnd(g, { touches: [] })
      expect(scelto(g)).toBe(3)
    })
  })

  it('una senza punti: lo dice con la data, e i numeri restano', async () => {
    await apri(cinque('v', '2026-10-01', 300, 152), cinque('n', '2026-11-08', 290, 152), { leggi: async (c) => (c.id === 'v' ? dettagli(300, 150) : null) })
    expect(screen.getByText(/^Della corsa dell'8 nov non ho trovato i dati punto per punto/)).toBeInTheDocument()
    expect(titoli()).not.toContain('Passo')
    expect(celle(numeri(), /^Passo medio/)).toEqual(['5:00', '4:50', '−10 s'])
  })

  it('battito diverso di oltre 5: niente verde né arancione, perché lo sforzo non è lo stesso', async () => {
    await apri(cinque('v', '2026-10-01', 300, 150), cinque('n', '2026-11-08', 280, 165))
    expect(screen.getByText(/anche lo sforzo/)).toBeInTheDocument()
    expect(within(numeri()).getByText('−20 s')).toHaveClass('text-gray-400')
  })

  it('una lettura che fallisce non lascia il foglio a caricare', async () => {
    await apri(vecchia, nuova, { leggi: async () => { throw new Error('rete') } })
    expect(screen.getByText(/^Di queste due corse non ho trovato/)).toBeInTheDocument()
    expect(numeri()).toBeInTheDocument()
  })
})
