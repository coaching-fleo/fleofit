import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Bell } from 'lucide-react'
import { RigaInterruttore } from '../ImpostazioniUI'

// Review UX del 20/12/2026: tutta la riga accende e spegne, non solo la
// pillola da 51×31. Un tocco sullo switch conta una volta sola.
describe('RigaInterruttore', () => {
  const monta = (props = {}) => {
    const onCambia = vi.fn()
    render(<RigaInterruttore icona={Bell} titolo="Notifiche" attivo={false} onCambia={onCambia} {...props} />)
    return onCambia
  }

  it('toccare il titolo cambia lo stato', async () => {
    const onCambia = monta()
    await userEvent.click(screen.getByText('Notifiche'))
    expect(onCambia).toHaveBeenCalledTimes(1)
  })

  it('toccare lo switch lo cambia una volta sola', async () => {
    const onCambia = monta()
    await userEvent.click(screen.getByRole('switch', { name: 'Notifiche' }))
    expect(onCambia).toHaveBeenCalledTimes(1)
  })

  it('mentre lavora, la riga non fa niente', async () => {
    const onCambia = monta({ occupato: true })
    await userEvent.click(screen.getByText('Notifiche'))
    expect(onCambia).not.toHaveBeenCalled()
  })
})
