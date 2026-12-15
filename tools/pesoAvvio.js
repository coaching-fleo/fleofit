// Quanto codice scarica l'app prima del primo fotogramma: il chunk d'ingresso
// `index` PIÙ tutti i chunk che importa in modo statico, a catena. Lo usa
// `sorvegliaAvvio` di vite.config.ts.
//
// Perché non basta il peso di `index` (11/12/2026): il bundler (Rolldown, con
// Vite 8) decide da solo se un modulo condiviso fra l'avvio e una pagina pigra
// sta dentro `index` o in un file a parte che `index` importa subito. Il
// 07/12 la logica dei workout (`stimaWorkout`, `timerSequence`, `esercizi`…,
// 17 KB) era in un file a parte e `index` pesava 612 KB; il 11/12 è finita
// dentro e `index` è salito a 630 — ma l'avvio vero era passato da circa 684 a
// 686 KB. Il controllo sul solo `index` suonava per lo spostamento e sarebbe
// rimasto zitto per una libreria pesante finita in un file importato all'avvio.
//
// `bundle` è quello che Vite passa a writeBundle: per ogni chunk `imports` sono
// gli import statici (caricati all'avvio), `dynamicImports` quelli pigri.
import { Buffer } from 'node:buffer'

export function pesoAvvio(bundle) {
  const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
  const ingresso = chunks.find((c) => c.isEntry)
  if (!ingresso) return null
  const perNome = new Map(chunks.map((c) => [c.fileName, c]))
  const kb = (c) => Buffer.byteLength(c.code || '') / 1000

  const visti = new Set()
  const file = []
  const daVedere = [ingresso.fileName]
  while (daVedere.length) {
    const nome = daVedere.shift()
    if (visti.has(nome)) continue
    visti.add(nome)
    const c = perNome.get(nome)
    if (!c) continue
    file.push(nome)
    for (const i of c.imports || []) daVedere.push(i)
  }
  const totale = file.reduce((s, n) => s + kb(perNome.get(n)), 0)
  return { index: kb(ingresso), totale, file }
}

// I file della demo (`src/demo*.js`, `src/supabaseDemo.js`) che hanno lasciato
// codice nel bundle. In una build vera devono essere zero: i loro dati si
// costruiscono SOLO dentro funzioni, mai con una chiamata a livello di modulo
// (`new Date()`, `Array.from`…), che il bundler non può buttare. Il 15/12/2026
// i 50 atleti in più, le notifiche e i codici finti erano nel sito e nell'app.
const FILE_DEMO = /(^|\/)src\/(demo[^/]*|supabaseDemo)\.(js|jsx|json)$/

export function moduliDemo(bundle) {
  const trovati = new Set()
  for (const c of Object.values(bundle)) {
    if (c.type !== 'chunk') continue
    for (const [id, m] of Object.entries(c.modules || {})) {
      if (m.renderedLength > 0 && FILE_DEMO.test(id)) trovati.add(id.slice(id.lastIndexOf('src/')))
    }
  }
  return [...trovati].sort()
}
