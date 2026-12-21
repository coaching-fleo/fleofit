import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { AvvisoHost } from '../../components/AvvisoAnnulla'

// La sezione PUSHFIT CHALLENGE (Task 5): la classifica Uomini/Donne con gli
// ospiti in cima, la propria riga, «Fai la challenge» col suo foglio, la
// scelta nome/iniziali e l'uscita dalla classifica.

const d = await vi.hoisted(async () => ({
  classifica: {}, scelta: null, inizia: null, erroreClassifica: null, riprova: null,
}))
vi.mock('../../lib/challengeDb', () => ({
  leggiClassifica: vi.fn((sesso) => (d.attesa ? d.attesa : d.erroreClassifica
    ? Promise.reject(d.erroreClassifica)
    : Promise.resolve(d.classifica[sesso] ?? { disponibile: true, righe: [] }))),
  leggiMiaScelta: vi.fn(() => (d.scelta instanceof Error ? Promise.reject(d.scelta) : Promise.resolve(d.scelta))),
  salvaMiaScelta: vi.fn(() => Promise.resolve()),
  iniziaChallenge: vi.fn((...a) => d.inizia(...a)),
  riprovaInAttesa: vi.fn((...a) => d.riprova(...a)),
  iniziaPer: vi.fn((...a) => d.iniziaPer(...a)),
  idRisultatoDellaRiga: vi.fn(() => Promise.resolve('r-mario')),
  nascondi: vi.fn(() => Promise.resolve()),
  leggiMioNome: vi.fn(() => Promise.resolve(d.mioNome ?? null)),
}))
vi.mock('../../components/challenge/ScegliAtleta', () => ({
  default: ({ onScelto }) => <button type="button" onClick={() => onScelto({ id: 'a1', name: 'Anna', surname: 'Rossi' })}>Atleta finto</button>,
}))

const { leggiClassifica, salvaMiaScelta, iniziaChallenge, riprovaInAttesa, iniziaPer, idRisultatoDellaRiga, nascondi } = await import('../../lib/challengeDb')
const Challenge = (await import('../Challenge')).default

const riga = (posizione, nome, extra = {}) => ({
  posizione, chiave: `k${posizione}`, nome, tempo_ms: 400000 + posizione * 1000, ospite: false, mio: false, ...extra,
})

function Dove() {
  const { pathname, search } = useLocation()
  return <p>Sei su {pathname + search}</p>
}

// Si apre sulla classifica completa (`?vista=classifica`); `APERTURA` è la
// schermata d'apertura, quella con «Fai la challenge».
const CLASSIFICA = '/challenge?vista=classifica'
const APERTURA = '/challenge'
const monta = (role = 'athlete', percorso = CLASSIFICA) => montaPagina(
  <Routes>
    <Route path="/challenge" element={<Challenge />} />
    <Route path="*" element={<Dove />} />
  </Routes>,
  { role, percorso, rotta: '*' },
)

const classifica = () => screen.findByRole('region', { name: 'Classifica' })
const bottoneFai = () => screen.findByRole('button', { name: 'Fai la challenge' })

beforeEach(() => {
  localStorage.clear()
  d.classifica = {
    uomo: { disponibile: true, righe: [riga(1, 'Mario R.'), riga(2, 'Luca B.', { ospite: true })] },
    donna: { disponibile: true, righe: [riga(1, 'Giulia V.')] },
  }
  d.scelta = { disponibile: true, mostra: 'nome', fuori: false, ospite: false }
  d.mioNome = null
  d.erroreClassifica = null
  d.attesa = null
  d.inizia = () => Promise.resolve({ workoutId: 'w9', athleteWorkoutId: 'aw9' })
  d.riprova = () => Promise.resolve(0)
  d.iniziaPer = () => Promise.resolve({ workoutId: 'w9' })
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('L\'apertura', () => {
  it('spiega la challenge: le quattro stazioni, il tempo da battere, i due bottoni', async () => {
    monta('athlete', APERTURA)
    const stazioni = await screen.findByRole('list', { name: 'Le stazioni' })
    for (const nome of ['SkiErg', 'Lunges', 'Rowing', 'Wall Balls']) expect(within(stazioni).getByText(nome)).toBeInTheDocument()
    expect(within(stazioni).getByText('6 kg U · 4 kg D')).toBeInTheDocument()
    expect(within(stazioni).getByText('20 kg U · 10 kg D')).toBeInTheDocument()
    expect(await screen.findByText('Il tempo da battere')).toBeInTheDocument()
    expect(screen.getByText('Mario R.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fai la challenge' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guarda la classifica completa' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Classifica' })).toBeNull()
  })

  it('chi è già in classifica vede il suo miglior tempo al posto del tempo da battere', async () => {
    d.classifica.uomo = { disponibile: true, righe: [riga(1, 'Mario R.'), riga(2, 'Io', { mio: true })] }
    monta('athlete', APERTURA)
    expect(await screen.findByText('Il tuo miglior tempo · 2°')).toBeInTheDocument()
    expect(screen.queryByText('Il tempo da battere')).toBeNull()
  })

  // Review UX del 20/12/2026: finché la classifica non è letta la fascia
  // tiene il posto, così le stazioni sotto non scendono quando arriva.
  it('mentre la classifica si legge, la fascia tiene il posto', async () => {
    let risolvi
    d.attesa = new Promise(r => { risolvi = r })
    monta('athlete', APERTURA)
    await screen.findByRole('list', { name: 'Le stazioni' })
    expect(document.querySelector('[data-posto-fascia]')).not.toBeNull()
    await act(async () => { risolvi({ disponibile: true, righe: [riga(1, 'Mario R.')] }) })
    expect(await screen.findByText('Il tempo da battere')).toBeInTheDocument()
    expect(document.querySelector('[data-posto-fascia]')).toBeNull()
  })

  it('«Guarda la classifica completa» apre la classifica, la freccia torna all\'apertura', async () => {
    monta('athlete', APERTURA)
    await userEvent.click(await screen.findByRole('button', { name: 'Guarda la classifica completa' }))
    expect(within(await classifica()).getByText('Mario R.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fai la challenge' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    expect(await bottoneFai()).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Classifica' })).toBeNull()
  })
})

describe('La coda dei tempi senza rete', () => {
  it('aprendo la pagina si rimandano i tempi in coda; se ne parte uno, la classifica si rilegge', async () => {
    d.riprova = () => Promise.resolve(1)
    monta()
    await waitFor(() => expect(riprovaInAttesa).toHaveBeenCalledWith('u1'))
    await waitFor(() => expect(leggiClassifica.mock.calls.filter(c => c[0] === 'uomo').length).toBeGreaterThanOrEqual(2))
    expect(await classifica()).toBeInTheDocument()
  })
  it('niente da rimandare: la classifica si legge una volta', async () => {
    monta()
    await classifica()
    expect(riprovaInAttesa).toHaveBeenCalledWith('u1')
    await new Promise(r => setTimeout(r, 20))
    expect(leggiClassifica.mock.calls.filter(c => c[0] === 'uomo')).toHaveLength(1)
  })
})

describe('La classifica', () => {
  it('apre su Uomini: le righe degli uomini sì, quelle delle donne no', async () => {
    monta()
    const c = await classifica()
    expect(within(c).getByText('Mario R.')).toBeInTheDocument()
    expect(within(c).getByText('6:41.00')).toBeInTheDocument()
    expect(screen.queryByText('Giulia V.')).toBeNull()
    expect(leggiClassifica).toHaveBeenCalledWith('uomo')
    expect(screen.getByRole('radio', { name: 'Uomini' })).toHaveAttribute('aria-checked', 'true')
  })

  it('Donne mostra le donne', async () => {
    monta()
    await classifica()
    await userEvent.click(screen.getByRole('radio', { name: 'Donne' }))
    expect(await screen.findByText('Giulia V.')).toBeInTheDocument()
    expect(screen.queryByText('Mario R.')).toBeNull()
  })

  it('apre sul sesso dell\'ultima scelta del telefono', async () => {
    localStorage.setItem('pushfit_challenge_sesso_u1', JSON.stringify('donna'))
    monta()
    expect(await screen.findByText('Giulia V.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Donne' })).toHaveAttribute('aria-checked', 'true')
  })

  it('Globale: tutti, l\'ospite col segno «Ospite» e niente lista degli ospiti sopra', async () => {
    monta()
    const c = await classifica()
    expect(screen.getByRole('switch', { name: 'Solo ospiti' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByRole('region', { name: 'Ospiti ufficiali' })).toBeNull()
    const rigaLuca = within(c).getByText('Luca B.').closest('li')
    expect(within(rigaLuca).getByText('Ospite')).toBeInTheDocument()
    expect(within(c).getByText('Mario R.')).toBeInTheDocument()
  })

  it('Solo ospiti: solo gli ospiti, rinumerati da 1, senza la classifica globale', async () => {
    monta()
    await classifica()
    await userEvent.click(screen.getByRole('switch', { name: 'Solo ospiti' }))
    const ospiti = screen.getByRole('region', { name: 'Ospiti ufficiali' })
    const rigaLuca = within(ospiti).getByText('Luca B.').closest('li')
    // Primo sul podio (classifica a podio, 15/12/2026): il posto lo dice il testo per VoiceOver.
    expect(within(rigaLuca).getByText('1° posto')).toBeInTheDocument()
    expect(within(ospiti).queryByText('Mario R.')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Classifica' })).toBeNull()
  })

  it('Solo ospiti senza ospiti lo dice', async () => {
    d.classifica.uomo = { disponibile: true, righe: [riga(1, 'Mario R.')] }
    monta()
    await classifica()
    await userEvent.click(screen.getByRole('switch', { name: 'Solo ospiti' }))
    expect(screen.getByText('Nessun ospite ufficiale ancora.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ospiti ufficiali' })).toBeNull()
  })

  it('la propria riga è segnata; fuori dalle prime 50 è ripetuta in fondo', async () => {
    d.classifica.uomo = {
      disponibile: true,
      righe: Array.from({ length: 60 }, (_, i) => riga(i + 1, `Atleta ${i + 1}`, i + 1 === 55 ? { mio: true } : {})),
    }
    monta()
    const c = await classifica()
    expect(within(c).getByText('Atleta 50')).toBeInTheDocument()
    expect(within(c).queryByText('Atleta 51')).toBeNull()
    const mia = within(c).getByText('Atleta 55').closest('li')
    expect(mia).toHaveAttribute('aria-current', 'true')
    expect(within(mia).getByText('55')).toBeInTheDocument()
    expect(within(mia).getByText('Tu')).toBeInTheDocument()
    const righe = within(c).getAllByRole('listitem')
    expect(righe[righe.length - 1]).toBe(mia)
  })

  it('la propria riga fra le prime: segnata al suo posto, non ripetuta', async () => {
    d.classifica.uomo.righe[0].mio = true
    monta()
    const c = await classifica()
    expect(within(c).getAllByText('Mario R.')).toHaveLength(1)
    expect(within(c).getByText('Mario R.').closest('li')).toHaveAttribute('aria-current', 'true')
  })

  it('vuota: «Nessuno ancora. Sii il primo»', async () => {
    d.classifica.uomo = { disponibile: true, righe: [] }
    monta()
    expect(await screen.findByText('Nessuno ancora. Sii il primo')).toBeInTheDocument()
  })

  it('tabelle assenti: torna alla Home', async () => {
    d.classifica.uomo = { disponibile: false, righe: [] }
    monta()
    expect(await screen.findByText('Sei su /')).toBeInTheDocument()
  })

  it('un errore del database: un avviso calmo, la pagina resta', async () => {
    d.erroreClassifica = { code: '42501', message: 'permesso negato' }
    monta()
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a caricare la classifica')
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
  })
})

describe('Fai la challenge', () => {
  const apri = async () => {
    monta('athlete', APERTURA)
    await userEvent.click(await bottoneFai())
    return screen.findByRole('dialog', { name: 'Fai la challenge' })
  }

  it('la prima volta chiede Uomo o Donna e avvisa che nome e tempo sono pubblici', async () => {
    const foglio = await apri()
    expect(within(foglio).getByRole('radio', { name: 'Uomo' })).toHaveAttribute('aria-checked', 'false')
    expect(within(foglio).getByRole('radio', { name: 'Donna' })).toHaveAttribute('aria-checked', 'false')
    expect(within(foglio).getByText('Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica')).toBeInTheDocument()
    // La prima volta il tocco è anche il «sì» all'avviso.
    expect(within(foglio).getByRole('button', { name: 'Accetto e inizia' })).toBeDisabled()
    expect(within(foglio).queryByRole('button', { name: 'Inizia' })).toBeNull()
  })

  it('un secondo account sullo stesso telefono è alla sua prima volta: vede l\'avviso', async () => {
    // Anna fa la challenge su questo telefono…
    const anna = montaPagina(
      <Routes>
        <Route path="/challenge" element={<Challenge />} />
        <Route path="*" element={<Dove />} />
      </Routes>,
      { role: 'athlete', percorso: '/challenge', rotta: '*', user: { id: 'anna', email: 'anna@x.it' } },
    )
    await userEvent.click(await bottoneFai())
    const suo = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    await userEvent.click(within(suo).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(suo).getByRole('button', { name: 'Accetto e inizia' }))
    await screen.findByText(/Sei su \/workout\/w9\?athlete_id=anna/)
    anna.unmount()
    // …poi entra Marco (u1): per lui è la prima volta.
    const foglio = await apri()
    expect(within(foglio).getByRole('radio', { name: 'Uomo' })).toHaveAttribute('aria-checked', 'false')
    expect(within(foglio).getByText('Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica')).toBeInTheDocument()
    expect(within(foglio).getByRole('button', { name: 'Accetto e inizia' })).toBeInTheDocument()
  })

  it('Donna: lunges 10 kg e wall ball 4 kg; Uomo: 20 kg e 6 kg', async () => {
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Donna' }))
    const stazioni = within(foglio).getByRole('list', { name: 'Le stazioni' })
    expect(within(stazioni).getByText('50 · 10 kg')).toBeInTheDocument()
    expect(within(stazioni).getByText('50 · 4 kg')).toBeInTheDocument()
    expect(within(stazioni).getAllByText('500 m')).toHaveLength(2)
    expect(within(stazioni).queryByText(/20 kg|6 kg/)).toBeNull()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    expect(within(stazioni).getByText('50 · 20 kg')).toBeInTheDocument()
    expect(within(stazioni).getByText('50 · 6 kg')).toBeInTheDocument()
  })

  it('Inizia: crea la challenge, ricorda il sesso e apre la scheda in modo challenge', async () => {
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Donna' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    // Con chi comincia: prima di creare il tentativo si rimandano i suoi tempi in coda.
    expect(iniziaChallenge).toHaveBeenCalledWith('donna', 'u1')
    expect(await screen.findByText('Sei su /workout/w9?athlete_id=u1&challenge=1')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('pushfit_challenge_sesso_u1'))).toBe('donna')
    // Nome già scelto: non si riscrive.
    expect(salvaMiaScelta).not.toHaveBeenCalled()
  })

  it('le volte dopo: il sesso è già scelto e l\'avviso non c\'è', async () => {
    localStorage.setItem('pushfit_challenge_sesso_u1', JSON.stringify('uomo'))
    const foglio = await apri()
    expect(within(foglio).getByRole('radio', { name: 'Uomo' })).toHaveAttribute('aria-checked', 'true')
    expect(within(foglio).queryByText('Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica')).toBeNull()
    expect(within(foglio).getByRole('button', { name: 'Inizia' })).toBeEnabled()
    expect(within(foglio).queryByRole('button', { name: 'Accetto e inizia' })).toBeNull()
  })

  it('scegliere Iniziali nel foglio la salva prima di partire', async () => {
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Iniziali' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    await screen.findByText(/Sei su \/workout\/w9/)
    expect(salvaMiaScelta).toHaveBeenCalledWith({ mostra: 'iniziali', fuori: false })
    expect(salvaMiaScelta.mock.invocationCallOrder[0]).toBeLessThan(iniziaChallenge.mock.invocationCallOrder[0])
  })

  it('«Accetto e inizia» da fuori classifica: il consenso a comparire rimette in classifica', async () => {
    d.scelta = { disponibile: true, mostra: 'nome', fuori: true, ospite: false }
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    await screen.findByText(/Sei su \/workout\/w9/)
    expect(salvaMiaScelta).toHaveBeenCalledWith({ mostra: 'nome', fuori: false })
  })

  it('«Inizia» le volte dopo, da fuori classifica: la scelta resta', async () => {
    localStorage.setItem('pushfit_challenge_sesso_u1', JSON.stringify('uomo'))
    d.scelta = { disponibile: true, mostra: 'nome', fuori: true, ospite: false }
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Inizia' }))
    await screen.findByText(/Sei su \/workout\/w9/)
    expect(salvaMiaScelta).not.toHaveBeenCalled()
  })

  it('senza profilo atleta: il bottone sparisce, resta la classifica', async () => {
    d.inizia = () => Promise.resolve({ errore: 'senza_profilo_atleta' })
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Fai la challenge' })).toBeNull())
    expect(screen.queryByRole('dialog', { name: 'Fai la challenge' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Guarda la classifica completa' })).toBeInTheDocument()
  })

  it('challenge spenta o rete: un messaggio nel foglio, nessuna scheda', async () => {
    d.inizia = () => Promise.resolve({ errore: 'challenge_spenta' })
    const foglio = await apri()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    expect(await within(foglio).findByRole('alert')).toHaveTextContent('La challenge non è attiva in questo momento')
    d.inizia = () => Promise.reject(new Error('Failed to fetch'))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    expect(await within(foglio).findByText(/Controlla la connessione/)).toBeInTheDocument()
    expect(screen.queryByText(/Sei su \/workout/)).toBeNull()
  })
})

describe('Come compari e uscita dalla classifica', () => {
  // Dal 15/12/2026 è un foglio che si apre dall'icona in testata.
  const apriCompari = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Come compari' }))
    return screen.findByRole('dialog', { name: 'Come compari' })
  }

  it('in fondo alla classifica non c\'è più: si apre dalla testata', async () => {
    monta()
    await classifica()
    expect(screen.queryByRole('radiogroup', { name: 'Come compari' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Esci dalla classifica' })).toBeNull()
    await apriCompari()
    expect(screen.getByRole('radiogroup', { name: 'Come compari' })).toBeInTheDocument()
  })

  it('l\'anteprima mostra la propria riga com\'è in classifica', async () => {
    d.classifica.uomo.righe[0].mio = true
    monta()
    await classifica()
    const foglio = await apriCompari()
    expect(within(foglio).getByText('Il nome che tutti vedono in classifica')).toBeInTheDocument()
    expect(within(foglio).getByText(d.classifica.uomo.righe[0].nome)).toBeInTheDocument()
  })

  it('senza un tempo l\'anteprima c\'è lo stesso, dal profilo, e cambia subito con Iniziali', async () => {
    d.mioNome = { nome: 'Edoardo', cognome: 'Esposito', nomeClassifica: null }
    monta()
    await classifica()
    const foglio = await apriCompari()
    expect(await within(foglio).findByText('Edoardo Esposito')).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Iniziali' }))
    expect(await within(foglio).findByText('E. E.')).toBeInTheDocument()
  })

  it('col nome scelto dallo staff l\'anteprima mostra quello, e Nome/Iniziali non c\'è', async () => {
    d.mioNome = { nome: 'Edoardo', cognome: 'Esposito', nomeClassifica: 'SESPO' }
    monta()
    await classifica()
    const foglio = await apriCompari()
    expect(await within(foglio).findByText('SESPO')).toBeInTheDocument()
    expect(within(foglio).getByText('Il nome che lo staff ha scelto per te')).toBeInTheDocument()
    expect(within(foglio).queryByRole('radiogroup', { name: 'Come compari' })).toBeNull()
  })

  it('Iniziali salva la scelta', async () => {
    monta()
    await classifica()
    await apriCompari()
    const scelta = screen.getByRole('radiogroup', { name: 'Come compari' })
    await userEvent.click(within(scelta).getByRole('radio', { name: 'Iniziali' }))
    expect(salvaMiaScelta).toHaveBeenCalledWith({ mostra: 'iniziali', fuori: false })
    expect(within(scelta).getByRole('radio', { name: 'Iniziali' })).toHaveAttribute('aria-checked', 'true')
  })

  it('«Esci dalla classifica» esce subito, senza conferma, poi diventa «Rientra in classifica»', async () => {
    monta()
    await classifica()
    await apriCompari()
    await userEvent.click(screen.getByRole('button', { name: 'Esci dalla classifica' }))
    expect(screen.queryByRole('dialog', { name: /Esci dalla classifica/ })).toBeNull()
    expect(salvaMiaScelta).toHaveBeenCalledWith({ mostra: 'nome', fuori: true })
    await apriCompari()
    await userEvent.click(await screen.findByRole('button', { name: 'Rientra in classifica' }))
    expect(salvaMiaScelta).toHaveBeenLastCalledWith({ mostra: 'nome', fuori: false })
  })

  it('«Annulla» nella striscia rimette in classifica', async () => {
    render(<AvvisoHost />)
    monta()
    await classifica()
    await apriCompari()
    await userEvent.click(screen.getByRole('button', { name: 'Esci dalla classifica' }))
    expect(salvaMiaScelta).toHaveBeenLastCalledWith({ mostra: 'nome', fuori: true })
    expect(await screen.findByText('Sei fuori dalla classifica: i tuoi tempi restano salvati')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(salvaMiaScelta).toHaveBeenLastCalledWith({ mostra: 'nome', fuori: false })
  })
})

describe('Rete giù sulla propria scelta', () => {
  it('«Come compari» non c\'è, e il foglio non riscrive una scelta che non conosce', async () => {
    d.scelta = new Error('Failed to fetch')
    localStorage.setItem('pushfit_challenge_sesso_u1', JSON.stringify('uomo'))
    monta()
    await classifica()
    expect(screen.queryByRole('button', { name: 'Come compari' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    await userEvent.click(await bottoneFai())
    const foglio = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    expect(within(foglio).queryByRole('radiogroup', { name: 'Come compari in classifica' })).toBeNull()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Inizia' }))
    await screen.findByText(/Sei su \/workout\/w9/)
    expect(salvaMiaScelta).not.toHaveBeenCalled()
  })
})

describe('Admin', () => {
  it('l\'admin ha «Tempi da controllare», il coach e l\'atleta no', async () => {
    const { unmount } = monta('admin')
    await classifica()
    await userEvent.click(screen.getByRole('link', { name: 'Tempi da controllare' }))
    expect(await screen.findByText('Sei su /challenge/staff')).toBeInTheDocument()
    unmount()
    monta('coach')
    await classifica()
    expect(screen.queryByRole('link', { name: 'Tempi da controllare' })).toBeNull()
  })
})

// Far sparire un tempo dalla classifica (committente, 15/12/2026): solo l'admin.
describe('Nascondere un tempo dalla classifica', () => {
  it('l\'admin nasconde una riga dopo la conferma, e la classifica si rilegge', async () => {
    monta('admin')
    await classifica()
    leggiClassifica.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Nascondi il tempo di Mario R.' }))
    expect(await screen.findByText(/sparisce dalla classifica per tutti/)).toBeInTheDocument()
    expect(nascondi).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Nascondi' }))
    await waitFor(() => expect(nascondi).toHaveBeenCalledWith('r-mario', true))
    expect(idRisultatoDellaRiga).toHaveBeenCalledWith(expect.objectContaining({ chiave: 'k1' }), 'uomo')
    await waitFor(() => expect(leggiClassifica).toHaveBeenCalled())
  })

  it('il coach e l\'atleta non hanno il tasto', async () => {
    const { unmount } = monta('coach')
    await classifica()
    expect(screen.queryByRole('button', { name: /Nascondi il tempo/ })).toBeNull()
    unmount()
    monta('athlete')
    await classifica()
    expect(screen.queryByRole('button', { name: /Nascondi il tempo/ })).toBeNull()
  })
})

describe('ricerca in classifica (15/12/2026)', () => {
  it('la lente apre il campo; un nome mostra solo chi lo porta, con la sua posizione vera', async () => {
    d.classifica.uomo = { disponibile: true, righe: Array.from({ length: 60 }, (_, i) => riga(i + 1, i === 54 ? 'Nicolò Esposito' : `Atleta ${i + 1}`)) }
    monta()
    await classifica()
    expect(screen.queryByRole('searchbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Cerca in classifica' }))
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Cerca un nome in classifica' }), 'nicolo')
    const risultati = screen.getByRole('region', { name: 'Risultati della ricerca' })
    const trovata = within(risultati).getByText('Nicolò Esposito').closest('li')
    expect(within(trovata).getByText('55')).toBeInTheDocument()
    expect(within(risultati).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('1 persona trovata')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Podio' })).toBeNull()
  })

  it('nessuno trovato lo dice; la X chiude e torna il podio', async () => {
    monta()
    await classifica()
    await userEvent.click(screen.getByRole('button', { name: 'Cerca in classifica' }))
    await userEvent.type(await screen.findByRole('searchbox'), 'zzz')
    // Cambiando sesso i risultati entrano di lato; chiudendo, il podio dal basso.
    await userEvent.click(screen.getByRole('radio', { name: 'Donne' }))
    expect(await screen.findByText('Nessuno con questo nome in questa classifica')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi la ricerca' }))
    // Il podio torna subito (ed entra dal basso); il campo si richiude e poi sparisce.
    expect(screen.getByRole('list', { name: 'Podio' }).closest('.classifica-cambia')).toHaveClass('classifica-da-basso')
    await waitFor(() => expect(document.querySelector('input[type="search"]')).toBeNull())
  })
})

describe('classifica a podio (15/12/2026)', () => {
  it('cambiando sesso la classifica nuova entra di lato, «Solo ospiti» dal basso; la prima volta no', async () => {
    monta()
    const c = await classifica()
    expect(c.closest('.classifica-cambia')).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'Donne' }))
    expect((await classifica()).closest('.classifica-cambia')).toHaveClass('classifica-da-destra')
    await userEvent.click(screen.getByRole('switch', { name: 'Solo ospiti' }))
    expect(screen.getByRole('switch', { name: 'Solo ospiti' })).toHaveAttribute('aria-checked', 'true')
  })

  it('i primi tre sul podio (1-2-3 nel DOM), dal quarto in giù nella lista', async () => {
    d.classifica.uomo = { disponibile: true, righe: [1, 2, 3, 4, 5].map(n => riga(n, `Atleta ${n}`)) }
    monta()
    const c = await classifica()
    const podio = within(c).getByRole('list', { name: 'Podio' })
    const sulPodio = within(podio).getAllByRole('listitem')
    expect(sulPodio.map(li => li.textContent.includes('Atleta ') && li.querySelector('.truncate').textContent)).toEqual(['Atleta 1', 'Atleta 2', 'Atleta 3'])
    expect(within(podio).queryByText('Atleta 4')).toBeNull()
    expect(within(c).getByText('Atleta 4').closest('li')).toHaveTextContent('4')
    // L'avatar è la sigla del nome.
    expect(within(sulPodio[0]).getByText('A1')).toBeInTheDocument()
  })

  it('con un tempo solo il primo sta nella colonna di mezzo', async () => {
    d.classifica.uomo = { disponibile: true, righe: [riga(1, 'Mario R.')] }
    monta()
    const c = await classifica()
    expect(within(c).getByText('Mario R.').closest('li')).toHaveClass('col-start-2')
  })

  it('con due soli tempi il podio ha due gradini e la lista non c\'è', async () => {
    d.classifica.uomo = { disponibile: true, righe: [riga(1, 'Mario R.'), riga(2, 'Luca B.')] }
    monta()
    const c = await classifica()
    expect(within(within(c).getByRole('list', { name: 'Podio' })).getAllByRole('listitem')).toHaveLength(2)
    expect(within(c).getAllByRole('list')).toHaveLength(1)
  })
})

describe('Fai partire per un ospite', () => {
  const VOCE = { name: 'Fai partire per un ospite' }
  // Dal 15/12/2026 il tasto non è più in classifica (il committente: «è
  // ridondante»): c'è solo dentro «Fai la challenge».
  const apriFoglioOspite = async () => {
    await userEvent.click(await bottoneFai())
    const fai = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    await userEvent.click(within(fai).getByRole('button', VOCE))
    return screen.findByRole('dialog', { name: 'Fai partire per un ospite' })
  }

  it('in classifica il tasto non c\'è più, neanche per un admin', async () => {
    monta('admin')
    await classifica()
    expect(screen.queryByRole('button', VOCE)).toBeNull()
  })

  // Le prove per un ospite le fa partire SOLO un admin (decisione del
  // committente, 15/12/2026): anche chi era stato abilitato con `conduce`
  // fa soltanto le prove per sé.
  it.each([['athlete'], ['coach']])('%s abilitato (conduce:true): niente tasto, solo «Fai la challenge»', async (ruolo) => {
    d.scelta = { disponibile: true, mostra: 'nome', fuori: false, ospite: false, conduce: true }
    monta(ruolo)
    await classifica()
    expect(screen.queryByRole('button', VOCE)).toBeNull()
  })

  it('un admin lo vede, con la lista degli atleti', async () => {
    monta('admin', APERTURA)
    const foglioAdmin = await apriFoglioOspite()
    expect(within(foglioAdmin).getByText('Oppure scegli un atleta')).toBeInTheDocument()
  })

  it('senza la migrazione (conduceDisponibile false) neanche un admin vede il tasto', async () => {
    d.scelta = { disponibile: true, mostra: 'nome', fuori: false, ospite: false, conduce: false, conduceDisponibile: false }
    monta('admin')
    await classifica()
    await waitFor(() => expect(screen.queryByRole('button', VOCE)).toBeNull())
  })

  it('nome nuovo: iniziaPer e si apre la scheda con ?challenge=1', async () => {
    monta('admin', APERTURA)
    const foglio = await apriFoglioOspite()
    await userEvent.type(within(foglio).getByRole('textbox', { name: 'Nome in classifica' }), 'Mario Rossi')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Fai partire' }))
    expect(iniziaPer).toHaveBeenCalledWith({ sesso: 'uomo', utenteId: null, nome: 'Mario Rossi', ospite: true })
    expect(await screen.findByText('Sei su /workout/w9?challenge=1')).toBeInTheDocument()
  })

  it('da admin con un atleta scelto: il nome si svuota e iniziaPer porta utenteId', async () => {
    monta('admin', APERTURA)
    const foglio = await apriFoglioOspite()
    await userEvent.type(within(foglio).getByRole('textbox', { name: 'Nome in classifica' }), 'Mario')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Atleta finto' }))
    expect(within(foglio).getByRole('textbox', { name: 'Nome in classifica' })).toHaveValue('')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Fai partire' }))
    expect(iniziaPer).toHaveBeenCalledWith({ sesso: 'uomo', utenteId: 'a1', nome: null, ospite: true })
  })

  it('«Fai la challenge» chiama ancora iniziaChallenge', async () => {
    monta('admin', APERTURA)
    await userEvent.click(await bottoneFai())
    const foglio = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    expect(iniziaChallenge).toHaveBeenCalled()
    expect(iniziaPer).not.toHaveBeenCalled()
  })

  // Da «Fai la challenge» un admin può farla partire per un ospite
  // (committente, 15/12/2026): un foglio lascia il posto all'altro.
  it('da admin, dentro «Fai la challenge» c’è «Fai partire per un ospite»', async () => {
    monta('admin', APERTURA)
    await userEvent.click(await bottoneFai())
    const foglio = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    await userEvent.click(within(foglio).getByRole('button', VOCE))
    expect(await screen.findByRole('dialog', { name: 'Fai partire per un ospite' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Fai la challenge' })).toBeNull()
  })

  it.each([['athlete'], ['coach']])('%s: dentro «Fai la challenge» il tasto per l’ospite non c’è', async (ruolo) => {
    monta(ruolo, APERTURA)
    await userEvent.click(await bottoneFai())
    const foglio = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    expect(within(foglio).queryByRole('button', VOCE)).toBeNull()
  })

  it('admin senza profilo atleta: all’apertura resta «Fai partire per un ospite»', async () => {
    d.inizia = () => Promise.resolve({ errore: 'senza_profilo_atleta' })
    monta('admin', APERTURA)
    await userEvent.click(await bottoneFai())
    const foglio = await screen.findByRole('dialog', { name: 'Fai la challenge' })
    await userEvent.click(within(foglio).getByRole('radio', { name: 'Uomo' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Accetto e inizia' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Fai la challenge' })).toBeNull())
    await userEvent.click(screen.getByRole('button', VOCE))
    expect(await screen.findByRole('dialog', { name: 'Fai partire per un ospite' })).toBeInTheDocument()
  })
})
