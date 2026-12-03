import { describe, it, expect, vi } from 'vitest'
import { semi } from '../demoSemi'
import { render, screen } from '@testing-library/react'
import { CardSmaltire } from '../components/CruscottoCoachUI'
import { cosaGuardare } from '../lib/cosaGuardare'
import { segnaliRecupero, serieRecupero, segnaliTeam } from '../lib/recuperoGarmin'
import { righeDaGarmin, vociLibere, leggiAttivitaPeriodo, leggiDettagliCorsa, fonteVisibile, leggiAttivitaAssegnazione } from '../lib/attivitaGarmin'
import { clientDemo, azzeraDemo } from '../supabaseDemo'
import { FUNZIONE_CORSA, dettagliCorsa, confrontoGiri, haDettagliCorsa } from '../lib/corsaGarmin'
import { costruisciRecap } from '../lib/recapAllenamento'
import FoglioCorsaGarmin from '../components/FoglioCorsaGarmin'

// Le attività Garmin della demo (INVENTATE) servono a vedere, in
// `npm run demo:atleta`, la card «Da Garmin» e la voce grigia del calendario.
describe('le attività Garmin della demo', () => {
  const db = semi()
  const attivita = db.garmin_attivita

  it('una è abbinata da sola a una corsa completata di Sara', () => {
    const abbinata = attivita.find(a => a.athlete_workout_id)
    expect(abbinata.abbinamento).toBe('auto')
    const aw = db.athlete_workouts.find(x => x.id === abbinata.athlete_workout_id)
    expect(aw).toMatchObject({ athlete_id: 'at-sara', status: 'completed', workout_id: 'w-corsa' })
    expect(righeDaGarmin(abbinata).map(r => r.etichetta)).toContain('Passo')
  })

  it('una è libera, in un giorno senza allenamenti di Sara', () => {
    const libera = attivita.find(a => !a.athlete_workout_id)
    expect(libera.abbinamento).toBeNull()
    expect(db.athlete_workouts.filter(a => a.athlete_id === 'at-sara' && a.completed_date === libera.giorno)).toHaveLength(0)
    expect(vociLibere(attivita.filter(a => !a.athlete_workout_id), libera.giorno)).toHaveLength(1)
  })
})

// Le giornate Garmin della demo (INVENTATE): 35 giorni normali e 3 notti storte
// fino a ieri, così card «Recupero» e segnali si vedono in `npm run demo`.
describe('le giornate Garmin della demo', () => {
  const righe = semi().garmin_giornate

  it('sono tutte di Sara e hanno le tre colonne', () => {
    expect(righe.length).toBeGreaterThanOrEqual(35)
    for (const r of righe) {
      expect(r.athlete_id).toBe('at-sara')
      expect(r.giornata).toBeTruthy()
      expect(r.sonno.ore).toBeGreaterThan(0)
      expect(r.hrv.media_notte).toBeGreaterThan(0)
    }
  })

  it('le ultime 3 notti accendono i tre segnali, con un riferimento valido', () => {
    const tipi = segnaliRecupero(righe).map(s => s.tipo).sort()
    expect(tipi).toEqual(['fc', 'hrv', 'sonno'])
    expect(serieRecupero(righe).hrv.media).not.toBeNull()
  })

  it('«Da guardare» della Home coach con i segnali di Sara si disegna (telefono e desktop)', () => {
    const sara = { id: 'at-sara', name: 'Sara', surname: 'Demo' }
    const voci = cosaGuardare({ recupero: segnaliTeam([sara], righe) })
    expect(voci).toHaveLength(3)
    for (const compatto of [true, false]) {
      const { unmount } = render(<CardSmaltire voci={voci} compatto={compatto} onApri={() => {}} />)
      expect(screen.getAllByText('Recupero')).toHaveLength(3)
      unmount()
    }
  })
})

// «La corsa nel dettaglio» (01/12/2026): i dettagli INVENTATI delle due corse di
// Sara stanno in src/demoCorsa.json (prodotti da `compattaCorsa`, vedi
// src/lib/__tests__/demoCorsa.test.js). In `npm run demo:atleta` si vedono
// «Vedi la corsa», le schede del recap e «Programma e realtà».
describe('la corsa nel dettaglio della demo', () => {
  const db = semi()
  const corsaDiIeri = db.garmin_attivita.find(a => a.id === 'ga-1')
  const libera = db.garmin_attivita.find(a => a.id === 'ga-2')

  it("l'interruttore «corsa_garmin» è acceso nella demo", () => {
    expect(db.funzioni_app).toContainEqual(expect.objectContaining({ nome: FUNZIONE_CORSA, stato: 'tutti' }))
  })

  it('la corsa di ieri ha i dettagli, il programma giro per giro e le schede del recap', () => {
    const d = dettagliCorsa(corsaDiIeri)
    expect(d).not.toBeNull()
    expect(d.programma).toHaveLength(d.giri.length)
    const confronto = confrontoGiri(d)
    expect(confronto.map(r => r.tipo)).toContain('Recupero')
    expect(confronto.filter(r => r.tipo === 'Corsa').every(r => r.esito === 'dentro')).toBe(true)
    const aw = db.athlete_workouts.find(a => a.id === corsaDiIeri.athlete_workout_id)
    const recap = costruisciRecap({ aw: { ...aw, workouts: db.workouts.find(w => w.id === aw.workout_id), corsaGarmin: { attivita: corsaDiIeri } } })
    expect(recap.slide.map(s => s.tipo)).toEqual(expect.arrayContaining(['corsa', 'kmPerKm']))
  })

  it("l'invio all'orologio della corsa di ieri c'è, ed è «inviato»", () => {
    expect(db.garmin_invii).toContainEqual(expect.objectContaining({
      athlete_workout_id: corsaDiIeri.athlete_workout_id, athlete_id: 'at-sara', stato: 'inviato',
    }))
  })

  it('«Vedi la corsa» mostra il programma per la corsa di ieri, i soli giri per quella libera', () => {
    const { unmount } = render(<FoglioCorsaGarmin attivita={corsaDiIeri} onChiudi={() => {}} />)
    expect(screen.getByRole('region', { name: 'Programma e realtà' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Parziali al km' })).toBeTruthy()
    unmount()
    expect(dettagliCorsa(libera)?.programma).toBeUndefined()
    render(<FoglioCorsaGarmin attivita={libera} onChiudi={() => {}} />)
    expect(screen.queryByRole('region', { name: 'Programma e realtà' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Giri' })).toBeTruthy()
  })

  it('nessuna coordinata nei dettagli', () => {
    for (const a of [corsaDiIeri, libera]) {
      expect(JSON.stringify(a.dati.dettagli)).not.toMatch(/"(lat|lon|latitude|longitude)/i)
    }
  })
})

// Il calendario legge il mese con le colonne JSON di PostgREST
// (`fc_media:dati->fc_media`, `dettagli_v:dati->dettagli->versione`) e i
// dettagli all'apertura del foglio: la demo deve rispondere come il database.
describe('il calendario della demo legge le corse come il database', () => {
  it('il mese senza dettagli, poi i dettagli di una corsa sola', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    azzeraDemo()
    const db = clientDemo()
    const ga = semi().garmin_attivita.find(a => a.id === 'ga-2')
    const mese = await leggiAttivitaPeriodo(db, ga.athlete_id, '2000-01-01', '2100-01-01')
    const riga = mese.find(r => r.garmin_id === ga.garmin_id)
    expect(riga.dati.dettagli).toBeUndefined()
    expect(riga.dati.dispositivo).toBe(ga.dati.dispositivo)
    expect(riga.dettagli_v).toBe(1)
    expect(haDettagliCorsa(riga)).toBe(true)
    const dettagli = await leggiDettagliCorsa(db, ga)
    expect(dettagli).toEqual(ga.dati.dettagli)
  })
})

// «Apple Watch» (03/12/2026): una corsa INVENTATA di Sara in `apple_attivita`,
// abbinata, e il doppione della corsa Garmin di ieri, che non si vede mai.
describe("le attività Apple Watch della demo", () => {
  const db = semi()
  const abbinata = db.apple_attivita.find(a => a.athlete_workout_id)
  const doppione = db.apple_attivita.find(a => a.dati.doppioneDi)

  it('una è abbinata da sola a una corsa completata di Sara, senza Garmin', () => {
    expect(abbinata.abbinamento).toBe('auto')
    const aw = db.athlete_workouts.find(x => x.id === abbinata.athlete_workout_id)
    expect(aw).toMatchObject({ athlete_id: 'at-sara', status: 'completed' })
    expect(db.garmin_attivita.some(g => g.athlete_workout_id === aw.id)).toBe(false)
    expect(fonteVisibile(abbinata)).toBe('Apple Watch')
  })

  it('il doppione della corsa Garmin di ieri non compare nel mese', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    azzeraDemo()
    const mese = await leggiAttivitaPeriodo(clientDemo(), 'at-sara', '2000-01-01', '2100-01-01')
    expect(mese.some(r => r.apple_id === doppione.apple_id)).toBe(false)
    const riga = mese.find(r => r.apple_id === abbinata.apple_id)
    // Gli id delle assegnazioni cambiano a ogni azzeramento: basta che sia abbinata.
    expect(riga.athlete_workout_id).toBeTruthy()
    expect(riga.dati.fc_media).toBe(abbinata.dati.fc_media)
    expect(vociLibere(mese, doppione.giorno).some(v => v.id === doppione.apple_id)).toBe(false)
  })

  it('la scheda della corsa legge la riga Apple', async () => {
    azzeraDemo()
    const demo = clientDemo()
    const { data } = await demo.from('apple_attivita').select('*').eq('apple_id', abbinata.apple_id)
    const r = await leggiAttivitaAssegnazione(demo, data[0].athlete_workout_id)
    expect(r?.apple_id).toBe(abbinata.apple_id)
  })
})

// Tappa 2 (03/12/2026): la corsa Apple abbinata di Sara ha i dettagli, come le Garmin.
describe('la corsa Apple Watch della demo nel dettaglio', () => {
  it('ha dettagli versione 1, senza giri né coordinate, e si scarica dal calendario', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    azzeraDemo()
    const db = clientDemo()
    const corsa = semi().apple_attivita.find(a => a.athlete_workout_id)
    expect(corsa.dati.dettagli.versione).toBe(1)
    expect(corsa.dati.dettagli.giri).toEqual([])
    expect(JSON.stringify(corsa.dati.dettagli)).not.toMatch(/"(lat|lon|latitude|longitude)/i)
    const mese = await leggiAttivitaPeriodo(db, corsa.athlete_id, '2000-01-01', '2100-01-01')
    const riga = mese.find(r => r.apple_id === corsa.apple_id)
    expect(riga.dettagli_v).toBe(1)
    expect(haDettagliCorsa(riga)).toBe(true)
    expect(await leggiDettagliCorsa(db, riga)).toEqual(corsa.dati.dettagli)
  })
})

// Tappa 3 (03/12/2026): Giulia ha SOLO l'Apple Watch, così nella demo il Recupero
// dice «da Apple Watch» (su Sara vincerebbe Garmin e non si vedrebbe).
describe('il recupero Apple Watch della demo', () => {
  it('30 giornate inventate di Giulia, lette come «da Apple Watch»', async () => {
    const righe = semi().apple_giornate
    expect(righe).toHaveLength(30)
    expect(righe.every(r => r.athlete_id === 'at-giulia' && r.sonno.ore > 0)).toBe(true)
    expect(semi().garmin_giornate.some(r => r.athlete_id === 'at-giulia')).toBe(false)
    azzeraDemo()
    const { leggiGiornate } = await import('../lib/recuperoGarmin')
    const { riepilogoRecupero } = await import('../lib/riepilogoRecupero')
    const lette = await leggiGiornate(clientDemo(), 'at-giulia', '2000-01-01', '2100-01-01')
    expect(lette).toHaveLength(30)
    expect(riepilogoRecupero(lette).fonte).toBe('Apple Watch')
  })
})
