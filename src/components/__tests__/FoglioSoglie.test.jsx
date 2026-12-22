import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import FoglioSoglie from '../corsa/analisi/FoglioSoglie'

const STIMATE = { fcMax: { valore: 184, corse: 12 }, fcSoglia: { valore: 168, corse: 1 }, passoSoglia_s: null }
const DEL_COACH = { fcMax: 190, fcSoglia: null, passoSoglia_s: 270, da: 'u-coach', aggiornatoIl: '2026-12-21T10:00:00Z' }

const apri = (props = {}) => {
  const onSalva = vi.fn(async () => ({ ok: true, errore: null }))
  const onChiudi = vi.fn()
  render(<FoglioSoglie atleta={{ name: 'Sara', surname: 'Conti' }} stimate={STIMATE} delCoach={null}
    numeroCorse={20} onSalva={onSalva} onChiudi={onChiudi} {...props} />)
  return { onSalva: props.onSalva || onSalva, onChiudi }
}
const campo = (nome) => screen.getByRole('textbox', { name: `${nome}, valore del coach` })
const scrivi = (nome, testo) => { fireEvent.change(campo(nome), { target: { value: testo } }); fireEvent.blur(campo(nome)) }
const riga = (nome) => within(screen.getByRole('group', { name: nome }))
const salva = () => fireEvent.click(screen.getByRole('button', { name: 'Salva' }))

describe('FoglioSoglie', () => {
  it('stima e valore del coach affiancati, con le corse da cui viene la stima', () => {
    apri({ delCoach: DEL_COACH })
    expect(screen.getByRole('dialog', { name: 'Soglie' })).toBeInTheDocument()
    expect(screen.getByText('Sara Conti')).toBeInTheDocument()
    expect(riga('FC massima').getByText('184 bpm')).toBeInTheDocument()
    expect(riga('FC massima').getByText('Stimato da 12 corse')).toBeInTheDocument()
    expect(campo('FC massima').value).toBe('190')
    expect(riga('FC di soglia').getByText('Stimato da 1 corsa')).toBeInTheDocument()
    expect(campo('FC di soglia').value).toBe('')
    // Senza stima: «—» e cosa serve, mai uno zero.
    expect(riga('Passo di soglia').getByText('—')).toBeInTheDocument()
    expect(riga('Passo di soglia').getByText('Per una stima servono più corse con la frequenza cardiaca, sia facili sia intense.')).toBeInTheDocument()
    expect(campo('Passo di soglia').value).toBe('4:30')
  })

  it('dice chi ha scritto e quando; senza nome solo la data; senza valori niente', () => {
    apri({ delCoach: DEL_COACH, nomeAutore: 'Federico Leo' })
    expect(screen.getByText('Scritto da Federico Leo il 21 dicembre 2026')).toBeInTheDocument()
  })
  it('senza il nome di chi ha scritto resta la data', () => {
    apri({ delCoach: DEL_COACH })
    expect(screen.getByText('Scritto il 21 dicembre 2026')).toBeInTheDocument()
    expect(screen.queryByText(/u-coach/)).not.toBeInTheDocument()
  })
  it('senza valori del coach non c è nessuna firma', () => {
    apri({ delCoach: { ...DEL_COACH, fcMax: null, passoSoglia_s: null }, nomeAutore: 'Federico Leo' })
    expect(screen.queryByText(/^Scritto/)).not.toBeInTheDocument()
  })

  it('salva i tre valori, il campo svuotato torna alla stima (null), poi si chiude', async () => {
    const { onSalva, onChiudi } = apri({ delCoach: DEL_COACH })
    scrivi('FC massima', '')
    scrivi('FC di soglia', '172')
    scrivi('Passo di soglia', '4:05')
    salva()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: null, fcSoglia: 172, passoSoglia_s: 245 })
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
  })

  it('senza modifiche non si salva: la firma resta di chi ha scritto', () => {
    apri({ delCoach: DEL_COACH })
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled()
  })

  it('il passo si scrive anche senza i due punti, che il tastierino non ha', () => {
    const { onSalva } = apri()
    scrivi('Passo di soglia', '430')
    expect(campo('Passo di soglia').value).toBe('4:30')
    salva()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: null, fcSoglia: null, passoSoglia_s: 270 })
  })

  it.each([
    ['FC massima', '119', /fra 120 e 230/],
    ['FC massima', '231', /fra 120 e 230/],
    ['FC massima', '18a', /fra 120 e 230/],
    ['FC di soglia', '99', /fra 100 e 220/],
    ['Passo di soglia', '2:29', /da 2:30 a 10:00/],
    ['Passo di soglia', '10:01', /da 2:30 a 10:00/],
    ['Passo di soglia', '4:75', /per esempio 4:30/],
    ['Passo di soglia', '45', /per esempio 4:30/],
  ])('%s «%s» non si salva e dice perché', (nome, testo, messaggio) => {
    const { onSalva } = apri()
    scrivi(nome, testo)
    salva()
    expect(onSalva).not.toHaveBeenCalled()
    expect(riga(nome).getByRole('alert').textContent).toMatch(messaggio)
    expect(campo(nome)).toHaveAttribute('aria-invalid', 'true')
    // Correggere toglie il messaggio.
    fireEvent.change(campo(nome), { target: { value: '' } })
    expect(riga(nome).queryByRole('alert')).toBeNull()
  })

  it('gli estremi sono validi', () => {
    const { onSalva } = apri({ stimate: { fcMax: null, fcSoglia: null, passoSoglia_s: null } })
    scrivi('FC massima', '230'); scrivi('FC di soglia', '100'); scrivi('Passo di soglia', '10:00')
    salva()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: 230, fcSoglia: 100, passoSoglia_s: 600 })
  })

  it('la soglia sta sotto la massima quando le ha scritte tutte e due il coach', () => {
    const { onSalva } = apri()
    scrivi('FC massima', '180'); scrivi('FC di soglia', '180')
    salva()
    expect(riga('FC di soglia').getByRole('alert').textContent).toMatch(/più bassa della FC massima/)
    expect(onSalva).not.toHaveBeenCalled()
  })

  // Le stime non fermano il coach: la massima stimata è solo il picco delle ultime settimane.
  it('una soglia sopra la massima stimata si salva, con una nota', () => {
    const { onSalva } = apri()
    scrivi('FC di soglia', '186')
    expect(riga('FC di soglia').getByText(/FC massima di 184/)).toBeInTheDocument()
    salva()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: null, fcSoglia: 186, passoSoglia_s: null })
  })
  it('una massima sotto la soglia stimata si salva, con una nota', () => {
    const { onSalva } = apri()
    scrivi('FC massima', '165')
    expect(riga('FC massima').getByText(/FC di soglia di 168/)).toBeInTheDocument()
    salva()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: 165, fcSoglia: null, passoSoglia_s: null })
  })
  it('nessuna nota se il valore del coach va d accordo con la stima', () => {
    apri()
    scrivi('FC di soglia', '170')
    expect(screen.queryByText(/Le corse danno/)).toBeNull()
  })
  it('soglia già scritta sopra la massima stimata: cambiare solo il passo si salva', () => {
    const { onSalva } = apri({
      stimate: { fcMax: { valore: 155, corse: 4 }, fcSoglia: { valore: 142, corse: 4 }, passoSoglia_s: { valore: 300, corse: 4 } },
      delCoach: { ...DEL_COACH, fcMax: null, fcSoglia: 165, passoSoglia_s: 290 },
    })
    scrivi('Passo di soglia', '4:40')
    salva()
    expect(onSalva).toHaveBeenCalledWith({ fcMax: null, fcSoglia: 165, passoSoglia_s: 280 })
  })

  it.each([
    ['risposta con errore', async () => ({ ok: false, errore: 'Manca la rete.' }), 'Manca la rete.'],
    ['promessa rifiutata', async () => { throw new Error('x') }, /connessione/],
  ])('salvataggio fallito (%s): resta aperto con quello che è scritto', async (_, onSalva, messaggio) => {
    const { onChiudi } = apri({ onSalva: vi.fn(onSalva) })
    scrivi('FC massima', '195')
    salva()
    expect((await screen.findByRole('alert')).textContent).toMatch(messaggio)
    expect(campo('FC massima').value).toBe('195')
    expect(screen.getByRole('button', { name: 'Salva' })).toBeEnabled()
    await new Promise(r => setTimeout(r, 350))
    expect(onChiudi).not.toHaveBeenCalled()
  })

  it('mentre salva niente lo chiude e un secondo tocco non salva due volte', async () => {
    let finisci
    const onSalva = vi.fn(() => new Promise(r => { finisci = r }))
    const { onChiudi } = apri({ onSalva })
    scrivi('FC massima', '195')
    salva()
    const bottone = screen.getByRole('button', { name: 'Salvo…' })
    fireEvent.click(bottone)
    fireEvent.keyDown(window, { key: 'Escape' })
    await new Promise(r => setTimeout(r, 350))
    expect(onChiudi).not.toHaveBeenCalled()
    expect(onSalva).toHaveBeenCalledTimes(1)
    finisci({ ok: true, errore: null })
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
  })

  it('un secondo tocco mentre il foglio esce non salva di nuovo', async () => {
    const { onSalva, onChiudi } = apri()
    scrivi('FC massima', '195')
    salva()
    // Qui `onChiudi` è finto e non smonta: il foglio resta com'è durante l'uscita.
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled()
    salva()
    expect(onSalva).toHaveBeenCalledTimes(1)
  })

  it('se le soglie già scritte non si sono lette non si salva: le cancellerebbe', () => {
    apri({ delCoach: { fcMax: null, fcSoglia: null, passoSoglia_s: null, da: null, aggiornatoIl: null, guasto: true } })
    expect(screen.getByText(/Non sono riuscito a leggere le soglie/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull()
    expect(campo('FC massima')).toBeDisabled()
  })

  it('la X «Chiudi» chiude senza salvare', async () => {
    const { onSalva, onChiudi } = apri()
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalled(), { timeout: 2000 })
    expect(onSalva).not.toHaveBeenCalled()
  })
})
