import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Perché questo test esiste
// ─────────────────────────
// Fino all'11/11/2026 il PDF scriveva «Coach Federico Leo» in testa per
// chiunque. Ora porta il nome del coach che ha CREATO il workout e le sue
// «note aggiuntive» (tabella pdf_coach, src/lib/templatePdf.js). Qui si
// controlla il PDF vero, quello che `buildPDFDoc` disegna, con un jsPDF finto
// che si segna ogni testo.

const ctrl = await vi.hoisted(async () => ({ stato: {}, testi: [], salvato: null, pagine: [], immagini: 0 }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Hyrox Strength #1', date: '2026-08-28', coach_notes: '', creato_da: 'c-mario',
      sections: ctrl.stato.sections || { category: 'Hyrox', intensity: ctrl.stato.intensita, pdf: ctrl.stato.pdf, blocks: [
        { id: 'b2', type: 'EMOM', params: { interval: '1:00', rounds: '10' }, exercises: [
          { id: 'e3', name: 'Wall Balls', reps: '20', kg: '9' },
        ] },
        ...(ctrl.stato.altri || []),
      ] } }],
    athlete_workouts: [{
      id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-08-28',
      status: 'pending', notes: null, voice_note_url: null,
      athletes: { id: 'u1', name: 'Marco', surname: 'Rinaldi', photo_url: null },
    }],
    athletes: [{ id: 'u1', name: 'Marco', surname: 'Rinaldi' }],
    pdf_coach: ctrl.stato.pdf_coach,
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('jspdf', () => {
  class Finto {
    constructor() {
      const vuota = () => {}
      ctrl.pagine = [{ scura: false, testi: [] }]
      for (const m of ['setFillColor', 'setFontSize', 'setFont', 'setTextColor', 'setDrawColor',
        'line']) this[m] = vuota
    }
    addImage() { ctrl.immagini++ }
    addPage() { ctrl.pagine.push({ scura: false, testi: [] }) }
    rect(x, y, l, a) { if (l === 210 && a === 297) ctrl.pagine.at(-1).scura = true }
    text(t, x, y) {
      const testo = Array.isArray(t) ? t.join('\n') : String(t)
      ctrl.testi.push(testo)
      ctrl.pagine.at(-1).testi.push({ testo, y })
    }
    getTextWidth(t) { return String(t).length }
    splitTextToSize(t) { return String(t).split('\n') }
    output() { return 'data:application/pdf;base64,AA' }
    save(nome) { ctrl.salvato = nome }
  }
  return { default: Finto, jsPDF: Finto }
})
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { AuthContext } = await import('../../App')
const { segnaPropostaPdf } = await import('../../lib/propostaPdf')
const WorkoutDetail = (await import('../WorkoutDetail')).default

function apri(chi = { user: { id: 'u1', email: 'a@b.it', user_metadata: {} }, role: 'athlete' }) {
  return render(
    <MemoryRouter initialEntries={['/workout/w1?athlete_id=u1']}>
      <AuthContext.Provider value={chi}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

async function esporta() {
  const utente = userEvent.setup()
  apri()
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Hyrox Strength #1' })).toBeInTheDocument())
  await utente.click(screen.getByRole('button', { name: /Altre azioni/i }))
  await utente.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Esporta PDF/ }))
  await waitFor(() => expect(ctrl.salvato).toBe('Hyrox_Strength_#1.pdf'))
  return ctrl.testi
}

beforeEach(() => {
  ctrl.testi = []
  ctrl.salvato = null
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('il PDF della scheda', () => {
  it('porta in testa il nome del coach che ha creato il workout', async () => {
    ctrl.stato = { pdf_coach: [{ coach_id: 'c-mario', nome_firma: 'Mario Rossi', note_finali: 'Scrivimi su WhatsApp' }] }
    const testi = await esporta()
    expect(testi).toContain(' - Coach Mario Rossi')
    expect(testi.some(t => t.includes('Federico Leo'))).toBe(false)
  })

  it('aggiunge le note aggiuntive del coach', async () => {
    ctrl.stato = { pdf_coach: [{ coach_id: 'c-mario', nome_firma: 'Mario Rossi', note_finali: 'Scrivimi su WhatsApp' }] }
    const testi = await esporta()
    expect(testi).toContain('NOTE AGGIUNTIVE')
    expect(testi).toContain('Scrivimi su WhatsApp')
  })

  // In jsdom il PNG del logo non si scarica: il PDF ripiega sul nome in testo.
  it('senza template: solo il marchio, nessuna firma e nessuna nota', async () => {
    ctrl.stato = { pdf_coach: [] }
    const testi = await esporta()
    expect(testi).toContain('PUSH')
    expect(testi.some(t => t.includes('Coach'))).toBe(false)
    expect(testi).not.toContain('NOTE AGGIUNTIVE')
  })

  it('mette i contatti e toglie il glossario, se il coach vuole così', async () => {
    ctrl.stato = { pdf_coach: [{ coach_id: 'c-mario', nome_firma: 'Mario Rossi', note_finali: null, contatti: '333 123 · @mario', glossario: false }] }
    const testi = await esporta()
    expect(testi).toContain('333 123 · @mario')
    expect(testi).not.toContain('GLOSSARIO')
  })

  it('nessun testo ha caratteri che il font non sa scrivere', async () => {
    ctrl.stato = { pdf_coach: [{ coach_id: 'c-mario', nome_firma: 'Mario', note_finali: 'Forza \u{1F4AA} 40′', contatti: null }] }
    expect(await esporta()).toContain("Forza  40'")
  })

  // Tolte su richiesta del committente (22/12/2026). In jsdom il logo non si
  // carica, quindi ogni immagine sarebbe un'emoji.
  it('l’intensità è solo testo: nessuna emoji', async () => {
    ctrl.immagini = 0
    ctrl.stato = { pdf_coach: [], intensita: '7', altri: [{ id: 'b9', type: 'AMRAP', params: { duration: '20:00' },
      exercises: [{ id: 'x1', name: 'Burpees', reps: '10', intensity: '8' }] }] }
    const testi = await esporta()
    expect(testi).toContain('7 / 10')
    expect(testi).toContain('   [Int: 8/10]')
    expect(ctrl.immagini).toBe(0)
  })

  it('anche nella corsa, ripetute comprese', async () => {
    ctrl.immagini = 0
    ctrl.stato = { pdf_coach: [], sections: { category: 'Running', steps: [
      { id: 1, type: 'warmup', duration: '10 min', pace: 'Z2', intensity: '4' },
      { id: 2, type: 'repeat', rounds: '6', runDuration: '400m', runPace: 'Z4', runIntensity: '8', recDuration: '1 min', recPace: 'Libero', recIntensity: '3' },
    ] } }
    const testi = await esporta()
    for (const n of [4, 8, 3]) expect(testi).toContain(`   [Int: ${n}/10]`)
    expect(ctrl.immagini).toBe(0)
  })

  it('le note e il glossario scritti per questo workout vincono sulla base', async () => {
    ctrl.stato = {
      pdf_coach: [{ coach_id: 'c-mario', nome_firma: 'Mario', note_finali: 'La base', glossario_testo: 'Glossario base' }],
      pdf: { note: 'Solo per oggi', glossarioTesto: 'RIR: ripetizioni di margine' },
    }
    const testi = await esporta()
    expect(testi).toContain('Solo per oggi')
    expect(testi).toContain('RIR: ripetizioni di margine')
    expect(testi).not.toContain('La base')
    expect(testi).not.toContain('Glossario base')
  })

  it('un workout lungo: ogni pagina è scura e il glossario non copre gli esercizi', async () => {
    const esercizi = Array.from({ length: 34 }, (_, i) => ({ id: `x${i}`, name: `Esercizio ${i}`, reps: '10' }))
    ctrl.stato = { pdf_coach: [], altri: [{ id: 'b9', type: 'AMRAP', params: { duration: '20:00' }, exercises: esercizi }] }
    await esporta()
    expect(ctrl.pagine.length).toBeGreaterThan(1)
    expect(ctrl.pagine.every(p => p.scura)).toBe(true)
    const ultima = ctrl.pagine.find(p => p.testi.some(t => t.testo === 'GLOSSARIO'))
    const primaDelGlossario = ultima.testi.slice(0, ultima.testi.findIndex(t => t.testo === 'GLOSSARIO'))
    expect(primaDelGlossario.every(t => t.y < 240)).toBe(true)
  })
})

describe('la proposta dopo il primo workout', () => {
  const COACH = { user: { id: 'c-nuovo', email: 'c@x.it', user_metadata: {} }, role: 'coach' }
  it('sopra la scheda del workout appena creato, e solo lì', async () => {
    ctrl.stato = { pdf_coach: [] }
    segnaPropostaPdf('w1')
    apri(COACH)
    expect(await screen.findByRole('dialog', { name: 'Il PDF dei tuoi workout' }, { timeout: 3000 })).toBeInTheDocument()
  })
  it('un altro workout non la mostra', async () => {
    ctrl.stato = { pdf_coach: [] }
    segnaPropostaPdf('altro')
    apri(COACH)
    await screen.findByRole('heading', { name: 'Hyrox Strength #1' })
    await new Promise(r => setTimeout(r, 1000))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
