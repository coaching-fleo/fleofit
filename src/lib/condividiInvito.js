/**
 * Manda l'invito di un atleta: il menu di condivisione del telefono, o del
 * browser se c'è; senza (browser da computer) il messaggio va negli appunti.
 * Torna 'condiviso', 'copiato' o null (annullato o non riuscito).
 * Usato dal foglio «Invita un atleta» e dal «Manda di nuovo» delle righe In arrivo.
 */
import { Capacitor } from '@capacitor/core'
import { testoInvito } from './invitiAtleti'
import { linkInvito } from './linkInvito'
import { NOME_APP } from './marchio'

async function copiaTesto(testo) {
  try { await navigator.clipboard.writeText(testo); return true } catch { return false }
}

export async function condividiInvito(codice, nome) {
  const testo = `${testoInvito(nome)} ${linkInvito(codice)}`
  const titolo = `Invito a ${NOME_APP}`
  if (Capacitor.isNativePlatform()) {
    const { Share } = await import('@capacitor/share')
    return Share.share({ title: titolo, text: testo }).then(() => 'condiviso', () => null)
  }
  if (navigator.share) return navigator.share({ title: titolo, text: testo }).then(() => 'condiviso', () => null)
  return (await copiaTesto(testo)) ? 'copiato' : null
}
