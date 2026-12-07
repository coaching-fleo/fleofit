import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Il limite che conta è quello del chunk d'ingresso `index`: è lui che decide il
// primo fotogramma. L'avviso generico di Vite vale per tutti i chunk e scattava
// sempre per `Scarpa3D` (three.js, ~886 KB, caricato solo aprendo la scarpa in 3D),
// quindi non diceva più niente su `index` (07/12/2026).
const LIMITE_INDEX_KB = 620

const sorvegliaIndex = {
  name: 'sorveglia-index',
  apply: 'build' as const,
  writeBundle(_: unknown, bundle: Record<string, { type: string; isEntry?: boolean; code?: string; fileName: string }>) {
    for (const c of Object.values(bundle)) {
      if (c.type !== 'chunk' || !c.isEntry || !c.code) continue
      const kb = Buffer.byteLength(c.code) / 1000
      if (kb > LIMITE_INDEX_KB) {
        this.warn(`${c.fileName} pesa ${kb.toFixed(1)} KB, oltre i ${LIMITE_INDEX_KB}: qualcuno ha importato in modo NON pigro un pezzo che non serve all'avvio (CLAUDE.md §2).`)
      }
    }
  },
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    sorvegliaIndex,
  ],
  // 🔴 Assoluto, mai './': con i percorsi relativi https://pushfit.it/invito/<codice>
  // chiedeva /invito/assets/….js, Vercel rispondeva con index.html e la pagina
  // restava sul logo rotto (07/12/2026). Lo controlla baseVite.test.js.
  base: '/',
  build: {
    // Il controllo su `index` (620 KB) lo fa `sorvegliaIndex` qui sopra. Questo
    // limite generico copre i chunk pigri: Scarpa3D (three.js) sta sotto i 900.
    // Un avviso che suona sempre smette di essere letto (§9-quadragies punto 6).
    chunkSizeWarningLimit: 900,
  },
  server: {
    host: '0.0.0.0',  
    port: 5173,       
    allowedHosts: true
  }
})