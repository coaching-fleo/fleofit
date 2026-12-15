import { defineConfig, loadEnv } from 'vite'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { pesoAvvio, moduliDemo } from './tools/pesoAvvio.js'

// Il limite che conta è quello dell'AVVIO: il chunk d'ingresso `index` più tutti
// i chunk che importa in modo statico, cioè ciò che si scarica prima del primo
// fotogramma. L'avviso generico di Vite vale per tutti i chunk e scattava sempre
// per `Scarpa3D` (three.js, ~886 KB, caricato solo aprendo la scarpa in 3D),
// quindi non diceva più niente sull'avvio (07/12/2026).
// Fino all'11/12/2026 si misurava il solo `index` (limite 620): ma il bundler
// sposta da solo i moduli condivisi dentro e fuori da `index`, e il controllo
// suonava per uno spostamento (612 → 630 KB, con l'avvio cresciuto di circa 2 KB).
// Perché: `tools/pesoAvvio.js`. All'11/12/2026 l'avvio pesa 685,2 KB (index 630,1 + 15 file);
// al 15/12/2026 692,1 KB (era a 701: dati della demo nel bundle e tre componenti non pigri).
const LIMITE_AVVIO_KB = 700

const sorvegliaAvvio = {
  name: 'sorveglia-avvio',
  apply: 'build' as const,
  writeBundle(_: unknown, bundle: Parameters<typeof pesoAvvio>[0]) {
    const peso = pesoAvvio(bundle)
    if (peso && peso.totale > LIMITE_AVVIO_KB) {
      this.warn(`l'avvio pesa ${peso.totale.toFixed(1)} KB (index ${peso.index.toFixed(1)} + ${peso.file.length - 1} file importati subito), oltre i ${LIMITE_AVVIO_KB}: qualcuno ha importato in modo NON pigro un pezzo che non serve all'avvio (CLAUDE.md §2).`)
    }
  },
}


// Source map su Sentry (src/lib/sentry.js): solo se c'è il token, che sta in
// `.env.local` (mai su GitHub) o nelle variabili d'ambiente di Vercel. Dopo il
// caricamento i .map si cancellano: non finiscono né sul sito né nell'app.
// Senza token la build resta com'era, senza mappe.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'SENTRY_'), ...process.env }
  const tokenSentry = mode !== 'demo' && env.VITE_DEMO !== '1' ? env.SENTRY_AUTH_TOKEN : undefined
  return {
  plugins: [
    react(),
    tailwindcss(),
    sorvegliaAvvio,
    // In una build vera i file della demo non devono lasciare codice: se ne
    // lasciano, i loro dati finti finiscono nel sito e nell'app (tools/pesoAvvio.js).
    mode !== 'demo' && env.VITE_DEMO !== '1' && {
      name: 'sorveglia-demo',
      apply: 'build' as const,
      writeBundle(_: unknown, bundle: Parameters<typeof moduliDemo>[0]) {
        const resti = moduliDemo(bundle)
        if (resti.length) this.warn(`dati della demo nel codice pubblicato: ${resti.join(', ')}. Una costante costruita con una chiamata a livello di modulo resta nel bundle: va messa dentro una funzione (src/demoSemi.js, in testa).`)
      },
    },
    tokenSentry && sentryVitePlugin({
      org: 'pushfit',
      project: 'fleofit-ip',
      url: 'https://de.sentry.io/',
      authToken: tokenSentry,
      sourcemaps: { delete: true },
      telemetry: false,
    }),
  ],
  // 🔴 Assoluto, mai './': con i percorsi relativi https://pushfit.it/invito/<codice>
  // chiedeva /invito/assets/….js, Vercel rispondeva con index.html e la pagina
  // restava sul logo rotto (07/12/2026). Lo controlla baseVite.test.js.
  base: '/',
  build: {
    // 'hidden': le mappe si generano per Sentry ma il codice non le cita.
    sourcemap: tokenSentry ? 'hidden' : false,
    // Il controllo sull'avvio (700 KB) lo fa `sorvegliaAvvio` qui sopra. Questo
    // limite generico copre i chunk pigri: Scarpa3D (three.js) sta sotto i 900.
    // Un avviso che suona sempre smette di essere letto (§9-quadragies punto 6).
    chunkSizeWarningLimit: 900,
  },
  server: {
    host: '0.0.0.0',  
    port: 5173,       
    allowedHosts: true
  }
}
})
