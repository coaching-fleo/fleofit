import { Component } from 'react'
import { segnalaErrore } from '../lib/sentry'

// Se un componente si rompe, al posto dello schermo nero c'è questo,
// e l'errore va a Sentry (src/lib/sentry.js).
export default class ErroreApp extends Component {
  constructor(props) {
    super(props)
    this.state = { rotto: false }
  }

  static getDerivedStateFromError() {
    return { rotto: true }
  }

  componentDidCatch(errore, info) {
    segnalaErrore(errore, { componentStack: info?.componentStack })
  }

  render() {
    if (!this.state.rotto) return this.props.children
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center p-6">
        <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-6 max-w-sm w-full text-center">
          <h1 className="text-white font-black text-xl tracking-tight">Qualcosa si è rotto</h1>
          <p className="text-gray-400 text-sm mt-2">
            L'errore ci è stato segnalato. Riapri la pagina per continuare.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full bg-brand text-black font-bold rounded-xl py-3 hover:brightness-110"
          >
            Ricarica
          </button>
        </div>
      </div>
    )
  }
}
