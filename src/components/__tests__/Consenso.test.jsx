import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import Consenso from '../Consenso'
import { consensoSenzaCoach } from '../../lib/testoConsenso'
import { NOME_APP } from '../../lib/marchio'

// Il primo paragrafo del consenso per chi non ha un coach (decisione del
// committente, 10/12/2026): «PUSHFIT usa…» invece di «il tuo coach usa…».
// Le caselle (ciò che si accetta) non cambiano.

const LIBERA = { id: 'u-libera', user_metadata: { iscrizione: 'libera' } }
const ATLETA = { id: 'u-atleta', user_metadata: { role: 'athlete' } }
const noop = () => {}
const paragrafo = () => screen.getByText(/^Per seguirti,/)

beforeEach(() => localStorage.clear())

describe('Consenso: il testo con e senza coach', () => {
  it('senza coach né codice (sceglie lui il profilo): «PUSHFIT usa»', () => {
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={{ id: 'u-nuovo', user_metadata: {} }} scegli />)
    expect(paragrafo().textContent).toMatch(`Per seguirti, ${NOME_APP} usa dati sul tuo allenamento`)
    expect(paragrafo().textContent).not.toMatch(/il tuo coach/)
  })

  it('con un codice di coach in attesa: il testo di sempre', () => {
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={{ id: 'u-nuovo', user_metadata: {} }} scegli codiceCoach="COACH001" />)
    expect(paragrafo().textContent).toMatch('Per seguirti, il tuo coach usa dati sul tuo allenamento')
  })

  it('l\'atleta di un coach (nessuna iscrizione libera): il testo di sempre', () => {
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={ATLETA} />)
    expect(paragrafo().textContent).toMatch('il tuo coach usa')
  })

  it('le caselle sono le stesse nei due casi', () => {
    const { unmount } = render(<Consenso onAccetta={noop} onRifiuta={noop} user={LIBERA} />)
    const senza = screen.getAllByRole('checkbox').map(c => c.closest('label').textContent)
    unmount()
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={ATLETA} />)
    expect(screen.getAllByRole('checkbox').map(c => c.closest('label').textContent)).toEqual(senza)
  })
})

describe('Consenso: il testo per chi entra da un centro', () => {
  const NUOVO = { id: 'u-c', user_metadata: {} }
  const cache = (tipo) => localStorage.setItem('pushfit_tipo_atleta_u-c', JSON.stringify({ tipo, centri: [] }))

  it('invito del centro appena riscattato: «il tuo centro e i suoi coach usano»', () => {
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={NUOVO} viaCentro />)
    expect(paragrafo().textContent).toMatch('Per seguirti, il tuo centro e i suoi coach usano dati sul tuo allenamento')
  })
  it('atleta di un centro (ultima risposta salvata): il testo del centro', () => {
    cache('solo-centro')
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={NUOVO} />)
    expect(paragrafo().textContent).toMatch('il tuo centro e i suoi coach usano')
  })
  it('centro e coach (salvato, o invito del centro con un codice di coach): «il tuo coach e il tuo centro usano»', () => {
    cache('entrambi')
    const { unmount } = render(<Consenso onAccetta={noop} onRifiuta={noop} user={NUOVO} />)
    expect(paragrafo().textContent).toMatch('Per seguirti, il tuo coach e il tuo centro usano dati')
    unmount()
    localStorage.clear()
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={NUOVO} viaCentro codiceCoach="COACH001" />)
    expect(paragrafo().textContent).toMatch('il tuo coach e il tuo centro usano')
  })
  it('solo personal salvato, o nessun segnale: il testo del coach di sempre', () => {
    cache('personal')
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={{ id: 'u-c', user_metadata: { role: 'athlete' } }} />)
    expect(paragrafo().textContent).toMatch('il tuo coach usa dati')
  })
  it('le caselle non cambiano', () => {
    render(<Consenso onAccetta={noop} onRifiuta={noop} user={NUOVO} viaCentro />)
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
  })
})

describe('consensoSenzaCoach', () => {
  it('il codice in attesa vince su tutto', () => {
    expect(consensoSenzaCoach({ user: LIBERA, codice: 'X', scegli: true })).toBe(false)
  })
  it('sceglie lui (registrazione aperta, nessun codice): senza coach', () => {
    expect(consensoSenzaCoach({ user: { id: 'n' }, codice: null, scegli: true })).toBe(true)
  })
  it('iscritto libero col profilo: senza coach, salvo che questo dispositivo sappia che ce l\'ha', () => {
    expect(consensoSenzaCoach({ user: LIBERA, codice: null, scegli: false })).toBe(true)
    localStorage.setItem('pushfit_coach_u-libera', JSON.stringify({ haCoach: false, nome: null }))
    expect(consensoSenzaCoach({ user: LIBERA, codice: null, scegli: false })).toBe(true)
    localStorage.setItem('pushfit_coach_u-libera', JSON.stringify({ haCoach: true, nome: 'Mario Rossi' }))
    expect(consensoSenzaCoach({ user: LIBERA, codice: null, scegli: false })).toBe(false)
  })
  it('l\'atleta con un coach (codice usato, centro, iscrizione normale): il testo di sempre', () => {
    expect(consensoSenzaCoach({ user: ATLETA, codice: null, scegli: false })).toBe(false)
  })
})
