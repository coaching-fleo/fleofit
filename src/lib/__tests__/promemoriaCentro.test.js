import { describe, it, expect } from 'vitest'
import { saltaPromemoria, giornoPrima, avvisiScadenza, avvisiAnnullate, MODELLO_ROTTA_ANNULLATE } from '../../../supabase/functions/send-reminders/centro.ts'

// Il promemoria del mattino e della sera (send-reminders) è del coach personal.
// Una lezione del centro non c'è nella lettura (`.is('lezione_id', null)`):
// senza questa regola chi quel giorno ha solo una lezione riceveva «Giorno di
// Rest», e l'atleta solo centro lo riceveva ogni giorno (revisione del piano 3).

const vuoto = { assegnato: false, conLezione: new Set(), delCentro: new Set(), conCoach: new Set() }

describe('saltaPromemoria', () => {
  it('chi ha un allenamento del personal lo riceve sempre', () => {
    expect(saltaPromemoria('a', { ...vuoto, assegnato: true, conLezione: new Set(['a']), delCentro: new Set(['a']) })).toBe(false)
  })
  it('chi quel giorno ha solo una lezione: niente «Giorno di Rest»', () => {
    expect(saltaPromemoria('a', { ...vuoto, conLezione: new Set(['a']), conCoach: new Set(['a']) })).toBe(true)
  })
  it('l\'atleta solo centro non riceve il promemoria del personal', () => {
    expect(saltaPromemoria('a', { ...vuoto, delCentro: new Set(['a']) })).toBe(true)
  })
  it('centro + personal senza niente quel giorno: il «Giorno di Rest» di sempre', () => {
    expect(saltaPromemoria('a', { ...vuoto, delCentro: new Set(['a']), conCoach: new Set(['a']) })).toBe(false)
  })
  it('chi non c\'entra col centro: come oggi', () => {
    expect(saltaPromemoria('a', vuoto)).toBe(false)
  })
})

// La push di scadenza al titolare (piano 4, Task 8): il giorno stesso della
// scadenza (decisione del committente, 05/12/2026), una per centro.
describe('avvisiScadenza', () => {
  const centri = new Map([
    ['c1', { nome: 'CrossFit Demo', titolare: 't1' }],
    ['c2', { nome: 'Hyrox Lab', titolare: 't2' }],
  ])
  const nomi = new Map([['a', 'Marco Rossi'], ['b', 'Anna Bianchi'], ['c', 'Luca Verdi']])
  const oggi = '2026-12-05'
  const riga = (utente_id, scadenza, centro_id = 'c1') => ({ centro_id, utente_id, scadenza })

  it('giornoPrima', () => {
    expect(giornoPrima('2026-03-01')).toBe('2026-02-28')
    expect(giornoPrima('2027-01-01')).toBe('2026-12-31')
  })
  it('un atleta che scade oggi: una push al titolare, che apre la scheda Atleti', () => {
    expect(avvisiScadenza([riga('a', '2026-12-05')], centri, nomi, oggi)).toEqual([{
      utente: 't1', titolo: 'Abbonamento in scadenza',
      corpo: "L'abbonamento di Marco Rossi scade oggi.", route: '/centro/c1?scheda=atleti',
    }])
  })
  it('un centro senza titolare (account cancellato): nessun avviso, o il lotto di notifiche fallisce per tutti', () => {
    const senza = new Map([['c1', { nome: 'Box', titolare: null }]])
    expect(avvisiScadenza([riga('a', '2026-12-05')], senza, nomi, oggi)).toEqual([])
  })
  it('due nello stesso centro: UNA push', () => {
    const r = avvisiScadenza([riga('a', '2026-12-05'), riga('b', '2026-12-05')], centri, nomi, oggi)
    expect(r).toHaveLength(1)
    expect(r[0].corpo).toBe("L'abbonamento di Marco Rossi e di un altro atleta scade oggi.")
  })
  it('tre: «e di altri 2 atleti»', () => {
    const r = avvisiScadenza([riga('a', '2026-12-05'), riga('b', '2026-12-05'), riga('c', '2026-12-05')], centri, nomi, oggi)
    expect(r[0].corpo).toBe("L'abbonamento di Marco Rossi e di altri 2 atleti scade oggi.")
  })
  it('scadenza ieri, domani o assente: niente', () => {
    expect(avvisiScadenza([riga('a', '2026-12-04'), riga('b', '2026-12-06'), riga('c', null)], centri, nomi, oggi)).toEqual([])
  })
  it('due centri: due push, ai titolari giusti', () => {
    const r = avvisiScadenza([riga('a', '2026-12-05'), riga('b', '2026-12-05', 'c2')], centri, nomi, oggi)
    expect(r.map(x => [x.utente, x.route])).toEqual([['t1', '/centro/c1?scheda=atleti'], ['t2', '/centro/c2?scheda=atleti']])
  })
  it('senza nome: «un atleta»; centro sconosciuto: niente', () => {
    expect(avvisiScadenza([riga('z', '2026-12-05')], centri, nomi, oggi)[0].corpo).toBe("L'abbonamento di un atleta scade oggi.")
    expect(avvisiScadenza([riga('a', '2026-12-05', 'c9')], centri, nomi, oggi)).toEqual([])
  })
})

// La push «lezione annullata» ai prenotati (orario guidato, Task 3): una per persona.
// La rotta porta anche il centro: CentroAtleta legge solo `?centro=`, e chi è
// iscritto a due centri finiva sul primo.
describe('avvisiAnnullate', () => {
  const lez = (id, data, ora, nome = 'WOD') => ({ id, data, ora, nome })
  const pren = (lezione_id, atleta_id) => ({ lezione_id, atleta_id })

  it('una lezione con due prenotati: due avvisi col testo esatto', () => {
    const r = avvisiAnnullate('c1', [lez('l1', '2026-12-15', '18:30:00')], [pren('l1', 'a'), pren('l1', 'b')], [])
    expect(r).toEqual([
      { utente: 'a', titolo: 'Lezione annullata', corpo: 'WOD di mar 15 dic alle 18:30 è annullata.', route: '/mio-centro?centro=c1&lezione=l1' },
      { utente: 'b', titolo: 'Lezione annullata', corpo: 'WOD di mar 15 dic alle 18:30 è annullata.', route: '/mio-centro?centro=c1&lezione=l1' },
    ])
  })
  it('stesso atleta su due lezioni dello stesso giorno: un avviso, route della prima per ora', () => {
    const r = avvisiAnnullate('c1', [lez('l2', '2026-12-15', '19:30:00'), lez('l1', '2026-12-15', '18:30:00')], [pren('l2', 'a'), pren('l1', 'a')], [])
    expect(r).toEqual([{ utente: 'a', titolo: 'Lezione annullata', corpo: 'Le tue 2 lezioni di mar 15 dic sono annullate.', route: '/mio-centro?centro=c1&lezione=l1' }])
  })
  it('giorni diversi: testo generico', () => {
    const r = avvisiAnnullate('c1', [lez('l1', '2026-12-15', '18:30:00'), lez('l2', '2026-12-16', '18:30:00')], [pren('l1', 'a'), pren('l2', 'a')], [])
    expect(r[0].corpo).toBe('Le tue 2 lezioni prenotate sono annullate.')
    expect(r[0].route).toBe('/mio-centro?centro=c1&lezione=l1')
  })
  it('chi ha già la notifica di una di quelle lezioni: saltato (rotta nuova o vecchia)', () => {
    const lezioni = [lez('l1', '2026-12-15', '18:30:00')]
    const prenotati = [pren('l1', 'a'), pren('l1', 'b'), pren('l1', 'c')]
    const gia = [{ user_id: 'a', route: '/mio-centro?centro=c1&lezione=l1' }, { user_id: 'b', route: '/mio-centro?lezione=l1' }]
    expect(avvisiAnnullate('c1', lezioni, prenotati, gia).map(x => x.utente)).toEqual(['c'])
  })
  it('prenotazione di una lezione sconosciuta: ignorata', () => {
    expect(avvisiAnnullate('c1', [lez('l1', '2026-12-15', '18:30:00')], [pren('x', 'a')], [])).toEqual([])
  })
  // La Edge Function cerca le notifiche già mandate con un `like`: deve
  // trovare la rotta di oggi e quella di prima (notifiche già nel database).
  it('il modello del `like` trova la rotta nuova e quella vecchia, non le altre', () => {
    const comeLike = new RegExp(`^${MODELLO_ROTTA_ANNULLATE.split('%').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/_/g, '.')).join('.*')}$`)
    const [nuova] = avvisiAnnullate('c1', [lez('l1', '2026-12-15', '18:30:00')], [pren('l1', 'a')], [])
    expect(comeLike.test(nuova.route)).toBe(true)
    expect(comeLike.test('/mio-centro?lezione=l1')).toBe(true)
    expect(comeLike.test('/mio-centro?centro=c1')).toBe(false)
    expect(comeLike.test('/centro/c1?scheda=atleti')).toBe(false)
  })
})
