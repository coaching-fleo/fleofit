// Percorrere l'iscrizione guidata nei test (10/12/2026): una domanda per
// schermata, quindi ogni test che prima riempiva la schermata unica ora passa
// da qui. `src/components/onboarding/IscrizioneGuidata.jsx`.
import { screen } from '@testing-library/react'

/** C'è l'iscrizione a schermo (la barra dei passi). */
export const iscrizione = () => screen.findByRole('progressbar', { name: /quanto manca/i })

export const titolo = (testo) => screen.findByRole('heading', { name: testo })

export const continua = () => screen.getByRole('button', { name: /^(continua|fatto)$/i })
export const entra = () => screen.getByRole('button', { name: /^entra in /i })
export const scelta = (nome) => screen.getByRole('radio', { name: new RegExp(nome) })
export const casellaTermini = () => screen.getByRole('checkbox', { name: /termini e\scondizioni/i })
export const casellaAccordo = () => screen.getByRole('checkbox', { name: /accordo sul trattamento dei\sdati/i })

/** Sceglie il ruolo e aspetta la schermata dopo (la card porta avanti da sola). */
export async function scegliRuolo(utente, nome) {
  await screen.findByRole('heading', { name: 'Chi sei?' })
  // «Centro» compare quando arriva l'interruttore `centro` (funzioni_app): si aspetta.
  await utente.click(await screen.findByRole('radio', { name: new RegExp(nome) }))
  await screen.findByRole('heading', { name: nome === 'Centro' ? 'Come si chiama?' : 'Come ti chiami?' })
}

/**
 * Dalla schermata del nome fino al riepilogo «Tutto pronto».
 * `staff`: coach o centro (niente peso e altezza, c'è l'accordo).
 * `accetta`: spunta termini e accordo nella schermata dell'accordo.
 */
export async function compilaFinoAlRiepilogo(utente, { nome = 'Luca', cognome = 'Bianchi', nascita = ['12', '04', '1995'], staff = false, misure = null, accetta = true } = {}) {
  await screen.findByRole('heading', { name: 'Come ti chiami?' })
  await utente.type(screen.getByLabelText('Nome'), nome)
  await utente.type(screen.getByLabelText('Cognome'), cognome)
  await utente.click(continua())
  await screen.findByRole('heading', { name: 'La tua data di nascita' })
  await utente.type(screen.getByLabelText('Giorno di nascita'), nascita[0])
  await utente.type(screen.getByLabelText('Mese di nascita'), nascita[1])
  await utente.type(screen.getByLabelText('Anno di nascita'), nascita[2])
  await utente.click(continua())
  if (!staff) {
    await screen.findByRole('heading', { name: 'Peso e altezza' })
    if (misure) {
      await utente.type(screen.getByLabelText('Peso'), misure.peso)
      await utente.type(screen.getByLabelText('Altezza'), misure.altezza)
      await utente.click(continua())
    } else {
      await utente.click(screen.getByRole('button', { name: 'Salta' }))
    }
  }
  await screen.findByRole('heading', { name: 'Una foto per il profilo' })
  await utente.click(screen.getByRole('button', { name: 'Salta per ora' }))
  if (staff) {
    await screen.findByRole('heading', { name: 'Termini e accordo sui dati' })
    if (!accetta) return
    await utente.click(casellaTermini())
    await utente.click(casellaAccordo())
    await utente.click(continua())
  }
  await screen.findByRole('heading', { name: /^Tutto pronto/ })
}

/** Dal riepilogo: spunta i termini (atleta) ed entra. */
export async function entraDalRiepilogo(utente, { staff = false } = {}) {
  if (!staff) await utente.click(casellaTermini())
  await utente.click(entra())
}
