// fineChallengeTV.js — l'ultima prova della PUSHFIT CHALLENGE finita con la TV
// collegata, per il telecomando di DOPO la schermata finale (committente,
// 15/12/2026): dalla classifica e dalla scheda si rimette sulla TV il tempo
// grosso o la classifica, quante volte si vuole.
//
// Vive solo in memoria, come la TV collegata (codiceTV.js): chiusa l'app,
// sparisce col collegamento. Il telecomando c'è finché la TV è collegata al
// workout di quella prova: mandato un altro workout, la TV non mostra più la
// challenge e il telecomando sparisce.

import { tvCollegate } from './codiceTV'

// { schedaId, sesso, fine, chiave, sullaTV: 'tempo'|'ospiti'|'globale' }
let ultima = null

/**
 * Ricorda (o aggiorna) la fine mandata alla TV. Una prova nuova (un altro
 * `schedaId`) prende il posto di quella di prima. I campi `undefined` non
 * cancellano quelli già ricordati.
 */
export const ricordaFineTV = (dati) => {
  if (!dati?.schedaId) return
  const pieni = Object.fromEntries(Object.entries(dati).filter(([, v]) => v !== undefined))
  ultima = ultima && ultima.schedaId === dati.schedaId
    ? { ...ultima, ...pieni }
    : { sullaTV: 'tempo', ...pieni }
}

/** Cosa c'è sulla TV adesso: 'tempo', 'ospiti' o 'globale'. */
export const segnaSullaTV = (cosa) => { if (ultima) ultima = { ...ultima, sullaTV: cosa } }

export const dimenticaFineTV = () => { ultima = null }

/**
 * Il telecomando, se c'è: `{ codice, ...ultima }` quando l'ultima prova ha una
 * fine e la TV è ancora collegata al suo workout; con `schedaId`, solo per
 * quella scheda. Altrimenti `null`.
 */
export const telecomandoFine = (schedaId = null) => {
  if (!ultima?.fine) return null
  if (schedaId != null && ultima.schedaId !== schedaId) return null
  // Dal 21/12/2026 le TV possono essere più d'una: `codici` le ha tutte.
  const codici = tvCollegate(ultima.schedaId)
  return codici.length ? { codice: codici[0], codici, ...ultima } : null
}

/**
 * Lo stato `classifica` per la TV dalle righe di `leggiClassifica`: «Solo
 * ospiti» tiene gli ospiti e li rinumera da 1; `evidenzia` è la riga da
 * accendere (la propria, o quella dell'ospite della prova).
 */
export const statoClassificaTV = ({ righe, variante, sesso, evidenzia = null }) => {
  let elenco = (righe || []).map(x => ({ posizione: x.posizione, chiave: x.chiave, nome: x.nome, tempo_ms: x.tempo_ms, ospite: !!x.ospite }))
  if (variante === 'ospiti') elenco = elenco.filter(x => x.ospite).map((x, i) => ({ ...x, posizione: i + 1 }))
  return { fase: 'classifica', variante, sesso, righe: elenco, evidenzia: evidenzia ?? (righe || []).find(x => x.mio)?.chiave ?? null }
}
