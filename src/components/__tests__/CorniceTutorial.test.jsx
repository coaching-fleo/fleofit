import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, within, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import CorniceTutorial, { posizioneFumetto, eGrande, ATTESA_PERSO_MS, ATTESA_ALTROVE_MS, PAUSA_PAGINA_MS } from '../tutorial/CorniceTutorial'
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

// Il navigatore del MemoryRouter, per cambiare pagina dal test.
const vai = { a: null }
function Navigatore() {
  const navigate = useNavigate()
  useEffect(() => { vai.a = navigate }, [navigate])
  return null
}

/** La cornice dentro un router (legge la pagina); `rimonta` la ridisegna con altre props. */
function monta(passi, altro = {}, percorso = '/') {
  const props = {
    passi, indice: 0, onAvanti: vi.fn(), onSalta: vi.fn(), onRiporta: vi.fn(), onSaltaPasso: vi.fn(),
    onTasto: vi.fn(), contatore: { n: 2, di: 6 }, ...altro,
  }
  const albero = (p) => (
    <MemoryRouter initialEntries={[percorso]}>
      <CorniceTutorial {...p} />
      <Navigatore />
    </MemoryRouter>
  )
  const r = render(albero(props))
  return { ...r, props, rimonta: (p) => r.rerender(albero(p)) }
}

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>'
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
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

  it('con il tasto assente per 4 secondi offre «Riportami lì» e «Salta questo passo»', () => {
    vi.useFakeTimers()
    const { props } = monta([FAI])
    expect(screen.queryByText('Torniamo al passo.')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(3900) })
    expect(screen.queryByRole('button', { name: 'Salta questo passo' })).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.getByText('Torniamo al passo.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salta questo passo' }))
    expect(props.onSaltaPasso).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Riportami lì' }))
    expect(props.onRiporta).toHaveBeenCalledTimes(1)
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
    expect(screen.getByRole('button', { name: 'Salta questo passo' })).toBeInTheDocument()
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

  it('un passo con `velo: false` non scurisce la pagina, ma dietro non si tocca', () => {
    monta([{ ...GUARDA, guida: null, velo: false }])
    expect(document.querySelector('[data-faro]')).toBeNull()
    expect(sottoIlDito(150, 50)).not.toBeNull()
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

  it('la X «Chiudi» di un foglio laterale (PC) in alto a destra: «Salta» va a sinistra per non coprirla', () => {
    montaTasto()
    const W = window.innerWidth
    const x = Object.assign(document.createElement('button'), { type: 'button' })
    x.setAttribute('aria-label', 'Chiudi')
    x.getBoundingClientRect = () => ({ top: 24, bottom: 60, left: W - 56, right: W - 20, width: 36, height: 36, x: W - 56, y: 24 })
    document.body.appendChild(x)
    try {
      monta([FAI])
      const salta = screen.getByRole('button', { name: 'Salta' })
      expect(salta.style.left).toBe('16px')
      expect(salta.style.right).toBe('')
    } finally {
      x.remove()
    }
  })

  // Il committente, 21/12/2026: «sul telefono a volte i tasti finiscono sotto il Salta».
  // Non basta guardare il tasto illuminato: conta ogni tasto della pagina in quell'angolo.
  const tastoFinto = (rect) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Altro' })
    b.getBoundingClientRect = () => ({ ...rect, width: rect.right - rect.left, height: rect.bottom - rect.top, x: rect.left, y: rect.top })
    document.body.appendChild(b)
    return b
  }

  it('un altro tasto della pagina in alto a destra (non quello illuminato): «Salta» va a sinistra', () => {
    montaTasto()
    const W = window.innerWidth
    const altro = tastoFinto({ top: 24, bottom: 64, left: W - 70, right: W - 20 })
    try {
      monta([FAI])
      const salta = screen.getByRole('button', { name: 'Salta' })
      expect(salta.style.left).toBe('16px')
    } finally {
      altro.remove()
    }
  })

  it('tasti in tutti e due gli angoli in alto: «Salta» va dentro il fumetto, e la pillola non c\'è', () => {
    montaTasto()
    const W = window.innerWidth
    const a = tastoFinto({ top: 24, bottom: 64, left: W - 70, right: W - 20 })
    const b = tastoFinto({ top: 24, bottom: 64, left: 16, right: 60 })
    try {
      monta([FAI])
      expect(document.querySelectorAll('[data-tutorial-salta]')).toHaveLength(1)
      expect(screen.getByRole('dialog').querySelector('[data-tutorial-salta]')).not.toBeNull()
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salta' }))
      expect(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).toBeInTheDocument()
    } finally {
      a.remove(); b.remove()
    }
  })

  it('un foglio a tutto schermo: «Salta» sta dentro la striscia, e non copre nessun tasto', () => {
    // Il foglio «Scegli esercizio»: in alto la freccia per tornare alla lista e la X,
    // in mezzo i «+» dei movimenti. «Salta» a sinistra copriva la freccia, sopra la
    // striscia un «+» (21/12/2026): dentro la striscia non copre niente.
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: window.innerHeight, x: 0, y: 0 })
    const { props } = monta([FAI])
    const salte = screen.getAllByRole('button', { name: 'Salta' })
    expect(salte).toHaveLength(1)
    expect(salte[0].closest('[data-fumetto]')).not.toBeNull()
    expect(salte[0]).toHaveAttribute('data-indietro')
    // E il fumetto è compatto: una riga, il titolo solo per chi legge lo schermo.
    expect(document.querySelector('[data-fumetto]')).toHaveAttribute('data-compatto')
    fireEvent.click(salte[0])
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Vuoi saltare la guida?' })).getByRole('button', { name: 'Salta' }))
    expect(props.onSalta).toHaveBeenCalledTimes(1)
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

  it('un foglio dell\'app sopra il tasto (si è aperto da solo): niente velo che blocca, la guida aspetta senza «perso»; chiuso il foglio il buco torna', async () => {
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
      // Coperto non vuol dire sparito: niente «Torniamo al passo.»; il fumetto si toglie di
      // mezzo finché il foglio è aperto, e «Salta» in alto resta.
      act(() => { vi.advanceTimersByTime(5000) })
      expect(screen.queryByRole('button', { name: 'Salta questo passo' })).not.toBeInTheDocument()
      expect(document.querySelector('[data-fumetto]')).toBeNull()
      expect(document.querySelector('[data-tutorial-salta]')).not.toBeNull()
      // Chiude il foglio: la pagina cambia, si rimisura, e il tasto è raggiungibile.
      await act(async () => { foglio.remove() })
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
    expect(screen.getByRole('button', { name: 'Salta questo passo' })).toBeInTheDocument()
    await act(async () => { montaTasto() })
    expect(screen.queryByRole('button', { name: 'Salta questo passo' })).not.toBeInTheDocument()
    expect(sottoIlDito(150, 50)).not.toBeNull()
    expect(sottoIlDito(160, 320)).toBeNull()
  })
})

describe('CorniceTutorial: ti sei spostato', () => {
  const perso = () => screen.queryByText('Torniamo al passo.')

  it('un tasto che arriva tardi (pagina lenta, foglio che sale) non fa perdere il passo', async () => {
    vi.useFakeTimers()
    monta([FAI])
    act(() => { vi.advanceTimersByTime(3000) })
    await act(async () => { montaTasto() })
    act(() => { vi.advanceTimersByTime(5000) })
    expect(perso()).not.toBeInTheDocument()
  })

  it('tasto sparito sulla stessa pagina: perso dopo 1,5 s, e tornato il tasto si riprende', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto()
    monta([FAI])
    await act(async () => { tasto.remove() })
    act(() => { vi.advanceTimersByTime(ATTESA_PERSO_MS - 100) })
    expect(perso()).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(200) })
    expect(perso()).toBeInTheDocument()
    await act(async () => { document.getElementById('root').appendChild(tasto) })
    expect(perso()).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: FAI.titolo })).toBeInTheDocument()
  })

  it('tasto sparito su un\'altra pagina: perso dopo 300 ms, e la pagina passa al regista con la ricerca', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto()
    const { props } = monta([FAI], {}, '/modelli?tipo=settimana')
    expect(props.onTasto).toHaveBeenCalledWith('/modelli?tipo=settimana')
    await act(async () => { vai.a('/') })
    await act(async () => { tasto.remove() })
    act(() => { vi.advanceTimersByTime(200) })
    expect(perso()).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(ATTESA_ALTROVE_MS - 200 + 10) })
    expect(perso()).toBeInTheDocument()
  })

  it('su un\'altra pagina, un tasto che ricompare entro 300 ms (la guida stessa cambia pagina) non fa vedere niente', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto()
    monta([FAI], {}, '/scheletri/nuovo')
    await act(async () => { vai.a('/create') })
    await act(async () => { tasto.remove() })
    act(() => { vi.advanceTimersByTime(200) })
    expect(perso()).not.toBeInTheDocument()
    await act(async () => { document.getElementById('root').appendChild(tasto) })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(perso()).not.toBeInTheDocument()
  })

  it('un passo libero che passa al builder: il tasto coperto da un foglio del builder non è perso; scoperto, l\'anello torna', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto('salva-workout')
    // Il foglio a tutto schermo del builder («Nuova fase», il blocco Hyrox), z 60.
    const foglio = document.createElement('div')
    foglio.setAttribute('role', 'dialog')
    const fumetto = () => document.querySelector('[data-tutorial]')
    document.elementsFromPoint = vi.fn(() => [fumetto(), foglio.isConnected ? foglio : tasto, document.body].filter(Boolean))
    try {
      monta([{ ...FAI, guida: 'salva-workout', libero: true }], {}, '/scheletri/nuovo')
      expect(document.querySelector('[data-contorno]')).not.toBeNull()
      await act(async () => { vai.a('/create') })
      await act(async () => { document.body.appendChild(foglio) })
      // Coperto: niente anello, ma nemmeno «Ti sei spostato».
      expect(document.querySelector('[data-contorno]')).toBeNull()
      act(() => { vi.advanceTimersByTime(5000) })
      expect(perso()).not.toBeInTheDocument()
      // Il foglio si chiude: l'anello torna sul tasto, e il passo non si è perso.
      await act(async () => { foglio.remove() })
      expect(document.querySelector('[data-contorno]')).not.toBeNull()
      act(() => { vi.advanceTimersByTime(5000) })
      expect(perso()).not.toBeInTheDocument()
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('tasto coperto da un foglio: il fumetto sfuma e se ne va («Salta» resta); scoperto, torna', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto('salva-workout')
    const foglio = document.createElement('div')
    const fumetto = () => document.querySelector('[data-fumetto]')
    document.elementsFromPoint = vi.fn(() => [document.querySelector('[data-tutorial]'), foglio.isConnected ? foglio : tasto, document.body].filter(Boolean))
    try {
      for (const tipo of ['fai', 'guarda']) {
        const { unmount } = monta([{ ...FAI, tipo, guida: 'salva-workout', libero: tipo === 'fai' }])
        expect(fumetto()).not.toBeNull()
        // Il foglio del builder copre il tasto: il fumetto esce (non copre il bottone del foglio).
        await act(async () => { document.body.appendChild(foglio) })
        expect(fumetto().className).toContain('modal-esce')
        act(() => { vi.advanceTimersByTime(300) })
        expect(fumetto()).toBeNull()
        expect(document.querySelector('[data-tutorial-salta]')).not.toBeNull()
        // Il foglio si chiude: il fumetto torna, con il suo testo.
        await act(async () => { foglio.remove() })
        expect(fumetto()).not.toBeNull()
        expect(fumetto().className).toContain('modal-transition')
        expect(screen.getByText(FAI.testo)).toBeInTheDocument()
        unmount()
      }
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('un tasto tolto dal DOM resta perso anche dopo che era stato coperto', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto('salva-workout')
    const foglio = document.createElement('div')
    const fumetto = () => document.querySelector('[data-tutorial]')
    document.elementsFromPoint = vi.fn(() => [fumetto(), foglio.isConnected ? foglio : tasto, document.body].filter(Boolean))
    try {
      monta([{ ...FAI, guida: 'salva-workout', libero: true }], {}, '/scheletri/nuovo')
      await act(async () => { vai.a('/create') })
      await act(async () => { document.body.appendChild(foglio) })
      await act(async () => { tasto.remove() })
      act(() => { vi.advanceTimersByTime(ATTESA_ALTROVE_MS + 10) })
      expect(perso()).toBeInTheDocument()
    } finally {
      delete document.elementsFromPoint
    }
  })

  it('un «guarda» non si perde: senza il tasto resta il fumetto, con «Avanti»', async () => {
    vi.useFakeTimers()
    const { tasto } = montaTasto()
    monta([GUARDA], {}, '/modelli')
    await act(async () => { vai.a('/') })
    await act(async () => { tasto.remove() })
    act(() => { vi.advanceTimersByTime(5000) })
    expect(perso()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Avanti' })).toBeInTheDocument()
  })

  it('onTasto riceve la pagina la prima volta che il tasto si trova, una volta sola', () => {
    const { tasto } = montaTasto()
    const { props } = monta([FAI], {}, '/modelli')
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, top: 320, bottom: 368, y: 320 })
    act(() => { window.dispatchEvent(new Event('scroll')) })
    expect(props.onTasto).toHaveBeenCalledTimes(1)
    expect(props.onTasto).toHaveBeenCalledWith('/modelli')
  })

  it('un giro nuovo dello stesso passo riparte da capo: di nuovo 4 s se il tasto non c\'è', () => {
    vi.useFakeTimers()
    const { props, rimonta } = monta([FAI])
    act(() => { vi.advanceTimersByTime(4100) })
    expect(perso()).toBeInTheDocument()
    rimonta({ ...props, giro: 1 })
    expect(perso()).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(4100) })
    expect(perso()).toBeInTheDocument()
  })
})

describe('CorniceTutorial: una pagina nuova si vede prima del velo', () => {
  // Il committente (21/12/2026): toccando Atleti la pagina arrivava già scura, col
  // fumetto e l'anello sopra, e «non si capisce». Prima la pagina pulita, poi il velo.
  const MARCO = { id: 'marco', tipo: 'guarda', guida: 'nav-crea', titolo: 'Questo è Marco.', testo: '' }

  it('un passo che comincia su un\'altra pagina aspetta PAUSA_PAGINA_MS prima di velo e fumetto', async () => {
    vi.useFakeTimers()
    montaTasto()
    const { props, rimonta } = monta([FAI, MARCO])
    expect(document.querySelector('[data-faro]')).not.toBeNull()
    await act(async () => { vai.a('/athletes') })
    rimonta({ ...props, indice: 1 })
    expect(document.querySelector('[data-faro]')).toBeNull()
    expect(document.querySelector('[data-contorno]')).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Questo è Marco.' })).not.toBeInTheDocument()
    // «Salta» resta: la guida non sparisce.
    expect(screen.getByRole('button', { name: 'Salta' })).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(PAUSA_PAGINA_MS - 50) })
    expect(document.querySelector('[data-faro]')).toBeNull()
    act(() => { vi.advanceTimersByTime(100) })
    expect(document.querySelector('[data-faro]')).not.toBeNull()
    expect(screen.getByRole('dialog', { name: 'Questo è Marco.' })).toBeInTheDocument()
  })

  it('dopo un «guarda» (si è toccato «Avanti»), sulla stessa pagina il passo dopo non aspetta', () => {
    montaTasto()
    const { props, rimonta } = monta([GUARDA, MARCO])
    rimonta({ ...props, indice: 1 })
    expect(document.querySelector('[data-faro]')).not.toBeNull()
    expect(screen.getByRole('dialog', { name: 'Questo è Marco.' })).toBeInTheDocument()
  })

  it('dopo un «fai», anche sulla stessa pagina, prima lo schermo e poi il velo, piano', () => {
    // Il committente, 21/12/2026: «voglio sempre vedere un attimino un'anteprima e poi
    // diventa più scuro». Il tocco ha aperto un foglio o cambiato la pagina dentro.
    vi.useFakeTimers()
    montaTasto()
    const { props, rimonta } = monta([FAI, MARCO])
    rimonta({ ...props, indice: 1 })
    expect(document.querySelector('[data-faro]')).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Questo è Marco.' })).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(PAUSA_PAGINA_MS + 50) })
    expect(document.querySelector('[data-faro]').style.animationDuration).toBe('700ms')
    expect(screen.getByRole('dialog', { name: 'Questo è Marco.' })).toBeInTheDocument()
  })
})

describe('CorniceTutorial: dopo «Riportami lì»', () => {
  // Le catene di «Riportami lì» (esercizio → tipo → blocco) costavano 4 s per
  // anello: dopo un ritorno la pagina è già quella giusta, si aspetta 1,5 s.
  it('`dopoRitorno`: il tasto mai visto vuol dire «perso» dopo ATTESA_PERSO_MS, non 4 s', () => {
    vi.useFakeTimers()
    monta([FAI], { dopoRitorno: true })
    act(() => { vi.advanceTimersByTime(ATTESA_PERSO_MS - 100) })
    expect(screen.queryByText('Torniamo al passo.')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.getByText('Torniamo al passo.')).toBeInTheDocument()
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

describe('CorniceTutorial: un testo per tasto (`testoPer`)', () => {
  it('il fumetto dice il testo del tasto che la guida ha trovato, e cambia con lui', async () => {
    const passo = {
      ...FAI, libero: true, guida: ['salva-workout', 'aggiungi-seduta-lunedi'],
      testo: 'Il testo di ripiego.',
      testoPer: { 'salva-workout': 'Tocca Salva workout.', 'aggiungi-seduta-lunedi': 'Tocca Aggiungi seduta.' },
    }
    const { tasto } = montaTasto('aggiungi-seduta-lunedi')
    monta([passo])
    expect(screen.getByText('Tocca Aggiungi seduta.')).toBeInTheDocument()
    expect(screen.queryByText('Il testo di ripiego.')).not.toBeInTheDocument()
    // Il builder: vince il primo nome che si vede.
    await act(async () => { montaTasto('salva-workout') })
    expect(screen.getByText('Tocca Salva workout.')).toBeInTheDocument()
    expect(screen.queryByText('Tocca Aggiungi seduta.')).not.toBeInTheDocument()
    // Nessun tasto: il testo del passo.
    await act(async () => { document.querySelectorAll('[data-guida]').forEach((n) => n.remove()); tasto.remove() })
    expect(screen.getByText('Il testo di ripiego.')).toBeInTheDocument()
  })

  it('un tasto senza testo suo usa il testo del passo', () => {
    montaTasto('nav-crea')
    monta([{ ...FAI, testoPer: { altro: 'Altro.' } }])
    expect(screen.getByText(FAI.testo)).toBeInTheDocument()
  })
})

describe('CorniceTutorial: passo «guarda»', () => {
  it('la pagina dietro non si tocca, nemmeno il tasto in luce: si va avanti con «Avanti»', () => {
    const { tasto, onClick } = montaTasto()
    const { props } = monta([GUARDA])
    // Il committente, 21/12/2026: si tocca solo ciò che la guida indica.
    expect(document.querySelector('[data-faro]')).not.toBeNull()
    expect(sottoIlDito(150, 50)).not.toBeNull()
    tocca(160, 320, tasto)
    expect(onClick).not.toHaveBeenCalled()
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
    expect(within(fumetto).getByLabelText('Passo 2 di 6')).toBeInTheDocument()
    // Una barra di avanzamento vera, per chi usa il lettore di schermo.
    const barra = within(fumetto).getByRole('progressbar', { name: 'Passo 2 di 6' })
    expect(barra).toHaveAttribute('aria-valuenow', '2')
    expect(barra).toHaveAttribute('aria-valuemin', '1')
    expect(barra).toHaveAttribute('aria-valuemax', '6')
    expect(barra).toHaveAttribute('aria-valuetext', '2 di 6')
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
    const { rimonta, props } = monta([GUARDA, FAI])
    rimonta({ ...props, indice: 1, contatore: { n: 3, di: 6 } })
    expect(screen.getByRole('dialog', { name: 'Crea il tuo primo workout.' })).toBeInTheDocument()
    expect(screen.getByLabelText('Passo 3 di 6')).toBeInTheDocument()
  })
})

describe('CorniceTutorial: bottoni del passo', () => {
  const INIZIO = {
    id: 'benvenuto', tipo: 'guarda', guida: null, titolo: 'Benvenuto', testo: 'Due minuti.',
    bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
  }

  it('con un\'uscita nel fumetto («Salta», «Più tardi», o l\'ultimo passo) la pillola «Salta» in alto non c\'è', () => {
    const { unmount } = monta([INIZIO])
    expect(screen.getAllByRole('button', { name: 'Salta' })).toHaveLength(1)
    expect(document.querySelector('[data-tutorial-salta]')).toBeNull()
    unmount()
    const FINE = { ...GUARDA, id: 'fine', bottoni: [{ etichetta: 'Programma una settimana', azione: 'capitolo2' }, { etichetta: 'Più tardi', azione: 'piu_tardi' }] }
    const { unmount: smonta } = monta([GUARDA, FINE], { indice: 1 })
    expect(document.querySelector('[data-tutorial-salta]')).toBeNull()
    smonta()
    // Un passo con un bottone solo che va avanti, non l'ultimo: la pillola resta.
    const APRI = { ...GUARDA, id: 'apri', bottoni: [{ etichetta: 'Apri il workout', azione: 'avanti' }] }
    monta([APRI, GUARDA])
    expect(document.querySelector('[data-tutorial-salta]')).not.toBeNull()
  })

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

describe('CorniceTutorial: velo, foro e contorno', () => {
  const altezzaOriginale = window.innerHeight
  afterEach(() => { window.innerHeight = altezzaOriginale })

  it('il foro è arrotondato: 18 px, ma mai più di metà del lato corto', () => {
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, width: 120, height: 40 })
    const { unmount } = monta([FAI])
    expect(document.querySelector('[data-faro]').style.borderRadius).toBe('18px')
    unmount()
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, width: 30, height: 20 })
    monta([FAI])
    // Il foro è il tasto più 6 px per lato: 42 x 32, metà del lato corto 16.
    expect(document.querySelector('[data-faro]').style.borderRadius).toBe('16px')
  })

  it('i pannelli bloccano ma non colorano, e il contorno ha la sua pulsazione', () => {
    montaTasto()
    monta([FAI])
    const pannelli = document.querySelectorAll('[data-velo]')
    expect(pannelli).toHaveLength(4)
    pannelli.forEach((p) => expect(p.className).not.toContain('bg-black'))
    expect(document.querySelector('[data-faro]').style.boxShadow).toBe('0 0 0 200vmax rgba(0,0,0,.78)')
    expect(document.querySelector('[data-contorno] .buco-pulsa')).not.toBeNull()
  })

  it('un foglio intero non scurisce: solo contorno, e il fumetto è in striscia senza punta', () => {
    window.innerHeight = 844
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ ...RETTANGOLO, top: 300, height: 400, bottom: 700 })
    monta([FAI])
    expect(document.querySelector('[data-faro]').style.boxShadow).toBe('0 0 0 200vmax rgba(0,0,0,0)')
    expect(document.querySelector('[data-contorno]')).not.toBeNull()
    expect(document.querySelector('[data-punta]')).toBeNull()
  })

  it('foro e contorno si spostano con transform, non con top e left (telefoni economici)', () => {
    montaTasto()
    monta([FAI])
    for (const sel of ['[data-faro]', '[data-contorno]']) {
      const el = document.querySelector(sel)
      expect(el.style.top).toBe('0px')
      expect(el.style.left).toBe('0px')
      expect(el.style.transform).toMatch(/^translate3d\(/)
      expect(el.style.transition).not.toMatch(/\b(top|left)\b/)
    }
  })

  it('cambiando passo il foro è lo stesso, e scorre fino al tasto nuovo (non si rifà)', () => {
    montaTasto('nav-crea')
    const { tasto: altro } = montaTasto('nav-atleti')
    altro.getBoundingClientRect = () => ({ ...RETTANGOLO, left: 250, right: 370, x: 250 })
    const passi = [GUARDA, { ...FAI, id: 'atleti', guida: 'nav-atleti' }]
    const { props, rimonta } = monta(passi)
    const foro = document.querySelector('[data-faro]')
    const contorno = document.querySelector('[data-contorno]')
    rimonta({ ...props, indice: 1 })
    expect(document.querySelector('[data-faro]')).toBe(foro)
    expect(document.querySelector('[data-contorno]')).toBe(contorno)
    expect(foro.style.transform).toBe('translate3d(244px, 294px, 0)')
  })

  it('`data-guida-stretto`: il foro abbraccia il contenuto del tasto, non tutta la casella', () => {
    // Una voce della barra in basso: casella larga 150, icona e scritta larghe 50 al centro.
    const { tasto } = montaTasto()
    tasto.setAttribute('data-guida-stretto', '')
    tasto.getBoundingClientRect = () => ({ top: 700, left: 200, width: 150, height: 70, right: 350, bottom: 770 })
    const icona = document.createElement('span')
    icona.getBoundingClientRect = () => ({ top: 706, left: 255, width: 40, height: 36, right: 295, bottom: 742 })
    const scritta = document.createElement('span')
    scritta.getBoundingClientRect = () => ({ top: 744, left: 250, width: 50, height: 16, right: 300, bottom: 760 })
    tasto.append(icona, scritta)
    monta([FAI])
    const foro = document.querySelector('[data-faro]')
    // L'unione (250..300 x 706..760), 8 px d'aria ai lati, più i 6 px del foro per lato.
    expect(foro.style.width).toBe('78px')
    expect(foro.style.height).toBe('66px')
    expect(foro.style.transform).toBe('translate3d(236px, 700px, 0)')
    // L'aria ai lati non esce mai dalla casella.
    icona.getBoundingClientRect = () => ({ top: 706, left: 202, width: 146, height: 36, right: 348, bottom: 742 })
    fireEvent.scroll(window)
    expect(foro.style.width).toBe('162px')
  })

  it('eGrande: più alto del 42% dello schermo', () => {
    expect(eGrande({ height: 400 }, 844)).toBe(true)
    expect(eGrande({ height: 300 }, 844)).toBe(false)
    expect(eGrande(null, 844)).toBe(false)
  })

  it('`sotto`: con poco più spazio sopra il fumetto va sotto il tasto, se ci sta', () => {
    window.innerHeight = 800
    // «Prepara il mese»: 374 px sopra, 364 sotto. Di regola sopra; col passo `fumetto: 'sotto'` sotto.
    const tasto = { top: 374, left: 300, width: 680, height: 62 }
    expect(posizioneFumetto(tasto, false, { fumetto: 110, salta: 52 }).stile.top).toBeLessThan(374)
    const giu = posizioneFumetto(tasto, false, { fumetto: 110, salta: 52 }, false, true)
    expect(giu.stile.top).toBeGreaterThan(436)
    expect(giu.freccia.lato).toBe('su')
    // Se sotto non ci sta, resta sopra.
    expect(posizioneFumetto(tasto, false, { fumetto: 400, salta: 52 }, false, true).stile.top).toBeLessThan(374)
  })

  it('la striscia va dal lato opposto al foglio', () => {
    const sotto = posizioneFumetto({ top: 420, left: 0, width: 390, height: 400 }, false, { fumetto: 0, salta: 52 }, true).stile
    expect(sotto.top).toBeDefined()
    expect(sotto.top).toBeLessThan(420)
    const sopra = posizioneFumetto({ top: 60, left: 0, width: 390, height: 400 }, false, { fumetto: 0, salta: 52 }, true).stile
    expect(sopra.bottom).toBeDefined()
  })

  it('la striscia non copre un foglio che arriva in alto: se sopra non ci sta, va sotto', () => {
    window.innerHeight = 844
    // Foglio da 150 a 710: il centro è in basso, ma sopra (sotto «Salta») restano 90 px
    // e il fumetto ne vuole 110.
    const foglio = { top: 150, left: 0, width: 390, height: 560 }
    // Sotto, senza barra: 134 − 12 = 122 px, ci sta.
    const st = posizioneFumetto(foglio, false, { fumetto: 110, salta: 52 }, true).stile
    expect(st.top).toBeUndefined()
    expect(st.bottom).toBeDefined()
    // Con la barra di 40 px sotto restano 82: non ci sta da nessuna parte, e va in BASSO
    // anche se sopra c'è più posto: in alto un foglio ha titolo e ricerca, che stanno
    // fermi; in basso la lista, che scorre (il foglio «Scegli esercizio», 21/12/2026).
    const conBarra = posizioneFumetto(foglio, false, { fumetto: 110, salta: 52, navbar: 40 }, true).stile
    expect(conBarra.top).toBeUndefined()
    expect(conBarra.bottom).toBeDefined()
    // Un foglio a tutto schermo: in basso.
    const intero = posizioneFumetto({ top: -6, left: -6, width: 387, height: 824 }, false, { fumetto: 90, salta: 52, navbar: 99 }, true).stile
    expect(intero.bottom).toBeDefined()
    // Senza la misura del fumetto resta la regola di prima: lato opposto al centro.
    expect(posizioneFumetto(foglio, false, { fumetto: 0, salta: 52 }, true).stile.top).toBe(60)
  })

  it('la punta guarda il tasto', () => {
    window.innerHeight = 844
    const alto = posizioneFumetto({ top: 100, left: 40, width: 100, height: 40 }, false, { fumetto: 0, salta: 52 }, false)
    expect(alto.freccia.lato).toBe('su')
    const basso = posizioneFumetto({ top: 700, left: 40, width: 100, height: 40 }, false, { fumetto: 150, salta: 52 }, false)
    expect(basso.freccia.lato).toBe('giu')
    const larghezza = Math.min(300, window.innerWidth - 24)
    for (const f of [alto.freccia, basso.freccia]) {
      expect(f.x).toBeGreaterThanOrEqual(22)
      expect(f.x).toBeLessThanOrEqual(larghezza - 22)
    }
  })
})

describe('CorniceTutorial: con il tasto illuminato la pagina non scorre', () => {
  // Il committente, 21/12/2026: scorrendo un poco il riquadro «balla», scorrendo tanto
  // la guida si perde. Con un tasto in luce la pagina sta ferma.
  const ruota = (bersaglio, x = 10, y = 10) => {
    const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120, clientX: x, clientY: y })
    bersaglio.dispatchEvent(e)
    return e.defaultPrevented
  }
  const trascina = (bersaglio, x = 10, y = 10) => {
    const e = new Event('touchmove', { bubbles: true, cancelable: true })
    e.touches = [{ clientX: x, clientY: y }]
    bersaglio.dispatchEvent(e)
    return e.defaultPrevented
  }

  it('in un «guarda» e in un «fai» la rotella e il dito non fanno scorrere la pagina', () => {
    montaTasto()
    const { unmount } = monta([GUARDA])
    expect(ruota(document.getElementById('root'))).toBe(true)
    expect(trascina(document.getElementById('root'))).toBe(true)
    unmount()
    montaTasto()
    monta([FAI])
    expect(ruota(document.body)).toBe(true)
    expect(trascina(document.body)).toBe(true)
  })

  it('i tasti che fanno scorrere (frecce, spazio) sono fermi, ma non dentro un campo', () => {
    montaTasto()
    monta([GUARDA])
    const giu = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    document.body.dispatchEvent(giu)
    expect(giu.defaultPrevented).toBe(true)
    const campo = document.createElement('input')
    document.getElementById('root').appendChild(campo)
    const spazio = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    campo.dispatchEvent(spazio)
    expect(spazio.defaultPrevented).toBe(false)
  })

  it('un passo «libero» lascia scorrere: lì il coach scrive e si muove da sé', () => {
    montaTasto()
    monta([{ ...FAI, libero: true }])
    expect(ruota(document.body)).toBe(false)
    expect(trascina(document.body)).toBe(false)
  })

  it('un foglio intero illuminato scorre dentro: è la lista dei movimenti', () => {
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: window.innerHeight, x: 0, y: 0 })
    monta([FAI])
    expect(ruota(tasto, 100, 300)).toBe(false)
    expect(trascina(tasto, 100, 300)).toBe(false)
  })

  it('dentro il riquadro scorre una lista che ha uno scorrimento suo (un foglio su un telefono basso)', () => {
    const { tasto } = montaTasto()
    const lista = document.createElement('div')
    lista.style.overflowY = 'auto'
    Object.defineProperty(lista, 'scrollHeight', { value: 600 })
    Object.defineProperty(lista, 'clientHeight', { value: 40 })
    const riga = document.createElement('span')
    lista.appendChild(riga)
    tasto.appendChild(lista)
    monta([FAI])
    // Dentro il riquadro (100–220, 300–348), sulla lista: scorre.
    expect(ruota(riga, 150, 320)).toBe(false)
    // Fuori dal riquadro no, anche se il dito parte dalla lista.
    expect(ruota(riga, 150, 600)).toBe(true)
    // Dentro il riquadro ma su qualcosa che non scorre: si muoverebbe la pagina, fermo.
    expect(ruota(tasto, 150, 320)).toBe(true)
  })

  it('senza il tasto (perso) si scorre per cercarlo', () => {
    vi.useFakeTimers()
    monta([FAI])
    act(() => { vi.advanceTimersByTime(5000) })
    expect(ruota(document.body)).toBe(false)
  })

  it('chiusa la guida la pagina scorre di nuovo', () => {
    montaTasto()
    const { unmount } = monta([GUARDA])
    unmount()
    expect(ruota(document.body)).toBe(false)
  })

  it('mentre la pagina scorre (la guida porta in vista il tasto) il riquadro non vola: sta attaccato', () => {
    // Il committente, 21/12/2026: «il rettangolo giallo arriva sempre in ritardo».
    vi.useFakeTimers()
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: false, media: query,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }))
    montaTasto()
    monta([GUARDA])
    const contorno = () => document.querySelector('[data-contorno]')
    expect(contorno().style.transition).toMatch(/transform/)
    act(() => { document.dispatchEvent(new Event('scroll')) })
    expect(contorno().style.transition).toBe('none')
    expect(document.querySelector('[data-faro]').style.transition).toBe('none')
  })

  it('il riquadro scorre animato solo al cambio di passo: dopo, sta attaccato al tasto', () => {
    vi.useFakeTimers()
    // Nei test il movimento ridotto è acceso (src/test/setup.js): qui serve il movimento.
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: false, media: query,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }))
    montaTasto()
    monta([GUARDA])
    expect(document.querySelector('[data-contorno]').style.transition).toMatch(/transform/)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(document.querySelector('[data-contorno]').style.transition).toBe('none')
    expect(document.querySelector('[data-faro]').style.transition).toBe('none')
  })
})

describe('CorniceTutorial: la riga compatta si toglie di mezzo mentre si scorre', () => {
  // Il committente, 21/12/2026: «si noti quello che c'è sotto». Non trasparente (non si
  // leggerebbe): sfuma mentre il coach scorre il foglio, torna piena quando si ferma.
  function montaFoglio() {
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: window.innerHeight, x: 0, y: 0 })
    const lista = document.createElement('div')
    tasto.appendChild(lista)
    return { ...monta([FAI]), lista }
  }

  it('scorrendo sfuma e non prende i tocchi; fermo, dopo un attimo torna', () => {
    vi.useFakeTimers()
    const { lista } = montaFoglio()
    const fumetto = () => document.querySelector('[data-fumetto]')
    expect(fumetto()).not.toHaveAttribute('data-via')
    act(() => { lista.dispatchEvent(new Event('scroll')) })
    expect(fumetto()).toHaveAttribute('data-via')
    expect(fumetto().style.pointerEvents).toBe('none')
    // Si continua a scorrere: resta via.
    act(() => { vi.advanceTimersByTime(600) })
    act(() => { lista.dispatchEvent(new Event('scroll')) })
    act(() => { vi.advanceTimersByTime(600) })
    expect(fumetto()).toHaveAttribute('data-via')
    act(() => { vi.advanceTimersByTime(400) })
    expect(fumetto()).not.toHaveAttribute('data-via')
    expect(fumetto().style.pointerEvents).toBe('')
  })

  it('il fumetto pieno (non compatto) non sfuma: lì la pagina è ferma', () => {
    vi.useFakeTimers()
    montaTasto()
    monta([GUARDA])
    act(() => { document.dispatchEvent(new Event('scroll')) })
    expect(document.querySelector('[data-fumetto]')).not.toHaveAttribute('data-via')
  })

  it('in fondo al foglio c\'è posto per la riga (--spazio-tutorial); chiusa la guida, va via', () => {
    const { unmount } = montaFoglio()
    expect(document.documentElement.style.getPropertyValue('--spazio-tutorial')).toMatch(/px/)
    unmount()
    expect(document.documentElement.style.getPropertyValue('--spazio-tutorial')).toBe('')
  })
})

describe('CorniceTutorial: la riga compatta sta agganciata in basso al foglio', () => {
  // Il committente, 21/12/2026: la riga galleggiava a metà lista (si alzava per la barra
  // in basso, che il foglio copre), con una carta che spuntava sopra e sotto.
  function montaFoglio() {
    const { tasto } = montaTasto()
    tasto.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: window.innerHeight, x: 0, y: 0 })
    return tasto
  }

  it('senza piede: sul fondo, sopra l\'area sicura, non all\'altezza della barra', () => {
    montaFoglio()
    monta([FAI])
    const b = document.querySelector('[data-fumetto]').style.bottom
    expect(b).not.toMatch(/altezza-navbar/)
    expect(b).toMatch(/safe-area-inset-bottom/)
  })

  it('con il piede del foglio (il tasto «Aggiungi esercizio»): subito sopra', () => {
    const tasto = montaFoglio()
    const piede = document.createElement('div')
    piede.setAttribute('data-piede-foglio', '')
    piede.getBoundingClientRect = () => ({ top: window.innerHeight - 90, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: 90, x: 0, y: window.innerHeight - 90 })
    tasto.appendChild(piede)
    monta([FAI])
    expect(document.querySelector('[data-fumetto]').style.bottom).toBe('98px')
  })

  it('il piede che compare DOPO (scelto il movimento): la riga sale sopra, non lo copre', async () => {
    montaFoglio()
    monta([FAI])
    // Prima la guida si ferma (finisce il volo del riquadro, che la ridisegna): il piede
    // arriva dopo, quando il coach sceglie il movimento, e niente altro la ridisegna.
    await act(() => new Promise((r) => setTimeout(r, 800)))
    expect(document.querySelector('[data-fumetto]').style.bottom).toMatch(/safe-area-inset-bottom/)
    const piede = document.createElement('div')
    piede.setAttribute('data-piede-foglio', '')
    piede.getBoundingClientRect = () => ({ top: window.innerHeight - 78, bottom: window.innerHeight, left: 0, right: window.innerWidth,
      width: window.innerWidth, height: 78, x: 0, y: window.innerHeight - 78 })
    // Fuori dal tasto, come nel foglio vero: il tasto non cambia, e nient'altro ridisegna la guida.
    act(() => { document.body.appendChild(piede) })
    await waitFor(() => expect(document.querySelector('[data-fumetto]').style.bottom).toBe('86px'), { timeout: 400 })
  })

  it('il foglio laterale del PC: la riga sta dentro il foglio, non larga quanto la finestra', () => {
    const { tasto } = montaTasto()
    const sinistra = window.innerWidth - 440
    tasto.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: sinistra, right: window.innerWidth,
      width: 440, height: window.innerHeight, x: sinistra, y: 0 })
    monta([FAI])
    const stile = document.querySelector('[data-fumetto]').style
    expect(stile.left).toBe(`${sinistra + 12}px`)
    expect(stile.right).toBe('12px')
  })
})

describe('CorniceTutorial: un passo con `pausa` lascia guardare, poi il velo sfuma', () => {
  // Il committente, 21/12/2026: salvato il workout, «voglio vederlo un attimo e poi
  // c'è il fade to black» con «Assegnalo a Marco».
  const ASSEGNA = { ...FAI, id: 'assegna', titolo: 'Assegnalo a Marco.', pausa: 1500 }

  it('per `pausa` ms niente velo né fumetto, anche sulla stessa pagina; poi arrivano, il velo piano', () => {
    vi.useFakeTimers()
    montaTasto()
    monta([ASSEGNA])
    expect(document.querySelector('[data-faro]')).toBeNull()
    expect(document.querySelector('[data-fumetto]')).toBeNull()
    act(() => { vi.advanceTimersByTime(1400) })
    expect(document.querySelector('[data-fumetto]')).toBeNull()
    act(() => { vi.advanceTimersByTime(100) })
    expect(screen.getByText('Assegnalo a Marco.')).toBeInTheDocument()
    expect(document.querySelector('[data-faro]').style.animationDuration).toBe('700ms')
  })

  it('se intanto la pagina cambia (il salvataggio apre la scheda), la pausa riparte da lì', () => {
    vi.useFakeTimers()
    montaTasto()
    monta([ASSEGNA], {}, '/create')
    act(() => { vi.advanceTimersByTime(400) })
    act(() => { vai.a('/workout/1') })
    act(() => { vi.advanceTimersByTime(1400) })
    expect(document.querySelector('[data-fumetto]')).toBeNull()
    act(() => { vi.advanceTimersByTime(100) })
    expect(document.querySelector('[data-fumetto]')).not.toBeNull()
  })

  it('un passo senza `pausa` sulla stessa pagina arriva subito, con il velo di sempre', () => {
    montaTasto()
    monta([FAI])
    expect(document.querySelector('[data-fumetto]')).not.toBeNull()
    expect(document.querySelector('[data-faro]').style.animationDuration).toBe('')
  })
})
