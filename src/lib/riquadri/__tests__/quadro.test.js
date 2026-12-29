import { describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import { quadroDi } from '../quadro'
import { settimaneDelPeriodo, periodoPrecedente } from '../../analisi'
import { REGOLE_PREDEFINITE } from '../../regoleReport'

const OGGI = new Date('2026-12-26T12:00:00')
const giorno = (n) => format(addDays(OGGI, n), 'yyyy-MM-dd')
const otto = settimaneDelPeriodo(8, OGGI)
const quadro = (quante, dati = {}) => quadroDi({
  atleta: { id: 'a', notes: '' }, settimane: otto.slice(-quante), contesto: otto, precedenti: periodoPrecedente(8, OGGI),
  regole: REGOLE_PREDEFINITE, oggi: OGGI, ...dati,
})
const seduta = (n, status) => ({ id: `s${n}`, athlete_id: 'a', completed_date: giorno(n), status, notes: '', workouts: { id: `w${n}`, title: 'X', sections: { category: 'Custom' } } })

describe('quadroDi', () => {
  it('una settimana e otto danno le stesse tessere, nello stesso ordine', () => {
    const chiavi = (n) => quadro(n).map(t => [t.chiave, t.titolo, t.grafico])
    expect(chiavi(1)).toEqual(chiavi(8))
  })
  it('una settimana ha sette giorni, otto settimane otto colonne', () => {
    expect(quadro(1)[0].punti).toHaveLength(7)
    expect(quadro(8)[0].punti).toHaveLength(8)
  })
  it('senza dati nessun valore e nessun avviso', () => {
    expect(quadro(1).filter(t => t.valore != null || t.guarda)).toEqual([])
  })
  it('conta fatti e saltati nel giorno giusto e lascia vuoto domani', () => {
    const [t] = quadro(1, { righe: [seduta(-5, 'completed'), seduta(-3, 'pending'), seduta(1, 'pending')] })
    expect(t).toMatchObject({ valore: '1', unita: 'su 2', frase: '1 saltato' })
    expect(t.punti[0]).toMatchObject({ valore: 1, resto: 0 })
    expect(t.punti[2]).toMatchObject({ valore: 0, resto: 1 })
    expect(t.punti[6].valore).toBeNull()
  })
  it('sonno senza i 28 giorni prima: dice la media del periodo, non «di solito»', () => {
    const giornate = Array.from({ length: 12 }, (_, i) => ({ giorno: giorno(-i), sonno: { ore: i < 6 ? 5 : 7 } }))
    const t = quadro(8, { giornate }).find(x => x.chiave === 'sonno')
    expect(t.frase).toBe('In media 6')
  })
  // Il numero grande era della settimana scorsa senza dirlo, accanto a un grafico che finiva più in basso.
  it('settimana appena cominciata: dice che il sonno è della scorsa', () => {
    const lunedi = new Date('2026-12-28T12:00:00')
    const settimane = settimaneDelPeriodo(8, lunedi)
    const notti = (quante) => Array.from({ length: quante }, (_, i) => ({ giorno: format(addDays(lunedi, -i), 'yyyy-MM-dd'), sonno: { ore: i ? 7 : 5 } }))
    const sonno = (dati) => quadro(8, { settimane, contesto: settimane, oggi: lunedi, ...dati }).find(x => x.chiave === 'sonno')
    expect(sonno({ giornate: notti(6) })).toMatchObject({ valore: '7', frase: 'Settimana scorsa, in media 6,7' })
    expect(sonno({ giornate: notti(2) })).toMatchObject({ valore: null, frase: 'Servono almeno tre giorni' })
    expect(sonno({ giornate: [] })).toMatchObject({ valore: null, frase: 'Serve l’orologio' })
  })
})
