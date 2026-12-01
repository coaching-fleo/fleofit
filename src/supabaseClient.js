// ⚠️ PRIMO import, apposta: legge `type=recovery` dall'indirizzo prima che
// `createClient` lo cancelli (src/lib/recuperoPassword.js).
import './lib/recuperoPassword'
// Idem per l'errore di un link della mail (src/lib/esitoLink.js).
import './lib/esitoLink'
import { createClient } from '@supabase/supabase-js'
import { clientDemo } from './supabaseDemo'

// Lo STAGING del Piano IA (dal 01/12/2026, docs/memoria/piano-ia.md): con le due
// variabili VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY l'app parla con un altro
// progetto Supabase. Le hanno solo la preview Vercel del branch `pushfit-ai` e
// `npm run staging` (che legge .env.staging). Senza, cioè sul sito e nelle app
// degli Store, resta il database vero. Vite le scrive nel bundle al build: chi
// non le ha non porta traccia dello staging.
const PRODUZIONE_URL = 'https://riyqtcssllupakjtoehj.supabase.co/'
const PRODUZIONE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJpeXF0Y3NzbGx1cGFranRvZWhqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNjQzOTMsImV4cCI6MjA5MzY0MDM5M30.5JOedCA0vljWtLktcNuBe7tZ72rFqmqY2SWt6uUg7ro'
const conStaging = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
const supabaseUrl = conStaging ? import.meta.env.VITE_SUPABASE_URL : PRODUZIONE_URL
const supabaseKey = conStaging ? import.meta.env.VITE_SUPABASE_ANON_KEY : PRODUZIONE_KEY

// 🔴 AMBIENTE DI PROVA — `npm run demo`, cioè VITE_DEMO=1.
//
// Questo branch parla con il database di PRODUZIONE, condiviso con la web app,
// e non esiste uno staging (CLAUDE.md §1.1): provare una funzione voleva dire
// scrivere sui dati veri degli atleti — e assegnare fa partire anche una push a
// una persona vera. Con il flag acceso l'app gira su `src/supabaseDemo.js`,
// tutto in memoria, e non esce niente dal browser.
//
// ⚠️ `import.meta.env.VITE_DEMO` è sostituito da Vite in fase di build: in una
// build normale il ramo diventa `false` e il modulo di prova NON entra nel
// bundle. Verifica dopo `npm run build`:
//     grep -c "AMBIENTE DI PROVA" dist/assets/*.js   → 0
export const supabase = import.meta.env.VITE_DEMO === '1'
  ? clientDemo()
  : createClient(supabaseUrl, supabaseKey)

// La pagina dei link delle mail (`/conferma`, src/lib/confermaLink.js) verifica
// il codice con un client A PARTE, che non salva niente: la sessione non deve
// restare nel browser in cui si apre la mail (magari quello del computer, per
// un reset chiesto dal telefono), ma passare all'app o al sito con il rimando.
export function clientVerifica() {
  if (import.meta.env.VITE_DEMO === '1') return supabase
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'pushfit-verifica' },
  })
}
