/** Da quali orologi vengono i numeri dell'analisi (`fontiCorse`): in cima, sopra i riquadri. */
export default function FonteCorse({ fonti }) {
  return fonti ? <p className="px-1 text-[13px] text-gray-400">Dati da {fonti}</p> : null
}
