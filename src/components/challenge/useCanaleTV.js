// useCanaleTV.js — il canale della PUSHFIT CHALLENGE verso la TV: manda lo
// stato nel `timer_state` di sempre, campo `challenge` (una TV vecchia ignora
// il campo e resta sulla locandina). Lo usano il cronometro con la sua
// schermata finale (TimerChallenge) e il telecomando di dopo (TelecomandoTV).
//
// Uscendo, il canale dice alla TV «timer chiuso» (`timer_close`, la TV torna
// alla locandina) SOLO se la prova non è arrivata alla fine: una prova
// annullata a metà non lascia un cronometro fermo sulla TV, una finita lascia
// il tempo grosso (o la classifica) finché qualcuno non manda altro
// (committente, 15/12/2026: prima «Classifica» riportava la TV all'inizio).
// Il telecomando passa `chiudi: false`: non chiude mai.

import { useCallback, useEffect, useRef } from 'react'
import { supabase } from '../../supabaseClient'

// Le fasi dopo lo STOP: da qui la TV resta su quello che mostra.
const DOPO_LA_FINE = ['fine', 'classifica']

/** Chiude la TV, uscendo, dopo l'ultimo stato `stato`? */
export const chiudeAllUscita = (stato) => !DOPO_LA_FINE.includes(stato?.fase)

// `tvCode`: un codice, o l'elenco delle TV collegate (dal 21/12/2026 possono
// essere più d'una): lo stesso stato va a tutte, ognuna sul suo canale.
const elencoCodici = (tvCode) => (Array.isArray(tvCode) ? tvCode : tvCode ? [tvCode] : []).filter(Boolean)

export function useCanaleTV(tvCode, { chiudi = true } = {}) {
  const manda = useRef(null)
  const ultimo = useRef(null)
  const chiave = elencoCodici(tvCode).join(',')
  useEffect(() => {
    if (!chiave) return
    const canali = chiave.split(',').map((codice) => {
      const c = { unito: false, canale: supabase.channel(`tv_${codice}`, { config: { broadcast: { ack: false } } }) }
      c.invia = (event, payload) => {
        try { Promise.resolve(c.canale.send({ type: 'broadcast', event, payload })).catch(() => {}) } catch { /* la TV è un di più */ }
      }
      // La TV riaccesa (corrente saltata) chiede lo stato: glielo si rimanda.
      c.canale.on?.('broadcast', { event: 'tv_pronta' }, () => {
        if (c.unito && ultimo.current) c.invia('timer_state', { challenge: ultimo.current })
      })
      c.canale.subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        c.unito = true
        if (ultimo.current) c.invia('timer_state', { challenge: ultimo.current })
      })
      return c
    })
    manda.current = (stato) => { for (const c of canali) if (c.unito) c.invia('timer_state', { challenge: stato }) }
    return () => {
      for (const c of canali) {
        if (c.unito && chiudi && chiudeAllUscita(ultimo.current)) c.invia('timer_close', {})
        supabase.removeChannel(c.canale)
      }
      manda.current = null
    }
  }, [chiave, chiudi])
  return useCallback((stato) => {
    ultimo.current = stato
    manda.current?.(stato)
  }, [])
}
