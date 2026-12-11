import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('../../supabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { name: 'Marco', surname: 'Rossi' }, error: null }) }) }) }),
    rpc: async () => ({ data: [], error: null }),
  },
}))

import RigaAutore from '../RigaAutore'

describe('RigaAutore', () => {
  it("mostra il nome di chi l'ha creato", async () => {
    render(<RigaAutore creatoDa="b" utente="a" />)
    expect(await screen.findByText('Creato da Marco Rossi')).toBeTruthy()
  })
  it("«Creato da te» senza leggere niente", () => {
    render(<RigaAutore creatoDa="a" utente="a" />)
    expect(screen.getByText('Creato da te')).toBeTruthy()
  })
})
