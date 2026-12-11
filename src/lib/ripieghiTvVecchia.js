// 📺 Solo per /tv-vecchia: i pezzi che mancano ai browser vecchi delle Smart TV
// e che core-js (aggiunto da @vitejs/plugin-legacy) non porta. Primo import di
// src/tvVecchia.jsx, prima di Supabase e della TV.
import 'whatwg-fetch'
// Supabase li usa per i tempi massimi delle richieste e per il tempo reale.
import 'abortcontroller-polyfill/dist/abortcontroller-polyfill-only'
import 'fast-text-encoding'
import ResizeObserver from 'resize-observer-polyfill'

if (typeof window !== 'undefined' && !window.ResizeObserver) window.ResizeObserver = ResizeObserver
