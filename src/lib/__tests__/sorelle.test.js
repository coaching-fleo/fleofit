import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clientDemo, azzeraDemo } from '../../supabaseDemo'
import { trovaSorelle, aggiornaSorelle, testoEsito } from '../sorelle'
import { unisciCodice, codiceWorkout } from '../codiceWorkout'

const emom = (rounds, intensity) => codiceWorkout({ category: 'Hyrox', intensity,
  blocks: [{ type: 'EMOM', params: { interval: '1:00', rounds }, exercises: [] }] })
const VECCHIO = emom('10', '5')
const NUOVO = emom('20', '8')

// Le sorelle: dopo un'assegnazione a un gruppo ogni atleta ha la sua copia del
// workout, con lo stesso segno (invio, giorno, seduta). Si provano sul client
// della demo, che filtra davvero (anche sui percorsi jsonb
// `sections->scheletro->>invio`): un finto che accetta tutto non vedrebbe un
// filtro sbagliato, e il foglio toccherebbe i workout di un altro invio.

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {})
  azzeraDemo()
})

const segnoDi = (extra = {}) => ({ invio: 'inv-1', giorno: '2030-01-07', seduta: 0, gruppo: true, ...extra })
const sezioni = (s) => ({ category: 'Hyrox', intensity: '6', blocks: [{ type: 'EMOM', exercises: [] }], scheletro: s })

async function semina(db) {
  await db.from('athletes').insert([
    { id: 'x-marco', name: 'Marco' }, { id: 'x-giulia', name: 'Giulia' },
    { id: 'x-paolo', name: 'Paolo' }, { id: 'x-anna', name: 'Anna' }, { id: 'x-luca', name: 'Luca' },
  ])
  await db.from('workouts').insert([
    { id: 'w-marco', title: 'Motore', date: '2030-01-07', sections: sezioni(segnoDi()), coach_notes: '' },
    { id: 'w-giulia', title: 'Motore', date: '2030-01-07', sections: sezioni(segnoDi()), coach_notes: '' },
    { id: 'w-paolo', title: 'Motore', date: '2030-01-09', sections: sezioni(segnoDi({ marca: 'paolo' })), coach_notes: '' },
    { id: 'w-anna', title: 'Motore', date: '2030-01-07', sections: sezioni(segnoDi()), coach_notes: '' },
    // Non sorelle: un'altra seduta dello stesso giorno, un altro giorno, un altro invio.
    { id: 'w-seduta1', title: 'Altro', date: '2030-01-07', sections: sezioni(segnoDi({ seduta: 1 })), coach_notes: '' },
    { id: 'w-giorno', title: 'Altro', date: '2030-01-08', sections: sezioni(segnoDi({ giorno: '2030-01-08' })), coach_notes: '' },
    { id: 'w-invio', title: 'Altro', date: '2030-01-07', sections: sezioni(segnoDi({ invio: 'inv-2' })), coach_notes: '' },
    // Una sorella senza più assegnazione (l'atleta tolto): non è di nessuno, si salta.
    { id: 'w-orfano', title: 'Motore', date: '2030-01-07', sections: sezioni(segnoDi()), coach_notes: '' },
    { id: 'w-libero', title: 'Senza segno', date: '2030-01-07', sections: { category: 'Hyrox' }, coach_notes: '' },
  ])
  await db.from('athlete_workouts').insert([
    { athlete_id: 'x-marco', workout_id: 'w-marco', status: 'pending', completed_date: '2030-01-07' },
    { athlete_id: 'x-giulia', workout_id: 'w-giulia', status: 'completed', completed_date: '2030-01-07' },
    { athlete_id: 'x-paolo', workout_id: 'w-paolo', status: 'pending', completed_date: '2030-01-09' },
    { athlete_id: 'x-anna', workout_id: 'w-anna', status: 'pending', completed_date: '2030-01-07' },
    { athlete_id: 'x-luca', workout_id: 'w-seduta1', status: 'pending', completed_date: '2030-01-07' },
  ])
}

const ordina = (xs) => [...xs].sort((a, b) => a.nome.localeCompare(b.nome))

describe('trovaSorelle', () => {
  it('le copie dello stesso invio, giorno e seduta, meno la propria; le completate a parte', async () => {
    const db = clientDemo()
    await semina(db)
    const r = await trovaSorelle(db, 'w-marco', segnoDi())
    expect(ordina(r.daAggiornare).map(s => [s.workoutId, s.nome])).toEqual([['w-anna', 'Anna'], ['w-paolo', 'Paolo']])
    expect(r.fatte).toEqual([{ nome: 'Giulia' }])
  })

  it('ognuna porta il suo segno, per riscriverlo', async () => {
    const db = clientDemo()
    await semina(db)
    const r = await trovaSorelle(db, 'w-marco', segnoDi())
    expect(r.daAggiornare.find(s => s.workoutId === 'w-paolo').segno.marca).toBe('paolo')
  })

  it('una lettura fallita lancia: chi chiama decide', async () => {
    const guasto = {
      from: () => {
        const c = { select: () => c, eq: () => c, neq: () => c, in: () => c,
          then: (ok, ko) => Promise.resolve({ data: null, error: { message: 'rete assente' } }).then(ok, ko) }
        return c
      },
    }
    await expect(trovaSorelle(guasto, 'w-marco', segnoDi())).rejects.toThrow('rete assente')
  })
})

describe('aggiornaSorelle', () => {
  it('scrive il contenuto nuovo e lascia a ognuna il suo segno', async () => {
    const db = clientDemo()
    await semina(db)
    const { daAggiornare } = await trovaSorelle(db, 'w-marco', segnoDi())
    const nuove = { category: 'Running', intensity: '3', steps: [{ type: 'run' }], scheletro: segnoDi({ marca: 'marco' }) }
    const r = await aggiornaSorelle(db, daAggiornare, { title: 'Lento', sections: nuove, coach_notes: 'piano' })
    expect(r).toEqual({ aggiornati: 2, errori: [], fatte: [] })

    const { data } = await db.from('workouts').select('*').in('id', ['w-anna', 'w-paolo', 'w-giulia'])
    const per = Object.fromEntries(data.map(w => [w.id, w]))
    expect(per['w-anna'].title).toBe('Lento')
    expect(per['w-anna'].coach_notes).toBe('piano')
    expect(per['w-anna'].sections.steps).toEqual([{ type: 'run' }])
    expect(per['w-anna'].sections.scheletro).toEqual(segnoDi())
    expect(per['w-paolo'].sections.scheletro).toEqual(segnoDi({ marca: 'paolo' }))
    // Le date restano le loro: ognuna ha già il suo giorno.
    expect(per['w-paolo'].date).toBe('2030-01-09')
    // La completata non si tocca.
    expect(per['w-giulia'].title).toBe('Motore')
  })

  it('una sorella completata nel frattempo non si tocca, e passa fra le fatte', async () => {
    const db = clientDemo()
    await semina(db)
    const { daAggiornare } = await trovaSorelle(db, 'w-marco', segnoDi())
    await db.from('athlete_workouts').update({ status: 'completed' }).eq('workout_id', 'w-anna')
    const r = await aggiornaSorelle(db, daAggiornare, { title: 'Lento', sections: { category: 'Running' }, coach_notes: '' })
    expect(r).toEqual({ aggiornati: 1, errori: [], fatte: [{ nome: 'Anna' }] })
    const { data } = await db.from('workouts').select('id, title').in('id', ['w-anna', 'w-paolo'])
    expect(Object.fromEntries(data.map(w => [w.id, w.title]))).toEqual({ 'w-anna': 'Motore', 'w-paolo': 'Lento' })
  })

  it('con un nome generato ognuna tiene il suo, col codice nuovo', async () => {
    const db = clientDemo()
    await semina(db)
    await db.from('workouts').update({ title: unisciCodice('Doppia soglia', VECCHIO) }).eq('id', 'w-paolo')
    expect(VECCHIO).toBeTruthy()
    expect(NUOVO).not.toBe(VECCHIO)
    const { daAggiornare } = await trovaSorelle(db, 'w-marco', segnoDi())
    await aggiornaSorelle(db, daAggiornare, {
      title: unisciCodice('Motore corto', NUOVO), sections: { category: 'Hyrox' }, coach_notes: '',
      nomeGenerato: true, codice: NUOVO,
    })
    const { data } = await db.from('workouts').select('id, title').in('id', ['w-anna', 'w-paolo'])
    expect(Object.fromEntries(data.map(w => [w.id, w.title]))).toEqual({
      'w-anna': unisciCodice('Motore', NUOVO), 'w-paolo': unisciCodice('Doppia soglia', NUOVO),
    })
  })
})

/**
 * Un finto che registra gli update e risponde per id: `esito[id]` = 'errore'
 * (errore del database) o 'zero' (nessuna riga toccata: la RLS lo nasconde).
 * `rilettura`: la risposta della rilettura delle completate.
 */
function finto({ esito = {}, rilettura = { data: [], error: null } } = {}) {
  const scritte = []
  return {
    scritte,
    from: (tabella) => {
      let riga = null
      let id = null
      const c = {
        select: () => c, in: () => c,
        eq: (col, v) => { if (col === 'id') id = v; return c },
        update: (r) => { riga = r; return c },
        then: (ok, ko) => {
          if (tabella === 'athlete_workouts') return Promise.resolve(rilettura).then(ok, ko)
          if (esito[id] === 'errore') return Promise.resolve({ data: null, error: { message: 'no' } }).then(ok, ko)
          scritte.push([id, riga.title])
          return Promise.resolve({ data: esito[id] === 'zero' ? [] : [{ id }], error: null }).then(ok, ko)
        },
      }
      return c
    },
  }
}
const tre = [
  { workoutId: 'w-1', nome: 'A', segno: segnoDi(), titolo: 'x' },
  { workoutId: 'w-2', nome: 'B', segno: segnoDi(), titolo: 'x' },
  { workoutId: 'w-3', nome: 'C', segno: segnoDi(), titolo: 'x' },
]
const contenuto = { title: 'T', sections: { category: 'Hyrox' }, coach_notes: '' }

describe('aggiornaSorelle, gli errori', () => {
  it('un errore su una non ferma le altre, e si conta', async () => {
    const db = finto({ esito: { 'w-2': 'errore' } })
    const r = await aggiornaSorelle(db, tre, contenuto)
    expect(r.aggiornati).toBe(2)
    expect(r.errori).toEqual([{ workoutId: 'w-2', nome: 'B' }])
    expect(db.scritte).toEqual([['w-1', 'T'], ['w-3', 'T']])
  })

  it('un update che non tocca nessuna riga (la RLS) è un errore, non un successo', async () => {
    const db = finto({ esito: { 'w-3': 'zero' } })
    const r = await aggiornaSorelle(db, tre, contenuto)
    expect(r.aggiornati).toBe(2)
    expect(r.errori).toEqual([{ workoutId: 'w-3', nome: 'C' }])
  })

  it('se la rilettura delle completate fallisce non scrive niente e lancia', async () => {
    const db = finto({ rilettura: { data: null, error: { message: 'rete assente' } } })
    await expect(aggiornaSorelle(db, tre, contenuto)).rejects.toThrow('rete assente')
    expect(db.scritte).toEqual([])
  })
})

describe('testoEsito', () => {
  it('con chi l\'aveva già fatto', () => {
    expect(testoEsito(8, [{ nome: 'Giulia' }, { nome: 'Paolo' }]))
      .toBe("Aggiornati 8 workout. Giulia e Paolo l'avevano già fatto: i loro restano com'erano.")
  })

  it('tutti aggiornati', () => {
    expect(testoEsito(9, [])).toBe('Aggiornati 9 workout.')
  })

  it('uno solo, e una sola già fatta', () => {
    expect(testoEsito(1, [{ nome: 'Giulia' }]))
      .toBe("Aggiornato 1 workout. Giulia l'aveva già fatto: il suo resta com'era.")
  })

  it('tre nomi', () => {
    expect(testoEsito(2, [{ nome: 'Giulia' }, { nome: 'Paolo' }, { nome: 'Anna' }]))
      .toBe("Aggiornati 2 workout. Giulia, Paolo e Anna l'avevano già fatto: i loro restano com'erano.")
  })

  it('dice quanti non sono andati', () => {
    expect(testoEsito(6, [], 2)).toBe('Aggiornati 6 workout. 2 non si sono aggiornati: riprova dal loro workout.')
    expect(testoEsito(0, [], 1)).toBe('1 non si è aggiornato: riprova dal suo workout.')
  })
})
