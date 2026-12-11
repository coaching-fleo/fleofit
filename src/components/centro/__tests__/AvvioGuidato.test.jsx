import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// L'avvio guidato alla prima apertura del box (spec 2026-12-11-centro-orario-guidato).

const db = await vi.hoisted(async () => ({ avvio: null, salvaClasse: null, segnaAvvioFatto: null }))
vi.mock('../../../lib/centroDb', () => ({
  leggiAvvioGuidato: vi.fn(async () => db.avvio),
  salvaClasse: (...a) => db.salvaClasse(...a),
  segnaAvvioFatto: (...a) => db.segnaAvvioFatto(...a),
}))
const AvvioGuidato = (await import('../AvvioGuidato')).default
const { useAvvioGuidato } = await import('../../../useAvvioGuidato')

// Un box nuovo per ogni prova: chi chiude la procedura la ricorda per la sessione.
let numero = 0
let CENTRO = { id: 'c1', nome: 'FitCross' }

function Prova({ ruolo = 'titolare', classi = [], onFatto = () => {} }) {
  const avvio = useAvvioGuidato({ centro: CENTRO, ruolo, classi })
  return (
    <>
      <p>pagina</p>
      <button type="button" onClick={avvio.apri}>Procedura guidata</button>
      {avvio.mostra && <AvvioGuidato centro={CENTRO} onFatto={onFatto} onChiudi={avvio.chiudi} />}
    </>
  )
}

// Il foglio esce con un'animazione: sotto il carico della suite intera il
// secondo di attesa di default non basta.
const ATTESA = { timeout: 4000 }

beforeEach(() => {
  CENTRO = { id: `c${++numero}`, nome: 'FitCross' }
  db.avvio = { disponibile: true, fatto: false }
  db.salvaClasse = vi.fn(async (r) => ({ id: `k-${r.nome}`, ...r }))
  db.segnaAvvioFatto = vi.fn(async () => {})
})

describe('useAvvioGuidato: quando si apre', () => {
  it('titolare, zero classi, procedura mai fatta: la domanda', async () => {
    render(<Prova />)
    expect(await screen.findByText('Hai un orario fisso?')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Prepariamo il tuo box' })).toBeInTheDocument()
  })

  it('un coach del box no', async () => {
    render(<Prova ruolo="coach" />)
    await screen.findByText('pagina')
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
  })

  it('con una classe fissa no (le singole non contano)', async () => {
    render(<Prova classi={[{ id: 'k1', nome: 'WOD', giorni: [1], singola: false }]} />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
  })

  it('con sole lezioni singole sì', async () => {
    render(<Prova classi={[{ id: 'k-s', nome: 'Open', giorni: [], singola: true }]} />)
    expect(await screen.findByText('Hai un orario fisso?')).toBeInTheDocument()
  })

  it('classi non ancora lette: aspetta', async () => {
    render(<Prova classi={null} />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
  })

  it('database vecchio (disponibile: false) no', async () => {
    db.avvio = { disponibile: false, fatto: false }
    render(<Prova />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
  })

  it('già fatta no; ma il bottone «Procedura guidata» la riapre', async () => {
    db.avvio = { disponibile: true, fatto: true }
    render(<Prova />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Procedura guidata' }))
    expect(await screen.findByText('Hai un orario fisso?')).toBeInTheDocument()
  })

  it('una lettura che fallisce non la apre', async () => {
    db.avvio = null
    const { leggiAvvioGuidato } = await import('../../../lib/centroDb')
    leggiAvvioGuidato.mockRejectedValueOnce(new Error('rete'))
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<Prova />)
    await waitFor(() => expect(avviso).toHaveBeenCalled())
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
    avviso.mockRestore()
  })
})

describe('AvvioGuidato: le uscite', () => {
  it('chiusa qui, non si riapre su un\'altra pagina mentre il database non sa ancora che è fatta', async () => {
    const { unmount } = render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Salta per ora' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), ATTESA)
    unmount()
    // Il database risponde ancora «non fatta».
    render(<Prova />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument()
  })

  it('«Salta per ora» la segna fatta e chiude', async () => {
    const onFatto = vi.fn()
    render(<Prova onFatto={onFatto} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Salta per ora' }))
    await waitFor(() => expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument(), ATTESA)
    expect(db.segnaAvvioFatto).toHaveBeenCalledWith(CENTRO.id)
    expect(onFatto).toHaveBeenCalledWith(false)
  })

  it('un errore nel segnarla fatta non blocca: solo un avviso in console', async () => {
    db.segnaAvvioFatto = vi.fn(async () => { throw new Error('rete') })
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Salta per ora' }))
    await waitFor(() => expect(screen.queryByText('Hai un orario fisso?')).not.toBeInTheDocument(), ATTESA)
    await waitFor(() => expect(avviso).toHaveBeenCalled())
    avviso.mockRestore()
  })

  it('percorso No: la riga sul calendario, poi «Vai alla settimana»', async () => {
    const onFatto = vi.fn()
    render(<Prova onFatto={onFatto} />)
    await userEvent.click(await screen.findByRole('button', { name: 'No, cambia ogni settimana' }))
    expect(screen.getByText('Nessun problema: le lezioni le aggiungi dal calendario, giorno per giorno, con «Aggiungi lezione».')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vai alla settimana' }))
    await waitFor(() => expect(onFatto).toHaveBeenCalledWith(true), ATTESA)
    expect(db.segnaAvvioFatto).toHaveBeenCalledWith(CENTRO.id)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('percorso Sì: salva una classe, la elenca, «Ho finito» → riepilogo → settimana', async () => {
    const onFatto = vi.fn()
    render(<Prova onFatto={onFatto} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    const foglio = screen.getByRole('dialog')
    await userEvent.type(within(foglio).getByLabelText('Nome'), 'WOD')
    for (const g of ['Lun', 'Mar', 'Mer', 'Gio', 'Ven']) await userEvent.click(within(foglio).getByRole('button', { name: g }))
    await userEvent.clear(within(foglio).getByLabelText('Ora'))
    await userEvent.type(within(foglio).getByLabelText('Ora'), '18:30')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva classe' }))
    expect(db.salvaClasse).toHaveBeenCalledWith({ centro_id: CENTRO.id, nome: 'WOD', giorni: [1, 2, 3, 4, 5], ora: '18:30', durata_min: 60, posti: 12 })

    const elenco = await within(foglio).findByTestId('classi-create')
    expect(within(elenco).getByText('WOD')).toBeInTheDocument()
    expect(within(foglio).getByRole('button', { name: "Aggiungi un'altra" })).toBeInTheDocument()
    // La procedura non è finita: niente segno «fatta» ancora.
    expect(db.segnaAvvioFatto).not.toHaveBeenCalled()

    await userEvent.click(within(foglio).getByRole('button', { name: 'Ho finito' }))
    expect(within(foglio).getByText('Ecco la tua settimana')).toBeInTheDocument()
    expect(within(foglio).getByText('Lun–Ven · 18:30 · 12 posti')).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Vai alla settimana' }))
    await waitFor(() => expect(onFatto).toHaveBeenCalledWith(true), ATTESA)
    expect(db.segnaAvvioFatto).toHaveBeenCalledWith(CENTRO.id)
  })

  it('«Aggiungi un\'altra» riapre i campi col nome vuoto; le classi create restano sopra', async () => {
    render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    const foglio = screen.getByRole('dialog')
    await userEvent.type(within(foglio).getByLabelText('Nome'), 'WOD')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Lun' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva classe' }))
    await userEvent.click(await within(foglio).findByRole('button', { name: "Aggiungi un'altra" }))
    expect(within(foglio).getByLabelText('Nome')).toHaveValue('')
    expect(within(within(foglio).getByTestId('classi-create')).getByText('WOD')).toBeInTheDocument()
    await userEvent.type(within(foglio).getByLabelText('Nome'), 'Hyrox')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Sab' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva classe' }))
    await waitFor(() => expect(within(within(foglio).getByTestId('classi-create')).getByText('Hyrox')).toBeInTheDocument())
    expect(db.salvaClasse).toHaveBeenCalledTimes(2)
  })

  // Dopo «Aggiungi un'altra», «Ho finito» non deve perdere la classe a metà.
  const unaClasseEPoiUnAltra = async () => {
    render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Lun' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva classe' }))
    await userEvent.click(await screen.findByRole('button', { name: "Aggiungi un'altra" }))
  }

  it('«Ho finito» con una classe scritta a metà: la salva, poi il riepilogo', async () => {
    await unaClasseEPoiUnAltra()
    await userEvent.type(screen.getByLabelText('Nome'), 'Hyrox')
    await userEvent.click(screen.getByRole('button', { name: 'Ho finito' }))
    expect(await screen.findByText('Ecco la tua settimana')).toBeInTheDocument()
    expect(db.salvaClasse).toHaveBeenCalledTimes(2)
    expect(db.salvaClasse).toHaveBeenLastCalledWith(expect.objectContaining({ nome: 'Hyrox', giorni: [1] }))
    const riepilogo = screen.getByTestId('riepilogo-classi')
    expect(within(riepilogo).getByText('WOD')).toBeInTheDocument()
    expect(within(riepilogo).getByText('Hyrox')).toBeInTheDocument()
  })

  it('«Ho finito» con una classe a metà non valida: dice perché e resta', async () => {
    await unaClasseEPoiUnAltra()
    await userEvent.type(screen.getByLabelText('Nome'), 'Hyrox')
    // Tolto l'unico giorno rimasto dalla classe di prima.
    await userEvent.click(screen.getByRole('button', { name: 'Lun' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ho finito' }))
    expect(screen.getByText('Scegli almeno un giorno')).toBeInTheDocument()
    expect(screen.queryByText('Ecco la tua settimana')).not.toBeInTheDocument()
    expect(db.salvaClasse).toHaveBeenCalledTimes(1)
  })

  it('«Ho finito» col nome vuoto: dritto al riepilogo, senza salvare', async () => {
    await unaClasseEPoiUnAltra()
    await userEvent.click(screen.getByRole('button', { name: 'Ho finito' }))
    expect(await screen.findByText('Ecco la tua settimana')).toBeInTheDocument()
    expect(db.salvaClasse).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Scrivi un nome')).not.toBeInTheDocument()
  })

  it('campi non validi: non salva e dice perché', async () => {
    render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva classe' }))
    expect(db.salvaClasse).not.toHaveBeenCalled()
    expect(screen.getByText('Scrivi un nome')).toBeInTheDocument()
    expect(screen.getByText('Scegli almeno un giorno')).toBeInTheDocument()
  })

  it('un errore del salvataggio si legge nel foglio', async () => {
    db.salvaClasse = vi.fn(async () => { throw new Error('rete') })
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<Prova />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Lun' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva classe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a salvare la classe.')
    avviso.mockRestore()
  })

  it('la X a metà del passo 2: le classi salvate restano, la procedura è fatta', async () => {
    const onFatto = vi.fn()
    const { rerender } = render(<Prova onFatto={onFatto} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sì, ho un orario fisso' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'WOD')
    await userEvent.click(screen.getByRole('button', { name: 'Lun' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva classe' }))
    await screen.findByTestId('classi-create')
    // Le classi rilette (anche dal tempo reale) non chiudono il foglio a metà.
    rerender(<Prova onFatto={onFatto} classi={[{ id: 'k-WOD', nome: 'WOD', giorni: [1] }]} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), ATTESA)
    expect(db.segnaAvvioFatto).toHaveBeenCalledWith(CENTRO.id)
    expect(onFatto).toHaveBeenCalledWith(false)
    // Chiusa: con zero classi rilette non torna.
    rerender(<Prova onFatto={onFatto} classi={[]} />)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
