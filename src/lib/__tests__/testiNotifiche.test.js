import { describe, it, expect } from 'vitest'
import { testoNotificaCoach, testoGarminRegistrato, testoSpostatoDalCoach, daAvvisareSpostamento, dataSpostamento, idsSpostamento, testoProgrammaAggiornato, perAtleta } from '../../../supabase/functions/send-reminders/testi.ts'

describe('testoNotificaCoach', () => {
  const base = { athleteName: 'Sara', workoutTitle: 'Sled' }
  it('registered: il nome dell\'atleta nuovo, senza genere', () => {
    expect(testoNotificaCoach({ athleteName: 'Sara Neri', action: 'registered' })).toEqual({
      title: 'Nuovo atleta',
      bodyMsg: 'Sara Neri ha usato il tuo codice invito: da oggi è tra i tuoi atleti.',
    })
  })
  it('completed resta identico senza daGarmin', () => {
    expect(testoNotificaCoach({ ...base, action: 'completed' })).toEqual({ title: 'Allenamento completato', bodyMsg: 'Sara ha completato: Sled' })
  })
  it('completed con daGarmin aggiunge il suffisso', () => {
    expect(testoNotificaCoach({ ...base, action: 'completed', daGarmin: true }).bodyMsg).toBe('Sara ha completato: Sled · da Garmin')
  })
  it('completed con fonte Apple Watch, e daGarmin senza fonte resta Garmin', () => {
    expect(testoNotificaCoach({ ...base, action: 'completed', fonte: 'Apple Watch' }).bodyMsg).toBe('Sara ha completato: Sled · da Apple Watch')
    expect(testoNotificaCoach({ ...base, action: 'completed', fonte: 'Garmin', daGarmin: true }).bodyMsg).toBe('Sara ha completato: Sled · da Garmin')
  })
  it('una fonte non ammessa si ignora; custom_workout non la riceve', () => {
    expect(testoNotificaCoach({ ...base, action: 'completed', fonte: 'Strava' }).bodyMsg).toBe('Sara ha completato: Sled')
    expect(testoNotificaCoach({ ...base, action: 'custom_workout', fonte: 'Apple Watch' }).bodyMsg).toBe('Sara ha aggiunto: Sled')
  })
  it('daGarmin non tocca le altre azioni', () => {
    expect(testoNotificaCoach({ ...base, action: 'custom_workout', daGarmin: true }).bodyMsg).toBe('Sara ha aggiunto: Sled')
  })
  it('note e moved invariati', () => {
    expect(testoNotificaCoach({ ...base, action: 'note', noteText: 'ok' })).toEqual({ title: 'Nota da Sara', bodyMsg: 'Sled: «ok»' })
    expect(testoNotificaCoach({ ...base, action: 'moved', newDate: 'mer 28 ott' }).bodyMsg).toBe('Sara ha spostato Sled a mer 28 ott')
    expect(testoNotificaCoach({ ...base, action: 'moved' }).bodyMsg).toBe('Sara ha spostato Sled')
  })
})

describe('testoGarminRegistrato', () => {
  it('titolo, corpo e rotta', () => {
    expect(testoGarminRegistrato('Sled', 'w1', 'a1')).toEqual({
      title: 'Allenamento registrato',
      bodyMsg: "Complimenti, Sled è registrato da Garmin. Com'è andata?",
      route: '/workout/w1?athlete_id=a1&rpe=1',
    })
  })
})

describe('testoGarminRegistrato con fonte', () => {
  it('Apple Watch; fonte non ammessa torna Garmin', () => {
    expect(testoGarminRegistrato('Lungo', 'w1', 'a1', 'Apple Watch').bodyMsg).toBe("Complimenti, Lungo è registrato da Apple Watch. Com'è andata?")
    expect(testoGarminRegistrato('Lungo', 'w1', 'a1', 'Boh').bodyMsg).toBe("Complimenti, Lungo è registrato da Garmin. Com'è andata?")
  })
})

// Il coach sposta un allenamento (26/11/2026): l'atleta lo sa.
describe('testoSpostatoDalCoach', () => {
  // ⚠️ La data la scrive il server dalla riga vera, non dal corpo della
  // chiamata: un testo libero in una push a molti atleti era possibile
  // (revisione finale, 26/11/2026).
  it('titolo e data presa dalla riga', () => {
    expect(testoSpostatoDalCoach({ workoutTitle: 'Sled', completedDate: '2026-12-04' })).toEqual({
      title: 'Allenamento spostato', bodyMsg: 'Il coach ha spostato Sled a ven 4 dic.',
    })
  })
})

describe('dataSpostamento', () => {
  it('«ven 4 dic», e niente per una data non valida', () => {
    expect(dataSpostamento('2026-12-04')).toBe('ven 4 dic')
    expect(dataSpostamento('2026-11-30')).toBe('lun 30 nov')
    expect(dataSpostamento('<b>ciao</b>')).toBe('')
  })
})

describe('idsSpostamento', () => {
  it('solo stringhe, al massimo 200', () => {
    expect(idsSpostamento(['a', 3, null, 'b'])).toEqual(['a', 'b'])
    expect(idsSpostamento(Array.from({ length: 300 }, (_, i) => `x${i}`))).toHaveLength(200)
    expect(idsSpostamento('a')).toEqual([])
  })
})

describe('daAvvisareSpostamento', () => {
  const righe = [
    { id: 'a', athlete_id: 'x', status: 'pending' },
    { id: 'b', athlete_id: 'y', status: 'pending' },
    { id: 'c', athlete_id: 'x', status: 'completed' },
  ]
  it('l\'admin avvisa tutti i non svolti', () => {
    expect(daAvvisareSpostamento(righe, { ruoloStaff: 'admin', mieiAtleti: [] }).map(r => r.id)).toEqual(['a', 'b'])
  })
  it('il coach solo i suoi atleti', () => {
    expect(daAvvisareSpostamento(righe, { ruoloStaff: 'coach', mieiAtleti: ['x'] }).map(r => r.id)).toEqual(['a'])
  })
  it('il servizio come l\'admin, nessun ruolo nessuno', () => {
    expect(daAvvisareSpostamento(righe, { ruoloStaff: null, servizio: true, mieiAtleti: [] })).toHaveLength(2)
    expect(daAvvisareSpostamento(righe, { ruoloStaff: null, mieiAtleti: ['x'] })).toEqual([])
  })
})

// Modalità programmazione (18/12/2026): una notifica per atleta.
describe('testoProgrammaAggiornato e perAtleta', () => {
  it('dice quanti allenamenti sono stati spostati', () => {
    const t = testoProgrammaAggiornato({ quanti: 3 })
    expect(t.title).toContain('Programma aggiornato')
    expect(t.bodyMsg).toContain('3 allenamenti')
  })
  it('raggruppa le righe per atleta, nell\'ordine', () => {
    const g = perAtleta([{ id: 1, athlete_id: 'a' }, { id: 2, athlete_id: 'b' }, { id: 3, athlete_id: 'a' }])
    expect(g.map(x => x.map(r => r.id))).toEqual([[1, 3], [2]])
  })
})

// Review delle notifiche, punto 5 (21/12/2026): titoli senza emoji e senza
// maiuscole all'inglese. Restano solo i titoli VECCHI, che il riepilogo rilegge.
describe('titoli delle notifiche senza emoji', () => {
  const emoji = /\p{Extended_Pictographic}/u
  it.each(['testi.ts', 'promemoria.ts', 'index.ts'])('%s', async (f) => {
    const { readFileSync } = await import('node:fs')
    const righe = readFileSync(`supabase/functions/send-reminders/${f}`, 'utf8').split('\n')
      .filter(r => /\btitle\b|TITOLO_|PREFISSO_/.test(r) && !/_VECCHIO/.test(r) && !r.trim().startsWith('//'))
    expect(righe.filter(r => emoji.test(r))).toEqual([])
  })
  it('un libero con una data futura dice che è programmato, e quando', () => {
    const t = testoNotificaCoach({ athleteName: 'Sara', workoutTitle: 'Sled', action: 'custom_workout', programmato: true, quando: 'mer 23 dic' })
    expect(t.title).toBe('Allenamento libero programmato')
    expect(t.bodyMsg).toBe('Sara ha programmato: Sled per mer 23 dic')
    expect(testoNotificaCoach({ athleteName: 'Sara', workoutTitle: 'Sled', action: 'custom_workout', programmato: 'si' }).bodyMsg).toBe('Sara ha aggiunto: Sled')
  })
})
