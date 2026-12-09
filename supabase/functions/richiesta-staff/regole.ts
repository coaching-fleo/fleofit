// Le regole di `richiesta-staff`, senza Deno né rete (provate da Vitest).
//
// La funzione manda a noi l'email «un coach/centro nuovo chiede di essere
// abilitato». Una volta sola per persona: il segno dell'invio è la notifica
// nell'app agli admin (`notifications`), che serve anche da avviso. Nessuna
// tabella nuova (lo schema è congelato).

export const TITOLO_RICHIESTA_COACH = 'Nuova richiesta coach'
export const TITOLO_RICHIESTA_CENTRO = 'Nuova richiesta centro'
export const ROUTE_RICHIESTA = '/settings'
export const EMAIL_DEMO = 'demo@fleofit.it'

export type Richiesta = { tipo: 'coach' | 'centro'; nome: string; email: string; centro: string | null; data: string }

/** Solo un coach in attesa (abilitato_il vuota) riceve una mail; mai il demo. */
export function daNotificare(email: string, riga: { ruolo?: string | null; abilitato_il?: string | null } | null | undefined): boolean {
  if (!email || email.trim().toLowerCase() === EMAIL_DEMO) return false
  return riga?.ruolo === 'coach' && riga.abilitato_il === null
}

export const titoloRichiesta = (tipo: 'coach' | 'centro') =>
  tipo === 'centro' ? TITOLO_RICHIESTA_CENTRO : TITOLO_RICHIESTA_COACH

export const LIMITE_TESTO = 60

/** Nome e centro li sceglie l'utente: tagliati, senza a capo, e MAI con parentesi (il segno sta nell'email). */
export const pulisci = (t: string) => t.replace(/[\r\n()]+/g, ' ').trim().slice(0, LIMITE_TESTO)

/**
 * Il testo della notifica. Comincia SEMPRE con `<email>|` costruita dal server:
 * il segno «già mandata» si legge solo lì, mai nel nome scelto dall'utente.
 */
export const messaggioRichiesta = (r: Richiesta) =>
  `${r.email.trim().toLowerCase()}| ${pulisci(r.nome)}${r.centro ? ` · ${pulisci(r.centro)}` : ''} chiede di essere abilitato. Impostazioni → Coach.`

/** Una notifica già scritta per quell'email? */
export function giaRichiesta(righe: Array<{ title?: string | null; message?: string | null }> | null | undefined, email: string): boolean {
  const e = email.trim().toLowerCase()
  return (righe || []).some(r =>
    (r.title === TITOLO_RICHIESTA_COACH || r.title === TITOLO_RICHIESTA_CENTRO)
    && String(r.message || '').startsWith(`${e}| `))
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function messaggioResend(r: Richiesta, { mittente, destinatario }: { mittente: string; destinatario: string }) {
  const tipo = r.tipo === 'centro' ? 'Centro' : 'Coach'
  const righe = [
    `Nome: ${pulisci(r.nome)}`,
    `Email: ${r.email}`,
    `Tipo: ${tipo}`,
    ...(r.centro ? [`Centro: ${pulisci(r.centro)}`] : []),
    `Data: ${r.data}`,
    '',
    'Per abilitarlo: Impostazioni → Coach.',
  ]
  return {
    from: mittente,
    to: [destinatario],
    subject: `[PUSHFIT] Nuova richiesta ${tipo.toLowerCase()} · ${pulisci(r.nome)}`,
    text: righe.join('\n'),
    html: `<p>${righe.map(esc).join('<br>')}</p>`,
  }
}
