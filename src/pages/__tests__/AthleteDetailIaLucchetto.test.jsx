import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import { TESTO_IA_BLOCCATA } from '../../useIaAbilitata'
import DalleNoteUI from '../../components/DalleNoteUI'

// Perché questi test esistono: con l'IA bloccata (spec §8) le voci dell'IA
// della scheda atleta restano visibili COL LUCCHETTO, e «Dalle note» non resta
// muta: una riga dice perché l'analisi non parte.
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a1', name: 'Sara', surname: 'Rossi', photo_url: null, notes: null }],
    athlete_workouts: [],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../useIaAbilitata', async (o) => ({ ...(await o()), useIaAbilitata: () => ({ abilitata: false }), iaAbilitataOra: () => Promise.resolve(false) }))

const AthleteDetail = (await import('../AthleteDetail')).default

describe('scheda atleta con l\'IA non abilitata', () => {
  it('le voci del menu hanno il lucchetto e restano visibili', async () => {
    montaPagina(<AthleteDetail />, { role: 'coach', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id' })
    await userEvent.click(await screen.findByLabelText('Altre azioni'))
    for (const nome of [/Duplica settimana con IA/, /Prepara workout con IA/]) {
      const voce = await screen.findByRole('menuitem', { name: nome })
      expect(voce.querySelector('svg.lucide-lock')).not.toBeNull()
      expect(voce.textContent).toMatch(/non ancora attiva/)
    }
  })
  it('il tasto dell\'IA ha il lucchetto e dice «Non attiva»', async () => {
    montaPagina(<AthleteDetail />, { role: 'coach', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id' })
    const tasto = await screen.findByRole('button', { name: 'IA non ancora attiva' })
    expect(tasto.querySelector('svg.lucide-lock')).not.toBeNull()
    expect(tasto.textContent).toContain('Non attiva')
  })
  it('«Dalle note» dice perché l\'analisi non parte', () => {
    render(<DalleNoteUI nome="Sara" workouts={[]} estratti={[]} stato="non_abilitata" testoBloccata={TESTO_IA_BLOCCATA} />)
    expect(screen.getByText(TESTO_IA_BLOCCATA)).toBeTruthy()
  })
})
