import { describe, it, expect } from 'vitest'
import config from '../../../vite.config.ts'

// 🔴 Il sito su Vercel riscrive OGNI percorso sconosciuto su index.html.
// Con `base: './'` gli script e il logo si chiedono con percorsi RELATIVI:
// aperta https://pushfit.it/invito/<codice>, il browser chiedeva
// /invito/assets/index-….js, Vercel rispondeva con l'HTML e la pagina restava
// ferma sul logo rotto (07/12/2026). Lo stesso per ogni indirizzo con due
// pezzi (/workout/<id>, /athletes/<id>) aperto da un link o ricaricato.
// Con `base: '/'` i percorsi sono assoluti, e nelle app native (Capacitor
// serve il bundle dalla radice) non cambia niente.
describe('vite.config', () => {
  it('chiede i file dalla radice del sito, non relativi alla pagina', () => {
    // Dal 15/12/2026 la configurazione è una funzione di `mode` (Sentry, la
    // guardia sulla demo): si legge come la legge Vite, per la build vera.
    const vera = typeof config === 'function' ? config({ mode: 'production', command: 'build' }) : config
    expect(vera.base).toBe('/')
  })
})
