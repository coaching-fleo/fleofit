import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { registraAvvisoHost } from '../../lib/avviso'

// Perché questi test esistono
// ────────────────────────────
// La pagina /modelli (16/10/2026) è l'unico posto dove un modello si rinomina o
// si elimina. Rinomina ed Elimina sono ottimistici: se il database rifiuta e
// la card non torna com'era, il coach crede di aver cancellato un modello che
// c'è ancora (o di averlo rinominato). E la scheda aperta sta nell'URL, perché
// tornando dal builder si deve ritrovare la stessa.

const stato = await vi.hoisted(async () => ({ inErrore: false, chiamate: [], cancellazioneSospesa: null, largo: false }))
const MODELLI = [
  { id: 'h1', coach: 'u1', categoria: 'Hyrox', nome: 'EMOM vecchio', creato_at: '2026-10-01T10:00:00Z', modificato_at: null,
    contenuto: { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [{ name: 'Wall Balls', reps: '15' }] } },
  { id: 'h2', coach: 'u1', categoria: 'Hyrox', nome: 'AMRAP ritoccato', creato_at: '2026-09-01T10:00:00Z', modificato_at: '2026-10-20T10:00:00Z',
    contenuto: { type: 'AMRAP', params: { duration: '8:00' }, exercises: [{ name: 'Burpees', reps: '10' }] } },
  { id: 'h3', coach: 'u1', categoria: 'Hyrox', nome: 'Riscaldamento', creato_at: '2026-10-10T10:00:00Z', modificato_at: null,
    contenuto: { type: 'WarmUp', params: { duration: '8:00' }, exercises: [] } },
  { id: 'g1', coach: 'u1', categoria: 'Gym', nome: 'Panca 4×8', creato_at: '2026-10-05T10:00:00Z', modificato_at: null,
    contenuto: { serie: '4', recupero: '2:00', esercizi: [{ name: 'Panca piana con bilanciere', reps: '8' }] } },
  { id: 't1', coach: 'u1', categoria: 'Hyrox', nome: 'Giornata mista', creato_at: '2026-11-01T10:00:00Z', modificato_at: null,
    contenuto: { tipo: 'allenamento', pezzi: [
      { type: 'WarmUp', params: { duration: '8:00' }, exercises: [] },
      { type: 'AMRAP', params: { duration: '8:00' }, exercises: [{ name: 'Burpees', reps: '10' }] },
    ] } },
]
// `modelli_blocco` si legge con `await` dopo `.eq('categoria', …)`; update e
// delete passano da `.eq('id', …)` e finiscono in `.single()` o in `await`.
vi.mock('../../supabaseClient', () => {
  const tabella = () => {
    const filtri = {}
    let metodo = 'select'
    const risposta = () => {
      if (stato.inErrore) return { data: null, error: { message: 'rete assente' } }
      const righe = MODELLI.filter(m => Object.entries(filtri).every(([k, v]) => m[k] === v))
      return { data: righe, error: null }
    }
    const c = {
      select: () => c,
      update: (dati) => { metodo = 'update'; stato.chiamate.push({ metodo, args: [dati] }); return c },
      delete: () => { metodo = 'delete'; stato.chiamate.push({ metodo, args: [] }); return c },
      eq: (col, v) => { filtri[col] = v; return c },
      single: () => Promise.resolve(stato.inErrore ? risposta() : { data: risposta().data[0] ?? null, error: null }),
      // Una cancellazione può restare in volo (cancellazioneSospesa: { id, promessa })
      // e poi fallire: serve a provare due eliminazioni sovrapposte.
      then: (ok, ko) => {
        const s = stato.cancellazioneSospesa
        if (metodo === 'delete' && s && filtri.id === s.id) {
          return s.promessa.then(() => ({ data: null, error: { message: 'rete assente' } })).then(ok, ko)
        }
        return Promise.resolve(risposta()).then(ok, ko)
      },
    }
    return c
  }
  return { supabase: { from: tabella } }
})
const chiamateA = (metodo) => stato.chiamate.filter(c => c.metodo === metodo)
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))
// Il desktop (18/12/2026): lo schermo largo lo decide il test.
vi.mock('../../useDesktop', async (orig) => ({ ...(await orig()), useSchermoLargo: () => stato.largo }))
// La scheda «Settimane» (18/12/2026) legge gli scheletri da qui.
vi.mock('../../lib/scheletriDb', () => ({
  elencoScheletri: vi.fn(async () => ({ disponibile: true, scheletri: [
    { id: 'sk-1', nome: 'Corsa 6 giorni', giorni: Array.from({ length: 7 }, () => ({ sedute: [] })) },
  ] })),
}))

const alert = await import('../../lib/alert')
const Modelli = (await import('../Modelli')).default

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}

// Di solito si parte dentro le Sezioni, filtrate su Hyrox: l'entrata ha i suoi test.
const monta = ({ percorso = '/modelli?tipo=sezione&categoria=Hyrox', role = 'admin' } = {}) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: { id: 'u1', email: 'coach@fleofit.it' }, role }}>
      <Routes>
        <Route path="/modelli" element={<Modelli />} />
        <Route path="*" element={<Posizione />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)

const nomiCard = () => screen.getAllByTestId('card-modello').map(c => c.querySelector('[data-nome]').textContent)

beforeEach(() => {
  stato.largo = false
  stato.inErrore = false
  stato.chiamate.length = 0
  stato.cancellazioneSospesa = null
  alert.mostraErrore.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('la pagina Modelli', () => {
  it('entrando: tre card con la loro descrizione, nessuna lista', async () => {
    monta({ percorso: '/modelli' })
    expect(screen.getByRole('heading', { name: 'Modelli' })).toBeInTheDocument()
    for (const nome of ['Allenamenti', 'Settimane', 'Sezioni']) {
      expect(await screen.findByRole('button', { name: new RegExp(`^${nome}[A-Z]`) })).toBeInTheDocument()
    }
    expect(screen.getByText('Blocchi, fasi e gruppi da inserire nei tuoi workout.')).toBeInTheDocument()
    expect(screen.queryByTestId('card-modello')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Nuovo' })).toBeNull()
  })

  it('la card Sezioni apre tutte le sezioni dal più recente, e indietro torna alle card', async () => {
    monta({ percorso: '/modelli' })
    await userEvent.click(screen.getByRole('button', { name: /^Sezioni[A-Z]/ }))
    expect(screen.getByRole('heading', { name: 'Sezioni' })).toBeInTheDocument()
    await waitFor(() => expect(nomiCard()).toEqual(['AMRAP ritoccato', 'Riscaldamento', 'Panca 4×8', 'EMOM vecchio']))
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    expect(screen.getByRole('heading', { name: 'Modelli' })).toBeInTheDocument()
  })

  it('le pillole filtrano per categoria, con quante ce ne sono; «Tutti» toglie il filtro', async () => {
    monta({ percorso: '/modelli?tipo=sezione' })
    await waitFor(() => expect(nomiCard()).toHaveLength(4))
    const pillole = screen.getByRole('group', { name: 'Filtra per categoria' })
    expect(within(pillole).getByRole('button', { name: /Tutti/ })).toHaveTextContent('Tutti4')
    expect(within(pillole).queryByRole('button', { name: /Corsa/ })).toBeNull()
    await userEvent.click(within(pillole).getByRole('button', { name: /Gym/ }))
    await waitFor(() => expect(nomiCard()).toEqual(['Panca 4×8']))
    await userEvent.click(within(pillole).getByRole('button', { name: /Tutti/ }))
    await waitFor(() => expect(nomiCard()).toHaveLength(4))
  })

  it('la ricerca cerca nel nome, senza maiuscole; senza risultati lo dice', async () => {
    monta({ percorso: '/modelli?tipo=sezione' })
    await waitFor(() => expect(nomiCard()).toHaveLength(4))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca per nome' }), 'emom')
    expect(nomiCard()).toEqual(['EMOM vecchio'])
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca per nome' }), 'xyz')
    expect(screen.getByText('Nessun risultato per «emomxyz».')).toBeInTheDocument()
  })

  it('un vecchio ?categoria=Gym apre le Sezioni filtrate su Gym', async () => {
    monta({ percorso: '/modelli?categoria=Gym' })
    expect(screen.getByRole('heading', { name: 'Sezioni' })).toBeInTheDocument()
    await waitFor(() => expect(nomiCard()).toEqual(['Panca 4×8']))
  })

  it('una categoria vuota lo dice, e «Nuova fase» apre il builder su quella categoria', async () => {
    monta({ percorso: '/modelli?tipo=sezione&categoria=Running' })
    expect(await screen.findByText('Nessuna fase di corsa. Salvane una da un workout, o creane una qui.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Nuova fase' }))
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?modello=nuovo&categoria=Running')
  })

  it('«Nuovo» con «Tutti» chiede prima la categoria', async () => {
    monta({ percorso: '/modelli?tipo=sezione' })
    await waitFor(() => expect(nomiCard()).toHaveLength(4))
    await userEvent.click(screen.getByRole('button', { name: 'Nuovo' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuova sezione' })
    await userEvent.click(within(foglio).getByRole('button', { name: /^Corsa/ }))
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?modello=nuovo&categoria=Running')
  })

  it('toccare una card apre il builder sul modello', async () => {
    monta()
    await userEvent.click(await screen.findByText('EMOM vecchio'))
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?modello=h1')
  })

  it('«Rinomina» salva il nome nuovo e la card si aggiorna; vuoto non si salva', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Azioni per EMOM vecchio' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Rinomina' }))
    const foglio = await screen.findByRole('dialog', { name: 'Rinomina' })
    const campo = within(foglio).getByLabelText('Nome del modello')
    expect(campo).toHaveValue('EMOM vecchio')

    await userEvent.clear(campo)
    expect(within(foglio).getByRole('button', { name: 'Salva' })).toBeDisabled()

    await userEvent.type(campo, 'EMOM gambe')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rinomina' })).toBeNull())
    expect(chiamateA('update')[0].args[0]).toMatchObject({ nome: 'EMOM gambe' })
    expect(screen.getByText('EMOM gambe')).toBeInTheDocument()
    expect(screen.queryByText('EMOM vecchio')).toBeNull()
  })

  it('«Elimina» non chiede conferma: toglie la card e cancella quando l\'avviso scade', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Azioni per EMOM vecchio' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(screen.queryByText('EMOM vecchio')).toBeNull())
    expect(screen.queryByRole('dialog', { name: 'Eliminare il blocco?' })).toBeNull()
    expect(chiamateA('delete')).toHaveLength(1)
  })

  it('«Annulla» dell\'avviso rimette la card e non cancella niente', async () => {
    let avviso = null
    const via = registraAvvisoHost((a) => { avviso = a })
    try {
      monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Azioni per EMOM vecchio' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
      await waitFor(() => expect(screen.queryByText('EMOM vecchio')).toBeNull())
      expect(avviso.testo).toBe('Blocco eliminato')
      act(() => avviso.onAnnulla())
      expect(await screen.findByText('EMOM vecchio')).toBeInTheDocument()
      expect(chiamateA('delete')).toHaveLength(0)
    } finally { via() }
  })

  it('se l\'eliminazione non riesce la card torna e lo dice', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Azioni per EMOM vecchio' }))
    stato.inErrore = true
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalled())
    expect(screen.getByText('EMOM vecchio')).toBeInTheDocument()
  })

  it('un atleta torna alla Home', async () => {
    monta({ role: 'athlete' })
    expect(await screen.findByTestId('posizione')).toHaveTextContent(/^\/$/)
  })

  it('se una eliminazione fallisce mentre un\'altra riesce, torna solo la prima', async () => {
    let fallisci
    stato.cancellazioneSospesa = { id: 'h1', promessa: new Promise(r => { fallisci = r }) }
    monta()
    const elimina = async (nome) => {
      await userEvent.click(await screen.findByRole('button', { name: `Azioni per ${nome}` }))
      await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
      await waitFor(() => expect(screen.queryByText(nome)).toBeNull())
    }
    await elimina('EMOM vecchio')      // resta in volo
    await elimina('Riscaldamento')     // riesce
    fallisci()
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalled())
    expect(await screen.findByText('EMOM vecchio')).toBeInTheDocument()
    expect(screen.queryByText('Riscaldamento')).toBeNull()
    // E torna al suo posto: dopo «AMRAP ritoccato», come prima.
    expect(nomiCard()).toEqual(['AMRAP ritoccato', 'EMOM vecchio'])
  })

  describe('Allenamenti', () => {
    it('la card Allenamenti mostra solo gli allenamenti, non le sezioni', async () => {
      monta({ percorso: '/modelli' })
      await userEvent.click(screen.getByRole('button', { name: /^Allenamenti[A-Z]/ }))
      expect(screen.getByRole('heading', { name: 'Allenamenti' })).toBeInTheDocument()
      await waitFor(() => expect(nomiCard()).toEqual(['Giornata mista']))
    })

    it('lo stato vuoto ha «Nuovo allenamento» che apre il builder', async () => {
      monta({ percorso: '/modelli?tipo=allenamento&categoria=Running' })
      await screen.findByText(/Nessun allenamento di corsa/)
      await userEvent.click(screen.getByRole('button', { name: 'Nuovo allenamento' }))
      expect(screen.getByTestId('posizione')).toHaveTextContent('/create?modello=nuovo&categoria=Running&tipo=allenamento')
    })

    it('il menu ha «Usa in un workout nuovo» solo sugli allenamenti tipo', async () => {
      monta({ percorso: '/modelli?tipo=allenamento' })
      await userEvent.click(await screen.findByRole('button', { name: 'Azioni per Giornata mista' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Usa in un workout nuovo' }))
      await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/create?da_tipo=t1'))
    })

    it('il menu di un Blocco non ha «Usa in un workout nuovo»', async () => {
      monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Azioni per EMOM vecchio' }))
      await screen.findByRole('button', { name: 'Rinomina' })
      expect(screen.queryByRole('button', { name: 'Usa in un workout nuovo' })).toBeNull()
    })

    it('«Elimina» di un allenamento tipo usa il testo suo', async () => {
      let avviso = null
      const via = registraAvvisoHost((a) => { avviso = a })
      try {
        monta({ percorso: '/modelli?tipo=allenamento' })
        await userEvent.click(await screen.findByRole('button', { name: 'Azioni per Giornata mista' }))
        await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
        await waitFor(() => expect(avviso?.testo).toBe('Allenamento eliminato'))
      } finally { via() }
    })
  })

  // Un nome solo, «Modelli» (18/12/2026): le settimane (erano gli Scheletri)
  // sono la terza scheda, e solo con l'interruttore `scheletri` acceso.
  describe('Settimane', () => {
    afterEach(() => { globalThis.funzioniSpente = [] })

    it('acceso: la card apre la lista delle settimane, con ricerca e pillole', async () => {
      globalThis.funzioniSpente = []
      monta({ percorso: '/modelli' })
      await userEvent.click(await screen.findByRole('button', { name: /^Settimane[A-Z]/ }))
      expect(await screen.findByText('Corsa 6 giorni')).toBeInTheDocument()
      expect(screen.getByRole('searchbox', { name: 'Cerca per nome' })).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'Filtra per categoria' })).toBeInTheDocument()
    })
    it('«Nuovo» nelle Settimane apre la guida', async () => {
      globalThis.funzioniSpente = []
      monta({ percorso: '/modelli?tipo=settimana' })
      await screen.findByText('Corsa 6 giorni')
      await userEvent.click(screen.getByRole('button', { name: 'Nuovo' }))
      expect(screen.getByTestId('posizione')).toHaveTextContent('/scheletri/nuovo')
    })
    it('spento: niente card Settimane, e ?tipo=settimana resta sull\'entrata', async () => {
      globalThis.funzioniSpente = ['scheletri']
      monta({ percorso: '/modelli?tipo=settimana' })
      await new Promise(r => setTimeout(r, 30))
      expect(screen.queryByRole('button', { name: /^Settimane[A-Z]/ })).toBeNull()
      expect(screen.getByRole('heading', { name: 'Modelli' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Sezioni[A-Z]/ })).toBeInTheDocument()
    })
  })
})

// Sul desktop (proposta A, 18/12/2026) niente entrata con le tre card: a
// sinistra «Modelli» e i tipi come menu, con quanti sono; a destra la griglia.
describe('Modelli — desktop', () => {
  it('apre sugli Allenamenti, senza freccia, coi tipi a lato e i loro conteggi', async () => {
    stato.largo = true
    monta({ percorso: '/modelli' })
    expect(await screen.findByRole('heading', { name: 'Allenamenti', level: 2 })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Torna indietro' })).toBeNull()
    const tipi = screen.getByRole('navigation', { name: 'Tipi di modello' })
    expect(within(tipi).getByRole('button', { name: /^Allenamenti/ })).toHaveAttribute('aria-current', 'page')
    // Il passo a-tre del tutorial (capitolo2.js) accende questo menu.
    expect(tipi).toHaveAttribute('data-guida', 'modelli-tipi')
    // Un allenamento (t1) e quattro sezioni nei dati finti.
    await waitFor(() => expect(within(tipi).getByRole('button', { name: /^Sezioni/ })).toHaveTextContent('Sezioni4'))
    expect(await screen.findByText('Giornata mista')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuovo allenamento' })).toBeInTheDocument()
  })

  it('dal menu a lato si passa alle Sezioni, con le pillole nella colonna', async () => {
    stato.largo = true
    monta({ percorso: '/modelli' })
    const tipi = await screen.findByRole('navigation', { name: 'Tipi di modello' })
    await userEvent.click(within(tipi).getByRole('button', { name: /^Sezioni/ }))
    expect(await screen.findByRole('heading', { name: 'Sezioni', level: 2 })).toBeInTheDocument()
    expect(await screen.findByText('EMOM vecchio')).toBeInTheDocument()
    const colonna = screen.getByRole('complementary', { name: 'Modelli' })
    expect(within(colonna).getByRole('group', { name: 'Filtra per categoria' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuova sezione' })).toBeInTheDocument()
  })
})
