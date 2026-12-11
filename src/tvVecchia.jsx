// 📺 /tv-vecchia: la TV di sempre (TVDashboard), costruita per i browser vecchi
// delle Smart TV da vite.config.tv-vecchia.ts. Ci si arriva dal controllo in
// testa a index.html. Niente router né StrictMode: la TV non li usa.
// Progetto: docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md
import './lib/ripieghiTvVecchia'
import './lib/traslocoChiavi'
import { createRoot } from 'react-dom/client'
import './index.css'
import TVDashboard from './pages/TVDashboard'

createRoot(document.getElementById('root')).render(<TVDashboard />)
