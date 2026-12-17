import { describe, it, expect, vi, beforeEach } from 'vitest'

// «Dall'archivio» (17/12/2026): la scelta di un workout già fatto per una
// seduta di scheletro. La lettura deve seguire le regole dell'archivio del
// coach (niente copie degli scheletri già sul server, niente gare né
// allenamenti liberi), avere un tetto (pagine da PAGINA_ARCHIVIO) e cercare
// per titolo sul server, senza che un «%» o un «_» scritti dal coach
// diventino caratteri jolly.

const registro = await vi.hoisted(async () => ({ chiamate: [], righe: [], errore: null }))
vi.mock('../../supabaseClient', () => {
  const catena = () => {
    const q = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') {
          return (ok, ko) => Promise.resolve(registro.errore
            ? { data: null, error: registro.errore }
            : { data: registro.righe, error: null }).then(ok, ko)
        }
        return (...args) => { registro.chiamate.push([prop, ...args]); return q }
      },
    })
    return q
  }
  return { supabase: { from: (t) => { registro.chiamate.push(['from', t]); return catena() } } }
})

const { leggiArchivioCoach, PAGINA_ARCHIVIO, motivoRicerca } = await import('../sceltaArchivio')

const riga = (id, sections, title = `W ${id}`) => ({ id, title, date: '2026-12-10', created_at: '2026-12-10T10:00:00Z', sections, coach_notes: '' })

beforeEach(() => {
  registro.chiamate = []
  registro.righe = []
  registro.errore = null
})

const chiamata = (nome) => registro.chiamate.filter(c => c[0] === nome)

describe('leggiArchivioCoach', () => {
  it('workouts, senza le copie degli scheletri, dal più recente, a pagine', async () => {
    await leggiArchivioCoach({ pagina: 1 })
    expect(chiamata('from')).toEqual([['from', 'workouts']])
    expect(chiamata('is')).toContainEqual(['is', 'sections->scheletro->>invio', null])
    expect(chiamata('order')).toEqual([['order', 'created_at', { ascending: false }]])
    expect(chiamata('range')).toEqual([['range', PAGINA_ARCHIVIO, 2 * PAGINA_ARCHIVIO - 1]])
    expect(chiamata('ilike')).toEqual([])
  })

  it('lascia fuori gare, allenamenti liberi, Custom e prove della challenge', async () => {
    registro.righe = [
      riga('a', { category: 'Hyrox', blocks: [] }),
      riga('b', { category: 'Event', isEvent: true, isAutonomous: true }),
      riga('c', { category: 'Custom', isAutonomous: true }),
      riga('d', { category: 'Running', steps: [] }),
      riga('e', { category: 'Hyrox', challenge: 'c1', blocks: [] }),
      riga('f', null),
    ]
    const { workouts } = await leggiArchivioCoach()
    expect(workouts.map(w => w.id)).toEqual(['a', 'd'])
  })

  it('«altri» se la pagina è piena, anche quando il filtro ne toglie qualcuna', async () => {
    registro.righe = Array.from({ length: PAGINA_ARCHIVIO }, (_, i) => riga(`x${i}`, { category: i ? 'Hyrox' : 'Event', blocks: [] }))
    const piena = await leggiArchivioCoach()
    expect(piena.altri).toBe(true)
    expect(piena.workouts).toHaveLength(PAGINA_ARCHIVIO - 1)
    registro.righe = [riga('a', { category: 'Hyrox', blocks: [] })]
    expect((await leggiArchivioCoach()).altri).toBe(false)
  })

  it('cerca nel titolo sul server, con i caratteri jolly del coach resi innocui', async () => {
    await leggiArchivioCoach({ testo: '  50%_sled\\ ' })
    expect(chiamata('ilike')).toEqual([['ilike', 'title', '%50\\%\\_sled\\\\%']])
  })

  it('un errore del server si lancia', async () => {
    registro.errore = { message: 'rete assente' }
    await expect(leggiArchivioCoach()).rejects.toBeTruthy()
  })
})

describe('motivoRicerca', () => {
  it('vuoto o di soli spazi: nessun filtro', () => {
    expect(motivoRicerca('')).toBeNull()
    expect(motivoRicerca('   ')).toBeNull()
    expect(motivoRicerca(null)).toBeNull()
  })
  it('un asterisco non è un jolly', () => {
    expect(motivoRicerca('a*b')).toBe('%ab%')
  })
})
