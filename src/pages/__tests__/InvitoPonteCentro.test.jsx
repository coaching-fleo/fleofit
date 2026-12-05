import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La pagina ponte `/invito/<codice>` sul telefono (piano 4, Task 3): con un
// invito del centro dice chi invita.

const ctrl = await vi.hoisted(async () => ({ info: null }))
vi.mock('../../lib/centroDb', () => ({ infoInvito: vi.fn(async () => ctrl.info) }))
const Invito = (await import('../Invito')).default

const ua = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent')
beforeEach(() => {
  ctrl.info = null
  Object.defineProperty(window.navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true })
})
afterEach(() => { if (ua) Object.defineProperty(window.navigator, 'userAgent', ua); else delete window.navigator.userAgent })

const apri = () => montaPagina(<Routes><Route path="/invito/:codice" element={<Invito />} /></Routes>, { percorso: '/invito/ABCD2345', rotta: '*' })

describe('pagina ponte e centro', () => {
  it('invito del centro: «CrossFit Demo ti ha invitato»', async () => {
    ctrl.info = { centro: 'CrossFit Demo', valido: true }
    apri()
    expect(await screen.findByText('CrossFit Demo ti ha invitato')).toBeInTheDocument()
  })
  it('invito del coach: il testo di sempre', async () => {
    apri()
    expect(await screen.findByText('Il tuo coach ti ha invitato')).toBeInTheDocument()
  })
})
