// ⚠️ PRIMO import, e deve restare primo: trasloca le chiavi fleofit_* → pushfit_*
// prima che gli altri moduli leggano localStorage (src/lib/chiaviLocali.js).
import './lib/traslocoChiavi'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import DemoBadge from './DemoBadge'
import ErroreApp from './components/ErroreApp'
import { avviaSentry } from './lib/sentry'
import { avviaStatistiche } from './lib/avvioStatistiche'

// ⚠️ `import.meta.env.VITE_DEMO` è sostituito da Vite in fase di build: in una
// build normale questo vale `false`, il nastro non si monta e né lui né il
// finto client entrano nel bundle (CLAUDE.md §9-quinvicies).
const inProva = import.meta.env.VITE_DEMO === '1'

// 📺 Su /tv con un browser vecchio lo script in testa a index.html carica la
// TV per i browser vecchi: l'app moderna qui non si monta (11/12/2026).
if (!window.__tvVecchia) createRoot(document.getElementById('root')).render(
  <StrictMode>
    {inProva && <DemoBadge />}
    <ErroreApp>
      <App />
    </ErroreApp>
  </StrictMode>,
)

// Sentry parte dopo il primo fotogramma, in un chunk suo (src/lib/sentry.js).
setTimeout(() => { avviaSentry() }, 0)
// Statistiche d'uso anonime (PostHog): stessa forma, chunk suo, e si scarica
// solo se l'interruttore `analisi_uso` è acceso (src/lib/avvioStatistiche.js).
setTimeout(() => { avviaStatistiche() }, 0)
