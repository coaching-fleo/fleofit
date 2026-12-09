import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FoglioAiuto } from '../LoginUI'

// «Non ho un codice» (revisione finale, M2): con la registrazione aperta il
// foglio non può dire che a PUSHFIT non ci si iscrive da soli.

describe('FoglioAiuto', () => {
  it('interruttore spento: il testo di sempre, si entra su invito', () => {
    render(<FoglioAiuto onChiudi={() => {}} onScrivi={() => {}} />)
    expect(screen.getByText('Il codice te lo dà il coach')).toBeInTheDocument()
    expect(screen.getByText(/non è un'app a cui ci si iscrive da soli/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Entra senza codice' })).toBeNull()
  })

  it('interruttore acceso: il codice è facoltativo, e «Entra senza codice» porta avanti', async () => {
    const onSenzaCodice = vi.fn()
    render(<FoglioAiuto aperta onChiudi={() => {}} onScrivi={() => {}} onSenzaCodice={onSenzaCodice} />)
    expect(screen.getByText('Il codice è facoltativo')).toBeInTheDocument()
    expect(screen.queryByText(/ci si iscrive da soli/)).toBeNull()
    expect(screen.queryByText(/ti mettiamo in contatto/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Entra senza codice' }))
    expect(onSenzaCodice).toHaveBeenCalledTimes(1)
  })
})
