import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Perché questi test esistono (Task 7 dell'analisi della corsa)
// ─────────────────────────────────────────────────────────────
//  · i numeri già noti si vedono SUBITO: solo i giri aspettano la rete;
//  · «Prima» e «Dopo» li decide la data, non l'ordine dei tocchi;
//  · i giri si confrontano solo se sono lo stesso numero, se no si dice perché;
//  · «nessun numero si inventa»: ciò che manca è «—», e una lettura fallita
//    non diventa «l'orologio non ha registrato i giri» (né il contrario);
//  · una risposta arrivata dopo aver cambiato corse non sostituisce quelle nuove.

// Una promessa per ogni lettura, da risolvere a mano: { attivita, rispondi }.
const letture = vi.hoisted(() => [])
vi.mock('../../supabaseClient', () => ({ supabase: { finto: true } }))
vi.mock('../../lib/attivitaGarmin', async (originale) => ({
  ...(await originale()),
  leggiDettagliCorsa: vi.fn((_s, attivita) => new Promise(rispondi => { letture.push({ attivita, rispondi }) })),
}))

const { default: ConfrontoDueCorse } = await import('../corsa/analisi/ConfrontoDueCorse')

const giriDa = (passi) => passi.map((p, i) => ({ n: i + 1, distanza_m: 1000, tempo_s: p, passo_s: p, fc: 150 }))
const chiesto = (n) => Array.from({ length: n }, () => ({ tipo: 'corsa', obiettivo: 'passo', veloce_s: 290, lento_s: 300 }))

// Una corsa come la restituisce `leggiCorseAnalisi`.
const corsa = (id, giorno, extra = {}) => ({
  id, fonte: 'garmin', giorno, tipo: 'RUNNING', durata_s: 3000, distanza_m: 10000,
  fc_media: 150.4, fc_max: 175, parziali: null, giri: giriDa([300, 300, 300]), programma: null,
  athlete_workout_id: null, ...extra,
})
const vecchia = corsa('v', '2025-11-03', { durata_s: 3060 })
const nuova = corsa('n', '2026-10-05', { distanza_m: 12500, durata_s: 3600, fc_media: 148 })

const rispondi = async (id, dettagli) => {
  const l = letture.findLast(x => (x.attivita.garmin_id ?? x.attivita.apple_id) === id)
  await act(async () => { l.rispondi(dettagli) })
}
const celle = (tabella, riga) => within(within(tabella).getByRole('row', { name: riga })).getAllByRole('cell').map(c => c.textContent)
const numeri = () => screen.getByRole('table', { name: 'I numeri delle due corse' })
const giri = () => screen.queryByRole('table', { name: 'Giro per giro' })
const apri = (a, b, onChiudi = () => {}) => render(<ConfrontoDueCorse a={a} b={b} onChiudi={onChiudi} />)

beforeEach(() => { letture.length = 0 })

describe('ConfrontoDueCorse · i numeri', () => {
  it('la corsa più vecchia è «Prima» anche se è stata scelta per seconda, e i numeri ci sono prima della rete', () => {
    apri(nuova, vecchia)
    expect(within(numeri()).getAllByRole('columnheader').map(c => c.textContent).filter(Boolean)).toEqual(['Prima', 'Dopo'])
    expect(celle(numeri(), /^Data/)).toEqual(['3 nov 2025', '5 ott 2026'])
    expect(celle(numeri(), /^Distanza/)).toEqual(['10 km', '12,5 km'])
    expect(celle(numeri(), /^Passo medio/)).toEqual(['5:06 /km', '4:48 /km'])
    expect(celle(numeri(), /^FC media/)).toEqual(['150 bpm', '148 bpm'])
    expect(celle(numeri(), /^Nel passo chiesto/)).toEqual(['—', '—'])
    expect(giri()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Carico i giri')
  })

  it('un numero che manca è «—», mai zero', () => {
    apri(corsa('v', '2026-01-01', { distanza_m: null, fc_media: 0 }), corsa('n', '2026-02-01', { durata_s: null, fc_media: null }))
    expect(celle(numeri(), /^Distanza/)).toEqual(['—', '10 km'])
    expect(celle(numeri(), /^Passo medio/)).toEqual(['—', '—'])
    expect(celle(numeri(), /^FC media/)).toEqual(['—', '—'])
  })

  it('«Nel passo chiesto» conta i giri giudicati: tutti dentro in verde, qualcuno fuori in arancione', () => {
    // Il terzo passo è libero: non ha un esito e non si conta.
    const programma = [...chiesto(2), { tipo: 'recupero', obiettivo: 'libero' }]
    apri(corsa('v', '2026-01-01', { programma, giri: giriDa([295, 330, 500]) }),
      corsa('n', '2026-02-01', { programma, giri: giriDa([295, 298, 500]) }))
    expect(celle(numeri(), /^Nel passo chiesto/)).toEqual(['1 giro su 2', '2 giri su 2'])
    expect(screen.getByText('1 giro su 2')).toHaveClass('text-orange-400')
    expect(screen.getByText('2 giri su 2')).toHaveClass('text-green-400')
  })

  it('due corse dello stesso giorno: resta l\'ordine della scelta, e lo dice', () => {
    apri(corsa('x', '2026-02-01', { distanza_m: 5000 }), corsa('y', '2026-02-01', { distanza_m: 8000 }))
    expect(celle(numeri(), /^Distanza/)).toEqual(['5 km', '8 km'])
    expect(screen.getByText(/stesso giorno/)).toBeInTheDocument()
  })
})

describe('ConfrontoDueCorse · giro per giro', () => {
  it('legge i dettagli con la chiave della tabella giusta, Garmin e Apple Watch', () => {
    apri(vecchia, { ...nuova, fonte: 'apple' })
    expect(letture.map(l => l.attivita)).toEqual([{ garmin_id: 'v' }, { apple_id: 'n' }])
  })

  it('stesso numero di giri: lo scarto ha sempre il segno, verde se più veloce, arancione se più lento', async () => {
    apri(vecchia, nuova)
    await rispondi('v', { giri: giriDa([300, 300, 300, 300]) })
    expect(giri()).toBeNull()
    await rispondi('n', { giri: giriDa([292, 307, 300, null]) })
    expect(celle(giri(), /^1 /)).toEqual(['5:00 /km', '4:52 /km', '−8 s, più veloce'])
    expect(celle(giri(), /^2 /)).toEqual(['5:00 /km', '5:07 /km', '+7 s, più lento'])
    expect(celle(giri(), /^3 /)).toEqual(['5:00 /km', '5:00 /km', '±0 s'])
    expect(celle(giri(), /^4 /)).toEqual(['5:00 /km', '—', '—'])
    expect(screen.getByText('−8 s')).toHaveClass('text-green-400')
    expect(screen.getByText('+7 s')).toHaveClass('text-orange-400')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('numero di giri diverso: nessuna tabella, e dice perché', async () => {
    apri(vecchia, nuova)
    await rispondi('v', { giri: giriDa([300, 300]) })
    await rispondi('n', { giri: giriDa([300]) })
    expect(giri()).toBeNull()
    expect(screen.getByText(/«Prima» ha 2 giri, «Dopo» ne ha 1/)).toBeInTheDocument()
  })

  it('una lettura fallita si dice, e il resto della scheda rimane', async () => {
    apri(vecchia, nuova)
    await rispondi('v', { giri: giriDa([300, 300, 300]) })
    await rispondi('n', null)
    expect(giri()).toBeNull()
    expect(screen.getByText(/Non sono riuscito a leggere i giri della corsa «Dopo»/)).toBeInTheDocument()
    expect(celle(numeri(), /^Distanza/)).toEqual(['10 km', '12,5 km'])
  })

  it('una corsa che non ha mai avuto dettagli non è una lettura fallita', async () => {
    apri({ ...vecchia, giri: null }, nuova)
    await rispondi('v', null)
    await rispondi('n', { giri: giriDa([300, 300, 300]) })
    expect(screen.getByText(/La corsa «Prima» non ha i giri/)).toBeInTheDocument()
    expect(screen.queryByText(/Non sono riuscito/)).toBeNull()
  })
})

describe('ConfrontoDueCorse · cambio e chiusura', () => {
  it('cambiate le corse, la risposta vecchia arrivata tardi non conta', async () => {
    const altra = corsa('z', '2026-10-12')
    const { rerender } = apri(vecchia, nuova)
    rerender(<ConfrontoDueCorse a={vecchia} b={altra} onChiudi={() => {}} />)
    const [v1, n1, v2, z] = letture
    await act(async () => { v2.rispondi({ giri: giriDa([310]) }); z.rispondi({ giri: giriDa([305]) }) })
    expect(celle(giri(), /^1 /)).toEqual(['5:10 /km', '5:05 /km', '−5 s, più veloce'])
    await act(async () => { v1.rispondi({ giri: giriDa([200]) }); n1.rispondi({ giri: giriDa([250]) }) })
    expect(celle(giri(), /^1 /)).toEqual(['5:10 /km', '5:05 /km', '−5 s, più veloce'])
  })

  it('cambiate le corse, i giri di prima spariscono subito', async () => {
    const { rerender } = apri(vecchia, nuova)
    await rispondi('v', { giri: giriDa([300]) })
    await rispondi('n', { giri: giriDa([290]) })
    expect(giri()).toBeInTheDocument()
    rerender(<ConfrontoDueCorse a={vecchia} b={corsa('z', '2026-10-12')} onChiudi={() => {}} />)
    expect(giri()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Carico i giri')
  })

  it('le stesse corse ridisegnate non si riscaricano', () => {
    const { rerender } = apri(vecchia, nuova)
    rerender(<ConfrontoDueCorse a={{ ...vecchia }} b={{ ...nuova }} onChiudi={() => {}} />)
    expect(letture).toHaveLength(2)
  })

  it('la X chiude', async () => {
    const onChiudi = vi.fn()
    apri(vecchia, nuova, onChiudi)
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(onChiudi).toHaveBeenCalledTimes(1)
  })
})
