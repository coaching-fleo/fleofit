// Il template del PDF della scheda: il nome del coach in testa e le sue «note
// aggiuntive» in fondo, uguali in tutti i suoi PDF (tabella `pdf_coach`,
// supabase/schema/pdf_coach_2026-11-11.sql; spec in
// docs/superpowers/specs/2026-11-11-template-pdf-design.md).
//
// Dal 22/12/2026 anche i `contatti` sotto il nome e il `glossario` acceso o
// spento (supabase/schema/pdf_coach_campi_2026-12-22.sql). Finché le due colonne
// non ci sono si legge come prima, col glossario, e il foglio nasconde i campi.
//
// Il coach scrive anche il testo del glossario (`glossario_testo`, null = le
// spiegazioni di sempre; pdf_coach_glossario_2026-12-22.sql). Note aggiuntive e
// glossario sono la BASE: nel singolo workout si cambiano, e le differenze
// stanno in `workouts.sections.pdf` (`conScelteWorkout`, `scelteWorkout`).
//
// Di chi è il template: del coach che ha CREATO il workout (`workouts.creato_da`),
// chiunque esporti. Se quella riga non si legge (un admin che ha scritto il
// workout di un atleta non suo, o un workout autonomo vecchio senza autore) si
// usa quella di chi esporta. Senza nessuna delle due: solo FLEOFIT, nessuna
// nota. Mai un nome inventato.
//
// 🔴 Il PDF si esporta SEMPRE: tabella assente (migrazione non applicata),
// errore o rete giù tornano «niente template», mai un'eccezione.
//
// ⚠️ Niente jspdf qui: `scriviNoteAggiuntive` riceve il doc già creato da chi
// ha caricato la libreria (WorkoutDetail, `caricaPdf`).

export const LIMITI_PDF = Object.freeze({ nome: 60, contatti: 100, note: 600, glossario: 1500 })

/** Il glossario di partenza: una voce per paragrafo. */
export const GLOSSARIO_BASE = [
  "EMOM (Every Minute On the Minute): All'inizio di ogni minuto devi eseguire le ripetizioni indicate. Il tempo che ti avanza prima dello scoccare del minuto successivo è il tuo recupero.",
  "AMRAP (As Many Rounds/Reps As Possible): Esegui il maggior numero di giri (o ripetizioni) possibili del circuito nel tempo prestabilito. L'obiettivo è mantenere un ritmo costante.",
  'ON / OFF (Lavoro / Recupero): Allenamento a intervalli. Indica i secondi di lavoro attivo seguiti da quelli di riposo. Esempio: "40 ON / 20 OFF" significa che devi eseguire l\'esercizio per 40 sec e riposare per 20.',
  "FOR TIME: Completa tutto il circuito o l'allenamento prescritto nel minor tempo possibile. Il cronometro è il tuo avversario, ma ricordati di mantenere sempre un'esecuzione tecnica corretta!",
].join('\n\n')

const NIENTE = Object.freeze({ nome: null, note: null, contatti: null, glossario: true, glossarioTesto: null })
const COLONNE_BASE = 'coach_id, nome_firma, note_finali'
const COLONNE_CAMPI = `${COLONNE_BASE}, contatti, glossario`
const COLONNE = `${COLONNE_CAMPI}, glossario_testo`
const tabellaAssente = (error) => !!error && (error.code === '42P01' || error.code === 'PGRST205')

const pulito = (testo, limite) => {
  const t = typeof testo === 'string' ? testo.trim() : ''
  return t ? t.slice(0, limite) : null
}

/** I valori da salvare: spazi tolti, vuoti = null, limiti come nel database. */
export function pulisciTemplate({ nome, note } = {}) {
  return {
    nome_firma: pulito(nome, LIMITI_PDF.nome),
    note_finali: pulito(note, LIMITI_PDF.note),
  }
}

/**
 * Le righe di `ids`, con i campi nuovi se il database li ha: `42703` è la
 * colonna che non esiste, e si richiede senza.
 */
async function leggiRighe(supabase, ids) {
  const leggi = (colonne) => supabase.from('pdf_coach').select(colonne).in('coach_id', ids)
  let esito = await leggi(COLONNE)
  if (esito.error?.code !== '42703') return { ...esito, campiNuovi: !esito.error, campoTesto: !esito.error }
  esito = await leggi(COLONNE_CAMPI)
  if (esito.error?.code !== '42703') return { ...esito, campiNuovi: !esito.error, campoTesto: false }
  return { ...(await leggi(COLONNE_BASE)), campiNuovi: false, campoTesto: false }
}

/** Il testo del glossario da salvare: null se è vuoto o se è quello di sempre. */
function testoGlossario(testo) {
  const t = pulito(testo, LIMITI_PDF.glossario)
  return t === GLOSSARIO_BASE ? null : t
}

/** Acceso ma svuotato = spento: se no tornerebbe da solo il testo di sempre. */
function glossarioScelto({ glossario, glossarioTesto }) {
  const acceso = glossario !== false && (glossarioTesto == null || String(glossarioTesto).trim() !== '')
  return { glossario: acceso, glossarioTesto: testoGlossario(glossarioTesto) }
}

/** La base del coach con le scelte del singolo workout (`sections.pdf`) sopra. */
export function conScelteWorkout(base, scelte) {
  if (!scelte || typeof scelte !== 'object') return base
  return {
    ...base,
    ...(typeof scelte.note === 'string' ? { note: pulito(scelte.note, LIMITI_PDF.note) } : {}),
    ...(typeof scelte.glossario === 'boolean' ? { glossario: scelte.glossario } : {}),
    ...(typeof scelte.glossarioTesto === 'string' ? { glossarioTesto: testoGlossario(scelte.glossarioTesto) } : {}),
  }
}

/**
 * Cosa salvare in `sections.pdf`: SOLO quello che cambia dalla base, null se
 * niente. Così un workout non toccato segue la base anche quando cambia.
 * Nota '' = in questo workout niente note.
 */
export function scelteWorkout(base, valori) {
  const note = pulito(valori?.note, LIMITI_PDF.note)
  const g = glossarioScelto(valori || {})
  const scelte = {
    ...(note !== base.note ? { note: note || '' } : {}),
    ...(g.glossario !== base.glossario ? { glossario: g.glossario } : {}),
    // Spento non si vede: il testo cambiato lì non è una scelta.
    ...(g.glossario && g.glossarioTesto !== base.glossarioTesto ? { glossarioTesto: g.glossarioTesto || GLOSSARIO_BASE } : {}),
  }
  return Object.keys(scelte).length ? scelte : null
}

/** Le scelte di una copia: il glossario resta, le note scritte per l'originale no. */
export function scelteDellaCopia(scelte) {
  if (!scelte) return null
  const resto = { ...scelte }
  delete resto.note
  return Object.keys(resto).length ? resto : null
}

/** La riga del database come la usano il PDF e il foglio. */
function daRiga(riga) {
  return {
    nome: pulito(riga.nome_firma, LIMITI_PDF.nome),
    note: pulito(riga.note_finali, LIMITI_PDF.note),
    contatti: pulito(riga.contatti, LIMITI_PDF.contatti),
    glossario: riga.glossario !== false,
    glossarioTesto: testoGlossario(riga.glossario_testo),
  }
}

/**
 * Il template da usare per un PDF: quello del creatore, se no quello di chi
 * esporta. `errore` dice se la lettura è fallita: il PDF lo ignora, il builder no.
 */
export async function leggiBasePdf(supabase, { creatoDa, utente } = {}) {
  const ids = [...new Set([creatoDa, utente].filter(Boolean))]
  if (!ids.length) return { ...NIENTE, errore: false }
  try {
    const { data, error } = await leggiRighe(supabase, ids)
    if (error || !Array.isArray(data)) {
      const assente = tabellaAssente(error)
      if (error && !assente) console.error('Template PDF, lettura fallita:', error)
      return { ...NIENTE, errore: !assente }
    }
    const riga = data.find(r => r.coach_id === creatoDa) || data.find(r => r.coach_id === utente)
    return { ...(riga ? daRiga(riga) : NIENTE), errore: false }
  } catch (e) {
    console.error('Template PDF, lettura fallita:', e)
    return { ...NIENTE, errore: true }
  }
}

/** Come sopra, per esportare: con le scelte del workout, e mai un errore. */
export async function leggiTemplatePdf(supabase, { creatoDa, utente, scelte } = {}) {
  const base = await leggiBasePdf(supabase, { creatoDa, utente })
  delete base.errore
  return conScelteWorkout(base, scelte)
}

/**
 * Per le Impostazioni: la riga del coach `uid`, e se la lettura è FALLITA.
 * Il foglio non deve aprirsi vuoto su una rete che cade: salvare il solo nome
 * cancellerebbe le note già salvate. Tabella assente non è un errore (il foglio
 * si apre, e il salvataggio dirà che manca).
 * `esiste`: il coach ha già una riga. `campiNuovi`: contatti e glossario ci sono.
 * `campoTesto`: c'è anche il testo del glossario.
 */
export async function leggiMioTemplatePdf(supabase, uid) {
  const vuoto = { ...NIENTE, esiste: false, campiNuovi: false, campoTesto: false }
  try {
    const { data, error, campiNuovi, campoTesto } = await leggiRighe(supabase, [uid])
    if (error) return { ...vuoto, errore: !tabellaAssente(error) }
    const riga = (data || []).find(r => r.coach_id === uid)
    return { ...(riga ? daRiga(riga) : NIENTE), esiste: !!riga, campiNuovi, campoTesto, errore: false }
  } catch {
    return { ...vuoto, errore: true }
  }
}

/**
 * Il nome con cui parte il foglio di chi non ha ancora una riga: nome e cognome
 * del profilo, se no `ripiego`. Chi la riga ce l'ha tiene il suo, anche vuoto:
 * può averlo tolto apposta.
 */
export async function nomeDaProporre(supabase, uid, ripiego = '') {
  try {
    const { data } = await supabase.from('athletes').select('name, surname').eq('id', uid).maybeSingle()
    return pulito([data?.name, data?.surname].filter(Boolean).join(' '), LIMITI_PDF.nome) || ripiego || ''
  } catch {
    return ripiego || ''
  }
}

/** Salva il template del coach `uid`. Torna `{ errore }`, null se è andata. */
export async function salvaTemplatePdf(supabase, uid, valori) {
  // I campi nuovi si mandano solo se il foglio li aveva: senza le colonne il
  // database rifiuterebbe tutta la riga, nome e nota compresi.
  const nuovi = {}
  if (valori?.contatti !== undefined) nuovi.contatti = pulito(valori.contatti, LIMITI_PDF.contatti)
  if (valori?.glossario !== undefined) {
    const g = glossarioScelto(valori)
    nuovi.glossario = g.glossario
    if (valori.glossarioTesto !== undefined) nuovi.glossario_testo = g.glossarioTesto
  }
  try {
    const { error } = await supabase.from('pdf_coach').upsert(
      { coach_id: uid, ...pulisciTemplate(valori), ...nuovi, aggiornato_at: new Date().toISOString() },
      { onConflict: 'coach_id' },
    )
    if (!error) return { errore: null }
    if (tabellaAssente(error)) return { errore: 'Funzione non ancora attiva: manca la tabella nel database.' }
    // La RLS rifiuta: è demo@fleofit.it (il revisore App Store), che non scrive.
    if (error.code === '42501') return { errore: 'Questo account non può modificare il PDF delle schede.' }
    return { errore: error.message || 'Salvataggio non riuscito.' }
  } catch (e) {
    return { errore: e?.message || 'Salvataggio non riuscito.' }
  }
}

/** Quello che segue «FLEOFIT» in testa al PDF: « - Coach Mario Rossi», o niente. */
export function intestazioneCoach(nome) {
  const n = typeof nome === 'string' ? nome.trim() : ''
  return n ? ` - Coach ${n}` : ''
}

// Helvetica nel PDF conosce solo i caratteri di Windows-1252. Uno solo fuori da
// lì (il «′» del codice nel titolo, un'emoji nei contatti) rovina TUTTA la riga:
// lettere distanziate e «40′» che diventa «402» (visto il 22/12/2026).
const SOSTITUZIONI = { '′': "'", '″': '"', '−': '-', '→': '->' }
const FUORI_DAL_FONT = /[^\n\r\t\u0020-\u007e\u00a0-\u00ff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu

/** Il testo come lo può scrivere il PDF. Un array (le righe) resta un array. */
export function testoPerPdf(testo) {
  if (Array.isArray(testo)) return testo.map(testoPerPdf)
  return String(testo ?? '').normalize('NFC').replace(/[′″−→]/g, c => SOSTITUZIONI[c]).replace(FUORI_DAL_FONT, '')
}

/** Fa passare da `testoPerPdf` tutto quello che il doc scrive o misura. */
export function conTestoPulito(doc) {
  for (const metodo of ['text', 'getTextWidth', 'splitTextToSize']) {
    const originale = doc[metodo]
    doc[metodo] = (testo, ...resto) => originale.call(doc, testoPerPdf(testo), ...resto)
  }
  return doc
}

/** Una pagina nuova col fondo scuro della prima (il testo è chiaro). Torna la y da cui si riparte. */
export function paginaScura(doc) {
  doc.addPage()
  doc.setFillColor(23, 23, 23)
  doc.rect(0, 0, 210, 297, 'F')
  return 20
}

/** I contatti sotto l'intestazione, due righe al massimo. Torna la nuova y. */
export function scriviContatti(doc, y, contatti) {
  const testo = typeof contatti === 'string' ? contatti.trim() : ''
  if (!testo) return y
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(150, 150, 150)
  const righe = doc.splitTextToSize(testo, 170).slice(0, 2)
  doc.text(righe, 20, y + 6)
  return y + righe.length * 5
}

// Il glossario del PDF parte a y 240 mm (buildPDFDoc): la y restituita (fine del
// riquadro, aria compresa) non deve superarlo.
export const INIZIO_GLOSSARIO = 240
// Senza glossario si scrive fin quasi al bordo del foglio (297 mm).
export const FONDO_PAGINA = 285
// Le righe che stanno su una pagina nuova: 20 + 6 + righe × 5 + 6 ≤ 240, che vale anche senza glossario. Oltre,
// il testo si tronca con «…» (600 caratteri con tanti a-capo sono ~300 righe).
const MAX_RIGHE = 41

/**
 * Disegna «NOTE AGGIUNTIVE» sul doc a partire da `y` e torna la nuova y.
 * Se non entra prima di `fine` (il glossario, o il fondo della pagina senza), va su una pagina nuova (scura come le altre).
 */
export function scriviNoteAggiuntive(doc, y, note, fine = INIZIO_GLOSSARIO) {
  const testo = typeof note === 'string' ? note.trim() : ''
  if (!testo) return y
  // Si spezza alla dimensione con cui si scrive: prima andava con quella
  // lasciata dal corpo, e le righe a 10 uscivano dal margine.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  let righe = doc.splitTextToSize(testo, 165)
  if (righe.length > MAX_RIGHE) righe = [...righe.slice(0, MAX_RIGHE - 1), '…']
  // linea + titolo (6 + 6), le righe, l'aria finale (6): è la y che si restituisce.
  const altezza = 6 + 6 + righe.length * 5 + 6
  if (y + altezza > fine) {
    y = paginaScura(doc)
  } else {
    doc.setDrawColor(60, 60, 60)
    doc.line(20, y, 190, y)
    y += 6
  }
  doc.setTextColor(241, 197, 23)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('NOTE AGGIUNTIVE', 20, y)
  y += 6
  doc.setTextColor(200, 200, 200)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(righe, 20, y)
  return y + righe.length * 5 + 6
}

// Il glossario è in corpo 8: 8 pt × 1,15 di interlinea, in mm.
const RIGA_GLOSSARIO = 8 * 1.15 * 0.3528
const ARIA_VOCI = 1.5
// Oltre, non starebbe in una pagina (1500 caratteri con tanti a-capo): si taglia.
const MAX_ALTEZZA_GLOSSARIO = 240

/**
 * Il glossario pronto da disegnare, e da che y comincia: a 240 mm come sempre,
 * più su se il testo del coach è lungo. `inizio` serve prima, alle note.
 */
export function preparaGlossario(doc, testo) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  let altezza = 12
  const voci = []
  for (const voce of (testo || GLOSSARIO_BASE).split('\n').map(v => v.trim()).filter(Boolean)) {
    const entrano = Math.floor((MAX_ALTEZZA_GLOSSARIO - altezza - ARIA_VOCI) / RIGA_GLOSSARIO)
    if (entrano < 1) break
    const righe = doc.splitTextToSize(voce, 170).slice(0, entrano)
    altezza += righe.length * RIGA_GLOSSARIO + ARIA_VOCI
    voci.push(righe)
  }
  return { voci, inizio: Math.min(INIZIO_GLOSSARIO, 290 - altezza) }
}

/** Lo disegna in fondo; su una pagina nuova se il contenuto (`y`) arriva già lì. */
export function scriviGlossario(doc, y, { voci, inizio }) {
  if (y > inizio) paginaScura(doc)
  doc.setDrawColor(60, 60, 60)
  doc.line(20, inizio, 190, inizio)
  doc.setTextColor(100, 100, 100)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('GLOSSARIO', 20, inizio + 6)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  let riga = inizio + 12
  for (const voce of voci) {
    doc.text(voce, 20, riga)
    riga += voce.length * RIGA_GLOSSARIO + ARIA_VOCI
  }
}
