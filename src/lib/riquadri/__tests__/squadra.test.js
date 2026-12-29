import { describe, it, expect } from 'vitest'
import { quadroSquadra, nomiBrevi, COLONNE_SQUADRA } from '../squadra'
import { periodiSquadra } from '../../../components/report/useQuadroSquadra'
import { reportSettimanale } from '../../reportSettimanale'
import { REGOLE_PREDEFINITE } from '../../regoleReport'

// Il report della squadra è fatto di numeri plausibili anche quando sono sbagliati: qui i
// casi in cui lo resterebbero. Mercoledì 14 ottobre 2026: settimana da lun 12 a dom 18.
const OGGI = new Date('2026-10-14T10:00:00')
const atleta = (id, extra = {}) => ({ id, name: id, surname: 'Rossi', notes: '', photo_url: null, ...extra })
const inPausa = (id) => atleta(id, { notes: '[PAUSA: 2026-10-01]\n' })
let seme = 0
const ass = (athlete_id, completed_date, { status = 'pending', rpe = null, minuti = 60, categoria = 'Hyrox', gradimento, testo } = {}) => ({
  id: `aw-${++seme}`, athlete_id, completed_date, status, voice_note_url: null,
  notes: [rpe != null && `[RPE: ${rpe}/10]`, gradimento && `[GRADIMENTO: ${gradimento}]`, testo].filter(Boolean).join('\n') || null,
  workouts: { id: `w-${seme}`, title: 'Allenamento', sections: categoria === 'Running'
    ? { category: 'Running', steps: [{ type: 'run', duration: `${minuti} min` }] }
    : categoria === 'Event' ? { category: 'Event', isEvent: true }
      : { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: `${minuti} min` } }] } },
})
const fatto = (id, data, extra = {}) => ass(id, data, { status: 'completed', ...extra })
const quadro = (atleti, righe, { categoria, comeStai, ...quando } = {}) =>
  quadroSquadra({ atleti, righe, ...periodiSquadra(quando, OGGI), categoria, comeStai, regole: REGOLE_PREDEFINITE, oggi: OGGI })
const di = (q, chiave) => q.tessere.find(t => t.chiave === chiave)

describe('quadroSquadra', () => {
  it('le stesse tessere, nello stesso ordine, per ogni periodo', () => {
    const chiavi = (quando) => quadro([atleta('a1')], [], quando).tessere.map(t => t.chiave)
    expect(chiavi({ lungo: 26 })).toEqual(chiavi({}))
    expect(chiavi({ da: '2026-09-01', a: '2026-09-20' })).toEqual(chiavi({}))
    const usate = COLONNE_SQUADRA.flatMap(c => [c.guida, ...c.righe])
    expect([...chiavi({})].sort()).toEqual([...usate].sort())
  })

  it('conta solo i giorni passati, e chi è in pausa resta fuori da tutto', () => {
    const righe = [
      fatto('a1', '2026-10-12'), ass('a1', '2026-10-13'), ass('a1', '2026-10-14'), ass('a1', '2026-10-16'),
      fatto('a2', '2026-10-12', { minuti: 90 }), ass('a2', '2026-10-13'),
    ]
    const q = quadro([atleta('a1'), inPausa('a2')], righe)
    expect(di(q, 'allenamenti')).toMatchObject({ valore: '1', unita: 'su 2', frase: 'Aderenza 50%' })
    expect(di(q, 'attivi')).toMatchObject({ valore: '1', unita: 'su 1' })
    expect(di(q, 'tempo').valore).toBe('1 h')
    // Oggi e venerdì sono ancora da fare: non sono saltati.
    expect(q.fare.daVenire).toBe('2 allenamenti sono ancora in programma nei giorni che restano.')
    expect(q.inPausa.map(p => p.id)).toEqual(['a2'])
  })

  it('una gara non è un allenamento da contare', () => {
    const q = quadro([atleta('a1')], [fatto('a1', '2026-10-12', { categoria: 'Event' }), fatto('a1', '2026-10-13')])
    expect(di(q, 'allenamenti')).toMatchObject({ valore: '1', unita: 'su 1' })
  })

  it('il carico incompleto porta il ≈ e dice quante sedute mancano; senza RPE non c\'è', () => {
    const q = quadro([atleta('a1')], [fatto('a1', '2026-10-12', { rpe: 8 }), fatto('a1', '2026-10-13')])
    expect(di(q, 'carico')).toMatchObject({ valore: '≈480', frase: '1 senza RPE' })
    const senza = quadro([atleta('a1')], [fatto('a1', '2026-10-12')])
    expect(di(senza, 'carico').valore).toBeNull()
    expect(di(senza, 'sforzo').valore).toBeNull()
    expect(senza.righe[0].rpeMedio).toBeNull()
  })

  it('il confronto della settimana in corso si ferma allo stesso giorno', () => {
    // La settimana prima: un'ora lunedì, dieci ore venerdì. Mercoledì si confronta solo la prima.
    const righe = [fatto('a1', '2026-10-12', { minuti: 90 }), fatto('a1', '2026-10-05', { minuti: 60 }), fatto('a1', '2026-10-09', { minuti: 600 })]
    expect(di(quadro([atleta('a1')], righe), 'tempo').frase).toBe('+50% sulla settimana prima')
  })

  it('senza un periodo prima non inventa un confronto', () => {
    expect(di(quadro([atleta('a1')], [fatto('a1', '2026-10-12')]), 'tempo').frase).toBe('Stimate dai workout')
  })

  it('la categoria filtra i numeri ma non i verdetti', () => {
    // a1 corre soltanto: filtrando Hyrox non diventa «da richiamare».
    const righe = [fatto('a1', '2026-10-12', { categoria: 'Running', minuti: 30 }), fatto('a2', '2026-10-13')]
    const q = quadro([atleta('a1'), atleta('a2')], righe, { categoria: 'Hyrox' })
    expect(di(q, 'allenamenti').valore).toBe('1')
    expect(di(q, 'Running').valore).toBeNull()
    expect(di(q, 'fermo')).toMatchObject({ valore: '0', guarda: false })
  })

  it('su un periodo lungo i verdetti e il carico sono quelli del report dell\'ultima settimana', () => {
    const righe = ['2026-09-21', '2026-09-22', '2026-09-28', '2026-09-29', '2026-10-05', '2026-10-06'].map(g => fatto('a1', g, { rpe: 6 }))
      .concat(fatto('a1', '2026-10-12', { rpe: 9, minuti: 180 }), fatto('a1', '2026-10-13', { rpe: 9, minuti: 180 }))
    const [vera] = reportSettimanale([atleta('a1')], righe, { oggi: OGGI }).righe
    const [riga] = quadro([atleta('a1')], righe, { lungo: 8 }).righe
    expect(vera.verdetto).toBe('scarica')
    expect(riga).toMatchObject({ verdetto: 'scarica', acwr: vera.acwr, sedute: 8, daGuardare: true })
  })

  it('un periodo libero già finito: il carico è della settimana intera, non dei due giorni', () => {
    const lunedi = ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21']
    const piu = (g, n) => { const d = new Date(`${g}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
    const righe = lunedi.flatMap(g => [0, 3, 5].map(n => fatto('a1', piu(g, n), { rpe: 7 })))
    const q = quadro([atleta('a1')], righe, { da: '2026-08-26', a: '2026-09-22' })
    expect(q.righe[0]).toMatchObject({ acwr: 1, sedute: 12, ultima: '2026-09-21' })
    expect(q.prossima.utile).toBe(false)
  })

  it('la striscia di un atleta: fatto, saltato, in parte, pausa e giorni a venire', () => {
    const righe = [fatto('a1', '2026-10-12'), ass('a1', '2026-10-13'), ass('a1', '2026-10-16')]
    expect(quadro([atleta('a1')], righe).righe[0].passi.map(p => p.stato)).toEqual(['fatto', 'saltato', ...Array(5).fill('niente')])
    const lungo = quadro([inPausa('a2')], [fatto('a2', '2026-09-21'), ass('a2', '2026-09-22')], { lungo: 4 })
    expect(lungo.righe[0].passi.map(p => p.stato)).toEqual(['parte', 'pausa', 'pausa', 'pausa'])
    expect(lungo.righe[0]).toMatchObject({ etichetta: 'In pausa', aderenza: 50 })
  })

  it('chi è da guardare sta in cima, chi è in pausa in fondo', () => {
    const righe = [fatto('bravo', '2026-10-12'), fatto('fermo', '2026-10-01'), fatto('ferie', '2026-09-20')]
    const q = quadro([inPausa('ferie'), atleta('bravo'), atleta('fermo')], righe)
    expect(q.righe.map(r => r.id)).toEqual(['fermo', 'bravo', 'ferie'])
    expect(q.fare).toMatchObject({ quanti: 1, titolo: '1 atleta da guardare', motivo: '1 da richiamare.' })
  })

  it('come sta la squadra: la media, chi sta male, e «—» senza risposte', () => {
    const risposta = (athlete_id, v) => ({ athlete_id, giorno: '2026-10-13', sonno: v, energia: v, dolori: v, stress: v })
    const q = quadro([atleta('a1'), atleta('a2')], [], { comeStai: [risposta('a1', 4), risposta('a2', 2), risposta('estraneo', 1)] })
    expect(q.comeSta).toMatchObject({ valore: '3', guarda: true, frase: 'Non sta bene: a2 Rossi' })
    // Chi non è fra gli atleti (cancellato, o il coach) non entra nemmeno nel grafico.
    const senza = quadro([atleta('a1'), atleta('a2')], [], { comeStai: [risposta('a1', 4), risposta('a2', 2)] })
    expect(JSON.stringify(q.comeSta)).toBe(JSON.stringify(senza.comeSta))
    expect(quadro([atleta('a1')], []).comeSta.valore).toBeNull()
  })
})

describe('nomiBrevi', () => {
  const p = (...nomi) => nomi.map(nome => ({ nome }))
  it('due nomi e quanti restano', () => {
    expect(nomiBrevi(p('A', 'B'))).toBe('A e B')
    expect(nomiBrevi(p('A', 'B', 'C'))).toBe('A, B e un altro')
    expect(nomiBrevi(p('A', 'B', 'C', 'D'))).toBe('A, B e altri 2')
  })
})
