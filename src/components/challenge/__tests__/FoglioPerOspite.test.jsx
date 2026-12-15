import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../../test/montaPagina'

// «Fai partire per un ospite»: nome nuovo o atleta, ospite ufficiale, errori calmi.
const d = vi.hoisted(() => ({ inizia: null }))
vi.mock('../../../lib/challengeDb', () => ({ iniziaPer: vi.fn((...a) => d.inizia(...a)) }))
vi.mock('../ScegliAtleta', () => ({
  default: ({ onScelto, sceltoId }) => (
    <button type="button" data-scelto={sceltoId || ''} onClick={() => onScelto({ id: 'a1', name: 'Anna', surname: 'Rossi' })}>Atleta finto</button>
  ),
}))

const { iniziaPer } = await import('../../../lib/challengeDb')
const FoglioPerOspite = (await import('../FoglioPerOspite')).default

const monta = (props = {}) => {
  const onPartito = vi.fn()
  montaPagina(<FoglioPerOspite aperto onChiudi={() => {}} onPartito={onPartito} puoScegliereAtleta eAdmin {...props} />)
  return onPartito
}
const nome = () => screen.getByRole('textbox', { name: 'Nome in classifica' })

beforeEach(() => {
  localStorage.clear()
  d.inizia = () => Promise.resolve({ workoutId: 'w9' })
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('FoglioPerOspite', () => {
  it('«Fai partire» è spento finché non c\'è un nome o un atleta', async () => {
    monta()
    const vai = screen.getByRole('button', { name: 'Fai partire' })
    expect(vai).toBeDisabled()
    await userEvent.type(nome(), '   ')
    expect(vai).toBeDisabled()
    await userEvent.type(nome(), 'Mario')
    expect(vai).toBeEnabled()
  })

  it('nome nuovo: parte come ospite ufficiale e chiama onPartito con il workout', async () => {
    const onPartito = monta()
    await userEvent.type(nome(), 'Mario Rossi')
    await userEvent.click(screen.getByRole('button', { name: 'Fai partire' }))
    expect(iniziaPer).toHaveBeenCalledWith({ sesso: 'uomo', utenteId: null, nome: 'Mario Rossi', ospite: true })
    expect(onPartito).toHaveBeenCalledWith('w9')
  })

  it('scegliere un atleta svuota il nome, e scrivere un nome toglie l\'atleta', async () => {
    monta()
    await userEvent.type(nome(), 'Mario')
    await userEvent.click(screen.getByRole('button', { name: 'Atleta finto' }))
    expect(nome()).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Atleta finto' })).toHaveAttribute('data-scelto', 'a1')
    await userEvent.type(nome(), 'Z')
    expect(screen.getByRole('button', { name: 'Atleta finto' })).toHaveAttribute('data-scelto', '')
  })

  it('con un atleta chiama iniziaPer con utenteId e nome null; l\'admin può spegnere «Ospite ufficiale»', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: 'Atleta finto' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Ospite ufficiale' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Donna' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fai partire' }))
    expect(iniziaPer).toHaveBeenCalledWith({ sesso: 'donna', utenteId: 'a1', nome: null, ospite: false })
  })

  it('un conduttore non admin con un atleta non vede l\'interruttore', async () => {
    monta({ eAdmin: false })
    await userEvent.click(screen.getByRole('button', { name: 'Atleta finto' }))
    expect(screen.queryByRole('switch', { name: 'Ospite ufficiale' })).toBeNull()
  })

  it('senza puoScegliereAtleta non c\'è la lista', () => {
    monta({ puoScegliereAtleta: false, eAdmin: false })
    expect(screen.queryByText('Oppure scegli un atleta')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Atleta finto' })).toBeNull()
  })

  it.each([
    ['non_autorizzato', 'Non puoi condurre prove.'],
    ['senza_profilo_atleta', 'Questo atleta non ha più il profilo.'],
    ['rete', 'Senza rete non si parte: riprova fra poco.'],
  ])('errore %s: testo calmo sotto il bottone', async (errore, testo) => {
    d.inizia = () => Promise.resolve({ errore })
    const onPartito = monta()
    await userEvent.type(nome(), 'Mario')
    await userEvent.click(screen.getByRole('button', { name: 'Fai partire' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(testo)
    expect(onPartito).not.toHaveBeenCalled()
  })

  it('due tocchi di fila prima che React ridisegni: la prova parte una volta sola', async () => {
    let risolvi
    d.inizia = () => new Promise(r => { risolvi = r })
    const onPartito = monta()
    await userEvent.type(nome(), 'Mario')
    const vai = screen.getByRole('button', { name: 'Fai partire' })
    // Due click nativi nello stesso giro, senza act: il bottone non è ancora spento.
    vai.click(); vai.click()
    expect(iniziaPer).toHaveBeenCalledTimes(1)
    await act(async () => { risolvi({ workoutId: 'w9' }) })
    expect(onPartito).toHaveBeenCalledTimes(1)
  })

  it('errore sconosciuto o migrazione assente: messaggio generico', async () => {
    d.inizia = () => Promise.resolve({ errore: 'non_disponibile' })
    monta()
    await userEvent.type(nome(), 'Mario')
    await userEvent.click(screen.getByRole('button', { name: 'Fai partire' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non è ancora disponibile')
  })
})
