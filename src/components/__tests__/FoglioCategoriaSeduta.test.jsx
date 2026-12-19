import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// «Aggiungi seduta» (Scheletri): oltre alla categoria e all'allenamento tipo,
// «Dall'archivio» (17/12/2026, richiesta del committente provando la guida):
// un workout già fatto diventa la seduta. Il foglio è uno solo per la guida,
// la settimana in modifica e il mese della riproposta: qui si prova che la
// lista c'è, che la ricerca va al server, che il tocco consegna la seduta già
// pronta (nome senza codice, niente segno) e che la X chiude.

const archivio = await vi.hoisted(async () => ({ pagine: [], chiamate: [], errore: null }))
vi.mock('../../lib/sceltaArchivio', () => ({
  PAGINA_ARCHIVIO: 2,
  leggiArchivioCoach: vi.fn(async (opz) => {
    archivio.chiamate.push(opz)
    if (archivio.errore) throw archivio.errore
    const testo = (opz?.testo || '').trim().toLowerCase()
    const tutte = archivio.pagine.flat().filter(w => !testo || w.title.toLowerCase().includes(testo))
    const pagina = opz?.pagina || 0
    return { workouts: tutte.slice(pagina * 2, pagina * 2 + 2), altri: tutte.length > pagina * 2 + 2 }
  }),
}))
vi.mock('../../lib/modelliBloccoDb', () => ({ elencoModelli: vi.fn(async () => []) }))

const { FoglioCategoriaSeduta } = await import('../scheletri/ScheletriUI')

const W = (id, title, sections) => ({ id, title, date: '2026-12-10', created_at: '2026-12-10T10:00:00Z', coach_notes: '', sections })
const SOGLIA = W('w1', 'Soglia lunga · CL 45′ @5', {
  category: 'Running', intensity: '6', steps: [{ id: 0.1, type: 'run', duration: '45 min', pace: 'Z3' }],
  scheletro: { invio: 'i1', giorno: 0, seduta: 0, gruppo: [] },
})
const SLED = W('w2', 'Sled day', { category: 'Hyrox', blocks: [{ id: 0.2, type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [] }] })
const PANCA = W('w3', 'Panca e trazioni', { category: 'Gym', gym: [{ id: 0.3, fase: 'principale', serie: '3', esercizi: [] }] })

beforeEach(() => {
  archivio.pagine = [[SOGLIA, SLED], [PANCA]]
  archivio.chiamate = []
  archivio.errore = null
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

const monta = (props = {}) => {
  const onSeduta = vi.fn()
  const onChiudi = vi.fn()
  render(<FoglioCategoriaSeduta giorno="Venerdì" onSeduta={onSeduta} onChiudi={onChiudi} {...props} />)
  return { onSeduta, onChiudi, foglio: screen.getByRole('dialog', { name: 'Aggiungi seduta' }) }
}
const apriArchivio = async (foglio) => {
  await userEvent.click(within(foglio).getByRole('button', { name: /Dall'archivio/ }))
  return within(foglio)
}

describe('«Aggiungi seduta»', () => {
  it('una categoria dà la seduta vuota di quella categoria', async () => {
    const { foglio, onSeduta } = monta()
    await userEvent.click(within(foglio).getByRole('button', { name: /Corsa/ }))
    expect(onSeduta).toHaveBeenCalledWith({ nome: '', coachNotes: '', sections: { intensity: '5', category: 'Running', steps: [] } })
  })
})

describe('«Da un allenamento salvato» e il tutorial (capitolo 2, tappa C)', () => {
  it('con degli allenamenti salvati il segno sta sul più recente', async () => {
    const { elencoModelli } = await import('../../lib/modelliBloccoDb')
    elencoModelli.mockResolvedValueOnce([
      { id: 'm1', nome: 'Forza lunedì', categoria: 'Hyrox', tipo: 'allenamento', contenuto: { blocks: [] } },
    ])
    const { foglio } = monta()
    await userEvent.click(within(foglio).getByRole('button', { name: /Da un allenamento salvato/ }))
    await within(foglio).findByText('Forza lunedì')
    const segno = foglio.querySelector('[data-guida="seduta-modello"]')
    expect(segno).toHaveTextContent('Forza lunedì')
  })

  it('senza allenamenti salvati il segno passa a «Categorie», che riporta alle discipline', async () => {
    const { foglio } = monta()
    await userEvent.click(within(foglio).getByRole('button', { name: /Da un allenamento salvato/ }))
    await within(foglio).findByText(/Non hai ancora allenamenti salvati/)
    const segno = foglio.querySelector('[data-guida="seduta-modello"]')
    expect(segno).toHaveTextContent('Categorie')
    await userEvent.click(segno)
    expect(within(foglio).getByRole('button', { name: /Corsa/ })).toBeInTheDocument()
  })
})

describe('«Dall\'archivio»', () => {
  it('elenca i workout dal più recente, a pagine, con «Mostra altri»', async () => {
    const { foglio } = monta()
    const f = await apriArchivio(foglio)
    expect(await f.findByText('Soglia lunga · CL 45′ @5')).toBeInTheDocument()
    expect(f.getByText('Sled day')).toBeInTheDocument()
    expect(f.queryByText('Panca e trazioni')).toBeNull()
    await userEvent.click(f.getByRole('button', { name: 'Mostra altri' }))
    expect(await f.findByText('Panca e trazioni')).toBeInTheDocument()
    expect(f.getByText('Sled day')).toBeInTheDocument()
    expect(archivio.chiamate.at(-1)).toMatchObject({ pagina: 1 })
    expect(f.queryByRole('button', { name: 'Mostra altri' })).toBeNull()
  })

  it('la ricerca chiede al server il titolo, dalla prima pagina', async () => {
    const { foglio } = monta()
    const f = await apriArchivio(foglio)
    await f.findByText('Sled day')
    await userEvent.type(f.getByRole('searchbox', { name: /Cerca/ }), 'panca')
    expect(await f.findByText('Panca e trazioni')).toBeInTheDocument()
    await waitFor(() => expect(f.queryByText('Sled day')).toBeNull())
    expect(archivio.chiamate.at(-1)).toMatchObject({ testo: 'panca', pagina: 0 })
  })

  it('niente trovato lo dice', async () => {
    const { foglio } = monta()
    const f = await apriArchivio(foglio)
    await f.findByText('Sled day')
    await userEvent.type(f.getByRole('searchbox', { name: /Cerca/ }), 'zzz')
    expect(await f.findByText(/Nessun workout/)).toBeInTheDocument()
  })

  it('un errore della lettura lo dice', async () => {
    archivio.errore = new Error('rete assente')
    const { foglio } = monta()
    const f = await apriArchivio(foglio)
    expect(await f.findByRole('alert')).toHaveTextContent(/Non riesco a caricare/)
  })

  it('il tocco dà la seduta: nome senza codice, pezzi con id nuovi, senza segno', async () => {
    const { foglio, onSeduta } = monta()
    const f = await apriArchivio(foglio)
    await userEvent.click(await f.findByText('Soglia lunga · CL 45′ @5'))
    expect(onSeduta).toHaveBeenCalledTimes(1)
    const seduta = onSeduta.mock.calls[0][0]
    expect(seduta.nome).toBe('Soglia lunga')
    expect(seduta.sections.category).toBe('Running')
    expect(seduta.sections.steps[0]).toMatchObject({ type: 'run', duration: '45 min' })
    expect(seduta.sections.steps[0].id).not.toBe(0.1)
    expect(seduta.sections.scheletro).toBeUndefined()
  })

  it('«Categorie» torna alle categorie; la X chiude', async () => {
    const { foglio, onChiudi, onSeduta } = monta()
    const f = await apriArchivio(foglio)
    await f.findByText('Sled day')
    await userEvent.click(f.getByRole('button', { name: /Categorie/ }))
    expect(f.getByRole('button', { name: /Hyrox/ })).toBeInTheDocument()
    await apriArchivio(foglio)
    await userEvent.click(f.getByRole('button', { name: 'Chiudi' }))
    await vi.waitFor(() => expect(onChiudi).toHaveBeenCalled())
    expect(onSeduta).not.toHaveBeenCalled()
  })
})
