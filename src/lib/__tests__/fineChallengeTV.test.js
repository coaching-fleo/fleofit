import { describe, it, expect, beforeEach } from 'vitest'
import { ricordaFineTV, segnaSullaTV, dimenticaFineTV, telecomandoFine, statoClassificaTV } from '../fineChallengeTV'
import { ricordaTV, dimenticaTV } from '../codiceTV'
import { chiudeAllUscita } from '../../components/challenge/useCanaleTV'

// Perché questo test esiste
// ──────────────────────────
// Dopo la schermata finale della challenge la TV deve restare sul tempo, e il
// telecomando (classifica e scheda) la deve poter ricomandare finché la TV è
// collegata a QUELLA prova (committente, 15/12/2026). Un telecomando che
// compare per una TV passata a un altro workout manderebbe la challenge sopra
// un allenamento diverso.

const FINE = { fase: 'fine', tempoMs: 183_500, sesso: 'uomo' }

beforeEach(() => { dimenticaFineTV(); dimenticaTV() })

describe('la fine della challenge per il telecomando', () => {
  it('c è solo con una fine e la TV collegata al workout della prova', () => {
    ricordaFineTV({ schedaId: 'w1', sesso: 'uomo', fine: FINE })
    expect(telecomandoFine()).toBeNull()
    ricordaTV('w1', '1234')
    expect(telecomandoFine()).toMatchObject({ codice: '1234', schedaId: 'w1', fine: FINE, sullaTV: 'tempo' })
    expect(telecomandoFine('w1')).not.toBeNull()
    expect(telecomandoFine('w2')).toBeNull()
    ricordaTV('w2', '1234')
    expect(telecomandoFine()).toBeNull()
  })

  it('senza schedaId non ricorda niente; i campi undefined non cancellano; una prova nuova sostituisce', () => {
    ricordaTV('w1', '1234')
    ricordaFineTV({ sesso: 'uomo', fine: FINE })
    expect(telecomandoFine()).toBeNull()
    ricordaFineTV({ schedaId: 'w1', sesso: 'uomo', fine: FINE, chiave: 'm:r1' })
    ricordaFineTV({ schedaId: 'w1', fine: { ...FINE, posizione: 2 }, chiave: undefined })
    segnaSullaTV('globale')
    expect(telecomandoFine()).toMatchObject({ chiave: 'm:r1', sesso: 'uomo', fine: { posizione: 2 }, sullaTV: 'globale' })
    ricordaFineTV({ schedaId: 'w9', sesso: 'donna', fine: FINE })
    ricordaTV('w9', '1234')
    expect(telecomandoFine()).toMatchObject({ schedaId: 'w9', sullaTV: 'tempo' })
    expect(telecomandoFine().chiave).toBeUndefined()
  })

  it('statoClassificaTV: solo ospiti rinumerati, evidenzia la propria se non data', () => {
    const righe = [
      { posizione: 1, chiave: 'a', nome: 'A', tempo_ms: 1, ospite: false, mio: false },
      { posizione: 2, chiave: 'b', nome: 'B', tempo_ms: 2, ospite: true, mio: true },
    ]
    expect(statoClassificaTV({ righe, variante: 'ospiti', sesso: 'uomo' })).toEqual({
      fase: 'classifica', variante: 'ospiti', sesso: 'uomo', evidenzia: 'b',
      righe: [{ posizione: 1, chiave: 'b', nome: 'B', tempo_ms: 2, ospite: true }],
    })
    expect(statoClassificaTV({ righe, variante: 'globale', sesso: 'uomo', evidenzia: 'a' }).righe).toHaveLength(2)
    expect(statoClassificaTV({ righe, variante: 'globale', sesso: 'uomo', evidenzia: 'a' }).evidenzia).toBe('a')
  })

  it('la TV si chiude uscendo solo se la prova non è finita', () => {
    expect(chiudeAllUscita(null)).toBe(true)
    expect(chiudeAllUscita({ fase: 'pronto' })).toBe(true)
    expect(chiudeAllUscita({ fase: 'corsa' })).toBe(true)
    expect(chiudeAllUscita({ fase: 'fine' })).toBe(false)
    expect(chiudeAllUscita({ fase: 'classifica' })).toBe(false)
  })
})
