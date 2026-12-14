// 📺 La seconda build: /tv-vecchia, la stessa TV per i browser vecchi delle
// Smart TV (LG/Samsung vecchie, TV Android senza marca). Esce nella stessa
// `dist` della build principale, senza svuotarla. La TV di oggi e il resto
// dell'app NON passano di qui: restano come li fa vite.config.ts.
// Progetto: docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import legacy from '@vitejs/plugin-legacy'
import { postcssVecchio } from './tools/cssVecchio.js'
import { pluginEs5 } from './tools/es5.js'

export default defineConfig({
  base: '/',
  // public/ lo copia già la build principale.
  publicDir: false,
  // La TV vecchia non ha le schermate della PUSHFIT CHALLENGE (TVDashboard.jsx):
  // con questa costante il loro import sparisce dalla build, e una challenge
  // resta la locandina Hyrox di sempre.
  define: { 'import.meta.env.VITE_TV_VECCHIA': JSON.stringify('1') },
  plugins: [
    react(),
    tailwindcss(),
    legacy({
      targets: ['chrome >= 30', 'android >= 4.4', 'safari >= 9'],
      renderModernChunks: false,
    }),
    // Il file dei polyfill esce con `=>` (Vite 8): si ritraduce in ES5.
    pluginEs5(),
  ],
  // Il CSS si appiattisce qui, foglio per foglio: plugin-legacy lo mette poi
  // dentro il JS, dove un plugin di fine build non arriverebbe più.
  css: { postcss: { plugins: [postcssVecchio()] } },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: false,
    // Terser: oxc non minifica i chunk legacy (Vite 8.0).
    minify: 'terser',
    chunkSizeWarningLimit: 2000,
    rollupOptions: { input: 'tv-vecchia.html' },
  },
})
