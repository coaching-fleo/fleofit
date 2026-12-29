// La scala dei grafici del report: tacche tonde, poche e leggibili.
const PASSI = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 250, 500, 1000, 2000, 5000]
const PASSI_MINUTI = [10, 15, 30, 60, 120, 180, 240, 300, 600, 1200, 1800, 3000, 6000, 12000, 30000]
const BRICIOLA = 1e-9 // gli arrotondamenti dei decimali: 0,6 / 0,2 non fa proprio 3

/** Un punto che ha qualcosa da far vedere: uno zero senza saltati non è un dato. */
export const pieno = (p) => p.valore != null && (p.valore > 0 || p.resto > 0)

/** Da dove a dove va il grafico, e quali tacche si scrivono. Le barre partono sempre da zero. */
export function scalaDi({ punti, grafico, soglia, min, max, minuti = false }) {
  const barre = grafico === 'barre'
  const valori = [...punti.filter(p => p.valore != null).map(p => p.valore + (p.resto || 0)), ...(soglia != null ? [soglia] : [])]
  const alto = max ?? Math.max(...(barre ? [1] : []), ...valori)
  const basso = barre ? 0 : min ?? Math.min(...valori)
  const ampio = (alto - basso) || 1
  const interi = valori.every(Number.isInteger)
  const passo = (minuti ? PASSI_MINUTI : PASSI).find(x => x >= ampio / 3 && (!interi || x >= 1)) || ampio
  const da = barre || min != null ? basso : Math.floor(basso / passo + BRICIOLA) * passo
  const a = Math.max(da + passo, max ?? Math.ceil(alto / passo - BRICIOLA) * passo)
  const quante = Math.floor((a - da) / passo + BRICIOLA) + 1
  return { da, a, tacche: Array.from({ length: quante }, (_, i) => Math.round((da + i * passo) * 10) / 10) }
}
