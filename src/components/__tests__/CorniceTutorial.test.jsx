import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import CorniceTutorial from '../tutorial/CorniceTutorial'
import { gestisciIndietro } from '../../lib/indietroAndroid'
import { Capacitor } from '@capacitor/core'

// Il rettangolo del tasto vero, come lo darebbe il browser.
const RETTANGOLO = { top: 300, left: 100, width: 120, height: 48, right: 220, bottom: 348, x: 100, y: 300 }

/** Un tasto dell'app con il suo `data-guida`, montato in #root come le pagine. */
function montaTasto(guida = 'nav-crea', onClick = vi.fn()) {
  const root = document.getElementById('root') || Object.assign(document.createElement('div'), { id: 'root' })
  document.body.appendChild(root)
  const b = document.createElement('button')
  b.textContent = 'Crea'
  b.setAttribute('data-guida', guida)
  b.addEventListener('click', onClick)
  b.getBoundingClientRect = () => RETTANGOLO
  root.appendChild(b)
  return { tasto: b, onClick }
}

/**
 * jsdom non sa cosa c'è sotto un dito: qui lo si ricostruisce dai pannelli
 * del velo (stile inline in px, con `right`/`bottom` contro la finestra).
 * Un pannello con `pointer-events-none` non prende il tocco.
 */
function sottoIlDito(x, y) {
  const W = window.innerWidth, H = window.innerHeight
  const pannelli = [...document.querySelectorAll('[data-velo]')]
  return pannelli.find((p) => {
    if (p.className.includes('pointer-events-none')) return false
    const s = p.style
    const px = (v) => (v === '' ? null : parseFloat(v))
    const sx = px(s.left) ?? 0, sy = px(s.top) ?? 0
    const ex = px(s.width) != null ? sx + px(s.width) : W - (px(s.right) ?? 0)
    const ey = px(s.height) != null ? sy + px(s.height) : H - (px(s.bottom) ?? 0)
    return x >= sx && x < ex && y >= sy && y < ey
  }) || null
}

/** Tocca il punto: arriva al velo se c'è, se no al tasto vero. */
function tocca(x, y, tasto) {
  const velo = sottoIlDito(x, y)
  fireEvent.click(velo || tasto)
}

const FAI = { id: 'crea', tipo: 'fai', guida: 'nav-crea', titolo: 'Crea il tuo primo workout.', testo: 'Tocca il più giallo.' }
const GUARDA = { id: 'barra', tipo: 'guarda', guida: 'nav-crea', titolo: 'La barra', testo: 'Da qui crei un allenamento.' }

function monta(passi, altro = {}) {
  const props = { passi, indice: 0, onAvanti: vi.fn(), onSalta: vi.fn(), onSaltaTappa: vi.fn(), contatore: { n: 2, di: 6 }, ...altro }
  const r = render(<CorniceTutorial {...props} />)
  return { ...r, props }
}

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>'
})
afterEach(() => {
  vi.useRealTimers()
})

describe('CorniceTutorial: passo «fai»', () => {
  it('il velo prende i tocchi fuori dal buco, dentro il buco il tocco arriva al tasto vero', () => {
    const { tasto, onClick } = montaTasto()
    monta([FAI])
    // Fuori dal buco: sopra, sotto, a sinistra e a destra del tasto.
    tocca(150, 50, tasto)
    tocca(150, 600, tasto)
    tocca(20, 320, tasto)
    tocca(500, 320, tasto)
    expect(onClick).not.toHaveBeenCalled()
    // Dentro il buco.
    tocca(160, 320, tasto)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('porta il tasto in vista alla prima apparizione', () => {
    const { tasto } = montaTasto()
    monta([FAI])
    expect(tasto.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }))
  })

  it('la guida non avanza da sola al tocco del buco: avanza quando la cosa è successa', () => {
    const { tasto } = montaTasto()
    const { props } = monta([FAI])
    tocca(160, 320, tasto)
    expect(props.onAvanti).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Avanti' })).not.toBeInTheDocument()
  })

  it('con il tasto assente per 4 secondi offre «Salta questa tappa»', () => {
    vi.useFakeTimers()
    const { props } = monta([FAI])
    expect(screen.queryByText('Non trovo il tasto: continua tu, ti aspetto qui')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(3900) })
    expect(screen.queryByRole('button', { name: 'Salta questa tappa' })).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.getByText('Non trovo il tasto: continua tu, ti aspetto qui')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salta questa tappa' }))
    expect(props.onSaltaTappa).toHaveBeenCalledTimes(1)
  })

  it('senza il tasto non c\'è un velo che blocca: il coach può continuare da solo', () => {
    vi.useFakeTimers()
    monta([FAI])
    act(() => { vi.advanceTimersByTime(5000) })
    expect(sottoIlDito(150, 50)).toBeNull()
    expect(sottoIlDito(160, 320)).toBeNull()
  })

  it('un tasto alto zero (una sezione vuota) conta come assente: niente velo, e dopo 4 s si può saltare', () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, height: 0, bottom: RETTANGOLO.top })
    monta([FAI])
    act(() => { vi.advanceTimersByTime(4100) })
    expect(sottoIlDito(150, 50)).toBeNull()
    expect(screen.getByRole('button', { name: 'Salta questa tappa' })).toBeInTheDocument()
  })

  it('un foglio che sale dal fondo: finita l\'animazione il buco si sposta sul tasto', () => {
    const { tasto, onClick } = montaTasto()
    // A metà corsa il foglio è ancora sotto lo schermo.
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, top: 900, bottom: 948, y: 900 })
    monta([FAI])
    // Arrivato: nessun attributo cambia, finisce solo l'animazione.
    tasto.getBoundingClientRect = () => RETTANGOLO
    act(() => { tasto.dispatchEvent(new Event('animationend', { bubbles: true })) })
    tocca(160, 320, tasto)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('un passo con `velo: false` non copre la pagina: si guarda e si tocca', () => {
    monta([{ ...GUARDA, guida: null, velo: false }])
    expect(document.querySelectorAll('[data-velo]')).toHaveLength(0)
    expect(screen.getByText('La barra')).toBeInTheDocument()
  })

  it('un tasto in alto a destra: «Salta» si sposta a sinistra per non coprirlo', () => {
    const { tasto } = montaTasto()
    const W = window.innerWidth
    tasto.getBoundingClientRect = () => ({ top: 24, bottom: 64, left: W - 120, right: W - 16, width: 104, height: 40, x: W - 120, y: 24 })
    monta([FAI])
    const salta = screen.getByRole('button', { name: 'Salta' })
    expect(salta.style.left).toBe('16px')
    expect(salta.style.right).toBe('')
  })

  it('con la guida aperta le fasce in alto si tolgono; chiusa, tornano', () => {
    const { unmount } = monta([GUARDA])
    expect(document.documentElement.classList.contains('tutorial-aperto')).toBe(true)
    unmount()
    expect(document.documentElement.classList.contains('tutorial-aperto')).toBe(false)
  })

  it('un tasto dentro una schermata fissa si porta in vista lo stesso, la prima volta', () => {
    const { tasto } = montaTasto()
    const schermata = document.createElement('div')
    schermata.style.position = 'fixed'
    tasto.parentElement.insertBefore(schermata, tasto)
    schermata.appendChild(tasto)
    const scorri = vi.fn()
    tasto.scrollIntoView = scorri
    monta([FAI])
    expect(scorri).toHaveBeenCalledTimes(1)
  })

  it('un tasto nuovo nello stesso passo, sotto il bordo dentro una schermata che scorre, si porta in vista', () => {
    const { tasto } = montaTasto('avanti')
    tasto.scrollIntoView = vi.fn()
    const ora = vi.spyOn(Date, 'now').mockReturnValue(1000)
    monta([{ ...FAI, guida: ['dopo', 'avanti'] }])
    // Il riepilogo: una schermata fixed che scorre dentro, il suo tasto in fondo.
    const schermata = document.createElement('div')
    schermata.style.position = 'fixed'
    schermata.style.overflowY = 'auto'
    Object.defineProperty(schermata, 'scrollHeight', { value: 2000 })
    Object.defineProperty(schermata, 'clientHeight', { value: 800 })
    const dopo = document.createElement('button')
    dopo.setAttribute('data-guida', 'dopo')
    dopo.getBoundingClientRect = () => ({ ...RETTANGOLO, top: 1100, bottom: 1148, y: 1100 })
    const scorri = vi.fn()
    dopo.scrollIntoView = scorri
    schermata.appendChild(dopo)
    document.getElementById('root').appendChild(schermata)
    tasto.remove()
    ora.mockReturnValue(1200)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(scorri).toHaveBeenCalledTimes(1)
    ora.mockRestore()
  })

  it('se la pagina sposta il tasto sotto il bordo, la guida lo riporta in vista', () => {
    const { tasto } = montaTasto()
    const scorri = vi.fn()
    tasto.scrollIntoView = scorri
    const ora = vi.spyOn(Date, 'now').mockReturnValue(1000)
    monta([FAI])
    expect(scorri).toHaveBeenCalledTimes(1)
    // Il builder scorre sul blocco nuovo: il tasto finisce sotto la testata.
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, top: 20, bottom: 68, y: 20 })
    ora.mockReturnValue(2000)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(scorri).toHaveBeenCalledTimes(2)
    // Di nuovo in vista: non si scorre più.
    tasto.getBoundingClientRect = () => RETTANGOLO
    ora.mockReturnValue(3000)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(scorri).toHaveBeenCalledTimes(2)
    ora.mockRestore()
  })

  it('con due elementi dello stesso nome vale il primo che si vede', () => {
    const vuoto = montaTasto().tasto
    vuoto.getBoundingClientRect = () => ({ ...RETTANGOLO, width: 0, right: RETTANGOLO.left })
    const { tasto, onClick } = montaTasto()
    monta([FAI])
    expect(sottoIlDito(150, 50)).not.toBeNull()
    tocca(160, 320, tasto)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('un foglio dell\'app sopra il tasto (si è aperto da solo): niente velo che blocca, dopo 4 s si può saltare; chiuso il foglio il buco torna', async () => {
    vi.useFakeTimers()
    const { tasto, onClick } = montaTasto()
    // Un foglio dell'app (z 150) sopra la barra: al centro del tasto c'è lui.
    const foglio = document.createElement('div')
    foglio.setAttribute('role', 'dialog')
    const chiudi = vi.fn()
    foglio.addEventListener('click', chiudi)
    document.body.appendChild(foglio)
    // Il browser dice cosa c'è sotto il centro del tasto; i nodi del tutorial (velo,
    // fumetto, «Salta») si saltano.
    const fumetto = () => document.querySelector('[data-tutorial]')
    document.elementsFromPoint = vi.fn(() => [fumetto(), foglio.isConnected ? foglio : tasto, document.body].filter(Boolean))
    try {
      monta([FAI])
      // Nessun pannello blocca: il coach può chiudere il foglio da sé.
      expect(sottoIlDito(150, 50)).toBeNull()
      expect(sottoIlDito(160, 320)).toBeNull()
      act(() => { vi.advanceTimersByTime(4100) })
      expect(screen.getByRole('button', { name: 'Salta questa tappa' })).toBeInTheDocument()
      // Chiude il foglio: la pagina cambia, si rimisura, e il tasto è raggiungibile.
      await act(async () => { foglio.remove() })
      expect(screen.queryByRole('button', { name: 'Salta questa tappa' })).not.toBeInTheDocument()
      expect(sottoIlDito(150, 50)).not.toBeNull()
      tocca(160, 320, tasto)
      expect(onClick).toHaveBeenCalledTimes(1)
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('un tasto coperto (per esempio dalla testata della pagina) si porta in vista lo stesso', () => {
    const { tasto } = montaTasto()
    const testata = document.createElement('header')
    document.body.appendChild(testata)
    document.elementsFromPoint = vi.fn(() => [testata, tasto])
    try {
      monta([FAI])
      expect(tasto.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }))
      expect(sottoIlDito(150, 50)).toBeNull()
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('il fumetto sopra il centro del tasto non conta come un foglio che lo copre', () => {
    const { tasto } = montaTasto()
    document.elementsFromPoint = vi.fn(() => [document.querySelector('[data-fumetto]'), tasto].filter(Boolean))
    try {
      monta([FAI])
      expect(sottoIlDito(150, 50)).not.toBeNull()
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('se il tasto compare dopo, il buco si accende sopra di lui', async () => {
    vi.useFakeTimers()
    monta([FAI])
    act(() => { vi.advanceTimersByTime(4100) })
    expect(screen.getByRole('button', { name: 'Salta questa tappa' })).toBeInTheDocument()
    await act(async () => { montaTasto() })
    expect(screen.queryByRole('button', { name: 'Salta questa tappa' })).not.toBeInTheDocument()
    expect(sottoIlDito(150, 50)).not.toBeNull()
    expect(sottoIlDito(160, 320)).toBeNull()
  })
})

describe('CorniceTutorial: passo «fai» libero', () => {
  // Il capitolo 2: nome e giorni della settimana, una seduta nel builder. Il coach
  // scrive da sé, e il velo scuro coprirebbe proprio quello.
  it('niente velo e niente blocco: si tocca tutto, il tasto ha solo l\'anello, e niente «Avanti»', () => {
    const { tasto, onClick } = montaTasto()
    monta([{ ...FAI, libero: true }])
    expect(document.querySelectorAll('[data-velo]')).toHaveLength(0)
    expect(sottoIlDito(150, 50)).toBeNull()
    tocca(160, 320, tasto)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.buco-pulsa')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Avanti' })).not.toBeInTheDocument()
  })
})

describe('CorniceTutorial: passo «guarda»', () => {
  it('il tasto sotto riceve il tocco, ma la guida aspetta «Avanti»', () => {
    const { tasto, onClick } = montaTasto()
    const { props } = monta([GUARDA])
    // Il velo si vede ma non prende tocchi, né sul tasto né altrove.
    expect(document.querySelectorAll('[data-velo]').length).toBeGreaterThan(0)
    expect(sottoIlDito(150, 50)).toBeNull()
    tocca(160, 320, tasto)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(props.onAvanti).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Avanti' }))
    expect(props.onAvanti).toHaveBeenCalledTimes(1)
  })
})

describe('CorniceTutorial: fumetto e «Salta»', () => {
  it('il fumetto è un dialogo con il titolo come nome, e il contatore «2 di 6»', () => {
    montaTasto()
    monta([GUARDA])
    const fumetto = screen.getByRole('dialog', { name: 'La barra' })
    const idTitolo = fumetto.getAttribute('aria-labelledby')
    expect(document.getElementById(idTitolo)).toHaveTextContent('La barra')
    expect(within(fumetto).getByText('2 di 6')).toBeInTheDocument()
    expect(within(fumetto).getByText('Da qui crei un allenamento.')).toBeInTheDocument()
  })

  it('«Salta» chiede conferma: «Continua» resta nella guida, «Salta» la chiude', () => {
    montaTasto()
    const { props } = monta([GUARDA])
    fireEvent.click(screen.getByRole('button', { name: 'Salta' }))
    const conferma = screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })
    expect(within(conferma).getByText('La ritrovi in Impostazioni.')).toBeInTheDocument()
    fireEvent.click(within(conferma).getByRole('button', { name: 'Continua' }))
    expect(screen.queryByRole('dialog', { name: 'Vuoi saltare la guida?' })).not.toBeInTheDocument()
    expect(props.onSalta).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Salta' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).getByRole('button', { name: 'Salta' }))
    expect(props.onSalta).toHaveBeenCalledTimes(1)
  })

  it('il tasto indietro di Android apre la conferma, e la seconda volta vale «Continua»', () => {
    const piattaforma = vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android')
    montaTasto()
    const { props } = monta([GUARDA])
    const torna = vi.fn(), esci = vi.fn()
    // In cima allo schermo, al centro: è il punto che guarda indietroAndroid.
    document.elementFromPoint = () => document.querySelector('[data-tutorial-alto]')
    act(() => { gestisciIndietro({ puoTornare: true, torna, esci }) })
    expect(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).toBeInTheDocument()
    act(() => { gestisciIndietro({ puoTornare: true, torna, esci }) })
    expect(screen.queryByRole('dialog', { name: 'Vuoi saltare la guida?' })).not.toBeInTheDocument()
    expect(torna).not.toHaveBeenCalled()
    expect(props.onSalta).not.toHaveBeenCalled()
    delete document.elementFromPoint
    piattaforma.mockRestore()
  })

  it('la striscia invisibile in cima c\'è solo su Android: sul web e su iPhone non ruba i clic', () => {
    montaTasto()
    const { unmount } = monta([GUARDA])
    expect(document.querySelector('[data-tutorial-alto]')).toBeNull()
    unmount()
    const piattaforma = vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android')
    monta([GUARDA])
    expect(document.querySelector('[data-tutorial-alto]')).not.toBeNull()
    piattaforma.mockRestore()
  })

  it('cambiando passo il fumetto mostra il nuovo', () => {
    montaTasto()
    const { rerender, props } = monta([GUARDA, FAI])
    rerender(<CorniceTutorial {...props} indice={1} contatore={{ n: 3, di: 6 }} />)
    expect(screen.getByRole('dialog', { name: 'Crea il tuo primo workout.' })).toBeInTheDocument()
    expect(screen.getByText('3 di 6')).toBeInTheDocument()
  })
})

describe('CorniceTutorial: bottoni del passo', () => {
  const INIZIO = {
    id: 'benvenuto', tipo: 'guarda', guida: null, titolo: 'Benvenuto', testo: 'Due minuti.',
    bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
  }

  it('al posto di «Avanti» ci sono i bottoni del passo: il primo giallo, il secondo quieto', () => {
    const onBottone = vi.fn()
    monta([INIZIO], { onBottone })
    const fumetto = screen.getByRole('dialog', { name: 'Benvenuto' })
    expect(within(fumetto).queryByRole('button', { name: 'Avanti' })).not.toBeInTheDocument()
    const primo = within(fumetto).getByRole('button', { name: 'Iniziamo' })
    const secondo = within(fumetto).getByRole('button', { name: 'Salta' })
    expect(primo.className).toContain('bg-brand')
    expect(secondo.className).not.toContain('bg-brand')
    fireEvent.click(primo)
    expect(onBottone).toHaveBeenLastCalledWith('avanti')
    fireEvent.click(secondo)
    expect(onBottone).toHaveBeenLastCalledWith('salta')
  })
})

describe('CorniceTutorial: il fumetto sopra il tasto', () => {
  const rettOriginale = window.HTMLElement.prototype.getBoundingClientRect
  afterEach(() => {
    window.HTMLElement.prototype.getBoundingClientRect = rettOriginale
    delete window.HTMLElement.prototype.offsetHeight
  })

  it('non finisce mai sotto la pillola «Salta», anche se è più alto dello spazio sopra il tasto', () => {
    // La pillola «Salta» in alto: 28–68 px. Il fumetto alto 700 px.
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.hasAttribute('data-tutorial-salta')) return { top: 28, bottom: 68, left: 300, right: 380, width: 80, height: 40, x: 300, y: 28 }
      return rettOriginale.call(this)
    }
    Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() { return this.hasAttribute('data-fumetto') ? 700 : 0 },
    })
    // Il tasto in basso: più spazio sopra che sotto, il fumetto va sopra.
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ top: 600, left: 100, width: 120, height: 48, right: 220, bottom: 648, x: 100, y: 600 })
    monta([GUARDA])
    const fumetto = screen.getByRole('dialog', { name: 'La barra' })
    expect(fumetto.style.top).toBe('80px')
  })
})
